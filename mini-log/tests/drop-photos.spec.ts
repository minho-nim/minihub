import { expect, test, type Page } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, pngPixels } from './helpers';

/** 화면의 한 요소 위로 파일 여러 개를 끌어 와 놓는다(진짜 끌기처럼 dragenter → dragover → drop) */
async function dropFiles(page: Page, selector: string, files: { name: string; type: string; b64: string }[], release = true) {
  await page.evaluate(({ selector, files, release }) => {
    const dt = new DataTransfer();
    for (const f of files) dt.items.add(new File([Uint8Array.from(atob(f.b64), c => c.charCodeAt(0))], f.name, { type: f.type }));
    const el = document.querySelector(selector)!;
    const fire = (type: string) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
    fire('dragenter'); fire('dragover');
    if (release) fire('drop');
  }, { selector, files, release });
}
const png = (rgb: [number, number, number]) => pngPixels(30, 30, () => rgb).toString('base64');

test('사진 끌어다 놓기: 화면 어디에 놓아도 여러 장이 한 번에(사진 아닌 파일은 빼고), 놓는 동안 크게 알리고, 사진 칸에 놓아도 한 번만 올라간다', async ({ page }) => {
  await login(page, CODE_C);
  await page.getByRole('button', { name: '새 원고' }).click();
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash));
  const id = await page.evaluate(() => location.hash.split('/')[1]);

  // 끌고 들어오면 '여기에 놓으면…' 안내가 화면 전체에
  await dropFiles(page, '#title', [{ name: 'a.png', type: 'image/png', b64: png([200, 50, 50]) }], false);
  await expect(page.getByRole('status').filter({ hasText: '여기에 놓으면 사진이 한 번에 올라가요' })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new DragEvent('dragleave', { dataTransfer: (() => { const d = new DataTransfer(); d.items.add(new File(['x'], 'x.png', { type: 'image/png' })); return d; })() })));
  await expect(page.getByText('여기에 놓으면 사진이 한 번에 올라가요')).toHaveCount(0);

  // 제목 칸 위에 사진 3장 + 글 파일 하나를 놓으면 사진 3장만, 놓은 순서대로
  await dropFiles(page, '#title', [
    { name: '1.png', type: 'image/png', b64: png([200, 50, 50]) },
    { name: '메모.txt', type: 'text/plain', b64: btoa('memo') },
    { name: '2.png', type: 'image/png', b64: png([50, 200, 50]) },
    { name: '3.png', type: 'image/png', b64: png([50, 50, 200]) },
  ]);
  await expect(page.getByRole('img', { name: /^사진 3: 3\.png/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /^사진 1: 1\.png/ })).toBeVisible();
  await expect(page.getByText('여기에 놓으면 사진이 한 번에 올라가요')).toHaveCount(0);

  // '사진 고르기' 칸에 놓아도 두 번 올라가지 않는다
  await dropFiles(page, '.dropzone.pick', [{ name: '4.png', type: 'image/png', b64: png([90, 90, 90]) }]);
  await expect(page.getByRole('img', { name: /^사진 4: 4\.png/ })).toBeVisible();
  await page.waitForTimeout(500);
  expect((await page.evaluate(async id => (await (await fetch(`/api/drafts/${id}/photos`)).json()).photos.length, id))).toBe(4);

  // 사진이 아닌 것만 놓으면 알려 준다
  await dropFiles(page, '#title', [{ name: '메모.txt', type: 'text/plain', b64: btoa('memo') }]);
  await expect(page.getByRole('alert')).toContainText('사진 파일만 넣을 수 있어요.');
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
