import { json, readJson, type HubContext } from '../../../shared/server/d1';
import { requireSession } from '../../../shared/server/auth';
import { createLink, DEFAULT_SCOPES, getLink, listActions, readScopes, removeLink, saveScopes, toolsFor } from '../../../shared/server/aiLink';

// Claude 연결(시안 4A+4B) — 본인 것만.
// GET → { link, tools, actions } · POST { scopes? } → 새 연결 주소(한 번만 보여 줌) · PUT { scopes } · DELETE → 연결 끊기
const view = async (ctx: HubContext, user: Parameters<typeof getLink>[1], db: Parameters<typeof getLink>[0]) => {
  const link = await getLink(db, user);
  return { link, tools: link ? toolsFor(link.scopes).map(t => ({ name: t.name, title: t.title, write: !t.annotations.readOnlyHint })) : [], actions: await listActions(db, user) };
};
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'hub');
  if (auth instanceof Response) return auth;
  return json(await view(ctx, auth.session.user, auth.db));
};
export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'hub');
  if (auth instanceof Response) return auth;
  const body = await readJson(ctx.request);
  const scopes = body?.scopes === undefined ? (await getLink(auth.db, auth.session.user))?.scopes ?? DEFAULT_SCOPES : readScopes(body.scopes);
  if (!scopes) return json({ error: '연결 범위가 올바르지 않아요.' }, 400);
  const token = await createLink(auth.db, auth.session.user, scopes);
  return json({ ...(await view(ctx, auth.session.user, auth.db)), url: `${new URL(ctx.request.url).origin}/mcp/${token}` });
};
export const onRequestPut = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'hub');
  if (auth instanceof Response) return auth;
  const scopes = readScopes((await readJson(ctx.request))?.scopes);
  if (!scopes) return json({ error: '연결 범위가 올바르지 않아요.' }, 400);
  if (!(await getLink(auth.db, auth.session.user))) return json({ error: '먼저 연결 주소를 만들어 주세요.' }, 409);
  await saveScopes(auth.db, auth.session.user, scopes);
  return json(await view(ctx, auth.session.user, auth.db));
};
export const onRequestDelete = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'hub');
  if (auth instanceof Response) return auth;
  await removeLink(auth.db, auth.session.user);
  return json(await view(ctx, auth.session.user, auth.db));
};
