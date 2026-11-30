import { json, readJson, type HubContext } from '../../../../../../shared/server/d1';
import { requireSession } from '../../../../../../shared/server/auth';
import { callGemini, IMAGE_MODEL, AiError } from '../../../../../../shared/server/ai';
import { getDraft, PHOTO_KEEP_DAYS } from '../../../../_drafts';
import { addPhoto, PHOTO_LIMITS, setPhotoNote } from '../../../../_photos';
import { creditNote, fetchImage, FIND_LIMITS, setFindTestOrigin, type FindSource } from '../../../../_photoFind';

// POST /api/drafts/:id/photos/import { image, source, title, credit, page, redraw?: 'ai', style? }
// 찾은 사진을 원고에 넣는다(출처는 사진 메모에). redraw:'ai'면 Gemini가 그 사진을 참고해 새로 그린 그림을 넣고 'AI로 만든 사진'으로 표시한다.
const STYLES: Record<string, string> = {
  illust: '부드러운 색의 블로그용 일러스트', watercolor: '맑은 수채화', photo: '자연스러운 사진처럼 보이지만 새로 그린 장면',
};
export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const bucket = ctx.env.MINILOG_PHOTOS;
  if (!bucket) return json({ error: '사진 저장소(R2)가 아직 연결되지 않았어요.' }, 503);
  const id = typeof ctx.params?.id === 'string' && /^[0-9a-f-]{36}$/.test(ctx.params.id) ? ctx.params.id : '';
  const draft = id ? await getDraft(auth.db, auth.session.user, id) : null;
  if (!draft) return json({ error: '원고를 찾을 수 없어요.' }, 404);
  const body = await readJson(ctx.request);
  const image = typeof body?.image === 'string' ? body.image.slice(0, 2000) : '';
  const source: FindSource = body?.source === 'naver' ? 'naver' : 'free';
  const text = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n) : '');
  const meta = { source, title: text(body?.title, 120), credit: text(body?.credit, 160), page: /^https:\/\//.test(text(body?.page, 600)) ? text(body?.page, 600) : '' };
  const count = (await auth.db.prepare('SELECT COUNT(*) AS n FROM minilog_photos WHERE user = ? AND draft_id = ?').bind(auth.session.user, id).first<{ n: number }>())?.n ?? 0;
  if (count >= PHOTO_LIMITS.perDraft) return json({ error: `사진은 원고 하나에 ${PHOTO_LIMITS.perDraft}장까지예요.` }, 400);
  const got = await fetchImage(image, FIND_LIMITS.imageBytes, setFindTestOrigin(ctx.env));
  if ('error' in got) return json({ error: got.error }, 400);
  let bytes = got.bytes, type = got.type, ai = false;
  if (body?.redraw === 'ai') {
    const style = STYLES[typeof body.style === 'string' ? body.style : ''] ?? STYLES.illust;
    let b64 = ''; for (let i = 0; i < bytes.length; i += 0x8000) b64 += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    try {
      const r = await callGemini({ env: ctx.env, db: auth.db, user: auth.session.user, app: 'minilog', task: 'photo_redraw', imageOut: true,
        model: typeof ctx.env.GEMINI_IMAGE_MODEL === 'string' && ctx.env.GEMINI_IMAGE_MODEL ? ctx.env.GEMINI_IMAGE_MODEL : IMAGE_MODEL,
        images: [{ mimeType: type, data: btoa(b64) }],
        prompt: `함께 보낸 사진을 참고해 같은 주제·구도를 ${style}로 새로 그려 주세요. 사진 속 글자·로고·워터마크·사람 얼굴은 알아볼 수 없게 바꾸고, 원본을 그대로 베끼지 마세요. 그림 한 장만 답해 주세요.` });
      if (!r.image) return json({ error: 'AI가 그림을 만들지 못했어요. 다시 해 보세요.' }, 502);
      bytes = Uint8Array.from(atob(r.image.data), c => c.charCodeAt(0));
      if (bytes.byteLength > PHOTO_LIMITS.bytes) return json({ error: '만든 그림이 너무 커요.' }, 502);
      type = r.image.mimeType; ai = true;
    } catch (e) {
      if (e instanceof AiError) return json({ error: e.code === 'quota_exceeded' || e.code === 'bad_request' ? '이 Gemini 키(무료)로는 그림을 만들 수 없어요. 기기 안 그림체로 바꾸기를 써 주세요.' : e.message, code: e.code }, e.status);
      throw e;
    }
  }
  const expiresAt = draft.status === 'published' && draft.published_at ? draft.published_at + PHOTO_KEEP_DAYS * 86400000 : null;
  const photo = await addPhoto(auth.db, bucket, auth.session.user, id, bytes, type, `${ai ? 'ai-' : ''}found-${Date.now()}.${type.split('/')[1]}`, expiresAt, false);
  const note = ai ? `AI로 다시 그림(참고: ${creditNote(meta)})` : creditNote(meta);
  await setPhotoNote(auth.db, auth.session.user, photo.id, note.slice(0, 300));
  if (ai) await auth.db.prepare('UPDATE minilog_photos SET ai = 1 WHERE user = ? AND id = ?').bind(auth.session.user, photo.id).run();
  const { r2_key: _hidden, ...rest } = photo;
  return json({ photo: { ...rest, note: note.slice(0, 300), ai: ai ? 1 : 0 } }, 201);
};
