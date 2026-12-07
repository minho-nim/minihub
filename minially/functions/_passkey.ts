import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { sameOrigin, type UserName } from '../../shared/server/auth';
import { json } from '../../shared/server/d1';
import { passkeyApi } from '../../shared/server/passkey';
import { ensureHubSchema } from '../../shared/server/schema';
import { hubUserFor, issueToken, recordFailure, spaceForUser, type Env } from './_lib';

// 미니어리 얼굴·지문 로그인(2026-12-06). 미니로그·미니허브와 같은 서버 코드, 다른 점은 둘:
// 본인 확인은 쿠키 대신 앱이 보내는 코드·토큰(Bearer), 로그인이 끝나면 쿠키 대신 이 기기 토큰을 준다.
const api = passkeyApi({
  app: 'minially',
  rpName: '미니어리',
  lib: { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse },
  who: async ({ request, env }) => {
    const db = env.DB;
    if (!db) return json({ error: '서버 설정이 아직 끝나지 않았어요.' }, 503);
    if (!sameOrigin(request)) return json({ error: '다른 사이트에서 보낸 요청은 받지 않습니다.' }, 403);
    await ensureHubSchema(db);
    const user = await hubUserFor(request, env as Env);
    if (!user) { await recordFailure(db, request); return json({ error: '미니허브 코드나 아이디로 로그인한 뒤에 등록할 수 있어요.' }, 401); }
    return { user: user as UserName, db };
  },
  finish: async (db, { env }, user) => {
    if (!spaceForUser(env as Env, user)) return json({ error: '이 사용자에 연결된 미니어리 공간이 없어요. 코드로 들어와 주세요.' }, 409);
    return json({ token: await issueToken(db, user) });
  },
});
export const { registerOptions, register, loginOptions, login, list } = api;
