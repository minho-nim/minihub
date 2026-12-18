// 글자 자리 잡기(시안 A·B·C, 2026-12-04 소유자 "다 해 · 글씨체·크기·기울기도 설정"): 빈 곳 찾기·추천 자리·글자색 자동·기울기·다시 열어도 남기
import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft, pngPixels } from './helpers';

// 위는 밝고 밋밋, 가운데~아래는 어둡고 복잡한(음식처럼) 사진
const busyBottom = () => pngPixels(240, 240, (x, y) => (y < 90 ? [236, 230, 222] : ((x * 7 + y * 13) % 17 < 8 ? [40, 30, 25] : [150, 90, 50])));

test('썸네일: 새로 열면 제목이 가장 빈 곳(위)에 진한 글자로, 추천 자리를 누르면 옮기고 글자색이 다시 맞고, 기울기·글씨체를 바꿔도 다시 열면 남는다', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await login(page, CODE_C);
  const id = await newDraft(page);
  await page.locator('input[type=file]').first().setInputFiles({ name: 'food.png', mimeType: 'image/png', buffer: busyBottom() });
  await expect(page.getByText('1/20장')).toBeVisible();
  await page.getByLabel('제목').fill('성수 소금빵 맛집');
  await expect(page.getByText('저장됨')).toBeVisible();
  await page.getByRole('button', { name: '썸네일 만들기' }).click();
  const preview = page.getByRole('img', { name: /^썸네일 미리보기/ });
  const spots = page.getByRole('group', { name: '추천 자리' });
  await expect(spots.getByRole('button', { name: /^가장 빈 곳 · (맨 )?위$/ })).toHaveAttribute('aria-pressed', 'true');
  // 제목은 위쪽 밝은 곳에, 밝은 바탕이라 진한 글자(글자색 자동)
  const selY = async () => { const [, y, , h] = (await preview.getAttribute('data-sel'))!.split(',').map(Number); return (y + h / 2) / 1080; };
  expect(await selY()).toBeLessThan(0.35);
  await page.getByRole('tab', { name: '글자' }).click();
  await page.getByRole('button', { name: /^더 꾸미기/ }).click();
  const panel = page.getByRole('group', { name: '고른 글자' });
  await expect(panel.getByLabel(/글자색 자동/)).toBeChecked();
  await expect(panel.getByRole('button', { name: '색 #2B2233' })).toHaveAttribute('aria-pressed', 'true');
  // 다른 추천 자리(어두운 곳)로 → 흰 글자로 바뀐다
  const other = spots.getByRole('button', { name: /아래$/ }).first();
  await other.click();
  await expect(other).toHaveAttribute('aria-pressed', 'true');
  expect(await selY()).toBeGreaterThan(0.4);
  await expect(panel.getByRole('button', { name: '색 #FFFFFF' })).toHaveAttribute('aria-pressed', 'true');
  // 색을 직접 고르면 자동이 꺼진다 → 다시 켜면 지금 자리에 맞춘다
  await panel.getByRole('button', { name: '색 #E37D12' }).click();
  await expect(panel.getByLabel(/글자색 자동/)).not.toBeChecked();
  await panel.getByLabel(/글자색 자동/).check();
  await expect(panel.getByRole('button', { name: '색 #FFFFFF' })).toHaveAttribute('aria-pressed', 'true');
  // 기울기: 차지하는 곳이 높아진다
  const h0 = Number((await preview.getAttribute('data-sel'))!.split(',')[3]);
  await panel.getByLabel(/기울기/).fill('12');
  await expect(panel.getByText('12°')).toBeVisible();
  await expect.poll(async () => Number((await preview.getAttribute('data-sel'))!.split(',')[3])).toBeGreaterThan(h0 * 1.3);
  // 꾸미기 글씨체(무료 모음)를 고른다 → 다시 열어도 기울기·글씨체가 남는다(전에는 무료 글씨체가 빠졌음)
  await panel.locator('details.deco-pick').evaluate((d: HTMLDetailsElement) => { d.open = true; });
  await panel.locator('details.deco-pick').getByLabel('무료 글씨체 모음').selectOption('hankyoreh');
  for (const w of [1400, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await preview.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/text-spot-${w}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.waitForTimeout(600); // 이 기기 저장(0.4초 뒤)
  await page.reload();
  await page.getByRole('button', { name: '썸네일 만들기' }).click();
  await expect(page.getByText('지난번에 만들던 썸네일을 이어서 보여 줘요.')).toBeVisible();
  await page.getByRole('tab', { name: '글자' }).click();
  await page.getByRole('button', { name: /^더 꾸미기/ }).click();
  await expect(page.getByRole('group', { name: '고른 글자' }).getByText('12°')).toBeVisible();
  await page.getByRole('group', { name: '고른 글자' }).locator('details.deco-pick').evaluate((d: HTMLDetailsElement) => { d.open = true; });
  await expect(page.getByRole('group', { name: '고른 글자' }).locator('details.deco-pick').getByLabel('무료 글씨체 모음')).toHaveValue('hankyoreh');
  expect(errors).toEqual([]);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});

test('사진 고치기: 글자 기울기와 추천 자리, 꾸미기·기울기는 저장 뒤 다시 열어도 남는다', async ({ page }) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await login(page, CODE_C);
  const id = await newDraft(page);
  await page.locator('input[type=file]').first().setInputFiles({ name: 'food.png', mimeType: 'image/png', buffer: busyBottom() });
  await expect(page.getByText('1/20장')).toBeVisible();
  await page.getByRole('button', { name: '사진 1 고치기' }).click();
  const dlg = page.getByRole('dialog', { name: '사진 1/1 고치기' });
  await expect(dlg.getByRole('img', { name: '고친 사진 미리보기' })).toBeVisible();
  await dlg.getByRole('tab', { name: '글자' }).click();
  await dlg.getByRole('button', { name: '+ 글자 넣기' }).click();
  await dlg.getByLabel('사진에 넣을 글자').fill('오픈런');
  await dlg.getByRole('button', { name: '완료' }).click();
  const spots = dlg.getByRole('group', { name: '글자 추천 자리' });
  await spots.getByRole('button', { name: /가장 빈 곳/ }).click();
  await expect(spots.getByRole('button', { name: /^가장 빈 곳 · (맨 )?위$/ })).toHaveAttribute('aria-pressed', 'true');
  await dlg.getByLabel('글자 기울기').fill('-10');
  await expect(dlg.getByText('-10°')).toBeVisible();
  await dlg.locator('details.deco-pick').evaluate((d: HTMLDetailsElement) => { d.open = true; });
  await dlg.getByLabel('무료 글씨체 모음').selectOption('hankyoreh');
  for (const w of [1400, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/photo-text-spot-${w}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await dlg.getByRole('button', { name: '저장' }).click();
  await expect(dlg.getByText('사진 1을 저장했어요.')).toBeVisible();
  // 다시 열어 글자를 고르면 기울기·글씨체가 남아 있다
  await page.reload();
  await page.getByRole('button', { name: '사진 1 고치기' }).click();
  const again = page.getByRole('dialog', { name: '사진 1/1 고치기' });
  await expect(again.getByRole('img', { name: '고친 사진 미리보기' })).toBeVisible();
  await again.getByRole('tab', { name: '글자' }).click();
  const c = again.getByRole('img', { name: '고친 사진 미리보기' });
  const b = (await c.boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.2);
  await expect(again.getByText('-10°')).toBeVisible();
  await again.locator('details.deco-pick').evaluate((d: HTMLDetailsElement) => { d.open = true; });
  await expect(again.getByLabel('무료 글씨체 모음')).toHaveValue('hankyoreh');
  expect(errors).toEqual([]);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});

test('준비된 썸네일·시안(B): 사진 꽉 시안의 제목이 복잡한 곳에 있으면 빈 곳으로 옮겨서 보여 주고, 누르면 편집기도 같은 자리', async ({ page }) => {
  test.setTimeout(90000);
  await login(page, CODE_C);
  const id = await newDraft(page);
  await page.locator('input[type=file]').first().setInputFiles({ name: 'food.png', mimeType: 'image/png', buffer: busyBottom() });
  await expect(page.getByText('1/20장')).toBeVisible();
  await page.getByLabel('제목').fill('성수 소금빵 맛집');
  await expect(page.getByText('저장됨')).toBeVisible();
  const ready = page.getByRole('group', { name: '준비된 썸네일' });
  await expect(ready.getByRole('button', { name: /\(추천\)$/ })).toBeVisible({ timeout: 30000 });
  await ready.getByRole('button', { name: '추천 시안 이대로 쓰기' }).click();
  // 자막 레시피 시안의 제목은 원래 가운데(0.36~)인데, 이 사진은 가운데부터 복잡해서 위 빈 곳으로 옮겨져 있다
  const preview = page.getByRole('img', { name: /^썸네일 미리보기/ });
  // 시안이 들어가면(글자가 자막 레시피 꾸미기) 고른 제목의 가운데가 위쪽에 있다
  await expect(preview).toHaveAttribute('aria-label', /오픈런|소금빵/);
  await expect.poll(async () => { const v = (await preview.getAttribute('data-sel'))?.split(',').map(Number); return v && v.length === 4 ? (v[1] + v[3] / 2) / 1080 : 1; }).toBeLessThan(0.33);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
