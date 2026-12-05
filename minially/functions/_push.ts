// 녹음 알림 웹 푸시(미니로그 아침 알림과 같은 방식: 빈 푸시 + VAPID 서명).
// 푸시에는 내용을 싣지 않는다. 서비스 워커가 깨어나 /api/record-due 에 자기 구독 주소를 보내 방금 보낸 알림 내용을 읽는다.
// VAPID 키: Cloudflare 비밀값 VAPID_PUBLIC_KEY·VAPID_PRIVATE_KEY가 있으면 그것, 없으면 처음 한 번 만들어
// 비밀 키만 RECORD_CRON_TOKEN에서 뽑은 키로 암호화해 D1에 둔다(관리자는 RECORD_CRON_TOKEN 하나만 넣으면 됨).
import type { D1Database, Env } from './_lib';

export interface PushEnv extends Env { RECORD_CRON_TOKEN?: string; VAPID_PUBLIC_KEY?: string; VAPID_PRIVATE_KEY?: string; PUSH_TEST_ORIGIN?: string }

// 푸시 서비스 주소는 브라우저 회사 것만 받는다(서버가 이 주소로 요청을 보내므로 아무 주소나 받지 않는다)
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/, /^android\.googleapis\.com$/];

export function cleanSubscription(v: unknown, env: PushEnv): { endpoint: string; p256dh: string; auth: string } | null {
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

export const cronToken = (env: PushEnv) => typeof env.RECORD_CRON_TOKEN === 'string' && env.RECORD_CRON_TOKEN.trim().length >= 16 ? env.RECORD_CRON_TOKEN.trim() : '';

/** 예약 실행 토큰 확인(길이가 같을 때만 글자를 다 비교) */
export function cronAllowed(request: Request, env: PushEnv) {
  const want = cronToken(env);
  const got = (request.headers.get('x-cron-token') ?? (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')).trim();
  if (!want || got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

let pushSchemaReady = false;
export async function ensurePushSchema(db: D1Database) {
  if (pushSchemaReady) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS record_push (endpoint TEXT PRIMARY KEY, space TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at INTEGER NOT NULL)'),
    db.prepare('CREATE INDEX IF NOT EXISTS record_push_space ON record_push (space)'),
    // 보낸 녹음 알림(같은 일정·시각은 한 번만). 서비스 워커가 이 줄을 읽어 알림 글을 만든다
    db.prepare('CREATE TABLE IF NOT EXISTS record_sent (space TEXT NOT NULL, schedule_id TEXT NOT NULL, at INTEGER NOT NULL, title TEXT NOT NULL, place TEXT NOT NULL, lat REAL, lng REAL, sent_at INTEGER NOT NULL, PRIMARY KEY (space, schedule_id, at))'),
    db.prepare('CREATE TABLE IF NOT EXISTS record_keys (name TEXT PRIMARY KEY, pub TEXT NOT NULL, secret TEXT NOT NULL, created_at INTEGER NOT NULL)'),
    // 예약 실행이 마지막으로 들어온 시각(앱을 닫았을 때 알림이 안 오면 이게 멈춘 것). 시각만, 내용 없음
    db.prepare('CREATE TABLE IF NOT EXISTS record_meta (name TEXT PRIMARY KEY, at INTEGER NOT NULL)'),
  ]);
  pushSchemaReady = true;
}

export const b64url = (bytes: Uint8Array) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));

async function sealKey(env: PushEnv) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(cronToken(env)), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new TextEncoder().encode('minially-record-v1'), info: new TextEncoder().encode('vapid') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(env: PushEnv, text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await sealKey(env), new TextEncoder().encode(text)));
  return `${b64url(iv)}.${b64url(ct)}`;
}
async function unseal(env: PushEnv, sealed: string) {
  try {
    const [iv, ct] = sealed.split('.');
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64url(iv) }, await sealKey(env), fromB64url(ct)));
  } catch { return null; }
}

function fixedKeys(env: PushEnv) {
  const pub = (env.VAPID_PUBLIC_KEY ?? '').trim(), priv = (env.VAPID_PRIVATE_KEY ?? '').trim();
  try { if (fromB64url(pub).length !== 65 || fromB64url(priv).length !== 32) return null; } catch { return null; }
  return { pub, priv };
}

/** 알림 키. RECORD_CRON_TOKEN도 VAPID_*도 없으면 null(알림을 켤 수 없음) */
export async function vapidKeys(env: PushEnv, db: D1Database): Promise<{ pub: string; priv: string } | null> {
  const fixed = fixedKeys(env);
  if (fixed) return fixed;
  if (!cronToken(env)) return null;
  await ensurePushSchema(db);
  const row = await db.prepare("SELECT pub, secret FROM record_keys WHERE name = 'vapid'").first<{ pub: string; secret: string }>();
  if (row) {
    const priv = await unseal(env, row.secret);
    if (priv) return { pub: row.pub, priv };
    // 토큰이 바뀌어 예전 키를 못 풀면 새로 만든다(예전 구독은 더 안 오니 설정에서 알림을 다시 켜면 된다)
    await db.batch([db.prepare("DELETE FROM record_keys WHERE name = 'vapid' AND secret = ?").bind(row.secret), db.prepare('DELETE FROM record_push')]);
  }
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  const pub = b64url(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey) as ArrayBuffer));
  const priv = (await crypto.subtle.exportKey('jwk', pair.privateKey) as JsonWebKey).d ?? '';
  if (!priv) return null;
  // 두 요청이 동시에 만들면 먼저 넣은 것만 남기고 그것을 다시 읽는다
  await db.prepare("INSERT OR IGNORE INTO record_keys (name, pub, secret, created_at) VALUES ('vapid', ?, ?, ?)").bind(pub, await seal(env, priv), Date.now()).run();
  const saved = await db.prepare("SELECT pub, secret FROM record_keys WHERE name = 'vapid'").first<{ pub: string; secret: string }>();
  const p2 = saved ? await unseal(env, saved.secret) : null;
  return saved && p2 ? { pub: saved.pub, priv: p2 } : null;
}

/** VAPID 서명(JWT ES256). 푸시 서비스가 '우리 서버가 보낸 것'인지 확인하는 데 쓴다 */
async function vapidAuth(endpoint: string, keys: { pub: string; priv: string }, origin: string) {
  const p = fromB64url(keys.pub);
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: keys.priv, x: b64url(p.slice(1, 33)), y: b64url(p.slice(33, 65)), ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = new TextEncoder();
  const head = b64url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64url(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: origin.startsWith('https://') ? origin : 'https://minially.pages.dev' })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${body}`)));
  return `vapid t=${head}.${body}.${b64url(sig)}, k=${keys.pub}`;
}

/** 빈 푸시 한 번(급함·10분 안에 못 받으면 버림). 410·404면 그 구독은 끝난 것 */
export async function sendPush(endpoint: string, keys: { pub: string; priv: string }, origin: string): Promise<'ok' | 'gone' | 'fail'> {
  try {
    const res = await fetch(endpoint, { method: 'POST', headers: { authorization: await vapidAuth(endpoint, keys, origin), ttl: '600', urgency: 'high', 'content-length': '0' }, redirect: 'manual', signal: AbortSignal.timeout(10000) });
    await res.body?.cancel().catch(() => {});
    return res.status === 404 || res.status === 410 ? 'gone' : res.ok ? 'ok' : 'fail';
  } catch { return 'fail'; }
}

/** 한 공간의 모든 기기에 보내고, 끝난 구독은 지운다 */
export async function pushSpace(db: D1Database, space: string, keys: { pub: string; priv: string }, origin: string, only?: string) {
  const subs = (await db.prepare('SELECT endpoint FROM record_push WHERE space = ? LIMIT 10').bind(space).all<{ endpoint: string }>()).results.filter(s => !only || s.endpoint === only);
  const r = { sent: 0, gone: 0, failed: 0 };
  for (const s of subs) {
    const got = await sendPush(s.endpoint, keys, origin);
    if (got === 'gone') { r.gone++; await db.prepare('DELETE FROM record_push WHERE space = ? AND endpoint = ?').bind(space, s.endpoint).run(); }
    else if (got === 'ok') r.sent++; else r.failed++;
  }
  return r;
}
