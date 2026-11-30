import { json, readJson, type HubContext } from '../../../shared/server/d1';
import { requireSession } from '../../../shared/server/auth';
import { getDirection, readDirection, saveDirection } from '../_direction';

// 내 블로그 방향 — GET → { direction } · PUT { line, series } → 본인 것만
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  return json({ direction: await getDirection(auth.db, auth.session.user) });
};
export const onRequestPut = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const body = await readJson(ctx.request);
  if (!body || typeof body !== 'object') return json({ error: '형식이 올바르지 않아요.' }, 400);
  const direction = readDirection(body);
  await saveDirection(auth.db, auth.session.user, direction);
  return json({ direction });
};
