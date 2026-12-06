import { renewCookie, sessionFor } from '../../../shared/server/auth';
import { json, type HubContext } from '../../../shared/server/d1';
import { ensureHubSchema } from '../../../shared/server/schema';

export const onRequestGet = async ({ request, env }: HubContext) => {
  if (!env.DB) return json({ error: '서버 연결을 확인해 주세요.' }, 503);
  await ensureHubSchema(env.DB);
  const session = await sessionFor(request, env.DB, 'mimoticon');
  if (!session) return json({ user: null });
  const cookie = await renewCookie(request, env.DB);
  return json({ user: session.user }, 200, cookie ? { 'set-cookie': cookie } : {});
};
