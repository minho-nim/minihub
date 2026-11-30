import { json, readJson, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { cleanEdit, cleanNote, getPhoto, origKey, PHOTO_LIMITS, setPhotoNote, sniffImage } from '../../_photos';
import { trashPhoto } from '../../_trash';

// 사진 파일 보기(본인 것만, ?orig=1이면 고치기 전 원본) · 메모·고친 설정 저장·원본으로 되돌리기 · 고친 사진으로 바꾸기(같은 id라 순서·메모·본문 [사진 n]이 그대로) · 지우기
const idOf = (ctx: HubContext) => (typeof ctx.params?.id === 'string' && /^[0-9a-f-]{36}$/.test(ctx.params.id) ? ctx.params.id : null);
const notFound = () => json({ error: '사진을 찾을 수 없어요.' }, 404);

export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const id = idOf(ctx);
  const photo = id ? await getPhoto(auth.db, auth.session.user, id) : null;
  if (!photo || !ctx.env.MINILOG_PHOTOS) return notFound();
  const wantOrig = new URL(ctx.request.url).searchParams.get('orig') === '1' && photo.has_orig === 1;
  const object = (wantOrig ? await ctx.env.MINILOG_PHOTOS.get(origKey(photo.r2_key)) : null) ?? await ctx.env.MINILOG_PHOTOS.get(photo.r2_key);
  if (!object) return notFound();
  return new Response(object.body, {
    headers: {
      'content-type': object.httpMetadata?.contentType ?? photo.content_type,
      'cache-control': 'private, max-age=3600',
      'x-content-type-options': 'nosniff',
      'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(photo.name)}`,
    },
  });
};

/** 사진 메모 저장 { note } · 고친 설정 저장 { edit } · 원본으로 되돌리기 { restore: true } · AI로 만든 사진 표시 { ai: true|false } */
export const onRequestPatch = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const id = idOf(ctx);
  const photo = id ? await getPhoto(auth.db, auth.session.user, id) : null;
  if (!photo || !id) return notFound();
  const body = await readJson(ctx.request);
  if (body?.restore === true) {
    const bucket = ctx.env.MINILOG_PHOTOS;
    if (!bucket) return json({ error: '사진 저장소(R2)가 아직 연결되지 않았어요.' }, 503);
    const orig = photo.has_orig === 1 ? await bucket.get(origKey(photo.r2_key)) : null;
    if (!orig) return json({ error: '되돌릴 원본이 없어요.' }, 400);
    const bytes = new Uint8Array(await new Response(orig.body).arrayBuffer());
    const type = sniffImage(bytes) ?? 'image/jpeg';
    await bucket.put(photo.r2_key, bytes, { httpMetadata: { contentType: type } });
    await bucket.delete(origKey(photo.r2_key));
    await auth.db.prepare('UPDATE minilog_photos SET content_type = ?, size = ?, edit = NULL, has_orig = 0 WHERE user = ? AND id = ?').bind(type, bytes.byteLength, auth.session.user, id).run();
    const { r2_key: _hidden, ...rest } = (await getPhoto(auth.db, auth.session.user, id))!;
    return json({ photo: rest });
  }
  if (body && 'ai' in body) {
    if (typeof body.ai !== 'boolean') return json({ error: 'AI 표시는 켜기·끄기로만 저장할 수 있어요.' }, 400);
    await auth.db.prepare('UPDATE minilog_photos SET ai = ? WHERE user = ? AND id = ?').bind(body.ai ? 1 : 0, auth.session.user, id).run();
    return json({ ai: body.ai ? 1 : 0 });
  }
  if (body && 'edit' in body) {
    const edit = body.edit === null ? '' : cleanEdit(body.edit);
    if (edit === null) return json({ error: '고친 설정을 읽지 못했어요.' }, 400);
    await auth.db.prepare('UPDATE minilog_photos SET edit = ? WHERE user = ? AND id = ?').bind(edit || null, auth.session.user, id).run();
    return json({ edit });
  }
  const note = cleanNote(body?.note);
  if (note === null) return json({ error: '메모는 글자로만 저장할 수 있어요.' }, 400);
  await setPhotoNote(auth.db, auth.session.user, id, note);
  return json({ note });
};

export const onRequestDelete = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const id = idOf(ctx);
  const photo = id ? await getPhoto(auth.db, auth.session.user, id) : null;
  if (!photo) return notFound();
  await trashPhoto(auth.db, auth.session.user, photo.id); // 10분 휴지통(되돌리기 가능)
  return json({ ok: true });
};

/** 앱에서 고친 사진(자르기·돌리기·밝기)으로 바꾸기: 본문 = 파일 바이트. 같은 자리(R2 키)에 덮어쓴다 */
export const onRequestPut = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const bucket = ctx.env.MINILOG_PHOTOS;
  if (!bucket) return json({ error: '사진 저장소(R2)가 아직 연결되지 않았어요.' }, 503);
  const id = idOf(ctx);
  const photo = id ? await getPhoto(auth.db, auth.session.user, id) : null;
  if (!photo || !id) return notFound();
  if (Number(ctx.request.headers.get('content-length') ?? 0) > PHOTO_LIMITS.bytes) return json({ error: '사진 한 장은 5MB까지예요.' }, 413);
  const bytes = new Uint8Array(await ctx.request.arrayBuffer());
  if (bytes.byteLength === 0) return json({ error: '빈 파일이에요.' }, 400);
  if (bytes.byteLength > PHOTO_LIMITS.bytes) return json({ error: '사진 한 장은 5MB까지예요.' }, 413);
  const type = sniffImage(bytes);
  if (!type) return json({ error: 'JPG·PNG·WEBP 사진만 저장할 수 있어요.' }, 415);
  // 처음 고칠 때 원본을 옆 자리에 남겨 둔다(언제든 '원본으로', 다시 고칠 때도 원본에서 시작)
  if (photo.has_orig !== 1) {
    const cur = await bucket.get(photo.r2_key);
    if (cur) await bucket.put(origKey(photo.r2_key), await new Response(cur.body).arrayBuffer(), { httpMetadata: { contentType: photo.content_type } });
  }
  await bucket.put(photo.r2_key, bytes, { httpMetadata: { contentType: type } });
  await auth.db.prepare('UPDATE minilog_photos SET content_type = ?, size = ?, capture = 0, has_orig = 1 WHERE user = ? AND id = ?').bind(type, bytes.byteLength, auth.session.user, id).run();
  const { r2_key: _hidden, ...rest } = (await getPhoto(auth.db, auth.session.user, id))!;
  return json({ photo: rest });
};
