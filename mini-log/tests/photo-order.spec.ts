import { expect, test } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login, pngBytes, newDraft } from './helpers';
import { orderByKind, photoOrderPrompt, readPhotoKinds } from '../functions/_photoOrder';

test('사진 추천 순서 규칙: 모르는 칸·없는 번호는 기타, 같은 칸은 원래 순서, AI가 안 본 사진은 뒤에 그대로', () => {
  const kinds = readPhotoKinds({ photos: [{ photo: 1, kind: '음식' }, { photo: 2, kind: '외관' }, { photo: 3, kind: '<b>' }, { photo: 1, kind: '외관' }, { photo: 9, kind: '실내' }] }, 4);
  expect(kinds).toEqual(['음식', '외관', '기타', '기타']);
  expect(readPhotoKinds('엉뚱한 답', 2)).toEqual(['기타', '기타']);
  expect(orderByKind(['a', 'b', 'c', 'd', 'e'], ['음식', '외관', '음식', '실내']).map(x => x.item)).toEqual(['b', 'd', 'a', 'c', 'e']);
  expect(photoOrderPrompt(3)).toContain('사진 1~3');
});

test('사진 추천 순서 띠로 바꾸고, 손잡이를 끌어 옮기면 본문 [사진 n]도 맞춰지고 새로고침해도 유지, 남의 원고는 막힘', async ({ page, browser, request }) => {
  await login(page, CODE_C);
  await newDraft(page);
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash)); // 새 원고 주소가 잡힌 뒤에 읽는다
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  expect((await request.post(`/api/drafts/${id}/photo-order`, { data: {} })).status()).toBe(401);
  await page.locator('input[type=file]').first().setInputFiles([
    { name: '음식.png', mimeType: 'image/png', buffer: pngBytes(40, 40, [220, 120, 80]) },
    { name: '외관.png', mimeType: 'image/png', buffer: pngBytes(40, 40, [90, 120, 200]) },
    { name: '메뉴판.png', mimeType: 'image/png', buffer: pngBytes(40, 40, [60, 60, 60]) },
  ]);
  await expect(page.getByText('3/20장')).toBeVisible();
  await page.getByLabel(/직접 겪은 내용/).fill('빵집에 다녀왔어요.');
  await page.getByRole('button', { name: 'AI로 초안 만들기' }).click();
  await expect(page.getByLabel('본문')).toHaveValue(/\[사진 1\]\n\[사진 2\]\n\[사진 3\]/);

  await page.getByRole('button', { name: 'AI 추천 순서' }).click();
  const band = page.getByRole('group', { name: '추천 순서' });
  await expect(band).toContainText('외관 → 메뉴판 → 음식');
  await expect(band.locator('.po-kind')).toHaveText(['외관', '메뉴판', '음식']);
  await band.getByRole('button', { name: '이 순서로 바꾸기' }).click();
  await expect(band).toHaveCount(0);
  await expect(page.getByRole('img', { name: /^사진 1: 외관/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /^사진 3: 음식/ })).toBeVisible();
  // 사진 1(옛 음식)은 이제 3번, 옛 2번(외관)은 1번
  await expect(page.getByLabel('본문')).toHaveValue(/\[사진 3\]\n\[사진 1\]\n\[사진 2\]/);

  // 끌어서 옮기기: 사진 3(음식) 손잡이를 사진 1 위로
  const grip = page.getByRole('button', { name: '사진 3 끌어서 옮기기' });
  await grip.evaluate(e => e.scrollIntoView({ block: 'center' })); // 시안 D2: 위 막대(고정)에 가리지 않게
  const g = (await grip.boundingBox())!, first = (await page.locator('.photos .photo').first().boundingBox())!;
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await page.mouse.down();
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByRole('img', { name: /^사진 1: 음식/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /^사진 2: 외관/ })).toBeVisible();
  await expect(page.getByLabel('본문')).toHaveValue(/\[사진 1\]\n\[사진 2\]\n\[사진 3\]/);
  await expect(page.getByText('저장됨')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('img', { name: /^사진 1: 음식/ })).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await login(other, CODE_D);
  expect(await other.evaluate(async id => (await fetch(`/api/drafts/${id}/photo-order`, { method: 'POST', body: '{}' })).status, id)).toBe(404);
  await other.context().close();
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
