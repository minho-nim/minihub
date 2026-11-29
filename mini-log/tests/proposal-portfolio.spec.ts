import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login } from './helpers';
import { anglesFor, defaultMail, matchPosts, openingOf, pickAngle, type PortfolioPost, type ProposalForm, type ProposalStats } from '../src/proposalKit';

const form: ProposalForm = { blog_name: '토몽이의 동네 기록', topic: '동네 카페', intro: '솔직한 동네 기록', about: '', audience: '서울에 사는 20~30대', strengths: '', offers: '- 체험단', cases: '', price: '', show_price: false, contact_email: 'me@example.com', contact_extra: '' };
const stats: ProposalStats = { blogs: ['myblog'], posts_total: 12, posts_per_month: 4, avg_views: 1234, with_stats: 5, top: [], tags: [], sponsor_done: 2, brands: [] };
const post = (key: string, title: string, tags: string[], views: number | null): PortfolioPost => ({ key, title, url: `https://blog.naver.com/me/${key}`, published_on: '2026-11-01', summary: '', tags, views, likes: null, cover: null });
const posts = [post('1', '앰플 한 달 사용기', ['뷰티'], 100), post('2', '동네 빵집 소금빵 후기', ['빵집', '소금빵'], 1200), post('3', '겨울 카페 투어 3곳', ['카페'], 800)];
const pitch = { brand: '○○베이커리', product: '소금빵 신메뉴', reason: '빵집 글을 자주 써요', schedule: '' };

test('업체마다 다른 제안: 비슷한 글 먼저 고르고, 시작 방식은 최근 제안과 다르게, 메일에 글 소개가 들어간다', () => {
  // 업체·제품 낱말(소금빵·빵집)과 겹치는 글이 먼저, 그다음 조회수
  expect(matchPosts(posts, '○○베이커리 소금빵 신메뉴 빵집').map(r => r.post.key)).toEqual(['2', '3', '1']);
  expect(matchPosts(posts, '').map(r => r.post.key)).toEqual(['2', '3', '1']); // 업체 정보가 없으면 조회수 순

  // 시작 방식: 쓸 수 있는 것 중 최근 3번에 안 쓴 것
  const all = anglesFor(form, stats, posts);
  expect(all).toEqual(['reason', 'post', 'reader', 'numbers']);
  expect(pickAngle(all, [])).toBe('reason');
  expect(pickAngle(all, ['reason'])).toBe('post');
  expect(pickAngle(all, ['post', 'reason', 'reader'])).toBe('numbers');
  expect(anglesFor({ ...form, audience: '' }, { ...stats, avg_views: null, posts_per_month: 0, sponsor_done: 0 }, [])).toEqual(['reason']);

  const picked = [posts[1], posts[2]];
  const byReason = defaultMail(form, stats, '토마토', pitch, { angle: 'reason', posts: picked });
  const byPost = defaultMail(form, stats, '토마토', pitch, { angle: 'post', posts: picked });
  const byReader = defaultMail(form, stats, '토마토', pitch, { angle: 'reader', posts: picked });
  const byNumbers = defaultMail(form, stats, '토마토', pitch, { angle: 'numbers', posts: picked });
  // 첫머리가 모두 다르다
  const openings = [byReason, byPost, byReader, byNumbers].map(m => openingOf(m.body));
  expect(new Set(openings).size).toBe(4);
  expect(openingOf(byPost.body)).toBe('최근 「동네 빵집 소금빵 후기」(조회 1,200회) 글을 쓴 동네 카페 블로거 토마토입니다. 「토몽이의 동네 기록」을 운영하고 있어요.');
  expect(openingOf(byReader.body)).toBe('「토몽이의 동네 기록」을 찾는 분들은 주로 서울에 사는 20~30대예요. 이 블로그를 운영하는 토마토입니다.');
  expect(openingOf(byNumbers.body)).toMatch(/^글 평균 조회수 1,234회 · 한 달에 글 4개 정도 · 협찬 진행 2건인 동네 카페 블로그/);
  // 고른 글은 링크와 함께(첫머리에 쓴 글은 아래에 다시 안 씀)
  expect(byReason.body).toContain('비슷한 글을 이렇게 썼어요\n- 동네 빵집 소금빵 후기(조회 1,200회): https://blog.naver.com/me/2\n- 겨울 카페 투어 3곳(조회 800회): https://blog.naver.com/me/3');
  expect(byPost.body).toContain('이런 글도 썼어요\n- 겨울 카페 투어 3곳');
  expect(byPost.body.match(/소금빵 후기/g)).toHaveLength(1);
  // 숫자·독자로 시작하면 아래 '도움이 되는 점'에서 같은 줄을 되풀이하지 않는다
  expect(byNumbers.body.match(/글 평균 조회수/g)).toHaveLength(1);
  expect(byReader.body).not.toContain('- 주요 독자:');
  // 사실 줄(제안 대상·방식·회신)은 어느 방식이든 들어간다
  for (const m of [byReason, byPost, byReader, byNumbers]) {
    expect(m.body).toContain('소금빵 신메뉴를 직접 경험하고');
    expect(m.body).toContain('- 방식: 체험단');
    expect(m.body).toContain('블로그 소개서(PDF)를 첨부했어요.');
    expect(m.body).not.toMatch(/\n{3,}/);
  }
});

test('제안 화면: 업체와 비슷한 내 글이 자동으로 골라져 메일·제안서 카드에 들어가고, 보낸 걸로 기록하면 다음 업체는 다른 방식으로 시작하고 AI 다듬기도 첫머리를 피한다', async ({ page }) => {
  await login(page, CODE_C);
  const ids = await page.evaluate(async () => {
    const send = (url: string, method: string, body: unknown) => fetch(url, { method, body: JSON.stringify(body) }).then(r => r.json());
    await send('/api/blog', 'POST', { blog_id: 'myblog' });
    await send('/api/blog/sync', 'POST', { blog_id: 'myblog' });
    await send('/api/blog/posts/223000000001', 'PUT', { views: '1200', likes: '30', comments: '4' });
    await send('/api/blog/posts/223000000002', 'PUT', { views: '800', likes: '20', comments: '2' });
    // 이전 시험이 남긴 제안 기록을 지워 첫 제안부터 시작
    const { campaigns } = await (await fetch('/api/campaigns')).json();
    for (const c of campaigns as { id: string; pitch: unknown }[]) if (c.pitch) await fetch(`/api/campaigns/${c.id}`, { method: 'DELETE' });
    return [(await send('/api/campaigns', 'POST', { kind: 'sponsor', brand: '사례시험카페', title: '겨울 체험단', amount: 0, status: 'posted' })).campaign.id as string];
  });
  await page.getByRole('button', { name: '협찬', exact: true }).click();
  { const t = page.getByRole('button', { name: '협찬 메뉴' }); if (await t.getAttribute('aria-expanded') !== 'true') await t.click(); }
  await page.getByRole('button', { name: '제안서·메일 만들기' }).click();
  await expect(page.getByRole('heading', { name: '협찬 제안하기' })).toBeVisible();

  await page.getByLabel('업체 이름').fill('○○베이커리');
  await page.getByLabel('제안할 제품·서비스(선택)').fill('소금빵 신메뉴');
  const picks = page.getByRole('list', { name: '보여 줄 내 글' });
  await expect(picks.getByRole('listitem').first()).toContainText('동네 빵집 소금빵 후기');
  await expect(picks.getByRole('listitem').first()).toContainText('비슷해요');
  // 자동으로는 업체와 겹치는 글만(관계없는 앰플 글은 안 고름). 직접 더 고를 수 있다
  await expect(picks.getByRole('checkbox', { checked: true })).toHaveCount(1);
  await expect(picks.getByRole('listitem').filter({ hasText: '앰플 한 달 사용기' }).getByRole('checkbox')).not.toBeChecked();
  await picks.getByRole('listitem').filter({ hasText: '겨울 카페 투어 3곳' }).getByRole('checkbox').check();
  await expect(page.getByLabel('메일 시작 방식')).toHaveValue('auto');
  await expect(page.getByLabel('본문')).toHaveValue(/비슷한 글을 이렇게 썼어요\n- 동네 빵집 소금빵 후기\(조회 1,200회\): https:\/\/blog\.naver\.com\/myblog\/223000000001\n- 겨울 카페 투어 3곳\(조회 800회\)/);
  await expect(page.getByLabel('본문')).not.toHaveValue(/앰플 한 달 사용기/);

  // 제안서: 이 업체용 머리말·글 카드·실제 진행 사례
  await page.getByRole('tablist', { name: '미리보기' }).getByRole('tab', { name: '제안서 PDF' }).click();
  const doc = page.locator('.proposal-doc');
  await expect(doc.locator('.pd-kicker')).toContainText('○○베이커리 협찬 제안서');
  await expect(doc.locator('.pd-pitch')).toContainText('○○베이커리 · 소금빵 신메뉴');
  await expect(doc.locator('.pd-posts li')).toHaveCount(2);
  await expect(doc.locator('.pd-posts li').first()).toContainText('blog.naver.com/myblog/223000000001');
  await expect(doc).toContainText('사례시험카페');

  // 보낸 걸로 기록 → 첫머리·방식이 남는다
  await page.getByRole('button', { name: '보낸 걸로 기록' }).click();
  await expect(page.getByRole('button', { name: '기록함 ✓' })).toBeVisible();
  const logged = await page.evaluate(async () => ((await (await fetch('/api/campaigns')).json()).campaigns as { brand: string; pitch: { angle?: string; opening?: string } | null }[]).find(c => c.brand === '○○베이커리')?.pitch);
  expect(logged).toMatchObject({ angle: 'reason' });
  expect(logged?.opening).toContain('운영하는');

  // 다음 업체: 다른 방식으로 시작하고, AI 다듬기는 지난 첫머리를 피하게 한다
  await page.reload();
  await expect(page.getByRole('heading', { name: '협찬 제안하기' })).toBeVisible();
  await page.getByLabel('업체 이름').fill('△△카페');
  await expect(page.getByLabel('메일 시작 방식').locator('option').first()).toHaveText(/자동: 비슷한 내 글 먼저/);
  await expect(page.getByLabel('본문')).toHaveValue(/\n최근 「/);
  await page.getByLabel('메일 시작 방식').selectOption('numbers');
  await expect(page.getByLabel('본문')).toHaveValue(/^안녕하세요, △△카페 담당자님\.\n글 평균 조회수/);
  await page.getByRole('button', { name: 'AI로 다듬기' }).click();
  await expect(page.getByLabel('본문')).toHaveValue(/\(첫머리 피함\)/);

  await page.evaluate(async list => {
    const { campaigns } = await (await fetch('/api/campaigns')).json();
    for (const c of campaigns as { id: string; brand: string }[]) if (list.includes(c.id) || c.brand === '○○베이커리') await fetch(`/api/campaigns/${c.id}`, { method: 'DELETE' });
  }, ids);
});
