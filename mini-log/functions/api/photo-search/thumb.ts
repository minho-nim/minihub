import { json, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { fetchImage, FIND_LIMITS, setFindTestOrigin } from '../../_photoFind';

// GET /api/photo-search/thumb?u=<https 그림 주소> → 그림(로그인한 사람만, 공개 https만, 1.5MB까지). 화면 보안 정책(img-src 'self')을 넓히지 않으려고 같은 출처로 보여 준다
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const u = new URL(ctx.request.url).searchParams.get('u') ?? '';
  const got = await fetchImage(u, FIND_LIMITS.thumbBytes, setFindTestOrigin(ctx.env));
  if ('error' in got) return json({ error: got.error }, 404);
  return new Response(got.bytes as unknown as BodyInit, { headers: { 'content-type': got.type, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff' } });
};
