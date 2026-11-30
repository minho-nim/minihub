import { json, type HubContext } from '../../../../../shared/server/d1';
import { callGemini, LIGHT_MODEL } from '../../../../../shared/server/ai';
import { aiFail, ownDraft } from '../../../_draftContext';
import { parseJson } from '../../../_writing';
import { productKeywordPrompt, readKeywords } from '../../../_aiFind';
import { directionBlock, getDirection } from '../../../_direction';

// POST /api/drafts/:id/products → { keywords } : 원고에 맞는 제휴 상품 검색어 3개(AI). 검색은 사람이 눌러 쿠팡 공식 API로.
export const onRequestPost = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  if (!own.draft.title.trim() && !own.draft.body.trim()) return json({ error: '원고를 조금 쓴 뒤에 추천받을 수 있어요.' }, 400);
  try {
    const { text } = await callGemini({ env: ctx.env, db: own.db, user: own.user, app: 'minilog', task: 'affiliate_keywords', json: true, model: LIGHT_MODEL, prompt: `${productKeywordPrompt(own.draft.title, own.draft.body)}\n${directionBlock(await getDirection(own.db, own.user))}` });
    return json({ keywords: readKeywords(parseJson(text)) });
  } catch (error) { return aiFail(error); }
};
