import { expect, test } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login, pngPixels } from './helpers';
import { applyTone, cropRect, START } from '../src/PhotoEdit';

test('사진 고치기 계산: 비율 자르기·돌리기·확대·밝기', () => {
  // 가로 400×200 사진을 1:1로 자르면 가운데 200×200
  expect(cropRect(400, 200, { ...START, ratio: '1:1' })).toMatchObject({ W: 400, H: 200, x: 100, y: 0, w: 200, h: 200 });
  // 90도 돌리면 세로 200×400 → 4:5는 200×250, 가운데
  expect(cropRect(400, 200, { ...START, rot: 90, ratio: '4:5' })).toMatchObject({ W: 200, H: 400, x: 0, y: 75, w: 200, h: 250 });
  // 2배 확대 + 왼쪽 끝으로 밀어도 사진 밖으로 나가지 않는다
  expect(cropRect(400, 200, { ...START, zoom: 2, cx: 0 })).toMatchObject({ x: 0, y: 50, w: 200, h: 100 });
  const px = new Uint8ClampedArray([100, 100, 100, 255]);
  applyTone(px, 50, 0, 0);
  expect(px[0]).toBe(164);
  const gray = new Uint8ClampedArray([200, 100, 0, 255]);
  applyTone(gray, 0, 0, -100); // 채도 -100 = 흑백
  expect(gray[0]).toBe(gray[1]);
});

test('원고 사진을 앱에서 돌리고 잘라 같은 자리에 바꿔 넣는다(메모·순서 그대로), 남의 사진은 못 바꾼다', async ({ page, browser }) => {
  await login(page, CODE_C);
  await page.getByRole('button', { name: '새 원고' }).click();
  // 가로 80×40: 왼쪽 빨강, 오른쪽 파랑
  const wide = pngPixels(80, 40, x => (x < 40 ? [220, 30, 30] : [30, 30, 220]));
  await page.locator('input[type=file]').setInputFiles([{ name: '가로.png', mimeType: 'image/png', buffer: wide }]);
  await expect(page.getByRole('img', { name: /^사진 1:/ })).toBeVisible();
  const memo = page.getByLabel('사진 1 메모');
  await memo.fill('가로 사진');
  const saved = page.waitForResponse(r => r.url().includes('/api/photos/') && r.request().method() === 'PATCH');
  await memo.blur();
  await saved;
  const before = await page.evaluate(async () => {
    const drafts = (await (await fetch('/api/drafts')).json()).drafts as { id: string }[];
    for (const d of drafts) { const p = (await (await fetch(`/api/drafts/${d.id}/photos`)).json()).photos; if (p.length) return { draft: d.id, id: p[0].id as string }; }
    return null;
  });
  expect(before).not.toBeNull();

  await page.getByRole('button', { name: '사진 1 고치기' }).click();
  const dialog = page.getByRole('dialog', { name: '사진 1 고치기' });
  await expect(dialog.getByRole('img', { name: '고친 사진 미리보기' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: '이 사진으로 바꾸기' })).toBeDisabled(); // 바꾼 게 없으면 저장 안 함
  await dialog.getByRole('button', { name: '⟳ 오른쪽으로' }).click();
  await dialog.getByRole('button', { name: '1:1' }).click();
  await dialog.getByLabel('밝기').fill('20');
  const put = page.waitForResponse(r => r.url().includes(`/api/photos/${before!.id}`) && r.request().method() === 'PUT');
  await dialog.getByRole('button', { name: '이 사진으로 바꾸기' }).click();
  expect((await put).status()).toBe(200);
  await expect(dialog).toBeHidden();
  await expect(page.getByText('고친 사진으로 바꿨어요.')).toBeVisible();

  // 같은 id·메모, 그림은 돌아가서 정사각형(40×40)
  const after = await page.evaluate(async ({ draft, id }) => {
    const p = (await (await fetch(`/api/drafts/${draft}/photos`)).json()).photos as { id: string; note: string; content_type: string }[];
    const blob = await (await fetch(`/api/photos/${id}`, { cache: 'reload' })).blob();
    const bmp = await createImageBitmap(blob);
    return { ids: p.map(x => x.id), note: p[0].note, type: p[0].content_type, w: bmp.width, h: bmp.height };
  }, before!);
  expect(after).toEqual({ ids: [before!.id], note: '가로 사진', type: 'image/jpeg', w: 40, h: 40 });

  // 다른 사용자는 이 사진을 바꿀 수 없다(없는 사진처럼 404)
  const other = await browser.newPage();
  await login(other, CODE_D);
  const status = await other.evaluate(async id => (await fetch(`/api/photos/${id}`, { method: 'PUT', body: new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), headers: { 'content-type': 'image/jpeg' } })).status, before!.id);
  expect(status).toBe(404);
  // 사진이 아닌 파일은 받지 않는다
  const bad = await page.evaluate(async id => (await fetch(`/api/photos/${id}`, { method: 'PUT', body: 'hello', headers: { 'content-type': 'image/jpeg' } })).status, before!.id);
  expect(bad).toBe(415);
  await other.close();
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, before!.draft);
});

test('사진 바꾸기 API는 로그인 없이 쓸 수 없다', async ({ request }) => {
  expect((await request.put('/api/photos/00000000-0000-0000-0000-000000000000', { data: 'x' })).status()).toBe(401);
});
