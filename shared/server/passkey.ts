import { json, readJson, type D1Database, type HubContext } from './d1';
import { blocked, recordFailure, requireSession, sameOrigin, sha256Hex, startSession, USERS, type AppName, type UserName } from './auth';
import { ensureHubSchema } from './schema';

// 얼굴·지문 로그인(패스키, WebAuthn). 소유자 결정 2026-11-29(미니로그), 2026-12-06 미니허브·미니어리에도.
// 기기가 가진 비밀 키로 서명하고, 서버는 공개 키로 확인만 한다(비밀번호·생체 정보는 서버로 오지 않음).
// 등록은 로그인한 사람만, 로그인은 일회 문제(5분)를 서명해야 한다. 주소(rp_id)가 다른 곳에서는 쓸 수 없다.
// 서명 확인 라이브러리(@simplewebauthn/server)는 각 앱이 넘긴다(shared 폴더에는 node_modules가 없음).
const TTL = 5 * 60 * 1000;
const MAX_KEYS = 10;

// 쓰는 부분만 적은 모양(메서드 꼴이라 각 앱의 @simplewebauthn/server 함수를 그대로 넘길 수 있다)
type Transports = string[];
export interface WebAuthnLib {
  generateRegistrationOptions(opts: {
    rpName: string; rpID: string; userName: string; userID: Uint8Array<ArrayBuffer>; attestationType: 'none';
    excludeCredentials: { id: string; transports: Transports }[];
    authenticatorSelection: { residentKey: 'required'; userVerification: 'preferred' };
  }): Promise<{ challenge: string }>;
  verifyRegistrationResponse(opts: { response: never; expectedChallenge: string; expectedOrigin: string; expectedRPID: string; requireUserVerification: boolean }):
    Promise<{ verified: boolean; registrationInfo?: { credential: { id: string; publicKey: Uint8Array<ArrayBuffer>; counter: number; transports?: Transports } } }>;
  generateAuthenticationOptions(opts: { rpID: string; userVerification: 'preferred' }): Promise<{ challenge: string }>;
  verifyAuthenticationResponse(opts: {
    response: never; expectedChallenge: string; expectedOrigin: string; expectedRPID: string; requireUserVerification: boolean;
    credential: { id: string; publicKey: Uint8Array<ArrayBuffer>; counter: number; transports: Transports };
  }): Promise<{ verified: boolean; authenticationInfo: { newCounter: number } }>;
}
/** 로그인한 본인 확인(등록·목록): 맞으면 사용자, 아니면 오류 응답 */
export type WhoAmI = (ctx: HubContext) => Promise<{ user: UserName; db: D1Database } | Response>;
/** 얼굴·지문 확인이 끝난 뒤 로그인 처리(세션 쿠키 또는 기기 토큰) */
export type FinishLogin = (db: D1Database, ctx: HubContext, user: UserName) => Promise<Response>;

export interface PasskeyApp {
  /** hub_passkeys.app 값(앱마다 따로 등록) */
  app: string;
  /** 기기에 보이는 이름 */
  rpName: string;
  lib: WebAuthnLib;
  who?: WhoAmI;
  finish?: FinishLogin;
}

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), c => c.charCodeAt(0));
const rpOf = (request: Request) => { const u = new URL(request.url); return { rpID: u.hostname, origin: u.origin }; };
const randomId = () => b64url(crypto.getRandomValues(new Uint8Array(18)));
const bad = (error: string, status = 400) => json({ error }, status);
const cleanName = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 30) : '') || '이 기기';

async function saveChallenge(db: D1Database, challenge: string, kind: 'reg' | 'auth', user: string | null) {
  const id = randomId(), now = Date.now();
  await db.batch([
    db.prepare('DELETE FROM hub_challenges WHERE expires_at <= ?').bind(now),
    db.prepare('INSERT INTO hub_challenges (id, challenge, user, kind, expires_at) VALUES (?, ?, ?, ?, ?)').bind(id, challenge, user, kind, now + TTL),
  ]);
  return id;
}
/** 일회 문제 꺼내기(꺼내면 지운다: 같은 문제를 두 번 쓰지 못하게) */
async function takeChallenge(db: D1Database, id: unknown, kind: 'reg' | 'auth', user: string | null) {
  if (typeof id !== 'string' || !/^[\w-]{20,40}$/.test(id)) return null;
  const row = await db.prepare('SELECT challenge, user, kind, expires_at FROM hub_challenges WHERE id = ?').bind(id).first<{ challenge: string; user: string | null; kind: string; expires_at: number }>();
  await db.prepare('DELETE FROM hub_challenges WHERE id = ?').bind(id).run();
  if (!row || row.kind !== kind || row.expires_at <= Date.now() || row.user !== user) return null;
  return row.challenge;
}

/** 세션 쿠키를 쓰는 앱(미니로그·미니허브)의 기본 본인 확인·로그인 처리 */
export const sessionWho = (app: AppName): WhoAmI => async ctx => {
  const auth = await requireSession(ctx, app);
  return auth instanceof Response ? auth : { user: auth.session.user, db: auth.db };
};
export const sessionFinish = (app: AppName): FinishLogin => (db, ctx, user) => startSession(db, ctx.request, user, app, ctx.env);

/** 앱 하나의 얼굴·지문 로그인 API 묶음 */
export function passkeyApi({ app, rpName, lib, who, finish }: PasskeyApp) {
  const whoAmI = who ?? sessionWho(app as AppName);
  const finishLogin = finish ?? sessionFinish(app as AppName);

  /** POST register-options → 등록 문제(로그인한 본인) */
  async function registerOptions(ctx: HubContext) {
    const auth = await whoAmI(ctx);
    if (auth instanceof Response) return auth;
    const { db, user } = auth;
    const { rpID } = rpOf(ctx.request);
    const keys = (await db.prepare('SELECT id, transports FROM hub_passkeys WHERE user = ? AND app = ? AND rp_id = ?').bind(user, app, rpID).all<{ id: string; transports: string }>()).results;
    if (keys.length >= MAX_KEYS) return bad(`얼굴·지문 로그인은 ${MAX_KEYS}개까지 등록할 수 있어요. 안 쓰는 기기를 지워 주세요.`);
    const login = await db.prepare('SELECT login_id FROM hub_logins WHERE user = ?').bind(user).first<{ login_id: string }>();
    const options = await lib.generateRegistrationOptions({
      rpName, rpID,
      userName: login?.login_id ?? `${rpName} ${user}`,
      userID: new TextEncoder().encode(`minihub:${user}`),
      attestationType: 'none',
      excludeCredentials: keys.map(k => ({ id: k.id, transports: JSON.parse(k.transports) })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
    });
    return json({ options, challengeId: await saveChallenge(db, options.challenge, 'reg', user) });
  }

  /** POST register {challengeId, response, name} → 공개 키 저장 */
  async function register(ctx: HubContext) {
    const auth = await whoAmI(ctx);
    if (auth instanceof Response) return auth;
    const { db, user } = auth;
    const body = await readJson(ctx.request);
    const expectedChallenge = await takeChallenge(db, body?.challengeId, 'reg', user);
    if (!expectedChallenge) return bad('등록 시간이 지났어요. 다시 눌러 주세요.');
    const { rpID, origin } = rpOf(ctx.request);
    try {
      const r = await lib.verifyRegistrationResponse({ response: body?.response as never, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: false });
      if (!r.verified || !r.registrationInfo) return bad('등록을 확인하지 못했어요.');
      const c = r.registrationInfo.credential;
      await db.prepare('INSERT INTO hub_passkeys (id, user, app, rp_id, public_key, counter, transports, name, created_at, last_used_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)')
        .bind(c.id, user, app, rpID, b64url(c.publicKey), c.counter, JSON.stringify((c.transports ?? []).slice(0, 6)), cleanName(body?.name), Date.now()).run();
      return json({ ok: true });
    } catch {
      return bad('등록을 확인하지 못했어요. 다시 해 주세요.');
    }
  }

  /** POST login-options → 로그인 문제(로그인 전) */
  async function loginOptions({ request, env }: HubContext) {
    const db = env.DB;
    if (!db) return bad('서버 설정이 아직 끝나지 않았습니다.', 503);
    if (!sameOrigin(request)) return bad('다른 사이트에서 보낸 요청은 받지 않습니다.', 403);
    await ensureHubSchema(db);
    if (await blocked(db, request)) return bad('너무 많이 틀렸어요. 10분 뒤에 다시 시도해 주세요.', 429);
    const { rpID } = rpOf(request);
    const options = await lib.generateAuthenticationOptions({ rpID, userVerification: 'preferred' });
    return json({ options, challengeId: await saveChallenge(db, options.challenge, 'auth', null) });
  }

  /** POST login {challengeId, response} → 맞으면 로그인 */
  async function login(ctx: HubContext) {
    const { request, env } = ctx;
    const db = env.DB;
    if (!db) return bad('서버 설정이 아직 끝나지 않았습니다.', 503);
    if (!sameOrigin(request)) return bad('다른 사이트에서 보낸 요청은 받지 않습니다.', 403);
    await ensureHubSchema(db);
    if (await blocked(db, request)) return bad('너무 많이 틀렸어요. 10분 뒤에 다시 시도해 주세요.', 429);
    const body = await readJson(request);
    const expectedChallenge = await takeChallenge(db, body?.challengeId, 'auth', null);
    if (!expectedChallenge) return bad('로그인 시간이 지났어요. 다시 눌러 주세요.');
    const response = body?.response as { id?: unknown } | undefined;
    const credId = typeof response?.id === 'string' && /^[\w-]{16,512}$/.test(response.id) ? response.id : '';
    const { rpID, origin } = rpOf(request);
    const row = credId ? await db.prepare('SELECT id, user, public_key, counter, transports FROM hub_passkeys WHERE id = ? AND app = ? AND rp_id = ?').bind(credId, app, rpID)
      .first<{ id: string; user: UserName; public_key: string; counter: number; transports: string }>() : null;
    const fail = async () => { await recordFailure(db, request); return bad('등록된 얼굴·지문 로그인이 아니에요. 다른 방법으로 들어온 뒤 설정에서 이 기기를 등록해 주세요.', 401); };
    if (!row || !(USERS as readonly string[]).includes(row.user)) return fail();
    try {
      const r = await lib.verifyAuthenticationResponse({
        response: body?.response as never, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: false,
        credential: { id: row.id, publicKey: fromB64url(row.public_key), counter: row.counter, transports: JSON.parse(row.transports) },
      });
      if (!r.verified) return fail();
      await db.prepare('UPDATE hub_passkeys SET counter = ?, last_used_at = ? WHERE id = ?').bind(r.authenticationInfo.newCounter, Date.now(), row.id).run();
      return finishLogin(db, ctx, row.user);
    } catch {
      return fail();
    }
  }

  /** GET passkeys → 내 등록 기기 목록 · DELETE passkeys?id= → 지우기 */
  async function list(ctx: HubContext) {
    const auth = await whoAmI(ctx);
    if (auth instanceof Response) return auth;
    const { db, user } = auth;
    if (ctx.request.method === 'DELETE') {
      const id = new URL(ctx.request.url).searchParams.get('id') ?? '';
      await db.prepare('DELETE FROM hub_passkeys WHERE id = ? AND user = ? AND app = ?').bind(id, user, app).run();
    } else if (ctx.request.method !== 'GET') return bad('지원하지 않는 요청입니다.', 405);
    const rows = (await db.prepare('SELECT id, name, created_at, last_used_at FROM hub_passkeys WHERE user = ? AND app = ? AND rp_id = ? ORDER BY created_at').bind(user, app, rpOf(ctx.request).rpID)
      .all<{ id: string; name: string; created_at: number; last_used_at: number | null }>()).results;
    // 기기 id 원문 대신 짧은 표시용 해시(지우기에는 id를 그대로 쓴다: 본인 것만 지워짐)
    return json({ keys: await Promise.all(rows.map(async r => ({ ...r, tag: (await sha256Hex(r.id)).slice(0, 6) }))) });
  }

  return { registerOptions, register, loginOptions, login, list };
}
