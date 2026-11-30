import { json, readJson, type HubContext } from '../../../shared/server/d1';
import { requireSession } from '../../../shared/server/auth';
import { listHubFonts, setFontShared } from '../../../shared/server/fonts';

// 미니허브 글씨체(소유자 결정 2026-11-30): 미니로그에서 올린 글씨체 목록과 같이 쓰기 설정. 파일은 미니로그에서만 쓴다.
// GET → { fonts } · PUT { id, shared } → 내 글씨체만
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'hub');
  if (auth instanceof Response) return auth;
  return json({ fonts: await listHubFonts(auth.db, auth.session.user) });
};
export const onRequestPut = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'hub');
  if (auth instanceof Response) return auth;
  const body = await readJson(ctx.request);
  const id = typeof body?.id === 'string' && /^[0-9a-f-]{36}$/.test(body.id) ? body.id : '';
  if (!id || typeof body?.shared !== 'boolean') return json({ error: '바꿀 값이 올바르지 않아요.' }, 400);
  if (!(await setFontShared(auth.db, auth.session.user, id, body.shared))) return json({ error: '내 글씨체만 바꿀 수 있어요.' }, 404);
  return json({ fonts: await listHubFonts(auth.db, auth.session.user) });
};
