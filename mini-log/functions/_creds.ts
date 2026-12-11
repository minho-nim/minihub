// 화면에서 직접 연결한 메일·캘린더 계정(네이버·Gmail 앱 비밀번호).
// 비밀번호는 Cloudflare 비밀값 CRED_KEY(32바이트를 base64로)로 AES-GCM 암호화해 minilog_creds에 둔다.
// 사람·계정 이름을 추가 인증 자료(AAD)로 묶어, 다른 사람 줄로 옮겨 붙이면 풀리지 않는다. 비밀번호는 화면·API·로그로 다시 내보내지 않는다.
// 화면에서 넣은 계정이 Cloudflare 비밀값(NAVER_MAIL_C 등)보다 먼저 쓰이고, 연결을 끊으면 비밀값으로 돌아간다(소유자 결정 2026-11-28).
import type { D1Database, HubEnv } from '../../shared/server/d1';
import type { UserName } from '../../shared/server/auth';
import type { Provider } from './_mailbox';

const te = new TextEncoder(), td = new TextDecoder();
const toB64 = (u: Uint8Array) => { let s = ''; for (const b of u) s += String.fromCharCode(b); return btoa(s); };
const fromB64 = (s: string) => { try { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); } catch { return null; } };

// 암호화 키: CRED_KEY가 있으면 그것. 없으면 이미 운영에 있는 서버 비밀값(MAIL_CRON_TOKEN → USER_CODE_HASHES)에서 HKDF로 뽑는다(소유자 결정 2026-11-28:
// '미노피아처럼 Cloudflare에 따로 넣지 않아도 바로 켜지게'). 그 비밀값을 바꾸면 저장된 연결·알림 키를 다시 만들어야 한다.
// CRED_KEY를 나중에 넣으면 예전 키로 잠근 것도 풀리고, 메일 예약 작업이 CRED_KEY로 다시 잠가 둔다(rekeySealed, 2026-12-11 보안 리뷰).
/** 전용 키 CRED_KEY(32바이트 base64). 없으면 null */
async function primaryKey(env: HubEnv): Promise<CryptoKey | null> {
  const raw = typeof env.CRED_KEY === 'string' ? fromB64(env.CRED_KEY.trim()) : null;
  return raw && raw.length === 32 ? crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']) : null;
}
/** 예전 키: CRED_KEY가 없을 때 쓰던 것. MAIL_CRON_TOKEN, 그것도 없으면 로그인에 쓰는 USER_CODE_HASHES(운영에 늘 있음)에서 HKDF로 뽑는다
 *  (소유자 결정 2026-11-28·29: '미노피아처럼 Cloudflare에 따로 넣지 않아도 바로 켜지게'). 시드가 바뀌면 이 키로 잠근 것은 다시 해야 한다. */
async function legacyKeys(env: HubEnv): Promise<CryptoKey[]> {
  const pick = (v: unknown) => (typeof v === 'string' && v.trim().length >= 16 ? v.trim() : '');
  // MAIL_CRON_TOKEN을 나중에 넣으면 시드가 바뀌므로, 그 전에 USER_CODE_HASHES로 잠근 것도 풀 수 있게 둘 다 만든다(2026-12-11)
  const seeds = [...new Set([pick(env.MAIL_CRON_TOKEN), pick(env.USER_CODE_HASHES)].filter(Boolean))];
  return Promise.all(seeds.map(async seed => {
    const base = await crypto.subtle.importKey('raw', te.encode(seed), 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: te.encode('minilog-cred-v1'), info: te.encode('creds+vapid') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }));
}
/** 새로 잠글 때 쓰는 키: CRED_KEY가 있으면 그것, 없으면 예전 키 */
async function key(env: HubEnv): Promise<CryptoKey | null> {
  return (await primaryKey(env)) ?? (await legacyKeys(env))[0] ?? null;
}
/** 화면에서 연결을 저장할 수 있는지(CRED_KEY가 있는지) */
export const credReady = async (env: HubEnv) => !!(await key(env));

export const seal = (env: HubEnv, user: UserName, provider: Provider, text: string) => sealWith(env, `${user}:${provider}`, text);
export const unseal = (env: HubEnv, user: UserName, provider: Provider, sealed: string) => unsealWith(env, `${user}:${provider}`, sealed);
/** aad: 이 암호문이 어디 것인지(다른 자리로 옮기면 풀리지 않게) */
export async function sealWith(env: HubEnv, aad: string, text: string): Promise<string | null> {
  const k = await key(env); if (!k) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad) }, k, te.encode(text)));
  return `v1.${toB64(iv)}.${toB64(ct)}`;
}
async function open(k: CryptoKey, aad: string, sealed: string): Promise<string | null> {
  const [v, ivs, cts] = sealed.split('.');
  const iv = fromB64(ivs ?? ''), ct = fromB64(cts ?? '');
  if (v !== 'v1' || !iv || !ct) return null;
  try { return td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad) }, k, ct)); } catch { return null; }
}
/** 지금 키로 풀고, 못 풀면 예전 키들로도 풀어 본다(CRED_KEY·MAIL_CRON_TOKEN을 나중에 넣어도 연결이 끊기지 않게, 2026-12-11) */
export async function unsealWith(env: HubEnv, aad: string, sealed: string): Promise<string | null> {
  const primary = await primaryKey(env);
  for (const k of [...(primary ? [primary] : []), ...(await legacyKeys(env))]) {
    const got = await open(k, aad, sealed);
    if (got !== null) return got;
  }
  return null;
}

/** CRED_KEY를 넣은 뒤 예전 키로 잠근 값(화면 연결·쿠팡·검색광고·네이버 API 키·알림 키)을 CRED_KEY로 다시 잠근다.
 *  메일 예약 작업이 15분마다 부른다. 이미 새 키인 것·못 푸는 것은 그대로 두고, 그사이 바뀐 줄은 덮지 않는다. 다시 잠근 개수를 돌려준다. */
export async function rekeySealed(env: HubEnv, db: D1Database): Promise<number> {
  const k = await primaryKey(env), olds = await legacyKeys(env);
  if (!k || !olds.length) return 0;
  const creds = (await db.prepare('SELECT user, provider, secret FROM minilog_creds').all<{ user: string; provider: string; secret: string }>()).results;
  const keys = (await db.prepare("SELECT name, secret FROM minilog_keys WHERE name = 'vapid'").all<{ name: string; secret: string }>()).results;
  const jobs = [
    ...creds.map(r => ({ aad: `${r.user}:${r.provider}`, secret: r.secret, sql: 'UPDATE minilog_creds SET secret = ? WHERE user = ? AND provider = ? AND secret = ?', where: [r.user, r.provider] })),
    ...keys.map(r => ({ aad: `app:${r.name}`, secret: r.secret, sql: 'UPDATE minilog_keys SET secret = ? WHERE name = ? AND secret = ?', where: [r.name] })),
  ];
  let moved = 0;
  for (const j of jobs) {
    if ((await open(k, j.aad, j.secret)) !== null) continue;
    let plain: string | null = null;
    for (const old of olds) if (plain === null) plain = await open(old, j.aad, j.secret);
    if (plain === null) continue;
    const next = await sealWith(env, j.aad, plain);
    if (!next) continue;
    await db.prepare(j.sql).bind(next, ...j.where, j.secret).run();
    moved++;
  }
  return moved;
}

/** 화면에서 연결한 계정(풀리는 것만) */
export async function savedCreds(env: HubEnv, db: D1Database, user: UserName): Promise<Partial<Record<Provider, { login: string; password: string }>>> {
  const rows = (await db.prepare("SELECT provider, login, secret FROM minilog_creds WHERE user = ? AND provider IN ('naver', 'gmail')").bind(user).all<{ provider: Provider; login: string; secret: string }>()).results;
  const out: Partial<Record<Provider, { login: string; password: string }>> = {};
  for (const r of rows) { const password = await unseal(env, user, r.provider, r.secret); if (password) out[r.provider] = { login: r.login, password }; }
  return out;
}

/** 이 요청에서 쓸 env: 화면에서 연결한 계정을 비밀값 자리에 얹는다(네이버는 메일·캘린더 둘 다) */
export async function withSaved(env: HubEnv, db: D1Database, user: UserName): Promise<HubEnv> {
  const s = await savedCreds(env, db, user);
  if (!s.naver && !s.gmail) return env;
  const next: HubEnv = { ...env };
  if (s.naver) { next[`NAVER_MAIL_${user}`] = `${s.naver.login}:${s.naver.password}`; next[`NAVER_CAL_${user}`] = `${s.naver.login}:${s.naver.password}`; }
  if (s.gmail) next[`GMAIL_MAIL_${user}`] = `${s.gmail.login}:${s.gmail.password}`;
  return next;
}

export async function saveCred(env: HubEnv, db: D1Database, user: UserName, provider: Provider, login: string, password: string) {
  const secret = await seal(env, user, provider, password);
  if (!secret) return false;
  await db.prepare('INSERT INTO minilog_creds (user, provider, login, secret, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user, provider) DO UPDATE SET login = excluded.login, secret = excluded.secret, updated_at = excluded.updated_at')
    .bind(user, provider, login, secret, Date.now()).run();
  return true;
}
export const deleteCred = (db: D1Database, user: UserName, provider: Provider) => db.prepare('DELETE FROM minilog_creds WHERE user = ? AND provider = ?').bind(user, provider).run();

/** 주소 검사: 네이버는 아이디만 적어도 @naver.com을 붙인다. Gmail 앱 비밀번호의 빈칸은 지운다 */
export function readLogin(provider: Provider, login: unknown, password: unknown): { login: string; password: string } | string {
  let l = typeof login === 'string' ? login.trim().toLowerCase() : '';
  if (provider === 'naver' && /^[a-z0-9._-]{3,40}$/.test(l)) l += '@naver.com';
  const okLogin = provider === 'naver' ? /^[a-z0-9._-]{3,40}@naver\.com$/.test(l) : /^[^\s@:]{1,64}@[a-z0-9.-]+\.[a-z]{2,}$/.test(l) && l.length <= 120;
  if (!okLogin) return provider === 'naver' ? '네이버 아이디를 확인해 주세요(예: tomong 또는 tomong@naver.com).' : 'Gmail 주소를 확인해 주세요(예: tomong@gmail.com).';
  const pw = typeof password === 'string' ? (provider === 'gmail' ? password.replace(/\s+/g, '') : password.trim()) : '';
  if (pw.length < 4 || pw.length > 64 || /[\r\n:]/.test(pw)) return '앱 비밀번호를 확인해 주세요. 로그인 비밀번호가 아니라 따로 만든 앱 비밀번호예요.';
  return { login: l, password: pw };
}
