import { expect, test, type Page } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, pngPixels, newDraft } from './helpers';

// 썸네일 편집기(2026-11-29 소유자 요청: 실제로 쓸 수 있는 편집기 + 배경 지우기 + AI 시안).
// 사진은 흰 바탕에 주황 원(제품 대신). 자동 오려내기는 실제 모델(u2netp)을 이 브라우저에서 돌린다.
const product = () => pngPixels(240, 180, (x, y) => (Math.hypot(x - 120, y - 90) < 55 ? [235, 120, 30] : [255, 255, 255]));

/** 미리보기 캔버스 한 점의 색(캔버스 px) */
async function px(page: Page, x: number, y: number) {
  return page.evaluate(([x, y]) => [...(document.querySelector('.thumb-stage canvas') as HTMLCanvasElement).getContext('2d')!.getImageData(x, y, 1, 1).data].slice(0, 3), [x, y]);
}
/** 캔버스 px → 화면 좌표 */
async function at(page: Page, x: number, y: number) {
  const c = page.locator('.thumb-stage canvas');
  await c.scrollIntoViewIfNeeded();
  const b = (await c.boundingBox())!;
  const [w, h] = await c.evaluate((el: HTMLCanvasElement) => [el.width, el.height]);
  return { x: b.x + (x / w) * b.width, y: b.y + (y / h) * b.height };
}
async function drag(page: Page, from: [number, number], to: [number, number]) {
  const a = await at(page, ...from), b = await at(page, ...to);
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 }); await page.mouse.up();
}
const isDark = (c: number[]) => c.every(v => v < 70);
const isOrange = (c: number[]) => c[0] > 180 && c[1] > 70 && c[1] < 170 && c[2] < 90;
const isWhite = (c: number[]) => c.every(v => v > 225);

test('썸네일 편집기: 자동 오려내기·색 눌러 지우기·붓·되돌리기·크기 손잡이·글자 정렬과 순서·이어서 고치기', async ({ page }) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await login(page, CODE_C);
  await newDraft(page);
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash));
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  await page.locator('input[type=file]').first().setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: product() });
  await expect(page.getByText('1/20장')).toBeVisible();
  await page.getByLabel('제목').fill('성수 소금빵 맛집');
  await expect(page.getByText('저장됨')).toBeVisible();
  await page.getByRole('button', { name: '썸네일 만들기' }).click();
  const preview = page.getByRole('img', { name: /^썸네일 미리보기/ });
  await expect(preview).toHaveAttribute('aria-label', '썸네일 미리보기: 성수 소금빵 맛집');

  // 사진을 누르면 사진 칸(배경 지우기)이 나온다
  const p = await at(page, 540, 300);
  await page.mouse.click(p.x, p.y);
  await expect(preview).toHaveAttribute('data-selected', 'photo');
  const photoPanel = page.getByRole('group', { name: '고른 사진' });
  await photoPanel.getByRole('button', { name: '자동 오려내기' }).click();
  await expect(preview).toHaveAttribute('data-cut', 'on', { timeout: 90000 });
  // 사진 꽉 바탕 → 단색(흰) 바탕, 아래 띠 흰 글씨는 진한 글씨로
  await expect(page.getByLabel('바탕', { exact: true })).toHaveValue('poster'); // 사진을 누르면 사진 칸이 열린다
  await page.getByRole('button', { name: '바탕색 #1C1C22' }).click();
  // 원(제품)은 그대로, 사진의 흰 배경은 지워져 어두운 바탕이 보인다
  const [sx, sy, sw, sh] = (await preview.getAttribute('data-sel'))!.split(',').map(Number);
  const cx = sx + sw / 2, cy = sy + sh / 2;
  expect(isOrange(await px(page, cx, cy))).toBe(true);
  expect(isDark(await px(page, cx - sw * 0.9, cy))).toBe(true);

  // 되돌리기 두 번(바탕색 → 오려내기) → 오려낸 모양 꺼짐, 다시 → 켜짐
  await page.getByRole('button', { name: '↶ 되돌리기' }).click();
  await page.getByRole('button', { name: '↶ 되돌리기' }).click();
  await expect(preview).toHaveAttribute('data-cut', 'off');
  await page.getByRole('button', { name: '다시 ↷' }).click();
  await page.getByRole('button', { name: '다시 ↷' }).click();
  await expect(preview).toHaveAttribute('data-cut', 'on');

  // 지운 것 모두 되살리기 → 흰 배경이 다시 보임 → 색 눌러 지우기로 흰 곳을 누르면 지워진다
  await photoPanel.getByRole('button', { name: '지운 것 모두 되살리기' }).click();
  const side: [number, number] = [cx - sw * 0.9, cy];
  await expect.poll(() => px(page, ...side).then(isWhite)).toBe(true);
  await photoPanel.getByRole('button', { name: '색 눌러 지우기' }).click();
  await expect(preview).toHaveAttribute('data-tool', 'wand');
  const s1 = await at(page, ...side);
  await page.mouse.click(s1.x, s1.y);
  await expect.poll(() => px(page, ...side).then(c => isDark(c) || c.every(v => v < 120))).toBe(true);
  // 지우개로 원 가운데를 문지르면 지워지고(흐린 원본만 보임), 되살리기로 돌아온다
  await photoPanel.getByRole('button', { name: '지우개' }).click();
  await drag(page, [cx - 40, cy], [cx + 40, cy]);
  await expect.poll(() => px(page, cx, cy).then(c => !isOrange(c))).toBe(true);
  await photoPanel.getByRole('button', { name: '되살리기', exact: true }).click();
  await drag(page, [cx - 40, cy], [cx + 40, cy]);
  await expect.poll(() => px(page, cx, cy).then(isOrange)).toBe(true);
  await photoPanel.getByRole('button', { name: '완료' }).click();
  await expect(preview).toHaveAttribute('data-tool', 'move');

  // 사진 크기: 오른쪽 아래 손잡이를 바깥으로 끌면 커진다
  const before = (await preview.getAttribute('data-sel'))!.split(',').map(Number);
  await drag(page, [before[0] + before[2], before[1] + before[3]], [before[0] + before[2] + 120, before[1] + before[3] + 120]);
  const after = (await preview.getAttribute('data-sel'))!.split(',').map(Number);
  expect(after[2]).toBeGreaterThan(before[2] * 1.1);
  expect(after[0]).toBeCloseTo(before[0], -1); // 왼쪽 위 모서리는 그대로

  // 글자: 더하기 → 왼쪽 맞춤·복제·앞으로·키보드로 지우기(맞춤·복제는 '더 꾸미기' 안)
  await page.getByRole('tab', { name: '글자' }).click();
  await page.getByRole('button', { name: '+ 글자' }).click();
  await page.getByLabel('글자 내용').fill('12월 신메뉴');
  await page.getByRole('button', { name: /^더 꾸미기/ }).click();
  await page.getByRole('group', { name: '줄 맞춤' }).getByRole('button', { name: '왼쪽' }).click();
  await expect(page.getByRole('group', { name: '줄 맞춤' }).getByRole('button', { name: '왼쪽' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '복제' }).click();
  await expect(preview).toHaveAttribute('aria-label', /12월 신메뉴 \/ 12월 신메뉴$/);
  await preview.focus();
  await page.keyboard.press('Delete');
  await expect(preview).toHaveAttribute('aria-label', /[^/]+\/ 12월 신메뉴$/);
  await page.keyboard.press('Control+z');
  await expect(preview).toHaveAttribute('aria-label', /12월 신메뉴 \/ 12월 신메뉴$/);

  // PC 크게 편집: 왼쪽 큰 캔버스 + 오른쪽 모든 도구, 휠로 화면 확대
  await page.getByRole('button', { name: '크게 편집' }).click();
  const dialog = page.getByRole('dialog', { name: '썸네일 크게 편집' });
  await expect(dialog).toBeVisible();
  const cv = (await preview.boundingBox())!;
  expect(cv.width).toBeGreaterThan(600);
  // 뒤 원고 본문 칸이 위로 비치지 않는다(옆 칸이 sticky라 따로 쌓이던 것, 2026-12-05)
  await page.getByLabel('본문', { exact: true }).evaluate((el: HTMLTextAreaElement) => { el.value = '본문 '.repeat(400); });
  const covered = await page.evaluate(() => {
    const t = document.querySelector('textarea.body-input')!; t.scrollIntoView({ block: 'center' });
    const r = t.getBoundingClientRect();
    const x = Math.min(Math.max(r.left + 20, 0), innerWidth - 1), y = Math.min(Math.max(r.top + 20, 0), innerHeight - 1);
    return [r.top < innerHeight && r.bottom > 0, !!document.elementFromPoint(x, y)?.closest('.thumb-maker.full')];
  });
  expect(covered).toEqual([true, true]);
  await expect(dialog.getByRole('tablist', { name: '편집 칸' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: '썸네일 받기(JPG)' })).toBeVisible();
  await page.mouse.move(cv.x + cv.width / 2, cv.y + cv.height / 2);
  await page.mouse.wheel(0, -400);
  await expect(preview).toHaveAttribute('style', /scale\(/);
  await page.screenshot({ path: 'test-results/thumb-full-1280.png' });
  await dialog.getByRole('button', { name: '화면 원래대로' }).click();
  await dialog.getByRole('button', { name: '다 했어요' }).click();
  await expect(dialog).toHaveCount(0);
  // 닫았다 다시 열면 이어서(오려낸 모양은 이 기기에 저장)
  await page.waitForTimeout(800);
  await page.reload();
  await page.getByRole('button', { name: '썸네일 만들기' }).click();
  await expect(page.getByText('지난번에 만들던 썸네일을 이어서 보여 줘요.')).toBeVisible();
  await expect(preview).toHaveAttribute('aria-label', /12월 신메뉴 \/ 12월 신메뉴$/);
  await expect(preview).toHaveAttribute('data-cut', 'on');
  expect(errors).toEqual([]);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});

test('AI 시안 8장(사진·태그·큰 제목 포함): 글자만 AI, 오려낸 제품으로 배치 → 골라서 고치기, 휴대폰 폭', async ({ page }) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, CODE_C);
  await newDraft(page);
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash));
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  await page.locator('input[type=file]').first().setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: product() });
  await expect(page.getByText('1/20장')).toBeVisible();
  await page.getByLabel('제목').fill('성수 소금빵 맛집');
  await expect(page.getByText('저장됨')).toBeVisible();
  await page.getByRole('button', { name: '썸네일 만들기' }).click();
  const preview = page.getByRole('img', { name: /^썸네일 미리보기/ });
  // 열자마자 시안 7장(원고 제목, AI·모델 기다림 없음). 오려내기는 기본으로 꺼짐(배경 있는 사진도 괜찮음)
  const cards = page.getByRole('group', { name: '시안 고르기' }).getByRole('button', { name: /^시안 \d/ });
  await expect(cards).toHaveCount(8);
  await expect(preview).toHaveAttribute('data-cut', 'off');
  await expect(page.getByLabel('제품만 오려서 넣기')).not.toBeChecked();
  await page.getByLabel('제품만 오려서 넣기').check();
  await page.getByRole('button', { name: 'AI 시안 8장' }).click();
  await expect(cards).toHaveCount(8, { timeout: 90000 });
  await expect(preview).toHaveAttribute('data-cut', 'on');
  await page.screenshot({ path: 'test-results/thumb-drafts-390.png', fullPage: false });
  await page.getByRole('button', { name: '시안 1: 포스터 명조' }).click();
  await expect(preview).toHaveAttribute('aria-label', '썸네일 미리보기: 솔직 후기 / 성수 소금빵\n오픈런 후기 / 겉바속촉 버터 향 3,500원 / 구름베이커리 성수');
  // 고른 시안도 바로 고친다: 글자 칸에 고른 제목
  await page.getByRole('tab', { name: '글자' }).click();
  await expect(page.getByLabel('글자 내용')).toHaveValue('성수 소금빵\n오픈런 후기');
  // 휴대폰: 크게 편집(전체 화면) → 아래 도구 줄의 지우개로 제품 가운데를 지우고 '다 했어요'
  const small = (await preview.boundingBox())!;
  await page.getByRole('button', { name: '크게 편집' }).click();
  const dialog = page.getByRole('dialog', { name: '썸네일 크게 편집' });
  await expect(dialog).toBeVisible();
  // 크게 편집에서도 글자를 바로 고친다(고른 제목)
  await dialog.getByLabel('고른 글자 내용').fill('성수 소금빵\n오픈런 후기!');
  await expect(preview).toHaveAttribute('aria-label', /오픈런 후기!/);
  const big = (await preview.boundingBox())!;
  expect(big.width).toBeGreaterThanOrEqual(small.width - 1);
  const bar = dialog.getByRole('group', { name: '편집 도구' });
  for (const b of await bar.getByRole('button').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await bar.getByRole('button', { name: '지우개' }).click();
  const big2 = (await preview.boundingBox())!;
  const [sx, sy, sw, sh] = (await preview.getAttribute('data-sel'))!.split(',').map(Number);
  const cx = sx + sw / 2, cy = sy + sh / 2;
  const before = await page.evaluate(([x, y]) => [...(document.querySelector('.thumb-stage canvas') as HTMLCanvasElement).getContext('2d')!.getImageData(x, y, 1, 1).data].slice(0, 3), [cx, cy]);
  const a = { x: big2.x + ((cx - 60) / 1080) * big2.width, y: big2.y + (cy / 1080) * big2.height }, b = { x: big2.x + ((cx + 60) / 1080) * big2.width, y: a.y };
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 8 }); await page.mouse.up();
  await expect.poll(() => page.evaluate(([x, y]) => [...(document.querySelector('.thumb-stage canvas') as HTMLCanvasElement).getContext('2d')!.getImageData(x, y, 1, 1).data].slice(0, 3).join(), [cx, cy])).not.toBe(before.join());
  await page.screenshot({ path: 'test-results/thumb-full-390.png' });
  await dialog.getByRole('button', { name: '다 했어요' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(preview).toHaveAttribute('data-tool', 'move');
  await page.getByRole('tab', { name: '시작' }).click();
  await page.getByRole('button', { name: '시안 4: 사진 꽉 채우기' }).click();
  await page.getByRole('tab', { name: '사진' }).click();
  await expect(page.getByLabel('바탕', { exact: true })).toHaveValue('photo');
  await expect(preview).toHaveAttribute('data-cut', 'off');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: 'test-results/thumb-editor-390.png', fullPage: false });
  expect(errors).toEqual([]);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});

test('사진 없는 원고에서 썸네일 열기 → 휴대폰 사진 바로 고르기 → 시안 8장', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, CODE_C);
  await newDraft(page);
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash));
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  await page.getByLabel('제목').fill('성수 소금빵 맛집');
  await expect(page.getByText('저장됨')).toBeVisible();
  await page.getByRole('button', { name: '썸네일 만들기' }).click();
  await expect(page.getByText("아직 사진이 없어요. '휴대폰 사진 고르기'로 앨범이나 카메라에서 바로 골라요.")).toBeVisible();
  await page.locator('.thumb-tools input[type=file]').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: product() });
  await expect(page.getByRole('group', { name: '시안 고르기' }).getByRole('button', { name: /^시안 \d/ })).toHaveCount(8);
  await expect(page.getByRole('img', { name: /^썸네일 미리보기/ })).toHaveAttribute('data-selected', 'photo');
  // 원고 사진에도 들어갔다
  expect(await page.evaluate(async id => (await (await fetch(`/api/drafts/${id}/photos`)).json()).photos.length, id)).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});

test('복사한 사진 붙여넣기(Ctrl+V): 원고 사진으로 바로, 썸네일 편집기가 열려 있으면 그 사진으로 시안', async ({ page }) => {
  await login(page, CODE_C);
  await newDraft(page);
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash));
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  await page.getByLabel('제목').fill('성수 소금빵 맛집');
  await expect(page.getByText('저장됨')).toBeVisible();
  const b64 = product().toString('base64');
  const paste = () => page.evaluate(b64 => {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'image.png', { type: 'image/png' }));
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  }, b64);
  await paste();
  await expect(page.getByRole('img', { name: /^사진 1:/ })).toBeVisible();
  await page.getByRole('button', { name: '썸네일 만들기' }).click();
  await expect(page.getByRole('group', { name: '시안 고르기' }).getByRole('button', { name: /^시안 \d/ })).toHaveCount(8);
  await paste();
  await page.getByRole('tab', { name: '사진' }).click();
  await expect(page.getByRole('group', { name: '사진 고르기' }).getByRole('button', { name: '사진 2' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(async id => (await (await fetch(`/api/drafts/${id}/photos`)).json()).photos.length, id)).toBe(2);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});

test('사진 끌어다 놓기: 사진 칸에 놓으면 원고 사진으로 올라간다(사진이 아닌 파일은 안내)', async ({ page }) => {
  await login(page, CODE_C);
  await newDraft(page);
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash));
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  const b64 = product().toString('base64');
  const drop = (type: string) => page.evaluate(([b64, type]) => {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], type === 'image/png' ? 'p.png' : 'a.txt', { type }));
    const zone = document.querySelector('label.dropzone.pick')!;
    zone.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
    zone.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, [b64, type]);
  await drop('text/plain');
  await expect(page.getByText('사진 파일만 넣을 수 있어요.')).toBeVisible();
  await drop('image/png');
  await expect(page.getByRole('img', { name: /^사진 1:/ })).toBeVisible();
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
