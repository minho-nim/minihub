import { json, readJson, type HubContext } from '../../../../shared/server/d1';
import { setFontShared } from '../../../../shared/server/fonts';
import { requireSession } from '../../../../shared/server/auth';

// GET /api/fonts/:id → 글씨체 파일(내 것, 또는 다른 계정이 같이 쓰게 한 것) · PATCH { shared } · DELETE → 지우기(주인만)
const idOf = (ctx: HubContext) => (typeof ctx.params?.id === 'string' && /^[0-9a-f-]{36}$/.test(ctx.params.id) ? ctx.params.id : null);

export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const id = idOf(ctx);
  const row = id ? await auth.db.prepare('SELECT r2_key, content_type FROM minilog_fonts WHERE id = ? AND (user = ? OR COALESCE(shared, 1) = 1)').bind(id, auth.session.user).first<{ r2_key: string; content_type: string }>() : null;
  if (!row) return json({ error: '글씨체를 찾을 수 없어요.' }, 404);
  const object = await ctx.env.MINILOG_PHOTOS?.get(row.r2_key);
  if (!object) return json({ error: '글씨체 파일을 찾을 수 없어요.' }, 404);
  return new Response(object.body, { headers: { 'content-type': row.content_type, 'cache-control': 'private, no-cache' /* 같이 쓰기를 끄면 바로 막히게(매번 권한 확인) */, 'x-content-type-options': 'nosniff' } });
};

export const onRequestPatch = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const id = idOf(ctx);
  const body = await readJson(ctx.request);
  if (!id || typeof body?.shared !== 'boolean') return json({ error: '바꿀 값이 올바르지 않아요.' }, 400);
  const ok = await setFontShared(auth.db, auth.session.user, id, body.shared);
  return ok ? json({ ok: true, shared: body.shared }) : json({ error: '내 글씨체만 바꿀 수 있어요.' }, 404);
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
