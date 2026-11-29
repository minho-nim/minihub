import { json, readJson, type HubContext } from '../../../../../shared/server/d1';
import { callGemini, LIGHT_MODEL } from '../../../../../shared/server/ai';
import { aiFail, ownDraft } from '../../../_draftContext';
import { parseJson } from '../../../_writing';
import { readSynonyms, synonymPrompt } from '../../../_synonyms';

// POST /api/drafts/:id/synonyms { word } → { words } · 저장하지 않는다
export const onRequestPost = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  const body = await readJson(ctx.request);
  const word = typeof body?.word === 'string' ? body.word.trim().slice(0, 20) : '';
  if (!word) return json({ error: '바꿀 단어를 알려 주세요.' }, 400);
  try {
    const { text } = await callGemini({ env: ctx.env, db: own.db, user: own.user, app: 'minilog', task: 'synonyms', json: true, model: LIGHT_MODEL, prompt: synonymPrompt(word, `${own.draft.title}\n${own.draft.body}`) });
    return json({ words: readSynonyms(parseJson(text), word) });
  } catch (error) { return aiFail(error); }
};
