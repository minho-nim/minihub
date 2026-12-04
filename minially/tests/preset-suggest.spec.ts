// 프리셋 추천(시안 A, 2026-12-04 소유자 "프리셋 추천은 하고"): 같은 요일·비슷한 시간에 자주 쓴 단어 + 고른 단어 다음에 자주 붙인 단어
import { test, expect, Page } from '@playwright/test';

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
async function seed(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' }); await page.getByRole('button', { name: '일정 등록', exact: true }).waitFor();
  const today = new Date(), weeks = [7, 14, 21].map(n => ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - n)));
  const other = ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 3));
  await page.evaluate(async ({ weeks, other }) => {
    const path = '/src/db/indexedDB.ts';
    const p = (id: string, text: string, i: number) => ({ id, text, type: 'title', sortOrder: i, isFavorite: false, usageCount: 0, createdAt: 1, updatedAt: 1 });
    const b = (presetId: string, text: string) => ({ id: crypto.randomUUID(), text, presetId });
    const schedules = [
      ...weeks.map((date, i) => ({ id: 'gym-' + i, title: '헬스 하체', titleBlocks: [b('p-gym', '헬스'), b('p-leg', '하체')], date, startTime: '09:00', endTime: '10:00', category: '', completed: false })),
      // 다른 요일·다른 시간에 쓴 단어는 지금 추천에 나오지 않는다
      { id: 'meet', title: '회의', titleBlocks: [b('p-meet', '회의')], date: other, startTime: '15:00', endTime: '16:00', category: '', completed: false },
    ];
    await (await import(path)).importAllData({ presets: [p('p-gym', '헬스', 0), p('p-leg', '하체', 1), p('p-meet', '회의', 2), p('p-up', '상체', 3)], schedules });
  }, { weeks, other });
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.getByRole('button', { name: '일정 등록', exact: true }).waitFor();
}

for (const width of [1400, 390]) test(`새 일정의 프리셋에 지금 쓸 단어와 이어 붙일 단어를 추천한다(${width})`, async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !m.text().includes('net::ERR_FAILED')) errors.push(m.text()); }); // 글꼴 주소는 시험에서 막아 둠
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
  await page.setViewportSize({ width, height: 900 });
  await seed(page);
  await page.getByRole('button', { name: '일정 등록', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '새 일정', exact: true });
  await dialog.getByRole('button', { name: '프리셋', exact: true }).click();
  const tips = dialog.getByRole('group', { name: '추천 프리셋' });
  await expect(tips.getByText(/요일 아침에 자주 쓴 단어/)).toBeVisible();
  await expect(tips.locator('[data-suggest-preset]')).toHaveText(['헬스', '하체']);
  await tips.getByRole('button', { name: '헬스', exact: true }).click();
  await expect(dialog.getByLabel('일정 제목', { exact: true })).toHaveValue('헬스');
  await expect(tips.getByText('‘헬스’ 다음에 자주 붙인 단어')).toBeVisible();
  await expect(tips.locator('[data-suggest-preset]')).toHaveText(['하체']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `test-results/preset-suggest-${width}.png` });
  await tips.getByRole('button', { name: '하체', exact: true }).click();
  await expect(dialog.getByLabel('일정 제목', { exact: true })).toHaveValue('헬스 하체');
  await expect(tips).toHaveCount(0); // 더 추천할 것이 없으면 줄을 숨긴다
  // 오후 3시로 바꾸면 아침 추천은 사라지고, 시간 겹친 일정이 한 번뿐인 회의도 요일이 달라 추천하지 않는다
  await dialog.getByLabel('시작 시간 시', { exact: true }).selectOption('15');
  await expect(tips).toHaveCount(0);
  expect(errors).toEqual([]);
});
