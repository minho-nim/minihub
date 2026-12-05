import { json, readJson, type HubContext } from '../../../../../shared/server/d1';
import { callGemini } from '../../../../../shared/server/ai';
import { LIMITS } from '../../../_drafts';
import { aiFail, ownDraft } from '../../../_draftContext';
import { parseJson } from '../../../_writing';
import { getChoice } from '../../../_keywords';
import { prepubPrompt, readPrepub } from '../../../_prepub';

// 발행 전 점검(K4)
// POST /api/drafts/:id/prepub { body } → { items: [{kind, from, to, why}] }  (원고는 바꾸지 않는다)
export const onRequestPost = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  const input = await readJson(ctx.request);
  const body = typeof input?.body === 'string' ? input.body.replace(/\r/g, '') : own.draft.body;
  if (body.replace(/\s/g, '').length < 100) return json({ error: '본문을 100자 이상 쓴 뒤 점검해 주세요.' }, 400);
  if (body.length > LIMITS.body) return json({ error: '본문이 너무 길어요.' }, 400);
  try {
    const { text } = await callGemini({ env: ctx.env, db: own.db, user: own.user, app: 'minilog', task: 'prepub', json: true,
      prompt: prepubPrompt({ title: own.draft.title, body, experience: own.draft.experience, keywords: await getChoice(own.db, own.user, own.draft.id) }) });
    return json({ items: readPrepub(parseJson(text), body) });
  } catch (error) { return aiFail(error); }
};
