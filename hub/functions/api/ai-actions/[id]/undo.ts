import { json, type HubContext } from '../../../../../shared/server/d1';
import { requireSession } from '../../../../../shared/server/auth';
import { listActions, undoAction } from '../../../../../shared/server/aiLink';

// POST /api/ai-actions/:id/undo — 'AI가 한 일' 한 번에 되돌리기(사람이, 본인 것만). 그 뒤에 사람이 고친 것은 되돌리지 않는다.
export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'hub');
  if (auth instanceof Response) return auth;
  const id = typeof ctx.params?.id === 'string' && /^[0-9a-f-]{36}$/.test(ctx.params.id) ? ctx.params.id : '';
  if (!id) return json({ error: '기록을 찾지 못했어요.' }, 404);
  const r = await undoAction(auth.db, ctx.env, auth.session.user, id);
  if (!r.ok) return json({ error: r.error, actions: await listActions(auth.db, auth.session.user) }, 409);
  return json({ ok: true, actions: await listActions(auth.db, auth.session.user) });
};
