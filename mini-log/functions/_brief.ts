// 아침 브리핑: 오늘 할 일(협찬 마감·신청 마감·답장할 메일·단계 확인·오늘 올릴 원고)을 급한 순으로 고르고,
// 휴대폰 알림(웹 푸시)으로 아침에 한 번 알린다. AI를 쓰지 않는다(규칙만).
// 알림에는 내용을 싣지 않는다(빈 푸시). 휴대폰의 서비스 워커가 로그인된 상태로 /api/brief를 읽어 제목만 보여 준다.
// VAPID 키: Cloudflare 비밀값 VAPID_PUBLIC_KEY·VAPID_PRIVATE_KEY가 있으면 그것, 없으면 앱이 만들어 CRED_KEY로 암호화해 둔다(vapidKeysFor).
import { credReady, sealWith, unsealWith } from './_creds';
import type { D1Database, HubEnv } from '../../shared/server/d1';
import type { UserName } from '../../shared/server/auth';
import { todayExternal } from './_extCal';
import { PAYMENT_DAYS } from './_sponsorFlow';
import { matchFeed, type FeedItem } from './_campaignFeed';
import { feedItems } from './_feedRefresh';
import { excludedBy, readAutoPick, readExcludes } from '../src/campaignRules';
import { createCampaign } from './_campaigns';

export type BriefKind = 'deadline' | 'apply' | 'reply' | 'suggest' | 'post' | 'event' | 'payment' | 'fix' | 'feed' | 'after';
export interface BriefItem { kind: BriefKind; title: string; sub: string; target: string; rank: number }
/** 앱이 사람 대신 미리 해 둔 일(첫 화면 '자동으로 해 둔 일'): 오늘 담은 공고, 하루 안에 준비한 썸네일, 하루 안에 분류한 메일·만든 답장 초안 */
export interface AutoDone { campaigns: number; thumbs: number; mails: number; replies: number }
export interface Brief { today: string; items: BriefItem[]; counts: { posted_week: number; receivable: number; waiting: number; suggest: number; events: number }; auto?: AutoDone }

const DAY = 86400000;
/** 올린 뒤 챙기기를 오늘 할 일에 두는 시간(게시 뒤 3시간) */
export const AFTER_MS = 3 * 3600000;
export const kstToday = (now = Date.now()) => new Date(now + 9 * 3600000).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
const dday = (n: number) => (n < 0 ? `${-n}일 지남` : n === 0 ? '오늘' : `D-${n}`);
const cut = (s: string, n = 30) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** 오늘 할 일: 급한 순(지난 마감 → 오늘 → 3일 안 → 답장 → 단계 확인 → 오늘 올릴 원고). 화면은 앞 3개를 크게 보여 준다 */
/** env를 주면 오늘 구글·네이버 일정(읽기만)도 한 줄로 넣는다 */
export async function buildBrief(db: D1Database, user: UserName, now = Date.now(), env?: HubEnv): Promise<Brief> {
  const today = kstToday(now);
  const items: BriefItem[] = [];
  const camps = (await db.prepare("SELECT id, brand, title, status, deadline, apply_by, amount, suggest, COALESCE(posted_on, date((updated_at + 32400000) / 1000, 'unixepoch')) AS posted_on FROM minilog_campaigns WHERE user = ? AND status NOT IN ('paid', 'cancelled') LIMIT 500")
    .bind(user).all<{ id: string; brand: string; title: string; status: string; deadline: string | null; apply_by: string | null; amount: number; suggest: string | null; posted_on: string | null }>()).results;
  for (const c of camps) {
    const name = cut(c.brand || c.title || '협찬', 20);
    if (c.deadline && ['proposed', 'in_progress'].includes(c.status)) {
      const n = daysBetween(today, c.deadline);
      if (n <= 3) items.push({ kind: 'deadline', title: `${name} 게시 마감`, sub: dday(n), target: 'campaigns', rank: n < 0 ? 0 : 10 + n });
    }
    if (c.apply_by && c.status === 'interested') {
      const n = daysBetween(today, c.apply_by);
      if (n >= 0 && n <= 3) items.push({ kind: 'apply', title: `${name} 체험단 신청`, sub: `신청 마감 ${dday(n)}`, target: 'campaigns', rank: 12 + n });
    }
    // 게시하고 14일이 지나도 정산이 안 됐으면 입금 확인(게시일을 모르는 예전 기록은 마지막으로 고친 날 기준)
    if (c.status === 'posted' && c.posted_on) {
      const n = daysBetween(c.posted_on, today);
      if (n >= PAYMENT_DAYS) items.push({ kind: 'payment', title: `${name} 입금 확인`, sub: `게시 ${n}일 지남` /* 알림에 금액은 싣지 않는다 */, target: 'campaigns', rank: 25 });
    }
    if (c.suggest) {
      let reason = '';
      try { reason = String(JSON.parse(c.suggest).reason ?? ''); } catch { reason = ''; }
      items.push({ kind: 'suggest', title: `${name} 단계 확인`, sub: cut(reason || '메일을 보고 단계 이동을 제안했어요', 40), target: 'campaigns', rank: 40 });
    }
  }
  const mails = (await db.prepare("SELECT brand, from_name, from_addr, reply_options FROM minilog_mails WHERE user = ? AND needs_reply = 1 AND kind NOT IN ('other', 'outgoing') AND status IN ('new', 'drafted') ORDER BY received_at DESC LIMIT 20")
    .bind(user).all<{ brand: string; from_name: string; from_addr: string; reply_options: string | null }>()).results;
  for (const [i, m] of mails.entries()) {
    if (i >= 2) break; // 답장은 앞 두 곳만 따로, 나머지는 숫자로
    items.push({ kind: 'reply', title: `${cut(m.brand || m.from_name || m.from_addr, 20)} 답장 보내기`, sub: m.reply_options ? '답장 안 준비됨' : '답장 초안 쓰기', target: 'mail', rank: 30 + i });
  }
  const posts = (await db.prepare("SELECT title FROM minilog_drafts WHERE user = ? AND planned_on = ? AND status != 'published' LIMIT 5").bind(user, today).all<{ title: string }>()).results;
  for (const p of posts) items.push({ kind: 'post', title: `'${cut(p.title || '제목 없는 원고', 24)}' 올리기`, sub: '오늘 게시 예정', target: 'drafts', rank: 20 });
  // 게시 직후 적어 둔 '고칠 것'은 24시간이 지나면 한 번에 고치도록 알린다
  const fixes = (await db.prepare("SELECT title FROM minilog_drafts WHERE user = ? AND status = 'published' AND fix_note IS NOT NULL AND fix_note != '' AND published_at <= ? LIMIT 5").bind(user, now - DAY).all<{ title: string }>()).results;
  for (const f of fixes) items.push({ kind: 'fix', title: `'${cut(f.title || '제목 없는 원고', 24)}' 한 번에 고치기`, sub: '게시 뒤 적어 둔 고칠 것', target: 'drafts', rank: 22 });
  // 올린 뒤 챙기기(시안 ③A): 게시 3시간 안 원고는 답글·스토리·링크 정리를 한 줄로 알린다(앱이 대신 보내지 않음)
  const afters = (await db.prepare("SELECT title FROM minilog_drafts WHERE user = ? AND status = 'published' AND published_at >= ? LIMIT 3").bind(user, now - AFTER_MS).all<{ title: string }>()).results;
  for (const a of afters) items.push({ kind: 'after', title: `'${cut(a.title || '제목 없는 원고', 24)}' 올린 뒤 챙기기`, sub: '답글·스토리·링크 정리', target: 'drafts', rank: 8 });
  const events = env ? await todayExternal(env, db, user, today).catch(() => []) : [];
  if (events.length) {
    const first = events.slice(0, 2).map(e => `${e.start ?? '종일'} ${cut(e.title, 14)}`).join(' · ');
    items.push({ kind: 'event', title: `오늘 일정 ${events.length}개`, sub: cut(`${first}${events.length > 2 ? ` 외 ${events.length - 2}개` : ''}`, 40), target: 'calendar', rank: 15 });
  }
  // 새 공고(시안 체험단 3A): 공개 목록 캐시에서 어제 이후 처음 본 공고 중 내 지역·분야에 맞고, 제외 품목이 아니고, 아직 안 담은 것
  // 자동 담기(시안 2): 오늘 아침 예약 작업이 '관심'에 담은 공고 수를 먼저 알린다
  const picked = await autoPickedToday(db, user, now);
  if (picked) items.push({ kind: 'feed', title: `공고 ${picked}개를 관심에 담아 뒀어요`, sub: '내 지역·분야에 맞는 새 공고 · 신청은 사이트에서', target: 'campaigns', rank: 30 });
  const fresh = await newFeedFor(db, user, now);
  if (fresh.length) items.push({ kind: 'feed', title: `내 조건 새 공고 ${fresh.length}개`, sub: cut(fresh.slice(0, 2).map(i => i.brand).join(' · ') + (fresh.length > 2 ? ` 외 ${fresh.length - 2}개` : ''), 40), target: 'campaigns', rank: 50 });
  items.sort((a, b) => a.rank - b.rank);

  const week = await db.prepare("SELECT COUNT(*) AS n FROM minilog_drafts WHERE user = ? AND status = 'published' AND published_at >= ?").bind(user, now - 7 * DAY).first<{ n: number }>();
  const receivable = camps.filter(c => ['in_progress', 'posted'].includes(c.status)).reduce((s, c) => s + (c.amount || 0), 0);
  const thumbs = (await db.prepare("SELECT COUNT(*) AS n FROM minilog_drafts WHERE user = ? AND status != 'published' AND thumb_auto IS NOT NULL AND json_extract(thumb_auto, '$.at') >= ?").bind(user, now - DAY).first<{ n: number }>().catch(() => null))?.n ?? 0;
  const sorted = await db.prepare("SELECT SUM(CASE WHEN kind NOT IN ('unknown', 'outgoing') THEN 1 ELSE 0 END) AS mails, SUM(CASE WHEN status = 'drafted' THEN 1 ELSE 0 END) AS replies FROM minilog_mails WHERE user = ? AND received_at >= ?").bind(user, now - DAY).first<{ mails: number | null; replies: number | null }>().catch(() => null);
  const auto: AutoDone = { campaigns: picked, thumbs, mails: sorted?.mails ?? 0, replies: sorted?.replies ?? 0 };
  return { today, auto, items: items.slice(0, 10), counts: { posted_week: week?.n ?? 0, receivable, waiting: mails.length, suggest: camps.filter(c => c.suggest).length, events: events.length } };
}

/** 어제 이후 처음 본 공개 공고 중 내 조건(계정에 저장한 지역·분야)에 맞는 것. 캐시만 읽는다(여기서 사이트를 열지 않음) */
export async function newFeedFor(db: D1Database, user: UserName, now = Date.now()): Promise<FeedItem[]> {
  const pref = await db.prepare('SELECT campaign_excludes, campaign_finder FROM minilog_prefs WHERE user = ?').bind(user).first<{ campaign_excludes: string | null; campaign_finder: string | null }>().catch(() => null);
  let finder: { region?: unknown; topic?: unknown } = {}, ex = readExcludes(null);
  try { finder = JSON.parse(pref?.campaign_finder ?? '{}') ?? {}; } catch { /* 없음 */ }
  try { ex = readExcludes(JSON.parse(pref?.campaign_excludes ?? 'null')); } catch { /* 없음 */ }
  const region = typeof finder.region === 'string' ? finder.region : '', topic = typeof finder.topic === 'string' ? finder.topic : '';
  if (!region && !topic) return []; // 조건을 정하지 않았으면 알리지 않는다(아무 공고나 알리지 않게)
  const rows = (await db.prepare('SELECT items FROM minilog_feed').all<{ items: string }>().catch(() => ({ results: [] as { items: string }[] }))).results;
  const all: FeedItem[] = rows.flatMap(r => { try { return JSON.parse(r.items) as FeedItem[]; } catch { return []; } });
  const saved = new Set((await db.prepare("SELECT source_url FROM minilog_campaigns WHERE user = ? AND source_url != ''").bind(user).all<{ source_url: string }>()).results.map(r => r.source_url));
  return matchFeed(all, region, topic).filter(i => (i.seen_at ?? 0) >= now - DAY && !saved.has(i.url) && !excludedBy(`${i.title} ${i.brand} ${i.provided} ${i.tags.join(' ')}`, ex) && (i.days_left === null || i.days_left >= 0));
}

/** 오늘(한국 날짜) 자동으로 담은 공고 수 */
export async function autoPickedToday(db: D1Database, user: UserName, now = Date.now()): Promise<number> {
  return (await db.prepare('SELECT COUNT(*) AS n FROM minilog_auto_seen WHERE user = ? AND added_on = ?').bind(user, kstToday(now)).first<{ n: number }>().catch(() => null))?.n ?? 0;
}

/** 체험단 자동 담기(아침 예약 작업): 내 조건에 맞는 새 공고를 하루 정해 둔 개수까지 '관심'에 담는다.
 *  마감까지 2일 넘게 남은 것만, 한 번 담은 주소는 사람이 빼도 다시 담지 않는다(같은 날 두 번 불러도 개수를 넘지 않음). 신청은 하지 않는다 */
export async function autoPick(db: D1Database, user: UserName, now = Date.now()): Promise<number> {
  const pref = await db.prepare('SELECT campaign_auto FROM minilog_prefs WHERE user = ?').bind(user).first<{ campaign_auto: string | null }>().catch(() => null);
  let cfg = readAutoPick(null);
  try { cfg = readAutoPick(JSON.parse(pref?.campaign_auto ?? 'null')); } catch { /* 기본값 */ }
  if (!cfg.on) return 0;
  const today = kstToday(now);
  const room = cfg.per_day - await autoPickedToday(db, user, now);
  if (room <= 0) return 0;
  const seen = new Set((await db.prepare('SELECT url FROM minilog_auto_seen WHERE user = ?').bind(user).all<{ url: string }>()).results.map(r => r.url));
  const picks = (await newFeedFor(db, user, now)).filter(i => !seen.has(i.url) && (i.days_left === null || i.days_left > 2)).slice(0, room);
  let added = 0;
  for (const it of picks) {
    // 같은 주소를 먼저 기록해 두 번 담기지 않게 한다(동시에 두 번 불려도 하나만 통과)
    const claim = await db.prepare('INSERT OR IGNORE INTO minilog_auto_seen (user, url, added_on) VALUES (?, ?, ?)').bind(user, it.url, today).run();
    if (!(claim as { meta?: { changes?: number } }).meta?.changes) continue;
    const c = await createCampaign(db, user, {
      brand: it.brand.slice(0, 60) || '체험단', title: it.title.slice(0, 100), provided: it.provided.slice(0, 200), status: 'interested', source_url: it.url,
      apply_by: it.days_left !== null ? kstToday(now + it.days_left * DAY) : null,
      memo: `${it.from ?? '디너의여왕'} 공고 · 자동으로 담음${it.region ? ` · ${it.region}` : ''}${it.tags.length ? ` · ${it.tags.join('·')}` : ''}`.slice(0, 500),
    });
    if (typeof c === 'string') continue;
    await db.prepare('UPDATE minilog_campaigns SET auto = 1 WHERE user = ? AND id = ?').bind(user, c.id).run();
    added++;
  }
  return added;
}

/* ───────── 웹 푸시(빈 알림 + VAPID) ───────── */
// 푸시 서비스 주소는 브라우저 회사 것만 받는다(서버가 이 주소로 요청을 보내므로 아무 주소나 받지 않는다)
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/, /^android\.googleapis\.com$/];

export function cleanSubscription(v: unknown, env: HubEnv): { endpoint: string; p256dh: string; auth: string } | null {
  const s = (v ?? {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof s.endpoint !== 'string' || s.endpoint.length > 1000) return null;
  let url: URL;
  try { url = new URL(s.endpoint); } catch { return null; }
  const testOrigin = typeof env.PUSH_TEST_ORIGIN === 'string' ? env.PUSH_TEST_ORIGIN : '';
  const ok = (url.protocol === 'https:' && !url.port && PUSH_HOSTS.some(h => h.test(url.hostname))) || (!!testOrigin && url.origin === testOrigin);
  const b64 = /^[A-Za-z0-9_-]+={0,2}$/;
  const p256dh = s.keys?.p256dh, auth = s.keys?.auth;
  if (!ok || typeof p256dh !== 'string' || typeof auth !== 'string' || !b64.test(p256dh) || !b64.test(auth) || p256dh.length > 200 || auth.length > 100) return null;
  return { endpoint: url.href, p256dh, auth };
}

const b64url = (bytes: Uint8Array) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));

/** 아침 알림 키: Cloudflare 비밀값 VAPID_*가 있으면 그것, 없으면 앱이 처음 한 번 만들어 비밀 키만 CRED_KEY로 암호화해 D1에 둔다.
 *  그래서 관리자는 CRED_KEY 하나만 넣으면 되고, 사용자는 설정에서 켜기/끄기만 한다. CRED_KEY도 없으면 null */
export async function vapidKeysFor(env: HubEnv, db: D1Database): Promise<{ pub: string; priv: string } | null> {
  const fixed = vapidKeys(env);
  if (fixed) return fixed;
  if (!(await credReady(env))) return null;
  const row = await db.prepare("SELECT pub, secret FROM minilog_keys WHERE name = 'vapid'").first<{ pub: string; secret: string }>();
  if (row) {
    const priv = await unsealWith(env, 'app:vapid', row.secret);
    if (priv) return { pub: row.pub, priv };
    // 암호화 키가 바뀌어 예전 알림 키를 못 풀면 새로 만든다(예전 구독은 더 안 오니 화면에서 알림을 다시 켜면 된다)
    await db.prepare("DELETE FROM minilog_keys WHERE name = 'vapid' AND secret = ?").bind(row.secret).run();
  }
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  const pub = b64url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey) as ArrayBuffer));
  const priv = (await crypto.subtle.exportKey('jwk', pair.privateKey) as JsonWebKey).d ?? '';
  const secret = await sealWith(env, 'app:vapid', priv);
  if (!secret || !priv) return null;
  // 두 요청이 동시에 만들면 먼저 넣은 것만 남기고 그것을 다시 읽는다
  await db.prepare("INSERT OR IGNORE INTO minilog_keys (name, pub, secret, created_at) VALUES ('vapid', ?, ?, ?)").bind(pub, secret, Date.now()).run();
  const saved = await db.prepare("SELECT pub, secret FROM minilog_keys WHERE name = 'vapid'").first<{ pub: string; secret: string }>();
  const p2 = saved ? await unsealWith(env, 'app:vapid', saved.secret) : null;
  return saved && p2 ? { pub: saved.pub, priv: p2 } : null;
}

export function vapidKeys(env: HubEnv): { pub: string; priv: string } | null {
  const pub = typeof env.VAPID_PUBLIC_KEY === 'string' ? env.VAPID_PUBLIC_KEY.trim() : '';
  const priv = typeof env.VAPID_PRIVATE_KEY === 'string' ? env.VAPID_PRIVATE_KEY.trim() : '';
  try { if (fromB64url(pub).length !== 65 || fromB64url(priv).length !== 32) return null; } catch { return null; }
  return { pub, priv };
}

/** VAPID 서명(JWT ES256). 푸시 서비스가 '우리 서버가 보낸 것'인지 확인하는 데 쓴다 */
async function vapidAuth(endpoint: string, keys: { pub: string; priv: string }) {
  const p = fromB64url(keys.pub);
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: keys.priv, x: b64url(p.slice(1, 33)), y: b64url(p.slice(33, 65)), ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = new TextEncoder();
  const head = b64url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64url(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://mini-log.pages.dev' })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${body}`)));
  return `vapid t=${head}.${body}.${b64url(sig)}, k=${keys.pub}`;
}

/** 빈 푸시 한 번. 410·404면 그 구독은 끝난 것(지운다) */
export async function sendPush(endpoint: string, keys: { pub: string; priv: string }): Promise<'ok' | 'gone' | 'fail'> {
  try {
    const res = await fetch(endpoint, { method: 'POST', headers: { authorization: await vapidAuth(endpoint, keys), ttl: '3600', urgency: 'normal', 'content-length': '0' }, redirect: 'manual', signal: AbortSignal.timeout(10000) });
    await res.body?.cancel().catch(() => {});
    return res.status === 404 || res.status === 410 ? 'gone' : res.ok ? 'ok' : 'fail';
  } catch { return 'fail'; }
}

/** 아침 알림 보내기(예약 작업): 할 일이 있는 사람에게만, 하루 한 번(같은 날 다시 불러도 겹치지 않음) */
export async function morningPush(db: D1Database, env: HubEnv, users: readonly UserName[], now = Date.now()) {
  const keys = await vapidKeysFor(env, db);
  if (!keys) return { skipped: 'no_keys' as const };
  const today = kstToday(now);
  await feedItems(db, env, now).catch(() => null); // 아침에 공개 공고 목록을 한 번 새로 읽어 둔다(6시간 캐시)
  const result: Record<string, { sent: number; gone: number; failed: number; items: number; picked: number }> = {};
  for (const user of users) {
    // 알림을 켜지 않은 사람도 자동 담기는 한다(첫 화면 '자동으로 해 둔 일'에서 확인)
    const picked = await autoPick(db, user, now).catch(e => { console.error(`auto pick ${user}: ${String(e).slice(0, 200)}`); return 0; });
    const subs = (await db.prepare('SELECT endpoint FROM minilog_push WHERE user = ? AND (last_sent_on IS NULL OR last_sent_on != ?) LIMIT 10').bind(user, today).all<{ endpoint: string }>()).results;
    const r = { sent: 0, gone: 0, failed: 0, items: 0, picked };
    result[user] = r;
    if (!subs.length) continue;
    r.items = (await buildBrief(db, user, now, env)).items.length;
    if (!r.items) continue; // 할 일이 없으면 깨우지 않는다
    for (const s of subs) {
      const got = await sendPush(s.endpoint, keys);
      if (got === 'gone') { r.gone++; await db.prepare('DELETE FROM minilog_push WHERE user = ? AND endpoint = ?').bind(user, s.endpoint).run(); }
      else if (got === 'ok') { r.sent++; await db.prepare('UPDATE minilog_push SET last_sent_on = ? WHERE user = ? AND endpoint = ?').bind(today, user, s.endpoint).run(); }
      else r.failed++;
    }
  }
  return { result };
}
