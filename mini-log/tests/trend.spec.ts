import { expect, test } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login } from './helpers';

const MOCK = 'http://127.0.0.1:8898';
const calls = async () => (await (await fetch(`${MOCK}/__trend-calls`)).json()).calls as number;

for (const width of [1400, 390]) test(`네이버 검색량(5B+5A, ${width}px): 키 없으면 데이터랩 바로가기, 이 계정 키를 넣으면 주제마다 12주 막대, 하루 한 번만 부름, 다른 계정은 그대로`, async ({ page, context, browser }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width, height: 900 });
  await login(page, CODE_D);
  // 다른 시험이 남긴 블로그와 상관없이: 작년 글 블로그를 다시 연결하고, 수요 예측 첫 주제로 시험한다
  const topic = await page.evaluate(async () => {
    await fetch('/api/ideas/trend', { method: 'DELETE' });
    await fetch('/api/blog?blog_id=lastyear', { method: 'DELETE' });
    await fetch('/api/blog', { method: 'POST', body: JSON.stringify({ blog_id: 'lastyear' }) });
    await fetch('/api/blog/sync', { method: 'POST' });
    await fetch('/api/blog/posts/225000000001', { method: 'PUT', body: JSON.stringify({ views: 500 }) });
    return (await (await fetch('/api/ideas')).json()).demand.items[0]?.topic as string;
  });
  expect(topic).toBeTruthy();
  await page.goto('/#ideas');
  await page.getByRole('tab', { name: '시기', exact: true }).click(); // L3A 탭
  const row = page.locator('.demand').filter({ has: page.locator('b', { hasText: topic }) }).first();
  // 키 없음: 데이터랩 바로가기(누르면 검색어 복사)
  const link = row.getByRole('link', { name: /데이터랩에서 보기/ });
  await expect(link).toHaveAttribute('href', 'https://datalab.naver.com/keyword/trendSearch.naver');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  // 키 넣기(틀린 키 → 안내, 맞는 키 → 막대)
  const box = page.getByRole('group', { name: '네이버 검색량 키' });
  await box.getByRole('button', { name: '키 넣기' }).click();
  // 키 받는 법 그림 안내: 단계를 누르면 그림이 바뀌고, 어디에 붙여 넣는지 짝을 보여 준다
  const guide = box.getByRole('group', { name: '네이버 API 키 받는 법' });
  await expect(guide.getByRole('link', { name: /네이버 클라우드 열기/ })).toHaveAttribute('rel', 'noopener noreferrer');
  await guide.getByRole('button', { name: /인증 정보에서 두 줄 복사/ }).click();
  await expect(guide.locator('.ps-mark')).toHaveText('Client ID · Client Secret');
  await expect(guide.getByLabel('어디에 붙여 넣나요')).toContainText('Client Secret→ Client Secret 칸');
  // 브라우저가 미니로그 로그인 비밀번호를 채우지 않게
  await expect(box.getByLabel('Client Secret')).toHaveAttribute('autocomplete', 'new-password');
  await box.getByLabel('Client ID', { exact: true }).fill('test-id');
  await box.getByLabel('Client Secret').fill('wrong-secret');
  await box.getByRole('button', { name: '저장' }).click();
  await expect(page.getByRole('alert').filter({ hasText: '키가 맞지 않거나' })).toBeVisible();
  await page.evaluate(async () => { await fetch('/api/ideas/trend', { method: 'PUT', body: JSON.stringify({ client_id: 'test-id', client_secret: 'test-secret' }) }); });
  await page.reload();
  await page.goto('/#ideas');
  await page.getByRole('tab', { name: '시기', exact: true }).click(); // L3A 탭
  const bars = row.getByRole('img', { name: new RegExp(`최근 12주 검색량`) });
  await expect(bars).toBeVisible();
  await expect(row.getByRole('link', { name: /데이터랩에서 보기/ })).toHaveCount(0);
  await expect(box).toContainText('이 계정 키로 보는 중(화면에서 넣은 키)');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await row.screenshot({ path: `test-results/trend-${width}.png` });
  // 같은 주제는 하루 한 번만: 다시 열어도 네이버를 다시 부르지 않는다
  const before = await calls();
  await page.reload();
  await page.goto('/#ideas');
  await page.getByRole('tab', { name: '시기', exact: true }).click(); // L3A 탭
  await expect(bars).toBeVisible();
  expect(await calls()).toBe(before);
  // 오르는 주제는 '오르는 중'
  const up = await page.evaluate(async () => (await (await fetch(`/api/ideas/trend?topics=${encodeURIComponent('오르는 주제,보통 주제')}`)).json()).trends);
  expect(up.map((t: { topic: string; rising: boolean }) => [t.topic, t.rising])).toEqual([['오르는 주제', true], ['보통 주제', false]]);
  // 키는 계정마다: D가 넣은 키를 C는 쓰지 않는다, 비밀은 내려오지 않는다
  const raw = await page.evaluate(async () => JSON.stringify(await (await fetch('/api/ideas/trend')).json()));
  expect(raw).not.toContain('test-secret');
  const ctxC = await browser.newContext({ baseURL: test.info().project.use.baseURL });
  const pageC = await ctxC.newPage();
  await login(pageC, CODE_C);
  expect(await pageC.evaluate(async () => (await (await fetch('/api/ideas/trend?topics=a')).json()).connected)).toBe(false);
  await ctxC.close();
  await page.evaluate(async () => { await fetch('/api/ideas/trend', { method: 'DELETE' }); await fetch('/api/blog?blog_id=lastyear', { method: 'DELETE' }); });
});
