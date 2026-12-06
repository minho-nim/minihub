import { json, readJson, type HubContext } from '../../../../../shared/server/d1';
import { requireSession } from '../../../../../shared/server/auth';
import { addRevisions, getRevisions, removeRevision, setRevisionDone } from '../../../_revisions';

// F3 업체 수정 요청: GET 목록 · POST {text, from?, new_round?} 담기 · PATCH {id, done} 체크 · DELETE ?item=id 지우기. 본인 협찬만
const idOf = (ctx: HubContext) => (typeof ctx.params?.id === 'string' && /^[0-9a-f-]{36}$/.test(ctx.params.id) ? ctx.params.id : null);
const notFound = () => json({ error: '협찬 기록을 찾을 수 없어요.' }, 404);
const itemOk = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-z]{4,40}$/.test(v);

export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const id = idOf(ctx);
  const list = id ? await getRevisions(auth.db, auth.session.user, id) : null;
  return list ? json({ revisions: list }) : notFound();
};

export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const id = idOf(ctx);
  if (!id) return notFound();
  const body = await readJson(ctx.request);
  if (!body || typeof body.text !== 'string' || !body.text.trim()) return json({ error: '수정 요청 내용을 적어 주세요.' }, 400);
  if (body.text.length > 3000) return json({ error: '수정 요청이 너무 길어요(3,000자까지).' }, 400);
  const from = body.from === 'mail' ? 'mail' : 'manual';
  const list = await addRevisions(auth.db, auth.session.user, id, body.text.split(/\n+/), from, body.new_round === true);
  if (list === 'full') return json({ error: '수정 요청은 협찬 하나에 60개까지예요. 끝난 것을 지운 뒤 담아 주세요.' }, 400);
  return list ? json({ revisions: list }) : notFound();
};

export const onRequestPatch = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const id = idOf(ctx);
  if (!id) return notFound();
  const body = await readJson(ctx.request);
  if (!body || !itemOk(body.id) || typeof body.done !== 'boolean') return json({ error: '바꿀 항목이 올바르지 않아요.' }, 400);
  const list = await setRevisionDone(auth.db, auth.session.user, id, body.id, body.done);
  return list ? json({ revisions: list }) : notFound();
};

export const onRequestDelete = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const id = idOf(ctx);
  const item = new URL(ctx.request.url).searchParams.get('item');
  if (!id || !itemOk(item)) return notFound();
  const list = await removeRevision(auth.db, auth.session.user, id, item);
  return list ? json({ revisions: list }) : notFound();
};
