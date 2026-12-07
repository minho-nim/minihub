import { blocked, checkLoginId, sameOrigin } from '../../../shared/server/auth';
import { readJson } from '../../../shared/server/d1';
import { ensureHubSchema } from '../../../shared/server/schema';
import { bearer, ensureSchema, issueToken, json, sha256Hex, spaceForUser, type Context } from '../_lib';

// POST /api/login-token
// {id, password} → 미니허브·미니로그와 같은 아이디로 확인하고 이 기기 토큰을 준다(앱은 코드 자리에 넣어 그대로 동기화).
// {logout: true} + Bearer 토큰 → 그 토큰을 지운다(로그아웃).
export async function onRequestPost({ request, env }: Context) {
  const db = env.DB;
  if (!db) return json({ error: '서버 설정이 아직 끝나지 않았어요.' }, 503);
  if (!sameOrigin(request)) return json({ error: '다른 사이트에서 보낸 요청은 받지 않습니다.' }, 403);
  const body = await readJson(request);
  if (body?.logout === true) {
    const code = bearer(request);
    if (code.length >= 12) {
      await ensureSchema(db);
      await db.prepare('DELETE FROM minially_tokens WHERE token_hash = ?').bind(await sha256Hex(code)).run();
    }
    return json({ ok: true });
  }
  await ensureHubSchema(db);
  if (await blocked(db, request)) return json({ error: '너무 많이 틀렸어요. 10분 뒤에 다시 시도해 주세요.' }, 429);
  const user = await checkLoginId(db, request, body);
  if (user instanceof Response) return user;
  if (!spaceForUser(env, user)) return json({ error: '이 아이디에 연결된 미니어리 공간이 없어요. 코드로 들어와 주세요.' }, 409);
  return json({ token: await issueToken(db, user) });
}
