import { json, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { listRevisions } from '../../_revisions';

// GET [?draft=원고id] → { items: [{ campaign_id, brand, draft_id, revisions }] } 본인 협찬만
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const draft = new URL(ctx.request.url).searchParams.get('draft') ?? '';
  if (draft && !/^[0-9a-f-]{36}$/.test(draft)) return json({ error: '원고가 올바르지 않아요.' }, 400);
  return json({ items: await listRevisions(auth.db, auth.session.user, draft || undefined) });
};
