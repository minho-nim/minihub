import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft, pngPixels } from './helpers';

for (const width of [1400, 390]) test(`사진 개인정보 확인(1A, ${width}px): 기기 안 얼굴 찾기, 칸을 그려 흐리게(원본은 남음), 점검 줄이 채워진다`, async ({ page }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width, height: 900 });
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await login(page, CODE_C);
  const id = await newDraft(page);
  // 왼쪽 빨강·오른쪽 파랑 사진(얼굴 없음)
  const img = pngPixels(200, 120, x => (x < 100 ? [220, 30, 30] : [30, 30, 220]));
  await page.locator('input[type=file]').first().setInputFiles([{ name: 'a.png', mimeType: 'image/png', buffer: img }]);
  await expect(page.getByRole('img', { name: /^사진 1:/ })).toBeVisible();
  // 점검: 아직 확인 안 함
  const row = page.locator('section[aria-labelledby="d-check"] li', { hasText: '사진 개인정보 확인' });
  await expect(row).toContainText('확인 안 한 사진 1장');

  await page.getByRole('button', { name: /^개인정보 확인/ }).click();
  const dlg = page.getByRole('dialog', { name: '사진 개인정보 확인' });
  await dlg.getByRole('button', { name: '얼굴 찾기' }).click();
  await expect(dlg.getByRole('status').filter({ hasText: '찾은 얼굴이 없어요' })).toBeVisible({ timeout: 120000 }); // 모델이 이 기기에서 실제로 돈다
  await expect(dlg.getByText('사진 1 · 얼굴 0개')).toBeVisible();

  // 가운데(빨강·파랑 경계)에 칸을 그려 흐리게
  const pic = dlg.getByLabel('사진 1에 칸 그리기');
  const box = (await pic.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.7, { steps: 6 });
  await page.mouse.up();
  await expect(dlg.getByRole('button', { name: '사진 1 그린 칸 1 지우기' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await dlg.screenshot({ path: `test-results/privacy-${width}.png` });
  await dlg.getByRole('button', { name: '흐리게 (1칸)' }).click();
  await expect(dlg.getByRole('status').filter({ hasText: '1칸을 흐리게 했어요' })).toBeVisible();

  // 경계 근처(99,60)가 빨강·파랑 섞인 색으로, 칸 밖(10,60)은 그대로 빨강. 원본은 남는다
  const px = await page.evaluate(async id => {
    const photos = (await (await fetch(`/api/drafts/${id}/photos`)).json()).photos;
    const bmp = await createImageBitmap(await (await fetch(`/api/photos/${photos[0].id}?t=${Date.now()}`, { cache: 'no-store' })).blob());
    const c = new OffscreenCanvas(bmp.width, bmp.height); const ctx = c.getContext('2d')!; ctx.drawImage(bmp, 0, 0);
    const at = (x: number, y: number) => [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3);
    return { mid: at(99, 60), out: at(10, 60), orig: photos[0].has_orig };
  }, id);
  expect(px.mid[2]).toBeGreaterThan(60); // 빨강 칸에 파랑이 섞였다
  expect(px.out[0]).toBeGreaterThan(180); expect(px.out[2]).toBeLessThan(80);
  expect(px.orig).toBe(1);
  // 흐리게 취소(2026-12-18): 흐리게 하기 전 사진으로 돌아가고, 그렸던 칸도 다시 보인다
  await dlg.getByRole('button', { name: '흐리게 취소' }).click();
  await expect(dlg.getByRole('status').filter({ hasText: '흐리게 하기 전으로 되돌렸어요' })).toBeVisible();
  await expect(dlg.getByRole('button', { name: '사진 1 그린 칸 1 지우기' })).toBeVisible();
  await expect(dlg.getByRole('button', { name: '흐리게 취소' })).toHaveCount(0);
  const back = await page.evaluate(async id => {
    const photos = (await (await fetch(`/api/drafts/${id}/photos`)).json()).photos;
    const bmp = await createImageBitmap(await (await fetch(`/api/photos/${photos[0].id}?t=${Date.now()}`, { cache: 'no-store' })).blob());
    const c = new OffscreenCanvas(bmp.width, bmp.height); const ctx = c.getContext('2d')!; ctx.drawImage(bmp, 0, 0);
    return [...ctx.getImageData(95, 60, 1, 1).data].slice(0, 3);
  }, id);
  expect(back[0]).toBeGreaterThan(180); expect(back[2]).toBeLessThan(80); // 다시 빨강
  await dlg.getByRole('button', { name: '칸 모두 지우기' }).click();
  await expect(dlg.getByRole('button', { name: '사진 1 그린 칸 1 지우기' })).toHaveCount(0);
  await dlg.getByRole('button', { name: '닫기' }).first().click().catch(() => page.keyboard.press('Escape'));
  await expect(row).toHaveCount(0); // 다 확인하면 '못 지킨 것' 목록에서 빠진다
  expect(errs).toEqual([]);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
