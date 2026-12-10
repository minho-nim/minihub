// K-A 키워드 기회 점수(2026-12-07 소유자 "KABC ㄱ", AuraX 검토에서 고름): 한 달 검색 수 ÷ 한 달 새 블로그 글 수.
// 한 달 검색 수: 계정마다 자기 네이버 검색광고 API 키(무료, searchad.naver.com › 도구 › API 사용 관리)로 키워드 도구(/keywordstool)를 부른다.
// 새 글 수: 이미 있는 네이버 블로그 검색 API를 최신순 100개로 불러, 최근 30일에 올라온 글 수를 센다(100개가 다 30일 안이면 그 기간으로 하루 평균을 어림한다).
// 숫자는 고르는 참고일 뿐이라 화면에 '어림'이라고 쓴다. 같은 키워드는 하루 한 번만 부른다(minilog_kw_cache).
// 키: 화면에서 넣은 값(minilog_creds 'naversearchad', login = "고객ID:액세스라이선스", 비밀 키는 암호화) → 없으면 Cloudflare 비밀값 NAVER_SEARCHAD_C·D("고객ID:액세스라이선스:비밀키").
// 서명: base64(HMAC-SHA256(비밀키, "타임스탬프.GET./keywordstool")), 머리 X-Timestamp·X-API-KEY·X-Customer·X-Signature(네이버 searchad-apidoc).
import type { D1Database, HubEnv } from '../../shared/server/d1';
import type { UserName } from '../../shared/server/auth';
import { sealWith, unsealWith } from './_creds';
import type { NaverKey } from './_naverApi';

const SEARCHAD = 'https://api.searchad.naver.com';
const HUB = 'https://naverapihub.apigw.ntruss.com';
export const KW_LIMITS = { hints: 5, cacheMs: 24 * 3600000, days: 30, display: 100 };

export interface SearchAdKey { customer: string; access: string; secret: string; from: 'saved' | 'secret' }

/** 검색광고 키 세 값 검사(모양만): 고객 ID는 숫자, 나머지는 영문·숫자·기호 일부 */
export function readSearchAdKey(customer: unknown, access: unknown, secret: unknown): { customer: string; access: string; secret: string } | null {
  const c = typeof customer === 'string' ? customer.trim() : '', a = typeof access === 'string' ? access.trim() : '', s = typeof secret === 'string' ? secret.trim() : '';
  return /^\d{3,15}$/.test(c) && /^[A-Za-z0-9+/=_-]{8,200}$/.test(a) && /^[A-Za-z0-9+/=_-]{8,200}$/.test(s) ? { customer: c, access: a, secret: s } : null;
}

export async function searchAdKey(env: HubEnv, db: D1Database, user: UserName): Promise<SearchAdKey | null> {
  const row = await db.prepare("SELECT login, secret FROM minilog_creds WHERE user = ? AND provider = 'naversearchad'").bind(user).first<{ login: string; secret: string }>();
  if (row) {
    const secret = await unsealWith(env, `${user}:naversearchad`, row.secret);
    const i = row.login.indexOf(':');
    if (secret && i > 0) return { customer: row.login.slice(0, i), access: row.login.slice(i + 1), secret, from: 'saved' };
  }
  const raw = env[`NAVER_SEARCHAD_${user}`];
  if (typeof raw !== 'string') return null;
  const [c, a, ...s] = raw.split(':');
  const k = readSearchAdKey(c, a, s.join(':'));
  return k ? { ...k, from: 'secret' } : null;
}

export async function saveSearchAdKey(env: HubEnv, db: D1Database, user: UserName, k: { customer: string; access: string; secret: string }) {
  const sealed = await sealWith(env, `${user}:naversearchad`, k.secret);
  if (!sealed) return false;
  await db.prepare("INSERT INTO minilog_creds (user, provider, login, secret, updated_at) VALUES (?, 'naversearchad', ?, ?, ?) ON CONFLICT(user, provider) DO UPDATE SET login = excluded.login, secret = excluded.secret, updated_at = excluded.updated_at")
    .bind(user, `${k.customer}:${k.access}`, sealed, Date.now()).run();
  await db.prepare('DELETE FROM minilog_kw_cache WHERE user = ?').bind(user).run();
  await db.prepare('DELETE FROM minilog_kw_daily WHERE user = ?').bind(user).run();
  return true;
}

async function sign(secret: string, text: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text)));
  let bin = '';
  for (const b of sig) bin += String.fromCharCode(b);
  return btoa(bin);
}

/** 비교용: 빈칸을 빼고 소문자로(키워드 도구는 '성수브런치'처럼 붙여서 돌려준다) */
export const kwNorm = (s: string) => s.replace(/\s+/g, '').toLowerCase();

/** 키워드 도구 숫자: 10 미만은 '< 10' 글자로 온다 → 5로 본다 */
export function readCount(v: unknown) {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return Math.round(v);
  if (typeof v === 'string' && /^<\s*10$/.test(v.trim())) return 5;
  return 0;
}

export interface RelKeyword { keyword: string; month: number }

/** 키워드 도구: 힌트(5개까지)와 연관 키워드의 한 달 검색 수(PC+모바일). 실패하면 code가 붙은 오류 */
export async function keywordTool(env: HubEnv, key: SearchAdKey, hints: string[], now = Date.now()): Promise<RelKeyword[]> {
  const base = typeof env.NAVER_SEARCHAD_TEST_BASE === 'string' && env.NAVER_SEARCHAD_TEST_BASE ? env.NAVER_SEARCHAD_TEST_BASE : SEARCHAD;
  const words = [...new Set(hints.map(h => h.replace(/[\s,]+/g, '')).filter(Boolean))].slice(0, KW_LIMITS.hints);
  if (!words.length) return [];
  const path = '/keywordstool';
  const ts = String(now);
  let res: Response;
  try {
    res = await fetch(`${base}${path}?hintKeywords=${encodeURIComponent(words.join(','))}&showDetail=1`, {
      headers: { 'X-Timestamp': ts, 'X-API-KEY': key.access, 'X-Customer': key.customer, 'X-Signature': await sign(key.secret, `${ts}.GET.${path}`) },
      signal: AbortSignal.timeout(10000),
    });
  } catch { throw Object.assign(new Error('net'), { code: 'net' }); }
  if (res.status === 401 || res.status === 403) throw Object.assign(new Error('key'), { code: 'searchad_key' });
  if (res.status === 429) throw Object.assign(new Error('limit'), { code: 'limit' });
  if (!res.ok) { console.error(`naver searchad ${res.status}`); throw Object.assign(new Error('fail'), { code: 'net' }); }
  const data = await res.json().catch(() => null) as { keywordList?: { relKeyword?: unknown; monthlyPcQcCnt?: unknown; monthlyMobileQcCnt?: unknown }[] } | null;
  const out: RelKeyword[] = [];
  for (const r of data?.keywordList ?? []) {
    const keyword = typeof r.relKeyword === 'string' ? r.relKeyword.replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 30) : '';
    if (!keyword || out.some(o => o.keyword === keyword)) continue;
    out.push({ keyword, month: readCount(r.monthlyPcQcCnt) + readCount(r.monthlyMobileQcCnt) });
    if (out.length >= 500) break;
  }
  return out;
}

const kstYmd = (ms: number) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10).replace(/-/g, '');
const dayIndex = (ymd: string) => Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(4, 6)) - 1, Number(ymd.slice(6, 8))) / 86400000;

/** 최신순 글 날짜(YYYYMMDD)로 한 달 새 글 수 어림. 100개가 모두 30일 안이면 그 기간의 하루 평균 × 30 */
export function estimateNew(dates: string[], total: number, now = Date.now()) {
  const today = dayIndex(kstYmd(now));
  const ds = dates.filter(d => /^\d{8}$/.test(d)).map(dayIndex);
  if (!ds.length || total === 0) return { month: 0, perDay: 0 };
  const inMonth = ds.filter(d => today - d < KW_LIMITS.days).length;
  // 100개를 다 받았고 더 있는데(total > 100) 모두 30일 안이면, 받은 기간의 하루 평균으로 30일을 어림한다
  if (ds.length >= KW_LIMITS.display && total > ds.length && inMonth === ds.length) {
    const span = Math.max(1, today - Math.min(...ds) + 1);
    const perDay = ds.length / span;
    return { month: Math.round(perDay * KW_LIMITS.days), perDay: Math.round(perDay * 10) / 10 };
  }
  return { month: inMonth, perDay: Math.round((inMonth / KW_LIMITS.days) * 10) / 10 };
}

/** 블로그 검색 최신순 100개 → 한 달 새 글 수 어림 */
export async function newPosts(env: HubEnv, key: NaverKey, q: string, now = Date.now()) {
  const base = typeof env.NAVER_API_TEST_BASE === 'string' && env.NAVER_API_TEST_BASE ? env.NAVER_API_TEST_BASE : HUB;
  const res = await fetch(`${base}/search/v1/blog?query=${encodeURIComponent(q)}&display=${KW_LIMITS.display}&sort=date`, { headers: { 'X-NCP-APIGW-API-KEY-ID': key.id, 'X-NCP-APIGW-API-KEY': key.secret }, signal: AbortSignal.timeout(10000) });
  if (res.status === 401 || res.status === 403) throw Object.assign(new Error('key'), { code: 'key' });
  if (res.status === 429) throw Object.assign(new Error('limit'), { code: 'limit' });
  if (!res.ok) throw Object.assign(new Error(`naver blog ${res.status}`), { code: 'net' });
  const data = await res.json().catch(() => null) as { total?: unknown; items?: { postdate?: unknown }[] } | null;
  const items = (data?.items ?? []).slice(0, KW_LIMITS.display);
  const total = typeof data?.total === 'number' && Number.isFinite(data.total) ? Math.max(0, data.total) : items.length;
  return estimateNew(items.map(i => (typeof i.postdate === 'string' ? i.postdate : '')), total, now);
}

export interface KwScore { month: number; newMonth: number; perDay: number; ratio: number; at: string }

/** 기회 배수: 한 달 검색 ÷ 한 달 새 글(새 글이 없으면 1개로 본다) */
export const opportunity = (month: number, newMonth: number) => (month > 0 ? Math.round((month / Math.max(1, newMonth)) * 10) / 10 : 0);

/** 키워드 여러 개의 점수. 검색광고 키가 없으면 빈 Map. 캐시(하루)에 있으면 다시 부르지 않는다.
 *  한 달 검색 수를 이미 알면(연관 키워드 목록) known으로 넘겨 키워드 도구를 다시 부르지 않는다. */
export async function scoreKeywords(env: HubEnv, db: D1Database, user: UserName, naver: NaverKey, ad: SearchAdKey, keywords: string[], opts: { now?: number; known?: Map<string, number> } = {}): Promise<{ scores: Map<string, KwScore>; error?: string }> {
  const now = opts.now ?? Date.now();
  const at = new Date(now + 9 * 3600000).toISOString().slice(0, 10);
  const scores = new Map<string, KwScore>();
  const list = [...new Set(keywords.filter(Boolean))].slice(0, 12);
  if (!list.length) return { scores };
  const cached = (await db.prepare(`SELECT keyword, data, fetched_at FROM minilog_kw_cache WHERE user = ? AND keyword IN (${list.map(() => '?').join(', ')})`).bind(user, ...list).all<{ keyword: string; data: string; fetched_at: number }>()).results;
  for (const c of cached) if (now - c.fetched_at < KW_LIMITS.cacheMs) { try { scores.set(c.keyword, JSON.parse(c.data) as KwScore); } catch { /* 다시 부른다 */ } }
  const need = list.filter(k => !scores.has(k));
  if (!need.length) return { scores };
  let error: string | undefined;
  const months = new Map<string, number>();
  const unknown = need.filter(k => !opts.known?.has(kwNorm(k)));
  for (const k of need) if (opts.known?.has(kwNorm(k))) months.set(k, opts.known.get(kwNorm(k)) ?? 0);
  for (let i = 0; i < unknown.length; i += KW_LIMITS.hints) {
    const part = unknown.slice(i, i + KW_LIMITS.hints);
    try {
      const rel = await keywordTool(env, ad, part, now);
      const byNorm = new Map(rel.map(r => [kwNorm(r.keyword), r.month]));
      for (const k of part) if (byNorm.has(kwNorm(k))) months.set(k, byNorm.get(kwNorm(k)) ?? 0);
    } catch (e) { error = errorText((e as { code?: string }).code); break; }
  }
  for (const k of need) {
    if (!months.has(k)) continue;
    try {
      const n = await newPosts(env, naver, k, now);
      const s: KwScore = { month: months.get(k) ?? 0, newMonth: n.month, perDay: n.perDay, ratio: opportunity(months.get(k) ?? 0, n.month), at };
      scores.set(k, s);
      await db.prepare('INSERT INTO minilog_kw_cache (user, keyword, data, fetched_at) VALUES (?, ?, ?, ?) ON CONFLICT(user, keyword) DO UPDATE SET data = excluded.data, fetched_at = excluded.fetched_at').bind(user, k, JSON.stringify(s), now).run();
    } catch (e) { error = errorText((e as { code?: string }).code); break; }
  }
  return { scores, error };
}

export function errorText(code?: string) {
  if (code === 'searchad_key') return '네이버 검색광고 키가 맞지 않아요. 설정 › 연결에서 다시 확인해 주세요.';
  if (code === 'key') return '네이버 API 키가 맞지 않거나 블로그 검색 사용 신청이 안 됐어요.';
  if (code === 'limit') return '오늘 네이버를 너무 많이 불렀어요. 숫자는 내일 다시 볼 수 있어요.';
  return '네이버 숫자를 불러오지 못했어요. 잠시 뒤 다시 해 주세요.';
}
