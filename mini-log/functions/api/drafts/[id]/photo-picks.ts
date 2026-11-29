import { json, type HubContext } from '../../../../../shared/server/d1';
import { callGemini, LIGHT_MODEL } from '../../../../../shared/server/ai';
import { aiFail, draftContext, ownDraft } from '../../../_draftContext';
import { parseJson } from '../../../_writing';
import { headingsOf, photoPickPrompt, readPhotoPicks } from '../../../_photoPicks';

// POST /api/drafts/:id/photo-picks → { thumb: {photo_id, why}, sections: [{heading, photo_id, why}] } · 저장하지 않는다
export const onRequestPost = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  const c = await draftContext(ctx.env, own.db, own.user, own.draft);
  if (!c.photos.length) return json({ error: '먼저 사진을 올려 주세요.' }, 400);
  if (!c.images.length) return json({ error: '사진 파일을 읽지 못했어요. 잠시 뒤 다시 시도해 주세요.' }, 400);
  const headings = headingsOf(own.draft.body);
  try {
    const { text } = await callGemini({ env: ctx.env, db: own.db, user: own.user, app: 'minilog', task: 'photo_picks', images: c.images, json: true, model: LIGHT_MODEL, prompt: photoPickPrompt(c.images.length, headings, own.draft.title) });
    const picks = readPhotoPicks(parseJson(text), c.images.length, headings);
    const idOf = (n: number) => (n ? c.photos[n - 1].id : null);
    return json({ thumb: { photo_id: idOf(picks.thumb.photo), why: picks.thumb.why }, sections: picks.sections.map(s => ({ heading: s.heading, photo_id: idOf(s.photo), why: s.why })) });
  } catch (error) { return aiFail(error); }
};
