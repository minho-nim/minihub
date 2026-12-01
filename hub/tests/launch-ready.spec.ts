import { expect, test, type Page } from '@playwright/test';
import { CODE_C } from '../playwright.config';

// 출시 준비(소유자 결정 2026-12-01): 허브 설정의 문의·의견·화면 오류 기록·빌드 줄, 없는 주소 안내
async function login(page: Page) {
  await page.goto('/');
  await page.getByLabel('로그인 코드').fill(CODE_C);
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page.locator('.scope')).toBeVisible();
}

test('허브 설정: 의견 보내기 → 내가 보낸 것, 화면 오류 기록(미니로그 것도 내 것이면), 빌드 줄', async ({ page, request }) => {
  expect((await request.get('/api/reports')).status()).toBe(401);
  await login(page);
  const err = `허브 시험 오류 ${Date.now()}`;
  await page.evaluate(async t => { await fetch('/api/reports', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'error', text: t, where: '#overview', version: 'test' }) }); }, err);
  await page.getByRole('link', { name: '설정', exact: true }).click();
  const fb = page.getByRole('region', { name: '문의·의견 보내기' });
  const msg = `허브 의견 ${Date.now()}`;
  await fb.getByLabel('문의·의견').fill(msg);
  await fb.getByRole('button', { name: '보내기' }).click();
  await expect(fb.getByRole('status')).toContainText('보냈어요');
  await fb.locator('summary', { hasText: '내가 보낸 것' }).click();
  await expect(fb).toContainText(msg);
  await page.reload();
  await page.getByRole('link', { name: '설정', exact: true }).click();
  await expect(page.getByRole('region', { name: /화면 오류 기록/ })).toContainText(err);
  await expect(page.locator('.app-version')).toContainText(/미니허브 빌드 \S+ · \d{4}-\d{2}-\d{2}/);
});

test('없는 주소는 "없는 화면" 안내', async ({ page }) => {
  await page.goto('/없는/주소');
  await expect(page.getByRole('heading', { name: '없는 화면이에요' })).toBeVisible();
  await expect(page.getByRole('link', { name: '처음으로' })).toHaveAttribute('href', '/');
});
