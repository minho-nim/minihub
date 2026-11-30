import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft } from './helpers';

for (const width of [1400, 390]) test(`사진 찾아오기(${width}px): 무료 사진 그대로·그림체로·AI로 다시 그려 넣기, 출처는 메모에, 네이버는 계정 키·한 번 안내`, async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width, height: 900 });
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await login(page, CODE_C);
  const id = await newDraft(page);
  await page.evaluate(async () => { await fetch('/api/ideas/trend', { method: 'DELETE' }); try { localStorage.removeItem('minilog-naver-photo-ok'); } catch { /* 없음 */ } });
  await page.getByLabel('제목').fill('소금빵');
  await page.getByRole('button', { name: '사진 찾아오기' }).click();
  const dlg = page.getByRole('dialog', { name: '사진 찾아오기' });
  await expect(dlg.getByLabel('찾을 말')).toHaveValue('소금빵');
  await dlg.getByRole('button', { name: '찾기' }).click();
  const grid = dlg.getByRole('list', { name: '찾은 사진' });
  await expect(grid.getByRole('button')).toHaveCount(2); // 내부 주소 사진은 빠진다
  await expect(grid.getByRole('img', { name: '소금빵 사진' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await dlg.screenshot({ path: `test-results/finder-${width}.png` });

  const photos = () => page.evaluate(async id => (await (await fetch(`/api/drafts/${id}/photos`)).json()).photos as { note: string; ai: number }[], id);
  // ① 그대로 넣기: 출처가 사진 메모에
  await grid.getByRole('button').nth(0).click();
  await expect(dlg.getByRole('group', { name: '고른 사진' })).toContainText('김사진 · CC BY 4.0');
  await dlg.getByRole('button', { name: '그대로 넣기' }).click();
  await expect(dlg.getByRole('status').filter({ hasText: '원고 사진에 넣었어요' })).toBeVisible();
  // ② 그림체로 바꿔 넣기(기기 안, 스케치)
  await grid.getByRole('button').nth(1).click();
  await dlg.getByRole('radiogroup', { name: '그림체' }).getByRole('radio', { name: '스케치' }).click();
  await dlg.getByRole('button', { name: '그림체로 바꿔 넣기' }).click();
  await expect(dlg.getByRole('status').filter({ hasText: '그림체로 바꿔 넣었어요' })).toBeVisible();
  // ③ AI로 다시 그려 넣기: 화풍·분위기·시간 버튼, '내 그림 설정' 저장(시안 2A+2B) → 'AI로 만든 사진' 표시
  await dlg.getByRole('radiogroup', { name: 'AI 화풍' }).getByRole('radio', { name: '수채화' }).click();
  await dlg.getByRole('radiogroup', { name: 'AI 시간' }).getByRole('radio', { name: '노을' }).click();
  await dlg.getByLabel('설정 이름').fill(`노을 수채화${width}`);
  await dlg.getByRole('group', { name: 'AI로 다시 그리기 설정' }).screenshot({ path: `test-results/draw-${width}.png` });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await dlg.getByRole('button', { name: '지금 설정 저장' }).click();
  await expect(dlg.getByRole('status').filter({ hasText: `'노을 수채화${width}' 설정을 저장했어요` })).toBeVisible();
  await expect(dlg.getByRole('group', { name: '내 그림 설정' }).getByRole('button', { name: `노을 수채화${width}`, exact: true })).toBeVisible();
  const saved = await page.evaluate(async () => (await (await fetch('/api/draw-presets')).json()).presets as { name: string; style: string; time?: string }[]);
  expect(saved.find(p => p.name === `노을 수채화${width}`)).toMatchObject({ style: 'watercolor', time: 'sunset' });
  // 잘못된 값은 서버가 거른다
  const badPreset = await page.evaluate(async () => (await fetch('/api/draw-presets', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ presets: [{ name: 'x', style: '<script>' }] }) })).status);
  expect(badPreset).toBe(400);
  await dlg.getByRole('button', { name: 'AI로 다시 그려 넣기' }).click();
  await expect(dlg.getByRole('status').filter({ hasText: 'AI로 다시 그려 넣었어요' })).toBeVisible();
  const list = await photos();
  expect(list[0].note).toContain('출처: 소금빵 사진 — 김사진 · CC BY 4.0');
  expect(list[1].note).toContain('그림체로 바꿈(스케치, 참고: 파란 하늘');
  expect(list[2].note).toContain('AI로 다시 그림(맑은 수채화, 노을 지는 저녁');
  expect(list.map(p => p.ai)).toEqual([0, 0, 1]);

  // 네이버: 키가 없으면 안내, 이 계정 키를 넣으면 찾고, 넣기 전에 저작권 안내(이 기기에서 한 번)
  await dlg.getByRole('radiogroup', { name: '사진 출처' }).getByRole('radio', { name: '네이버 이미지' }).click();
  await expect(dlg.getByRole('status').filter({ hasText: '이 계정의 네이버 API 키가 필요해요' })).toBeVisible();
  await page.evaluate(async () => { await fetch('/api/ideas/trend', { method: 'PUT', body: JSON.stringify({ client_id: 'test-id', client_secret: 'test-secret' }) }); });
  await dlg.getByRole('button', { name: '찾기' }).click();
  await expect(grid.getByRole('img', { name: '소금빵 가게' })).toBeVisible(); // <b> 태그는 지운다
  await grid.getByRole('button').first().click();
  let asked = '';
  page.once('dialog', d => { asked = d.message(); void d.accept(); });
  await dlg.getByRole('button', { name: '그대로 넣기' }).click();
  await expect(dlg.getByRole('status').filter({ hasText: '원고 사진에 넣었어요' })).toBeVisible();
  expect(asked).toContain('저작권');
  expect((await photos())[3].note).toContain('네이버 이미지 검색, 저작권 확인 필요');

  // 서버 검사: 내부 주소는 받지 않는다
  const bad = await page.evaluate(async id => [
    (await fetch(`/api/drafts/${id}/photos/import`, { method: 'POST', body: JSON.stringify({ image: 'http://10.0.0.1/x.png', source: 'free' }) })).status,
    (await fetch('/api/photo-search/thumb?u=' + encodeURIComponent('http://169.254.169.254/latest'))).status,
  ], id);
  expect(bad).toEqual([400, 404]);
  expect(errs).toEqual([]);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); await fetch('/api/ideas/trend', { method: 'DELETE' }); }, id);
});
