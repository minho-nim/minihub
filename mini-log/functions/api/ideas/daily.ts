import { json, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { dailyKeywords } from '../../_kwDaily';

// K-B 오늘의 키워드: GET → { state, daily? | error? | naver?, searchad? }. 한국 날짜마다 한 번 계산해 둔다.
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  return json(await dailyKeywords(ctx.env, auth.db, auth.session.user));
};
