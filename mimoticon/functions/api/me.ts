import { json, type HubContext } from '../../../shared/server/d1';
import { renewCookie, sessionFor } from '../../../shared/server/auth';
import { ensureHubSchema } from '../../../shared/server/schema';
import { profiles } from '../../../shared/server/profile';

// 로그인한 사용자 본인의 이름·테마. 로그인 전이면 오류 대신 { user: null }(첫 화면에서 콘솔 오류가 나지 않게). 쓰는 동안은 로그인 기간을 늘린다.
export const onRequestGet = async ({ request, env }: HubContext) => {
  if (!env.DB) return json({ error: '서버 설정이 아직 끝나지 않았습니다(DB).' }, 503);
  await ensureHubSchema(env.DB);
  const session = await sessionFor(request, env.DB, 'mimoticon');
  if (!session) return json({ user: null });
  const all = await profiles(env.DB);
  const cookie = await renewCookie(request, env.DB);
  return json({ user: session.user, name: all[session.user].name, theme: all[session.user].theme }, 200, cookie ? { 'set-cookie': cookie } : {});
};
