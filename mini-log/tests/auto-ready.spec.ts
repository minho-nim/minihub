// 썸네일 자동 준비(시안 1A)·첫 화면 '자동으로 해 둔 일'(시안 3) · 2026-12-04 소유자 요청 "사람 손 덜 타게"
import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft, pngPixels } from './helpers';

test('제목·사진이 생기면 썸네일을 열지 않아도 시안이 준비되고, 추천 시안을 누르면 편집기가 그 시안으로 열린다 → 첫 화면에 자동으로 해 둔 일', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await login(page, CODE_C);
  const id = await newDraft(page);
  // 사진·제목 전에는 준비하지 않는다
  expect((await page.evaluate(async id => (await fetch(`/api/drafts/${id}/thumb-auto`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, id))).toBe(400);
  errors.length = 0; // 위의 400은 일부러 보낸 요청
  await page.locator('input[type=file]').first().setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: pngPixels(240, 180, (x, y) => [200 - (x % 50), 150, 120 + (y % 30)]) });
  await expect(page.getByText('1/20장')).toBeVisible();
  await page.getByLabel('제목').fill('성수 소금빵 맛집');
  await expect(page.getByText('저장됨')).toBeVisible();
  const ready = page.getByRole('group', { name: '준비된 썸네일' });
  await expect(ready).toBeVisible({ timeout: 30000 });
  await expect(ready.getByRole('button', { name: /^시안 \d: .*\(추천\)$/ })).toHaveCount(1);
  await expect(ready.getByRole('button', { name: /^시안 8: 자막 레시피 · 포인트 컬러 \(추천\)$/ })).toBeVisible(); // 가짜 AI가 'pink'를 고름
  await expect(ready).toContainText('AI가 글자와 꾸미기를 골랐어요');
  // 같은 제목이면 저장해 둔 것을 돌려준다(AI를 다시 부르지 않음)
  const again = await page.evaluate(async id => (await fetch(`/api/drafts/${id}/thumb-auto`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json(), id);
  expect(again.cached).toBe(true);
  await ready.getByRole('button', { name: '5장 더 보기' }).click();
  await expect(ready.locator('.thumb-draft')).toHaveCount(8);
  for (const w of [1400, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await ready.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/thumb-ready-${w}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await ready.getByRole('button', { name: '추천 시안 이대로 쓰기' }).click();
  await expect(page.getByLabel('글자 내용')).toHaveValue('성수 소금빵\n오픈런 후기');
  await expect(page.locator('details.deco-pick').getByRole('button', { name: /포인트 컬러/ })).toHaveAttribute('aria-pressed', 'true');
  // 첫 화면: 자동으로 해 둔 일
  await page.goto('/#drafts');
  const box = page.getByRole('region', { name: /자동으로 해 둔 일/ });
  await expect(box).toContainText(/썸네일 시안 준비 · 원고 \d+개/);
  await page.emulateMedia({ reducedMotion: 'reduce' }); // 스크린샷이 움직이는 중간에 찍히지 않게
  for (const w of [1400, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/#drafts');
    await expect(page.getByRole('region', { name: /자동으로 해 둔 일/ })).toBeVisible();
    await expect(page.getByRole('region', { name: '이번 주' })).toBeVisible();
    await page.waitForTimeout(800); // 카드가 떠오르는 움직임이 끝난 뒤
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/home-auto-${w}.png`, fullPage: true });
  }
  expect(errors).toEqual([]);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
