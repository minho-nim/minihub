import { json, readJson, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { fetchPublicHtml, pageMeta } from '../../../../shared/server/publicPage';
import { createCampaign } from '../../_campaigns';
import { applyByFrom } from '../../_campaignUrl';

// POST /api/campaigns/from-url { url } → { campaign } : 본 공고를 '관심'으로 담기(시안 1B). 신청은 그 사이트에서 사람이 한다.
export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const raw = (await readJson(ctx.request))?.url;
  const url = typeof raw === 'string' ? raw.trim() : '';
  const testOrigin = typeof ctx.env.PHOTO_TEST_ORIGIN === 'string' ? ctx.env.PHOTO_TEST_ORIGIN : '';
  if (!(/^https:\/\//.test(url) || (testOrigin && url.startsWith(`${testOrigin}/`))) || url.length > 500) return json({ error: 'https://로 시작하는 공고 주소를 붙여 넣어 주세요.' }, 400);

  const dup = await auth.db.prepare('SELECT id FROM minilog_campaigns WHERE user = ? AND source_url = ?').bind(auth.session.user, url).first<{ id: string }>();
  if (dup) return json({ error: '이미 담은 공고예요.' }, 409);
  const page = await fetchPublicHtml(url, 600_000, testOrigin);
  if (!page) return json({ error: '이 공고는 읽을 수 없어요(로그인해야 보이거나 공개 https 페이지가 아니에요). 제목·마감을 직접 적어 주세요.', code: 'fetch_failed' }, 422);
  const meta = pageMeta(page.html, page.url);
  const text = page.html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const brand = (meta.site || page.url.hostname).slice(0, 60);
  const c = await createCampaign(auth.db, auth.session.user, {
    kind: 'sponsor', status: 'interested', brand, title: (meta.title || '체험단 공고').slice(0, 100), provided: meta.description.slice(0, 200),
    source_url: url, apply_by: applyByFrom(text, today), memo: `주소로 담음 · ${page.url.hostname}`,
  });
  if (typeof c === 'string') return json({ error: c }, 400);
  return json({ campaign: c });
};
