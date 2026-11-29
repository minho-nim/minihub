import { expect, test, type Page } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, pngPixels, newDraft } from './helpers';
import { defaultPicks } from '../src/CardNews';

test('카드뉴스 사진 나누기: 첫 장은 1번 사진, 다음 장부터 차례로(모자라면 처음부터), 마지막 맺음 장은 사진 없이', () => {
  expect(defaultPicks(4, ['a', 'b'])).toEqual([['a'], ['b'], ['a'], []]);
  expect(defaultPicks(2, ['a'])).toEqual([['a'], ['a']]);
  expect(defaultPicks(3, [])).toEqual([[], [], []]);
});

/** 카드 캔버스 한 점의 색 */
const px = (page: Page, i: number, x: number, y: number) => page.evaluate(([i, x, y]) => [...(document.querySelectorAll('.card-canvas')[i] as HTMLCanvasElement).getContext('2d')!.getImageData(x, y, 1, 1).data].slice(0, 3), [i, x, y]);

test('카드뉴스 모양: 블로그형(흰 바탕+사진+아래 글, 첫 장 태그 칩·큰 제목)·여행형(사진 꽉+말풍선+번호 이름표+작은 사진), 장마다 사진 고르기', async ({ page }) => {
  await login(page, CODE_C);
  await newDraft(page);
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash));
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  const red = pngPixels(60, 60, () => [210, 40, 40]), blue = pngPixels(60, 60, () => [40, 40, 210]);
  await page.locator('input[type=file]').first().setInputFiles([{ name: 'r.png', mimeType: 'image/png', buffer: red }, { name: 'b.png', mimeType: 'image/png', buffer: blue }]);
  await expect(page.getByRole('img', { name: /^사진 2:/ })).toBeVisible();
  await page.getByLabel('제목').fill('엄마랑 도쿄여행 1일차');
  await page.getByLabel('본문').fill('■ 판샤오샤오 와이탄점\n처음 보는 스타일이라 다시 먹고 싶은 곳이에요.\n버터 향이 정말 진해요.');
  await page.getByLabel('해시태그').fill('#엄마랑 #도쿄여행');
  { const t = page.getByRole('button', { name: /다른 곳에도 올리기/ }); if (await t.getAttribute('aria-expanded') !== 'true') await t.click(); }
  await page.getByRole('button', { name: '카드뉴스 7장 만들기' }).click();
  await expect(page.locator('.card-canvas')).toHaveCount(7);

  // 사진이 있으면 블로그형이 먼저
  const styles = page.getByRole('group', { name: '카드 모양' });
  await expect(styles.getByRole('button', { name: /블로그형/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('img', { name: '카드 1: 엄마랑 도쿄여행 1일차' })).toBeVisible();
  // 2번 카드: 흰 바탕(왼쪽 위) + 가운데 위쪽에 고른 사진(2번 = 파랑)
  await expect.poll(() => px(page, 1, 20, 20)).toEqual([255, 255, 255]);
  await expect.poll(async () => (await px(page, 1, 540, 400))[2]).toBeGreaterThan(150);
  // 첫 장: 사진(빨강) 꽉 + 아래가 어두워짐
  await expect.poll(async () => (await px(page, 0, 540, 200))[0]).toBeGreaterThan(150);
  expect((await px(page, 0, 540, 1340))[0]).toBeLessThan(80);

  // 2번 카드에 빨강 사진을 더하면 사진 2장이 나란히(왼쪽 파랑, 오른쪽 빨강)
  const pick2 = page.getByRole('group', { name: '카드 2 사진' });
  await pick2.getByRole('button', { name: /^카드 2에 사진 1/ }).click();
  await expect(pick2.getByRole('button', { name: '카드 2에 사진 1(2번째)' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await px(page, 1, 300, 450))[2]).toBeGreaterThan(150);
  await expect.poll(async () => (await px(page, 1, 780, 450))[0]).toBeGreaterThan(150);

  // 여행형: 사진 꽉(왼쪽 위도 사진색) + 왼쪽 아래 회색 이름표 + 둘째 사진은 오른쪽 아래 작게
  await styles.getByRole('button', { name: /여행형/ }).click();
  await expect.poll(async () => (await px(page, 1, 20, 20))[2]).toBeGreaterThan(150); // 파랑 꽉
  const tag = await px(page, 1, 90, 1220);
  expect(Math.min(...tag)).toBeGreaterThan(180); // 회색 이름표
  await expect.poll(async () => (await px(page, 1, 860, 1000))[0]).toBeGreaterThan(150); // 오른쪽 아래 작은 빨강 사진
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  // 글 카드: 사진 고르기 줄이 없다
  await styles.getByRole('button', { name: '글 카드' }).click();
  await expect(page.getByRole('group', { name: '카드 2 사진' })).toHaveCount(0);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});

test('여행형 첫 장 음식 콜라주: 첫 사진은 배경, 나머지에서 음식만 오려(이 기기 안 모델) 정해 둔 자리에 흩어 붙인다', async ({ page }) => {
  test.setTimeout(150000);
  await login(page, CODE_C);
  const id = await newDraft(page);
  const bg = pngPixels(120, 120, () => [30, 40, 90]); // 남색 배경 사진
  const food = pngPixels(240, 180, (x, y) => (Math.hypot(x - 120, y - 90) < 55 ? [235, 120, 30] : [255, 255, 255])); // 흰 바탕 위 주황 원(음식 대신)
  await page.locator('input[type=file]').first().setInputFiles([{ name: 'bg.png', mimeType: 'image/png', buffer: bg }, { name: 'f1.png', mimeType: 'image/png', buffer: food }]);
  await expect(page.getByRole('img', { name: /^사진 2:/ })).toBeVisible();
  await page.getByLabel('제목').fill('상하이에서 먹고 온 것들');
  await page.getByLabel('본문').fill('■ 판샤오샤오\n꼬치가 맛있어요.');
  { const t = page.getByRole('button', { name: /다른 곳에도 올리기/ }); if (await t.getAttribute('aria-expanded') !== 'true') await t.click(); }
  await page.getByRole('button', { name: '카드뉴스 7장 만들기' }).click();
  await page.getByRole('group', { name: '카드 모양' }).getByRole('button', { name: /여행형/ }).click();
  // 첫 장에 음식 사진도 고른다(배경 → 음식 순서)
  await page.getByRole('group', { name: '카드 1 사진' }).getByRole('button', { name: /^카드 1에 사진 2/ }).click();
  // 오리기 전: 둘째 사진(흰 바탕)이 왼쪽 아래 상자로 → 콜라주 자리(오른쪽 위)는 아직 배경색
  await expect.poll(async () => (await px(page, 0, 780, 470))[2]).toBeGreaterThan(60);
  await page.getByRole('button', { name: '첫 장 음식 콜라주' }).click();
  await expect(page.getByRole('status').filter({ hasText: '음식·제품만 오려서' })).toBeVisible({ timeout: 120000 });
  // 콜라주 첫 자리(오른쪽 위)에 주황 음식만, 흰 바탕은 없이(배경 남색이 그대로 보이는 곳이 있다)
  await expect.poll(async () => { const c = await px(page, 0, 780, 470); return c[0] > 180 && c[2] < 90; }, { timeout: 10000 }).toBe(true);
  const edge = await px(page, 0, 780 + 200, 470 - 140); // 자리 모서리 밖: 오려낸 흰 바탕이 아니라 배경
  expect(edge[0] < 120 && edge[2] > 60).toBe(true);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
