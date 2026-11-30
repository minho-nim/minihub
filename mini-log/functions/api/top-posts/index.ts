import { json, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { naverKey } from '../../_naverApi';
import { cleanTopQuery, topPosts } from '../../_topPosts';

// GET /api/top-posts?q= → { connected, stats } · 계정의 네이버 키로 블로그 검색만(저장하지 않음)
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const q = cleanTopQuery(new URL(ctx.request.url).searchParams.get('q'));
  if (!q) return json({ error: '찾을 말을 적어 주세요.' }, 400);
  const key = await naverKey(ctx.env, auth.db, auth.session.user);
  if (!key) return json({ connected: false, stats: null });
  try {
    return json({ connected: true, stats: await topPosts(ctx.env, key, q) });
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'key') return json({ error: '네이버 API 키가 맞지 않거나 블로그 검색 사용 신청이 안 됐어요.' }, 400);
    if (code === 'limit') return json({ error: '오늘 네이버 검색을 너무 많이 불렀어요. 내일 다시 해 주세요.' }, 429);
    console.error(`top-posts ${e instanceof Error ? e.message.slice(0, 100) : ''}`);
    return json({ error: '상위 글을 불러오지 못했어요. 잠시 뒤 다시 해 주세요.' }, 502);
  }
};
