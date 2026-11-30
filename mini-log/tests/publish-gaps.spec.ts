import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft, pngBytes } from './helpers';
import { AI_NOTE, fillGap, isPlacePost, publishGaps } from '../src/publishGaps';

test('올리기 전 빠진 것 계산: AI 사진이면 표시 문구, 장소 글이면 [지도] 자리(첫 문단 뒤)', () => {
  expect(publishGaps({ body: '글', experience: '', aiPhotos: 0 })).toEqual([]);
  expect(publishGaps({ body: '글', experience: '', aiPhotos: 2 }).map(g => g.key)).toEqual(['ai']);
  expect(publishGaps({ body: `글\n\n${AI_NOTE}`, experience: '', aiPhotos: 2 })).toEqual([]);
  expect(publishGaps({ body: '이 사진은 AI로 만든 그림이에요', experience: '', aiPhotos: 1 })).toEqual([]);
  expect(isPlacePost('food', '')).toBe(true);
  expect(isPlacePost('daily', '가게: 빵집\n주소: 서울 마포구')).toBe(true);
  expect(isPlacePost('daily', '그냥 산책')).toBe(false);
  expect(publishGaps({ body: '글', postType: 'cafe', experience: '', aiPhotos: 0 }).map(g => g.key)).toEqual(['map']);
  expect(fillGap('첫 문단\n\n둘째 문단', 'map')).toBe('첫 문단\n\n[지도]\n\n둘째 문단');
  expect(fillGap('한 문단뿐', 'map')).toBe('한 문단뿐\n\n[지도]');
  expect(fillGap('본문\n', 'ai')).toBe(`본문\n\n${AI_NOTE}`);
});

test('AI 사진 표시·장소 지도(3A·3B): 사진에 AI 표시 → 점검에 넣기, 한 번에 복사 전에 빠진 것 확인', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await login(page, CODE_C);
  const id = await newDraft(page);
  await page.locator('input[type=file]').first().setInputFiles([{ name: 'a.png', mimeType: 'image/png', buffer: pngBytes(40, 30, [200, 90, 80]) }]);
  await expect(page.getByRole('img', { name: /^사진 1:/ })).toBeVisible();
  await page.getByLabel('제목').fill('빵집 다녀온 날');
  await page.getByLabel(/직접 겪은 내용/).fill('가게: 소금빵집\n주소: 서울 마포구 어딘가\n소금빵이 바삭했어요.');
  await page.getByLabel('본문').fill('마포 소금빵집에 다녀왔어요.\n\n소금빵이 바삭했어요.');
  await expect(page.getByText('저장됨')).toBeVisible();

  // 점검: 장소 글(주소가 있음) → 지도 자리 '넣기'
  const check = page.getByRole('region', { name: '원고 점검' }).or(page.locator('section[aria-labelledby="d-check"]'));
  const mapRow = check.locator('li', { hasText: '장소 지도 자리' });
  await expect(mapRow).toBeVisible();
  await mapRow.getByRole('button', { name: '넣기' }).click();
  await expect(page.getByLabel('본문')).toHaveValue('마포 소금빵집에 다녀왔어요.\n\n[지도]\n\n소금빵이 바삭했어요.');

  // 사진에 AI 표시 → 다시 열어도 남는다
  const aiBtn = page.getByRole('button', { name: '사진 1 AI로 만든 사진' });
  await expect(aiBtn).toHaveAttribute('aria-pressed', 'false');
  await aiBtn.click();
  await expect(aiBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(aiBtn).toHaveText('AI 활용');
  await expect(page.getByText('저장됨')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: '사진 1 AI로 만든 사진' })).toHaveAttribute('aria-pressed', 'true');

  // 한 번에 복사 → 빠진 것(AI 표시 문구) 확인 → 넣기 → 다시 복사
  const kit = page.locator('.post-kit');
  await kit.getByRole('button', { name: '한 번에 복사' }).click();
  const gate = page.getByRole('group', { name: '올리기 전에 확인해요' });
  await expect(gate).toContainText("'AI 활용' 표시 문구가 본문에 없어요");
  await expect(gate).not.toContainText('지도');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await gate.getByRole('button', { name: '넣기' }).click();
  await expect(page.getByLabel('본문')).toHaveValue(/※ 이 글의 사진 일부는 AI로 만들었어요\.$/);
  await expect(page.getByRole('status').filter({ hasText: '다 넣었어요' })).toBeVisible();
  await kit.getByRole('button', { name: '한 번에 복사' }).click();
  await expect(kit.getByRole('button', { name: '복사됨 ✓' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('[지도]');

  // '그래도 복사하기': 사진 표시를 끄지 않고 문구만 지우면 다시 묻고, 그래도 복사할 수 있다
  await page.getByLabel('본문').fill('마포 소금빵집에 다녀왔어요.\n\n[지도]');
  await kit.getByRole('button', { name: /한 번에 복사|복사됨/ }).click();
  await page.getByRole('group', { name: '올리기 전에 확인해요' }).getByRole('button', { name: '그래도 복사하기' }).click();
  await expect(page.getByRole('group', { name: '올리기 전에 확인해요' })).toHaveCount(0);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
