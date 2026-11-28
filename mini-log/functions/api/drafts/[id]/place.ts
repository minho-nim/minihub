import { json, readJson, type HubContext } from '../../../../../shared/server/d1';
import { callGemini, LIGHT_MODEL } from '../../../../../shared/server/ai';
import { aiFail, ownDraft } from '../../../_draftContext';
import { parseJson } from '../../../_writing';
import { PLACE_LIMITS, placeLines, placePrompt, readPlace } from '../../../_place';

// POST /api/drafts/:id/place { text?, image?: "data:image/png;base64,..." } → { place, lines }
// 지도 앱 캡처나 붙여 넣은 글에서 가게 정보를 칸으로. 이미지·글은 저장하지 않고, 결과도 사람이 '넣기'를 눌러야 원고에 들어간다.
export const onRequestPost = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  const body = await readJson(ctx.request);
  const text = typeof body?.text === 'string' ? body.text.trim().slice(0, PLACE_LIMITS.text) : '';
  let images: { mimeType: string; data: string }[] = [];
  if (typeof body?.image === 'string' && body.image) {
    const m = body.image.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return json({ error: '사진은 PNG·JPG·WEBP만 읽을 수 있어요.' }, 400);
    if (m[2].length * 0.75 > PLACE_LIMITS.image) return json({ error: '사진이 너무 커요(4MB까지).' }, 400);
    images = [{ mimeType: m[1], data: m[2] }];
  }
  if (!text && !images.length) return json({ error: '지도 화면 캡처를 올리거나 가게 글을 붙여 넣어 주세요.' }, 400);
  try {
    const { text: out } = await callGemini({ env: ctx.env, db: own.db, user: own.user, app: 'minilog', task: 'place', images, json: true, model: LIGHT_MODEL, prompt: placePrompt(text, images.length > 0) });
    const place = readPlace(parseJson(out));
    if (!place) return json({ error: '가게 이름이나 주소를 찾지 못했어요. 가게 화면이 보이게 다시 캡처해 주세요.' }, 422);
    return json({ place, lines: placeLines(place) });
  } catch (error) { return aiFail(error); }
};
