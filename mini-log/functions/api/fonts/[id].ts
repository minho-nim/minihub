import { json, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';

// GET /api/fonts/:id → 글씨체 파일(본인 것만) · DELETE → 지우기
const idOf = (ctx: HubContext) => (typeof ctx.params?.id === 'string' && /^[0-9a-f-]{36}$/.test(ctx.params.id) ? ctx.params.id : null);

export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const id = idOf(ctx);
  const row = id ? await auth.db.prepare('SELECT r2_key, content_type FROM minilog_fonts WHERE user = ? AND id = ?').bind(auth.session.user, id).first<{ r2_key: string; content_type: string }>() : null;
  if (!row) return json({ error: '글씨체를 찾을 수 없어요.' }, 404);
  const object = await ctx.env.MINILOG_PHOTOS?.get(row.r2_key);
  if (!object) return json({ error: '글씨체 파일을 찾을 수 없어요.' }, 404);
  return new Response(object.body, { headers: { 'content-type': row.content_type, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' } });
};

export const onRequestDelete = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const id = idOf(ctx);
  const row = id ? await auth.db.prepare('SELECT r2_key FROM minilog_fonts WHERE user = ? AND id = ?').bind(auth.session.user, id).first<{ r2_key: string }>() : null;
  if (!row) return json({ error: '글씨체를 찾을 수 없어요.' }, 404);
  await auth.db.prepare('DELETE FROM minilog_fonts WHERE user = ? AND id = ?').bind(auth.session.user, id).run();
  await ctx.env.MINILOG_PHOTOS?.delete(row.r2_key);
  return json({ ok: true });
};
