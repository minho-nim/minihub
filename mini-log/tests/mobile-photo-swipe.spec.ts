// 2026-12-23 소유자: "미니로그 모바일에서 사진이 안 들어가", "밀어서 삭제가 있어야 하지 않을까"
import { expect, test, type Locator, type Page } from '@playwright/test';
import { CODE_D } from '../playwright.config';
import { login, newDraft, pngPixels } from './helpers';

const call = (page: Page, path: string, method = 'GET', body?: unknown) => page.evaluate(async ([p, m, b]) => {
  const r = await fetch(p as string, { method: m as string, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
  return { status: r.status, data: await r.json().catch(() => null) };
}, [path, method, body] as const);

// 손가락으로 옆으로 미는 동작(touch 포인터)
async function swipe(row: Locator, dx: number) {
  const box = (await row.boundingBox())!;
  const y = box.y + box.height / 2, x0 = box.x + box.width - 40;
  await row.evaluate((el, { x0, y, dx }) => {
    const ev = (type: string, x: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: 7, clientX: x, clientY: y, isPrimary: true }));
    ev('pointerdown', x0);
    for (let i = 1; i <= 6; i++) ev('pointermove', x0 + (dx * i) / 6);
    ev('pointerup', x0 + dx);
  }, { x0, y, dx });
}

test('휴대폰: 사진을 createImageBitmap으로 못 열어도(아이폰 사파리) <img>로 열어 올린다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    // 아이폰 사파리처럼 회전 옵션이 붙은 createImageBitmap이 실패하는 경우
    const real = window.createImageBitmap.bind(window);
    (window as unknown as { createImageBitmap: unknown }).createImageBitmap = (src: ImageBitmapSource, ...rest: unknown[]) =>
      rest.length ? Promise.reject(new DOMException('not supported', 'InvalidStateError')) : real(src);
  });
  await login(page, CODE_D);
  const id = await newDraft(page);
  await page.locator('input[type=file][multiple]').setInputFiles([
    { name: 'IMG_0001.png', mimeType: 'image/png', buffer: pngPixels(320, 240, (x, y) => [200, 120 + (x % 40), 90 + (y % 30)]) },
    { name: 'IMG_0002.png', mimeType: 'image/png', buffer: pngPixels(240, 320, () => [40, 120, 200]) },
  ]);
  await expect(page.getByText('2/20장')).toBeVisible();
  await expect(page.getByText(/이 사진 형식은 열 수 없어요/)).toHaveCount(0);
  const photos = (await call(page, `/api/drafts/${id}/photos`)).data.photos as { width?: number; height?: number }[];
  expect(photos).toHaveLength(2);
  await call(page, `/api/drafts/${id}`, 'DELETE');
});

test('휴대폰 내 글: 원고 줄을 왼쪽으로 밀면 지우기 버튼, 누르면 지우고 되돌릴 수 있다. 위아래·짧게 밀면 안 지움', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await login(page, CODE_D);
  const ids: string[] = [];
  for (const t of ['밀어 지울 원고', '남길 밀기 원고']) { const id = (await call(page, '/api/drafts', 'POST', {})).data.draft.id; await call(page, `/api/drafts/${id}`, 'PUT', { title: t }); ids.push(id); }
  await page.reload();
  await page.goto('/#mine');
  const list = page.getByRole('table', { name: '내 글' });
  const row = list.locator('tr', { hasText: '밀어 지울 원고' });
  await expect(row).toBeVisible();
  const del = row.getByRole('button', { name: '지우기' });
  await expect(del).toBeHidden();
  // 조금만 밀면 제자리로
  await swipe(row, -20);
  await expect(del).toBeHidden();
  // 끝까지 밀면 지우기 버튼이 보이고, 원고는 열리지 않는다
  await swipe(row, -120);
  await expect(del).toBeVisible();
  await expect(page).toHaveURL(/#mine/);
  await expect.poll(async () => { const b = (await del.boundingBox())!; return b.x + b.width; }).toBeLessThanOrEqual(391); // 미끄러지는 움직임이 끝나면 화면 안에 들어온다
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: 'test-results/mine-swipe-390.png' });
  // 오른쪽으로 다시 밀면 닫힘
  await swipe(row, 120);
  await expect(del).toBeHidden();
  await swipe(row, -120);
  await del.click();
  await expect(page.getByText('원고 1개를 지웠어요')).toBeVisible();
  await expect(list).not.toContainText('밀어 지울 원고');
  await expect(list).toContainText('남길 밀기 원고');
  await page.getByRole('button', { name: '되돌리기' }).click();
  await expect(list).toContainText('밀어 지울 원고');
  // 넓은 화면에는 밀기 버튼이 없다(여러 개 지우기를 씀)
  await page.setViewportSize({ width: 1400, height: 900 });
  await expect(list.locator('td.mine-swipe-del').first()).toBeHidden();
  await expect(page.getByRole('button', { name: '여러 개 지우기' })).toBeVisible();
  expect(errors).toEqual([]);
  for (const id of ids) await call(page, `/api/drafts/${id}`, 'DELETE');
});

test('사진 여러 장: 줄이기와 올리기를 겹쳐 3장까지 같이 올리고, 다 올라가면 고른 순서대로', async ({ page }) => {
  await login(page, CODE_D);
  const id = await newDraft(page);
  // 느린 휴대폰 망처럼 올리기마다 0.6초 걸리게 하고, 동시에 몇 장이 올라가는지 센다
  let now = 0, most = 0;
  await page.route(`**/api/drafts/${id}/photos`, async route => {
    if (route.request().method() !== 'POST') return route.continue();
    now++; most = Math.max(most, now);
    await new Promise(r => setTimeout(r, 600));
    try { await route.continue(); } finally { now--; }
  });
  const names = ['첫째.png', '둘째.png', '셋째.png', '넷째.png', '다섯째.png', '여섯째.png'];
  const started = Date.now();
  await page.locator('input[type=file][multiple]').setInputFiles(names.map((name, i) => ({ name, mimeType: 'image/png', buffer: pngPixels(200, 150, () => [30 * i, 100, 200 - 20 * i]) })));
  await expect(page.getByText('6/20장')).toBeVisible({ timeout: 20000 });
  const took = Date.now() - started;
  expect(most).toBeGreaterThan(1);
  expect(most).toBeLessThanOrEqual(3);
  expect(took).toBeLessThan(6 * 600); // 한 장씩이면 3.6초 넘게 걸린다
  await expect.poll(async () => ((await call(page, `/api/drafts/${id}/photos`)).data.photos as { name: string }[]).map(p => p.name)).toEqual(names);
  await call(page, `/api/drafts/${id}`, 'DELETE');
});
