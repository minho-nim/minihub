import { json, readJson, type HubContext } from '../../../../../shared/server/d1';
import { callGemini, LIGHT_MODEL } from '../../../../../shared/server/ai';
import { aiFail, ownDraft } from '../../../_draftContext';
import { parseJson } from '../../../_writing';
import { styleBlock, styleForDraft } from '../../../_style';
import { isReplyTone, readReplies, replyPrompt, splitComments } from '../../../_shortText';

// POST /api/drafts/:id/replies { comments, tone } → { replies } · 댓글 답글 초안(시안 4A).
// 저장하지 않고, 앱이 대신 달지 않는다. 사람이 골라 복사해 블로그에 직접 단다.
export const onRequestPost = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  const body = await readJson(ctx.request);
  const comments = splitComments(body?.comments);
  if (!comments.length) return json({ error: '답글을 쓸 댓글을 붙여 넣어 주세요.' }, 400);
  const tone = isReplyTone(body?.tone) ? body.tone : 'friendly';
  if (!own.draft.body.trim()) return json({ error: '원고 본문이 있어야 답글 초안을 쓸 수 있어요.' }, 400);
  try {
    const style = styleBlock(await styleForDraft(own.db, own.user, 'mine'));
    const { text } = await callGemini({ env: ctx.env, db: own.db, user: own.user, app: 'minilog', task: 'reply_drafts', json: true, model: LIGHT_MODEL,
      prompt: replyPrompt(tone, own.draft.title, own.draft.body, comments, style) });
    const replies = readReplies(parseJson(text), comments);
    if (!replies.length) return json({ error: 'AI 답을 읽지 못했어요. 다시 시도해 주세요.', code: 'bad_response' }, 502);
    return json({ replies });
  } catch (error) { return aiFail(error); }
};
