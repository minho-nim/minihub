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

// 고도화(2026-12-04 소유자 "S1, 124 ㄱ"): ④ 리듬 카드 → ① 자동완성 → 평소처럼 채우기 → ② 프리셋 관리의 자주 적은 말
async function seedMore(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' }); await page.getByRole('button', { name: '일정 등록', exact: true }).waitFor();
  const today = new Date(), back = (n: number) => ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - n));
  const data = { weeks: [7, 14, 21].map(back), dents: [3, 10, 17].map(back) };
  await page.evaluate(async ({ weeks, dents }) => {
    const b = (presetId: string, text: string) => ({ id: crypto.randomUUID(), text, presetId });
    const schedules = [
      ...weeks.map((date, i) => ({ id: 'pil-' + i, title: '필라테스', titleBlocks: [b('p-pil', '필라테스')], date, startTime: '19:00', endTime: '20:00', category: '', completed: false })),
      ...dents.map((date, i) => ({ id: 'den-' + i, title: '치과 정기검진', date, startTime: '10:00', endTime: '11:00', category: '', completed: false })),
    ];
    const path = '/src/db/indexedDB.ts'; await (await import(path)).importAllData({ presets: [{ id: 'p-pil', text: '필라테스', type: 'title', sortOrder: 0, isFavorite: false, usageCount: 0, createdAt: 1, updatedAt: 1 }], schedules });
  }, data);
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.getByRole('button', { name: '일정 등록', exact: true }).waitFor();
}

for (const width of [1400, 390]) test(`리듬 카드·제목 자동완성·평소처럼 채우기·자주 적은 말(${width})`, async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !m.text().includes('net::ERR_FAILED')) errors.push(m.text()); });
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
  await page.setViewportSize({ width, height: 900 });
  await seedMore(page);
  await page.getByRole('button', { name: '일정 등록', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '새 일정', exact: true });
  const title = dialog.getByLabel('일정 제목', { exact: true });
  // ④ 반복 설정 없이 3주 연속 같은 요일 → 리듬 카드, 누르면 제목·시간이 한꺼번에
  const rhythm = dialog.getByRole('group', { name: '리듬 추천' });
  await expect(rhythm).toContainText('필라테스');
  await expect(rhythm).toContainText(/매주 .요일? ?19:00|매주 . 19:00/);
  await page.screenshot({ path: `test-results/preset-rhythm-${width}.png` });
  await rhythm.getByRole('button', { name: '그대로 넣기' }).click();
  await expect(title).toHaveValue('필라테스');
  await expect(dialog.getByLabel('시작 시간 시', { exact: true })).toHaveValue('19');
  await expect(rhythm).toHaveCount(0);
  // ① 글자를 치면 직접 적은 말도 자동완성
  await title.fill('');
  await title.pressSequentially('치');
  const ac = dialog.getByRole('group', { name: '제목 자동완성' });
  await expect(ac.getByRole('button', { name: /치과 정기검진/ })).toContainText('직접 적은 말 · 3번');
  await ac.getByRole('button', { name: /치과 정기검진/ }).click();
  await expect(title).toHaveValue('치과 정기검진');
  await expect(ac).toHaveCount(0);
  // 고른 말의 평소 시간 → 누르면 채움
  const fill = dialog.getByRole('group', { name: '평소처럼 채우기' });
  await expect(fill).toContainText('10:00–11:00');
  await page.screenshot({ path: `test-results/preset-fill-${width}.png` });
  await fill.getByRole('button', { name: '채우기' }).click();
  await expect(dialog.getByLabel('시작 시간 시', { exact: true })).toHaveValue('10');
  await expect(fill).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await dialog.getByRole('button', { name: '일정 등록창 닫기', exact: true }).click();
  await dialog.getByRole('button', { name: '등록 취소', exact: true }).click();
  await expect(page.locator('[data-schedule-overlay]')).toHaveCount(0);
  // ② 프리셋 관리: 세 번 직접 적은 말을 프리셋으로
  await page.getByRole('button', { name: '달력 더보기' }).click();
  await page.getByRole('button', { name: '프리셋', exact: true }).click();
  const lib = page.getByRole('dialog', { name: '프리셋' });
  const words = lib.locator('[data-frequent-words]');
  await expect(words).toContainText('자주 적은 말');
  await words.locator('summary').click();
  await expect(words.getByRole('list', { name: '자주 적은 말' })).toContainText('3번');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `test-results/preset-frequent-${width}.png` });
  await words.getByRole('button', { name: '치과 정기검진 프리셋으로 만들기' }).click();
  await expect(lib.getByRole('status').filter({ hasText: '프리셋으로 만들었어요' })).toBeVisible();
  await expect(words.getByRole('list', { name: '자주 적은 말' })).toHaveCount(0);
  expect(errors).toEqual([]);
});
