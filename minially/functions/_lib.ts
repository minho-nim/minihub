// Pages Functions 공통 도구(밑줄로 시작하는 파일은 주소로 노출되지 않음).
export interface D1Result<T> { results: T[] }
export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T>(): Promise<D1Result<T>>;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
}
export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<unknown[]>;
}
export interface Env { DB?: D1Database; SYNC_CODE_HASHES?: string; USER_CODE_HASHES?: string }

/** 로그인 코드 기준은 미니허브: 허브의 USER_CODE_HASHES(C:해시,D:해시)에 있는 코드도 미니어리에 로그인된다.
 *  예전 SYNC_CODE_HASHES(해시만)도 그대로 받는다. 해시는 같은 규칙이라 같은 코드면 데이터 공간도 그대로다. */
export function allowedCodeHashes(env: Env) {
  const sync = (env.SYNC_CODE_HASHES ?? '').split(/[\s,]+/);
  const hub = (env.USER_CODE_HASHES ?? '').split(/[\s,]+/).map(part => part.split(':')[1] ?? '');
  return [...sync, ...hub].map(h => h.trim().toLowerCase()).filter(h => /^[0-9a-f]{64}$/.test(h));
}
export const syncConfigured = (env: Env) => allowedCodeHashes(env).length > 0;
export interface Context { request: Request; env: Env }

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** 대소문자·'-' 무시, 헷갈리는 글자 O→0, I·L→1 */
export function normalizeCode(code: string) {
  return code.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}

export function bearer(request: Request) {
  return normalizeCode((request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, ''));
}

/** 내 코드(보기·고치기)로 데이터 공간 찾기 */
export async function spaceFor(request: Request, env: Env) {
  const code = bearer(request);
  if (code.length < 12) return null;
  const hash = await sha256Hex(code);
  const allowed = allowedCodeHashes(env);
  if (allowed.includes(hash)) return hash.slice(0, 16);
  return env.DB ? spaceForToken(env.DB, env, hash) : null;
}

/* ---------- 아이디·얼굴·지문으로 들어온 기기의 토큰(2026-12-06 소유자 "미니로그 방식 로그인을 미니어리에도") ----------
 * 로그인하면 서버가 기기마다 긴 토큰을 하나 주고, 앱은 그것을 코드 자리에 넣어 그대로 동기화한다(코드 형식·공간은 그대로).
 * 서버에는 토큰 해시와 사용자 이름만 둔다. 데이터 공간은 그 사용자의 미니허브 코드 공간(USER_CODE_HASHES)이다. */
const TOKEN_IDLE_MS = 180 * 86400000;
const DAY_MS = 86400000;

/** USER_CODE_HASHES의 사용자 → 그 코드의 데이터 공간 */
export function spaceForUser(env: Env, user: string) {
  for (const part of (env.USER_CODE_HASHES ?? '').split(/[\s,]+/)) {
    const [name, hash] = part.split(':').map(v => v?.trim() ?? '');
    if (name.toUpperCase() === user && /^[0-9a-f]{64}$/i.test(hash)) return hash.toLowerCase().slice(0, 16);
  }
  return null;
}
/** 코드 해시 → 미니허브 사용자(USER_CODE_HASHES에 있는 코드만) */
export function userForCodeHash(env: Env, hash: string) {
  for (const part of (env.USER_CODE_HASHES ?? '').split(/[\s,]+/)) {
    const [name, h] = part.split(':').map(v => v?.trim() ?? '');
    if (h?.toLowerCase() === hash && /^[CD]$/i.test(name)) return name.toUpperCase();
  }
  return null;
}

/** 토큰 해시로 사용자 찾기(180일 안 쓰면 지운다, 쓴 날은 하루 한 번만 적는다) */
export async function userForToken(db: D1Database, hash: string) {
  await ensureSchema(db);
  const row = await db.prepare('SELECT user, last_used_at FROM minially_tokens WHERE token_hash = ?').bind(hash).first<{ user: string; last_used_at: number }>();
  if (!row) return null;
  const now = Date.now();
  if (now - row.last_used_at > TOKEN_IDLE_MS) { await db.prepare('DELETE FROM minially_tokens WHERE token_hash = ?').bind(hash).run(); return null; }
  if (now - row.last_used_at > DAY_MS) await db.prepare('UPDATE minially_tokens SET last_used_at = ? WHERE token_hash = ?').bind(now, hash).run();
  return row.user;
}
async function spaceForToken(db: D1Database, env: Env, hash: string) {
  const user = await userForToken(db, hash);
  return user ? spaceForUser(env, user) : null;
}

/** 요청의 코드·토큰 → 미니허브 사용자(얼굴·지문 등록에 쓴다). 예전 미니어리 전용 코드는 null */
export async function hubUserFor(request: Request, env: Env) {
  const code = bearer(request);
  if (code.length < 12 || !env.DB) return null;
  const hash = await sha256Hex(code);
  return userForCodeHash(env, hash) ?? (await userForToken(env.DB, hash));
}

/** 새 기기 토큰(40글자, 코드 규칙을 거쳐도 바뀌지 않는 글자만) */
export async function issueToken(db: D1Database, user: string) {
  await ensureSchema(db);
  const bytes = crypto.getRandomValues(new Uint8Array(40));
  const token = [...bytes].map(b => ALPHABET[b % 32]).join('').match(/.{4}/g)!.join('-');
  const now = Date.now();
  await db.batch([
    db.prepare('DELETE FROM minially_tokens WHERE last_used_at < ?').bind(now - TOKEN_IDLE_MS),
    db.prepare('INSERT INTO minially_tokens (token_hash, user, created_at, last_used_at) VALUES (?, ?, ?, ?)').bind(await sha256Hex(normalizeCode(token)), user, now, now),
  ]);
  return token;
}

let schemaReady = false;
export async function ensureSchema(db: D1Database) {
  if (schemaReady) return;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS sync_meta (space TEXT PRIMARY KEY, seq INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS sync_records (space TEXT NOT NULL, store TEXT NOT NULL, id TEXT NOT NULL, data TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (space, store, id))'),
    db.prepare('CREATE INDEX IF NOT EXISTS sync_records_seq ON sync_records (space, seq)'),
    // 공유 코드(보기 전용): 공간마다 하나. 코드 원문 대신 해시만 저장.
    db.prepare('CREATE TABLE IF NOT EXISTS sync_shares (share_hash TEXT PRIMARY KEY, space TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL)'),
    // 틀린 코드 시도 횟수(IP별, 10분 창)
    db.prepare('CREATE TABLE IF NOT EXISTS sync_attempts (ip TEXT PRIMARY KEY, window_start INTEGER NOT NULL, failures INTEGER NOT NULL)'),
    // 아이디·얼굴·지문으로 들어온 기기의 토큰(원문 대신 해시만)
    db.prepare('CREATE TABLE IF NOT EXISTS minially_tokens (token_hash TEXT PRIMARY KEY, user TEXT NOT NULL, created_at INTEGER NOT NULL, last_used_at INTEGER NOT NULL)'),
  ]);
  schemaReady = true;
}

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** 추측할 수 없는 16글자 코드(80비트) */
export function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const raw = [...bytes].map(b => ALPHABET[b % 32]).join('');
  return raw.match(/.{4}/g)!.join('-');
}

// 코드 맞히기 막기: 같은 IP에서 10분 안에 20번 넘게 틀리면 그 10분이 끝날 때까지 막는다.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_FAILURES = 20;
const clientIp = (request: Request) => request.headers.get('cf-connecting-ip') ?? 'local';

export async function blocked(db: D1Database, request: Request) {
  const row = await db.prepare('SELECT window_start, failures FROM sync_attempts WHERE ip = ?').bind(clientIp(request)).first<{ window_start: number; failures: number }>();
  return !!row && Date.now() - row.window_start < WINDOW_MS && row.failures >= MAX_FAILURES;
}

export async function recordFailure(db: D1Database, request: Request) {
  const now = Date.now();
  await db.prepare(
    'INSERT INTO sync_attempts (ip, window_start, failures) VALUES (?, ?, 1) ON CONFLICT(ip) DO UPDATE SET ' +
      'failures = CASE WHEN ? - window_start >= ? THEN 1 ELSE failures + 1 END, ' +
      'window_start = CASE WHEN ? - window_start >= ? THEN ? ELSE window_start END',
  ).bind(clientIp(request), now, now, WINDOW_MS, now, WINDOW_MS, now).run();
}

export const tooManyResponse = () => json({ error: '코드를 너무 많이 틀렸어요. 10분 뒤에 다시 시도해 주세요.' }, 429);
