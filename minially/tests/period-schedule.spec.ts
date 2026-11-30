import { test, expect, type Page } from '@playwright/test';
import type { AppData } from '../src/types';
import { chooseDate, expectDate } from './helpers/date';
import { pickCategory } from './helpers/category';
import { expandPeriods, periodDays, shiftPeriod, unspanId, periodLabel } from '../src/utils/periodSchedules';
import { calendarSchedulesForRange } from '../src/utils/calendarTasks';

const read = (page: Page): Promise<AppData> => page.evaluate(async () => { const path = '/src/db/indexedDB.ts'; return (await import(path)).exportAllData(); });

test('기간 일정 계산: 날마다 펼치기·원래 id·옮기면 끝나는 날도 같이·잘못된 끝나는 날은 하루', () => {
  const s = { id: 'a', title: '오사카', date: '2026-12-30', endDate: '2027-01-02', category: 'cat', completed: false };
  const days = expandPeriods([s]);
  expect(days.map(d => d.date)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  expect(days.map(d => d.id)).toEqual(['a', 'a_span_2026-12-31', 'a_span_2027-01-01', 'a_span_2027-01-02']);
  expect(days.slice(1).every(d => d.spanOf === 'a')).toBe(true);
  expect(unspanId('a_span_2027-01-01')).toBe('a');
  expect(periodDays(s)).toBe(4);
  expect(periodLabel(s)).toBe('12월 30일 ~ 1월 2일 (4일)');
  expect(shiftPeriod(s, '2027-01-05')).toMatchObject({ date: '2027-01-05', endDate: '2027-01-08' });
  expect(periodDays({ date: '2026-12-30', endDate: '2026-12-29' })).toBe(1);
  expect(expandPeriods([{ ...s, endDate: 'oops' }])).toHaveLength(1);
  // 오늘 일정(할 일 화면)도 기간 안의 날이면 보인다
  expect(calendarSchedulesForRange([s], [], [], '2027-01-01', '2027-01-01').map(x => x.id)).toEqual(['a_span_2027-01-01']);
});

for (const width of [390, 1280]) test.describe(`${width}px 기간 일정`, () => {
  test.use({ viewport: { width, height: 900 }, isMobile: width < 640, hasTouch: width < 640 });
  test('일정 창에서 기간 → 끝나는 날, 저장은 한 개, 달력에는 날짜를 가로지르는 띠, 다시 열면 시작일·끝나는 날', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-01T09:00:00+09:00') });
    await page.route('**/fonts.googleapis.com/**', r => r.abort());
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '일정 등록', exact: true }).waitFor();
    await page.evaluate(async () => { const path = '/src/db/indexedDB.ts'; await (await import(path)).importAllData({ schedules: [], categories: [{ id: 'cat', name: '분류', color: '#CF8FA8' }] }); });
    await page.reload({ waitUntil: 'domcontentloaded' });

    await page.getByRole('button', { name: '일정 등록', exact: true }).first().click();
    const editor = page.getByRole('dialog', { name: '새 일정', exact: true });
    await editor.getByLabel('일정 제목', { exact: true }).fill('오사카 여행');
    await pickCategory(editor, '분류');
    await chooseDate(editor, '일정 날짜', '2026-12-03');
    const kind = editor.getByRole('radiogroup', { name: '일정 기간' });
    await expect(kind.getByRole('radio', { name: '하루' })).toHaveAttribute('aria-checked', 'true');
    await kind.getByRole('radio', { name: '기간' }).click();
    await expect(editor.getByText('2일 · 달력에 띠로 보여요')).toBeVisible();
    await chooseDate(editor, '끝나는 날', '2026-12-06');
    await expect(editor.getByText('4일 · 달력에 띠로 보여요')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await editor.getByRole('button', { name: '등록', exact: true }).click();
    await expect(editor).toHaveCount(0);

    const data = await read(page);
    expect(data.schedules).toHaveLength(1);
    expect(data.schedules[0]).toMatchObject({ title: '오사카 여행', date: '2026-12-03', endDate: '2026-12-06' });
    expect(data.schedules[0].spanOf).toBeUndefined();

    // 달력: 3~6일이 한 줄로 이어진 띠(첫날에 이름)
    const chips = page.locator('[data-calendar-date] [data-span="4"]').filter({ visible: true }); // 옆 달 미리보기 칸은 빼고
    await expect(chips).toHaveCount(4);
    await expect(chips.nth(0)).toContainText('오사카');
    await expect(page.locator('[data-calendar-date="2026-12-07"] [data-span]')).toHaveCount(0);
    await page.screenshot({ path: `test-results/period-${width}.png` });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

    // 셋째 날(5일) 칸에서 눌러도 원래 일정이 시작일·끝나는 날 그대로 열린다
    await page.locator('[data-calendar-date="2026-12-05"]').click({ position: { x: 5, y: 5 } });
    const sheet = page.getByRole('dialog', { name: '날짜별 일정', exact: true });
    await sheet.getByRole('button', { name: '오사카 여행 수정', exact: true }).click();
    const edit = page.getByRole('dialog', { name: '일정 수정', exact: true });
    await expectDate(edit, '일정 날짜', '2026-12-03');
    await expectDate(edit, '끝나는 날', '2026-12-06');
    await expect(edit.getByRole('radiogroup', { name: '일정 기간' }).getByRole('radio', { name: '기간' })).toHaveAttribute('aria-checked', 'true');
    // 하루로 바꿔 저장하면 끝나는 날이 지워진다
    await edit.getByRole('radiogroup', { name: '일정 기간' }).getByRole('radio', { name: '하루' }).click();
    await edit.getByRole('button', { name: '변경사항 저장', exact: true }).click();
    await expect(edit).toHaveCount(0);
    await expect.poll(async () => (await read(page)).schedules[0].endDate).toBeUndefined();
    expect((await read(page)).schedules).toHaveLength(1);
  });
});

for (const width of [390, 1280]) test.describe(`${width}px 주간 기간 띠`, () => {
  test.use({ viewport: { width, height: 900 }, isMobile: width < 640, hasTouch: width < 640 });
  test('주간 화면 맨 위 줄에 기간 일정 띠(겹치면 아래 줄), 날마다 칸에는 다시 안 보이고, 누르면 원래 일정', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-02T09:00:00+09:00') });
    await page.route('**/fonts.googleapis.com/**', r => r.abort());
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '일정 등록', exact: true }).waitFor();
    await page.evaluate(async () => { const path = '/src/db/indexedDB.ts'; await (await import(path)).importAllData({ categories: [{ id: 'cat', name: '분류', color: '#CF8FA8' }], schedules: [
      { id: 'trip', title: '오사카 여행', date: '2026-12-03', endDate: '2026-12-06', category: 'cat', completed: false },
      { id: 'conf', title: '학회', date: '2026-11-27', endDate: '2026-12-01', category: 'cat', completed: false },
      { id: 'camp', title: '캠프', date: '2026-12-04', endDate: '2026-12-05', category: 'cat', completed: false },
      { id: 'one', title: '치과', date: '2026-12-04', startTime: '10:00', endTime: '11:00', category: 'cat', completed: false }] }); });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '주간', exact: true }).click();
    const bands = page.locator('[data-week-bands] [data-week-band]');
    await expect(bands).toHaveCount(3);
    await expect(page.locator('[data-week-band="trip"]')).toContainText('오사카 여행 (4일) ›'); // 다음 주로 이어짐(주는 일요일 시작)
    await expect(page.locator('[data-week-band="conf"]')).toContainText('‹ 학회 (5일)'); // 지난주에서 이어짐
    const trip = (await page.locator('[data-week-band="trip"]').boundingBox())!, camp = (await page.locator('[data-week-band="camp"]').boundingBox())!;
    expect(camp.y).toBeGreaterThan(trip.y + 10); // 겹치면 아래 줄
    // 날마다 칸에는 기간 일정이 다시 나오지 않고 하루 일정만
    await expect(page.locator('[data-week-schedules="2026-12-04"] [data-week-schedule]')).toHaveCount(1);
    await expect(page.locator('[data-week-schedules="2026-12-04"]')).toContainText('치과');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/period-week-${width}.png` });
    await page.locator('[data-week-band="trip"]').click();
    await expect(page.getByRole('dialog', { name: '일정 수정', exact: true })).toBeVisible();
    await expectDate(page.getByRole('dialog', { name: '일정 수정', exact: true }), '끝나는 날', '2026-12-06');
  });
});
