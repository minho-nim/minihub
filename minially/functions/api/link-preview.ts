// POST /api/link-preview { url } → { title, description, site, url } : 메모에 붙인 공개 https 페이지의 제목·설명만 읽어 준다.
// 로그인: 미니어리 동기화 코드(Bearer). 주소·내용은 서버에 저장하지 않는다. 글자로만 돌려주고 화면은 글자로만 그린다.
import { json, ensureSchema, spaceFor, blocked, recordFailure, tooManyResponse, type Context } from '../_lib';
import { fetchPublicHtml, pageMeta } from '../../../shared/server/publicPage';

export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DB) return json({ error: '서버 설정이 아직 끝나지 않았습니다.' }, 503);
  await ensureSchema(env.DB);
  if (await blocked(env.DB, request)) return tooManyResponse();
  if (!(await spaceFor(request, env))) { await recordFailure(env.DB, request); return json({ error: '로그인이 필요해요.' }, 401); }
  let body: { url?: unknown } | null = null;
  try { body = await request.json(); } catch { body = null; }
  const raw = typeof body?.url === 'string' ? body.url.trim() : '';
  const testOrigin = typeof (env as { LINK_TEST_ORIGIN?: unknown }).LINK_TEST_ORIGIN === 'string' ? (env as { LINK_TEST_ORIGIN: string }).LINK_TEST_ORIGIN : '';
  if (!raw || raw.length > 2000) return json({ error: '주소를 확인해 주세요.', code: 'bad_url' }, 400);
  const page = await fetchPublicHtml(raw, 300_000, testOrigin);
  if (!page) return json({ error: '이 주소는 미리 볼 수 없어요(공개 https 페이지만).', code: 'fetch_failed' }, 422);
  const meta = pageMeta(page.html, page.url);
  return json({ ...meta, url: page.url.toString() });
};
