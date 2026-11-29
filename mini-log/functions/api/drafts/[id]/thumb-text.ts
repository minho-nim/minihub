import { json, type HubContext } from '../../../../../shared/server/d1';
import { callGemini, LIGHT_MODEL } from '../../../../../shared/server/ai';
import { aiFail, ownDraft } from '../../../_draftContext';
import { parseJson } from '../../../_writing';
import { readThumbText, thumbTextPrompt } from '../../../_thumbText';

// POST /api/drafts/:id/thumb-text → { title, accent, sub, brand, tip, bubble } · 저장하지 않는다(화면에서 고쳐 쓴다)
export const onRequestPost = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  const d = own.draft;
  if (!(d.title.trim() || d.body.trim() || d.experience.trim())) return json({ error: '제목이나 본문을 먼저 적어 주세요.' }, 400);
  try {
    const { text } = await callGemini({ env: ctx.env, db: own.db, user: own.user, app: 'minilog', task: 'thumb_text', json: true, model: LIGHT_MODEL, prompt: thumbTextPrompt(d.title, d.body, d.experience) });
    const out = readThumbText(parseJson(text), `${d.title}\n${d.body}\n${d.experience}`);
    if (!out) return json({ error: 'AI가 글자를 짜지 못했어요. 다시 눌러 주세요.', code: 'bad_response' }, 502);
    return json(out);
  } catch (error) { return aiFail(error); }
};
