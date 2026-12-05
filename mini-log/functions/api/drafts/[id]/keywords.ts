import { json, readJson, type HubContext } from '../../../../../shared/server/d1';
import { callGemini } from '../../../../../shared/server/ai';
import { LIMITS } from '../../../_drafts';
import { aiFail, ownDraft } from '../../../_draftContext';
import { parseJson } from '../../../_writing';
import { cleanChoice, getChoice, keywordPrompt, readCandidates, saveChoice, verifyCandidates } from '../../../_keywords';

// 키워드 고르기(K1)
// GET  /api/drafts/:id/keywords → { choice }  (고른 메인·서브)
// POST /api/drafts/:id/keywords { experience? } → { connected, candidates, note }  (AI 5개 + 네이버 키가 있으면 '확인됨')
// PUT  /api/drafts/:id/keywords { main, subs } → { choice } · DELETE → 고른 것 지우기
export const onRequestGet = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  return json({ choice: await getChoice(own.db, own.user, own.draft.id) });
};

export const onRequestPost = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  const body = await readJson(ctx.request);
  const experience = typeof body?.experience === 'string' ? body.experience.trim() : own.draft.experience.trim();
  if (experience.length < 10 && own.draft.title.trim().length < 2) return json({ error: '제목이나 경험(10자 이상)을 먼저 적어 주세요.' }, 400);
  if (experience.length > LIMITS.experience) return json({ error: '경험 글이 너무 길어요.' }, 400);
  try {
    const { text } = await callGemini({ env: ctx.env, db: own.db, user: own.user, app: 'minilog', task: 'keywords', json: true,
      prompt: keywordPrompt({ title: own.draft.title, experience, postType: own.draft.post_type }) });
    const list = readCandidates(parseJson(text));
    if (!list.length) return json({ error: 'AI가 키워드를 고르지 못했어요. 다시 해 주세요.', code: 'bad_response' }, 502);
    return json(await verifyCandidates(ctx.env, own.db, own.user, list));
  } catch (error) { return aiFail(error); }
};

export const onRequestPut = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  const choice = cleanChoice(await readJson(ctx.request));
  if (!choice) return json({ error: '메인 키워드를 하나 골라 주세요.' }, 400);
  await saveChoice(own.db, own.user, own.draft.id, choice);
  return json({ choice });
};

export const onRequestDelete = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  await saveChoice(own.db, own.user, own.draft.id, null);
  return json({ choice: null });
};
