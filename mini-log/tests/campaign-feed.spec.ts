import { expect, test } from '@playwright/test';
import { CODE_D } from '../playwright.config';
import { login } from './helpers';
import { matchFeed, parseDinnerQueen } from '../functions/_campaignFeed';

const card = (id: string, title: string, provided: string, rest: string) =>
  `<a class="qz-dq-card__link opa-hover" href="/taste/${id}" title="${title} 신청하기"><p>방문</p></a><p class="qz-caption-kr color-placeholder ellipsis w-500">${provided}</p>${rest}`;

test('공개 공고 읽기 규칙: 지역·브랜드·제공 내용·남은 날·신청 수, 같은 공고는 한 번, 모양이 바뀌면 빈 목록, 조건 거르기', () => {
  const html = card('1', '[서울 송파][릴스] 김태완스시 송파본점', '식사권 25,000원', '<p>7</p><p>일 남음</p><p>신청 24</p>/<p>5</p>')
    + card('1', '[서울 송파] 중복', 'x', '')
    + card('2', '[릴스][이탈리코] 캡슐커피머신', '커피 &amp; 머신 &lt;b&gt;', '<p>오늘 마감</p>');
  const items = parseDinnerQueen(html);
  expect(items.map(i => i.id)).toEqual(['1', '2']);
  expect(items[0]).toMatchObject({ brand: '김태완스시 송파본점', region: '서울 송파', provided: '식사권 25,000원', days_left: 7, applied: 24, quota: 5, url: 'https://dinnerqueen.net/taste/1' });
  expect(items[0].tags).toEqual(expect.arrayContaining(['방문', '릴스']));
  expect(items[1]).toMatchObject({ brand: '이탈리코 캡슐커피머신', region: '', provided: '커피 & 머신 b', days_left: 0, applied: null });
  expect(parseDinnerQueen('<html>바뀐 모양</html>')).toEqual([]);
  expect(matchFeed(items, '송파', '').map(i => i.id)).toEqual(['1']);
  expect(matchFeed(items, '', '릴스, 배송').map(i => i.id)).toEqual(['1', '2']);
  expect(matchFeed(items, '부산', '맛집')).toEqual([]);
});

test('새 공고: 관심·신청 탭에서 내 지역·분야에 맞는 공고, 전체 보기, 관심에 담으면 관심 카드(신청 마감 계산), 로그인 없으면 막힘', async ({ page, request }) => {
  expect((await request.get('/api/campaigns/feed')).status()).toBe(401);
  await login(page, CODE_D);
  await page.goto('/#campaigns');
  await page.getByRole('tab', { name: '관심·신청' }).click();
  const summary = page.locator('.finder > summary');
  if (!(await page.locator('.finder').getAttribute('open') !== null)) await summary.click();
  await page.getByLabel('지역').fill('성수');
  await page.getByLabel('분야').fill('');
  const feed = page.getByRole('region', { name: /새 공고/ });
  await expect(feed).toContainText('내 조건 1개 / 3개');
  const row = feed.getByRole('listitem').filter({ hasText: '구름베이커리 성수점' });
  await expect(row).toContainText('D-3');
  await expect(row).toContainText('신청 12/5');
  await expect(row.getByRole('link', { name: '사이트에서 보기' })).toHaveAttribute('href', 'https://dinnerqueen.net/taste/9001');
  await feed.getByRole('button', { name: '전체 보기' }).click();
  await expect(feed.getByRole('listitem')).toHaveCount(3);
  await expect(feed).not.toContainText('<script>');
  await row.getByRole('button', { name: '관심에 담기' }).click();
  await expect(row.getByText('담김')).toBeVisible();
  const plus3 = new Date(Date.now() + 9 * 3600000 + 3 * 86400000).toISOString().slice(0, 10);
  const saved = await page.evaluate(async () => (await (await fetch('/api/campaigns')).json()).campaigns.find((c: { source_url: string }) => c.source_url === 'https://dinnerqueen.net/taste/9001'));
  expect(saved).toMatchObject({ brand: '구름베이커리 성수점', status: 'interested', apply_by: plus3 });
  await page.evaluate(async id => { await fetch(`/api/campaigns/${id}`, { method: 'DELETE' }); }, saved.id);
});
