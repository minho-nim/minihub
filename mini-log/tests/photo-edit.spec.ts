import { expect, test, type Page } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login, pngPixels } from './helpers';
import { applyTone, cropGeom, effectiveTone, mergeEdit, NO_TONE, readEdit, START } from '../src/photoEditCore';

test('사진 고치기 계산: 비율 자르기·돌리기·기울기·확대·보정·필터·설정 검사·여러 장 합치기', () => {
  // 가로 400×200 사진을 1:1로 자르면 가운데 200×200
  expect(cropGeom(400, 200, { ...START, ratio: '1:1' })).toMatchObject({ W: 400, H: 200, cx: 200, cy: 100, cw: 200, ch: 200 });
  // 90도 돌리면 세로 200×400 → 4:5는 200×250
  expect(cropGeom(400, 200, { ...START, rot: 90, ratio: '4:5' })).toMatchObject({ W: 200, H: 400, cw: 200, ch: 250 });
  // 2배 확대 + 왼쪽 끝으로 밀어도 사진 밖으로 나가지 않는다
  expect(cropGeom(400, 200, { ...START, zoom: 2, cx: 0 })).toMatchObject({ cx: 100, cy: 100, cw: 200, ch: 100 });
  // 기울이면 빈 모서리가 안 보이게 자동으로 더 좁게 자른다
  const tilted = cropGeom(400, 400, { ...START, angle: 10 });
  expect(tilted.cw).toBeLessThan(400);
  expect(tilted.bw).toBeLessThanOrEqual(400.001);

  const px = () => new Uint8ClampedArray([100, 100, 100, 255]);
  const bright = px(); applyTone(bright, 1, 1, { ...NO_TONE, exposure: 100 });
  expect(bright[0]).toBe(200);
  const warm = px(); applyTone(warm, 1, 1, { ...NO_TONE, warmth: 50 });
  expect(warm[0]).toBeGreaterThan(warm[2]);
  const gray = new Uint8ClampedArray([200, 100, 0, 255]); applyTone(gray, 1, 1, { ...NO_TONE, sat: -100 });
  expect(gray[0]).toBe(gray[1]);
  // 필터는 세기만큼 더해진다
  expect(effectiveTone({ ...START, filter: 'mono', strength: 50 }).sat).toBe(-50);

  // 저장된 설정 검사: 이상한 값은 기본·범위 안으로, 빈 글자는 뺀다
  const read = readEdit(JSON.stringify({ rot: 45, angle: 99, ratio: 'x', zoom: 9, filter: 'nope', tone: { exposure: 500, fade: -30 }, texts: [{ text: '맛집', color: 'red', bg: 'evil', size: 9999 }, { text: '  ' }] }));
  expect(read).toMatchObject({ rot: 0, angle: 45, ratio: 'free', zoom: 4, filter: 'none' });
  expect(read.tone).toMatchObject({ exposure: 100, fade: 0 });
  expect(read.texts).toHaveLength(1);
  expect(read.texts[0]).toMatchObject({ text: '맛집', color: '#FFFFFF', bg: 'none', size: 400 });
  expect(readEdit('깨진 글')).toEqual(START);

  // 여러 장 적용: 고른 부분만 덮어쓰고 나머지(이 사진의 자르기·글자)는 그대로
  const mine = { ...START, ratio: '1:1' as const, texts: [{ id: 'a', text: '내 글자', x: 0.5, y: 0.5, size: 60, color: '#FFFFFF', bg: 'none' as const, font: 'sans' as const, bold: true }] };
  const from = { ...START, filter: 'warm' as const, ratio: '16:9' as const, tone: { ...NO_TONE, exposure: 20 } };
  const merged = mergeEdit(mine, from, ['tone']);
  expect(merged).toMatchObject({ filter: 'warm', ratio: '1:1' });
  expect(merged.tone.exposure).toBe(20);
  expect(merged.texts[0].text).toBe('내 글자');
  expect(mergeEdit(mine, from, ['crop']).ratio).toBe('16:9');
});

async function photosOf(page: Page) {
  return page.evaluate(async () => {
    const drafts = (await (await fetch('/api/drafts')).json()).drafts as { id: string }[];
    for (const d of drafts) { const p = (await (await fetch(`/api/drafts/${d.id}/photos`)).json()).photos; if (p.length >= 2) return { draft: d.id, photos: p as { id: string; note: string; edit: string; has_orig: number; content_type: string }[] }; }
    return null;
  });
}
const sizeOf = (page: Page, id: string, orig = false) => page.evaluate(async ({ id, orig }) => {
  const bmp = await createImageBitmap(await (await fetch(`/api/photos/${id}${orig ? '?orig=1' : ''}`, { cache: 'reload' })).blob());
  return [bmp.width, bmp.height];
}, { id, orig });

test('사진 고치기: 돌리고 잘라 글자를 넣어 저장 → 원본이 남고 다시 열면 이어서, 여러 장 골라 적용, 원본으로 되돌리기', async ({ page, browser }) => {
  await login(page, CODE_C);
  await page.getByRole('button', { name: '새 원고' }).click();
  const wide = pngPixels(80, 40, x => (x < 40 ? [220, 30, 30] : [30, 30, 220]));
  await page.locator('input[type=file]').setInputFiles([
    { name: '가로.png', mimeType: 'image/png', buffer: wide },
    { name: '둘.png', mimeType: 'image/png', buffer: pngPixels(60, 60, () => [120, 120, 120]) },
    { name: '셋.png', mimeType: 'image/png', buffer: pngPixels(60, 60, () => [120, 120, 120]) },
  ]);
  await expect(page.getByRole('img', { name: /^사진 3:/ })).toBeVisible();
  const memo = page.getByLabel('사진 1 메모');
  await memo.fill('가로 사진');
  const savedMemo = page.waitForResponse(r => r.url().includes('/api/photos/') && r.request().method() === 'PATCH');
  await memo.blur();
  await savedMemo;
  const before = (await photosOf(page))!;
  const [p1, p2, p3] = before.photos;

  await page.getByRole('button', { name: '사진 1 고치기' }).click();
  const dialog = page.getByRole('dialog', { name: '사진 1/3 고치기' });
  await expect(dialog.getByRole('img', { name: '고친 사진 미리보기' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: '저장' })).toBeDisabled(); // 바꾼 게 없으면 저장 안 함
  // 자르기: 오른쪽으로 돌리고 1:1
  await dialog.getByRole('button', { name: '⟳ 오른쪽으로' }).click();
  await dialog.getByRole('button', { name: '1:1', exact: true }).click();
  // 되돌리기·다시 하기
  await dialog.getByRole('button', { name: '되돌리기' }).click();
  await expect(dialog.getByRole('button', { name: '원본', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: '다시 하기' }).click();
  await expect(dialog.getByRole('button', { name: '1:1', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // 보정: 따뜻함
  await dialog.getByRole('tab', { name: '보정' }).click();
  await dialog.getByRole('button', { name: /따뜻함/ }).click();
  await dialog.getByLabel('따뜻함').fill('30');
  await expect(dialog.getByRole('button', { name: /따뜻함/ })).toContainText('+30');
  // 필터
  await dialog.getByRole('tab', { name: '필터' }).click();
  await dialog.getByRole('button', { name: '음식 생생' }).click();
  await expect(dialog.getByLabel('필터 세기')).toHaveValue('100');
  // 글자: 넣고 쓰고 굵게 끄고 색·바탕 바꾸기
  await dialog.getByRole('tab', { name: '글자' }).click();
  await dialog.getByRole('button', { name: '+ 글자 넣기' }).click();
  await dialog.getByLabel('사진에 넣을 글자').fill('성수 맛집');
  await dialog.getByRole('group', { name: '글자 쓰기' }).getByRole('button', { name: /굵게/ }).click();
  await dialog.getByRole('group', { name: '글자 쓰기' }).getByRole('button', { name: '색 #FFE07A' }).click();
  await dialog.getByRole('button', { name: '완료' }).click();
  await expect(dialog.getByRole('button', { name: '글자 고치기' })).toBeVisible(); // 넣은 글자가 골라져 있다
  await dialog.getByRole('group', { name: '글자 바탕' }).getByRole('button', { name: '상자' }).click();
  // 글자를 끌어서 옮긴다(사진 위에서)
  const canvas = dialog.getByRole('img', { name: '고친 사진 미리보기' });
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.8, { steps: 5 });
  await page.mouse.up();

  const put = page.waitForResponse(r => r.url().includes(`/api/photos/${p1.id}`) && r.request().method() === 'PUT');
  const patch = page.waitForResponse(r => r.url().includes(`/api/photos/${p1.id}`) && r.request().method() === 'PATCH');
  await dialog.getByRole('button', { name: '저장' }).click();
  expect((await put).status()).toBe(200);
  expect((await patch).status()).toBe(200);
  await expect(dialog.getByText('사진 1을 저장했어요.')).toBeVisible();

  // 같은 id·메모, 그림은 돌아가서 정사각형(40×40), 원본(80×40)은 따로 남고 설정이 저장된다
  let now = (await photosOf(page))!;
  expect(now.photos.map(p => p.id)).toEqual([p1.id, p2.id, p3.id]);
  expect(now.photos[0]).toMatchObject({ note: '가로 사진', has_orig: 1, content_type: 'image/jpeg' });
  const edit = JSON.parse(now.photos[0].edit);
  expect(edit).toMatchObject({ rot: 90, ratio: '1:1', filter: 'food' });
  expect(edit.tone.warmth).toBe(30);
  expect(edit.texts[0]).toMatchObject({ text: '성수 맛집', bold: false, color: '#FFE07A', bg: 'box' });
  expect(edit.texts[0].y).toBeGreaterThan(0.6); // 끌어 내린 자리
  expect(await sizeOf(page, p1.id)).toEqual([40, 40]);
  expect(await sizeOf(page, p1.id, true)).toEqual([80, 40]);

  // 여러 장에 적용: 사진 3만 골라 보정·필터만
  await dialog.getByRole('button', { name: '여러 장에 적용' }).click();
  await dialog.getByRole('button', { name: '모두 해제' }).click();
  await dialog.getByLabel('사진 3 고르기').check();
  await dialog.getByRole('button', { name: '1장에 적용' }).click();
  await expect(dialog.getByText('1장에 적용했어요.')).toBeVisible();
  now = (await photosOf(page))!;
  expect(now.photos[1].edit).toBe(''); // 고르지 않은 사진 2는 그대로
  expect(now.photos[1].has_orig).toBe(0);
  expect(JSON.parse(now.photos[2].edit)).toMatchObject({ filter: 'food', ratio: 'free', texts: [] }); // 보정만, 자르기·글자는 안 옮김
  await dialog.getByRole('button', { name: '‹ 돌아가기' }).click();

  // 다음 사진으로 넘겨 보고, 닫았다가 다시 열면 설정이 이어진다
  await dialog.getByRole('button', { name: '다음 사진' }).click();
  await expect(page.getByRole('dialog', { name: '사진 2/3 고치기' })).toBeVisible();
  await page.getByRole('dialog', { name: '사진 2/3 고치기' }).getByRole('button', { name: '사진 2/3 고치기 닫기' }).click();
  await page.getByRole('button', { name: '사진 1 고치기' }).click();
  const again = page.getByRole('dialog', { name: '사진 1/3 고치기' });
  await expect(again.getByRole('button', { name: '1:1', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // 원본으로 → 저장하면 처음 사진으로
  await again.getByRole('button', { name: '원본으로' }).click();
  const restore = page.waitForResponse(r => r.url().includes(`/api/photos/${p1.id}`) && r.request().method() === 'PATCH');
  await again.getByRole('button', { name: '저장' }).click();
  expect((await restore).status()).toBe(200);
  await expect(again.getByText('원본으로 되돌렸어요.')).toBeVisible();
  now = (await photosOf(page))!;
  expect(now.photos[0]).toMatchObject({ edit: '', has_orig: 0, note: '가로 사진' });
  expect(await sizeOf(page, p1.id)).toEqual([80, 40]);

  // 다른 사용자는 이 사진을 바꾸거나 원본·설정을 볼 수 없다(없는 사진처럼 404)
  const other = await browser.newPage();
  await login(other, CODE_D);
  const st = await other.evaluate(async id => [
    (await fetch(`/api/photos/${id}`, { method: 'PUT', body: new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), headers: { 'content-type': 'image/jpeg' } })).status,
    (await fetch(`/api/photos/${id}`, { method: 'PATCH', body: JSON.stringify({ restore: true }), headers: { 'content-type': 'application/json' } })).status,
    (await fetch(`/api/photos/${id}?orig=1`)).status,
  ], p1.id);
  expect(st).toEqual([404, 404, 404]);
  // 사진이 아닌 파일·깨진 설정은 받지 않는다
  const bad = await page.evaluate(async id => [
    (await fetch(`/api/photos/${id}`, { method: 'PUT', body: 'hello', headers: { 'content-type': 'image/jpeg' } })).status,
    (await fetch(`/api/photos/${id}`, { method: 'PATCH', body: JSON.stringify({ edit: '[1,2]' }), headers: { 'content-type': 'application/json' } })).status,
    (await fetch(`/api/photos/${id}`, { method: 'PATCH', body: JSON.stringify({ restore: true }), headers: { 'content-type': 'application/json' } })).status, // 원본이 없으면 되돌릴 것도 없음
  ], p1.id);
  expect(bad).toEqual([415, 400, 400]);
  await other.close();
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, before.draft);
});

test('사진 바꾸기 API는 로그인 없이 쓸 수 없다', async ({ request }) => {
  expect((await request.put('/api/photos/00000000-0000-0000-0000-000000000000', { data: 'x' })).status()).toBe(401);
});
