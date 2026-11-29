import { json, type HubContext } from '../../../../../shared/server/d1';
import { callGemini, LIGHT_MODEL } from '../../../../../shared/server/ai';
import { aiFail, draftContext, ownDraft } from '../../../_draftContext';
import { parseJson } from '../../../_writing';
import { orderByKind, photoOrderPrompt, readPhotoKinds } from '../../../_photoOrder';

// POST /api/drafts/:id/photo-order → { order: [{photo_id, kind}] }
// 앞 8장을 AI가 외관·실내·메뉴판·음식으로 나눠 추천 순서를 준다. 저장하지 않는다(사람이 고르면 PUT /photos로 저장).
export const onRequestPost = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  const c = await draftContext(ctx.env, own.db, own.user, own.draft);
  if (c.photos.length < 2) return json({ error: '사진이 2장 이상이어야 순서를 추천할 수 있어요.' }, 400);
  if (!c.images.length) return json({ error: '사진 파일을 읽지 못했어요. 잠시 뒤 다시 시도해 주세요.' }, 400);
  try {
    const { text } = await callGemini({ env: ctx.env, db: own.db, user: own.user, app: 'minilog', task: 'photo_order', images: c.images, json: true, model: LIGHT_MODEL, prompt: photoOrderPrompt(c.images.length) });
    const kinds = readPhotoKinds(parseJson(text), c.images.length);
    return json({ order: orderByKind(c.photos, kinds).map(({ item, kind }) => ({ photo_id: item.id, kind })) });
  } catch (error) { return aiFail(error); }
};
