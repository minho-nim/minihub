import { json, readJson, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { callGemini } from '../../../../shared/server/ai';
import { naverKey } from '../../_naverApi';
import { aiFail } from '../../_draftContext';
import { parseJson } from '../../_writing';
import { cleanTopQuery, readSummary, summaryPrompt, topPosts } from '../../_topPosts';

// POST /api/top-posts/summary { q } → { summary: { covers: [{point, n}], adds: [] } }
// 계정의 네이버 키로 상위 글 제목·앞부분을 다시 받아(저장하지 않음) 계정의 Gemini로 짧게 정리한다.
export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const input = await readJson(ctx.request);
  const q = cleanTopQuery(input?.q);
  if (!q) return json({ error: '찾을 말을 적어 주세요.' }, 400);
  const key = await naverKey(ctx.env, auth.db, auth.session.user);
  if (!key) return json({ error: '네이버 API 키를 설정에 넣으면 쓸 수 있어요.' }, 400);
  let posts;
  try { posts = (await topPosts(ctx.env, key, q)).posts; }
  catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'key') return json({ error: '네이버 API 키가 맞지 않거나 블로그 검색 사용 신청이 안 됐어요.' }, 400);
    if (code === 'limit') return json({ error: '오늘 네이버 검색을 너무 많이 불렀어요. 내일 다시 해 주세요.' }, 429);
    return json({ error: '상위 글을 불러오지 못했어요. 잠시 뒤 다시 해 주세요.' }, 502);
  }
  if (posts.length < 2) return json({ error: '정리할 상위 글이 모자라요. 다른 말로 찾아 주세요.' }, 400);
  try {
    const { text } = await callGemini({ env: ctx.env, db: auth.db, user: auth.session.user, app: 'minilog', task: 'top_summary', json: true, prompt: summaryPrompt(q, posts) });
    const summary = readSummary(parseJson(text), posts.length);
    if (!summary.covers.length) return json({ error: 'AI가 정리하지 못했어요. 다시 시도해 주세요.', code: 'bad_response' }, 502);
    return json({ summary });
  } catch (error) { return aiFail(error); }
};
