import { json, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { cleanQuery, searchFree, searchNaver, setFindTestOrigin } from '../../_photoFind';
import { naverKey } from '../../_naverApi';

// GET /api/photo-search?q=&source=free|naver → { source, connected, results } · 저장하지 않는다
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const url = new URL(ctx.request.url);
  const q = cleanQuery(url.searchParams.get('q'));
  if (!q) return json({ error: '찾을 말을 적어 주세요.' }, 400);
  const source = url.searchParams.get('source') === 'naver' ? 'naver' : 'free';
  setFindTestOrigin(ctx.env);
  try {
    if (source === 'naver') {
      const key = await naverKey(ctx.env, auth.db, auth.session.user);
      if (!key) return json({ source, connected: false, results: [] });
      return json({ source, connected: true, results: await searchNaver(ctx.env, key, q) });
    }
    return json({ source, connected: true, results: await searchFree(ctx.env, q) });
  } catch (e) {
    if ((e as { code?: string }).code === 'key') return json({ error: '네이버 API 키가 맞지 않거나 이미지 검색 사용 신청이 안 됐어요.' }, 400);
    console.error(`photo-search ${source} ${e instanceof Error ? e.message.slice(0, 100) : ''}`);
    return json({ error: '사진을 찾지 못했어요. 잠시 뒤 다시 해 주세요.' }, 502);
  }
};
