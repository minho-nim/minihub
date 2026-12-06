import { json, readJson, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { DELETE_CONFIRM, deleteMinilogData } from '../../_accountDelete';

// POST { confirm: '모두 지우기' } → 내 미니로그 기록 전부 지우기(되돌릴 수 없음). 같은 출처·로그인한 본인만
export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const body = await readJson(ctx.request);
  if (body?.confirm !== DELETE_CONFIRM) return json({ error: `확인 글자 '${DELETE_CONFIRM}'를 그대로 적어 주세요.` }, 400);
  const done = await deleteMinilogData(auth.db, ctx.env.MINILOG_PHOTOS, auth.session.user);
  return json({ ok: true, rows: done.rows });
};
