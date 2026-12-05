// 2026-12-05 소유자: 날짜 팝업에서 일정을 밀어서 지우기 + 시작 시간을 고르면 끝나는 시간은 1시간 뒤로
import { test, expect, type Page } from '@playwright/test';
import { startQuick } from './helpers/category';

const watch = (page: Page) => { const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/net::ERR_|api\//.test(m.text())) errors.push(m.text()); }); return errors; };
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

async function seed(page: Page) {
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
  await page.clock.setFixedTime(new Date(2026, 11, 8, 9, 0));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    const path = '/src/db/indexedDB.ts'; const db = await import(path);
    await db.importAllData({ categories: [{ id: 'w', name: '업무', color: '#94BED9', sortOrder: 0 }],
      schedules: ['주간 회의', '치과 예약', '저녁 약속'].map((title, i) => ({ id: 'swipe-' + i, title, date: '2026-12-08', startTime: `1${i}:00`, endTime: `1${i + 1}:00`, category: 'w', completed: false, sortOrder: i })) });
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-calendar-date="2026-12-08"]').click({ position: { x: 5, y: 5 } });
  return page.getByRole('dialog', { name: '날짜별 일정', exact: true });
}

/** 줄을 왼쪽으로 밀기(손가락 대신 마우스 끌기, 같은 포인터 이벤트) */
async function swipe(page: Page, id: string, dx: number) {
  const box = (await page.locator(`[data-swipe-row="${id}"] [data-schedule-title]`).boundingBox())!;
  const x = box.x + box.width * 0.6, y = box.y + box.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x + dx * i / 8, y + 1);
  await page.mouse.up();
}

for (const width of [390, 1400]) test(`날짜 팝업: 밀면 삭제 칸이 열리고, 누르면 지운 뒤 되돌리기(${width})`, async ({ page }) => {
  await page.setViewportSize({ width, height: 844 });
  const errors = watch(page);
  const sheet = await seed(page);
  await expect(sheet.locator('[data-swipe-hint]')).toHaveText('일정을 왼쪽으로 밀면 지울 수 있어요');
  // 조금 밀면 삭제 칸이 열리고 멈춘다
  await swipe(page, 'swipe-1', -90);
  const row = sheet.locator('[data-swipe-row="swipe-1"]');
  await expect(row).toHaveAttribute('data-swipe-open', 'true');
  await page.screenshot({ path: `test-results/swipe-open-${width}.png` });
  // 열린 줄을 누르면 수정 창 대신 닫힌다
  await row.locator('[data-schedule-title]').click();
  await expect(row).not.toHaveAttribute('data-swipe-open', 'true');
  await expect(page.getByRole('dialog', { name: '일정 수정' })).toHaveCount(0);
  // 다시 열고 삭제를 누르면 지워지고 아래에 되돌리기
  await swipe(page, 'swipe-1', -90);
  await sheet.getByRole('button', { name: '치과 예약 삭제' }).click();
  await expect(row).toHaveCount(0);
  const undo = sheet.locator('[data-swipe-undo]');
  await expect(undo).toContainText('‘치과 예약’ 지웠어요');
  await expect(sheet.locator('[data-swipe-hint]')).toHaveCount(0);
  await noOverflow(page);
  await page.screenshot({ path: `test-results/swipe-undo-${width}.png` });
  await undo.getByRole('button', { name: '되돌리기' }).click();
  await expect(row).toHaveCount(1);
  await expect(undo).toHaveCount(0);
  // 끝까지 밀면 바로 지운다
  await swipe(page, 'swipe-0', -(width >= 1000 ? 420 : 300));
  await expect(sheet.locator('[data-swipe-row="swipe-0"]')).toHaveCount(0);
  await expect(undo).toContainText('주간 회의');
  // 세로로 움직이면 열리지 않는다
  const box = (await sheet.locator('[data-swipe-row="swipe-2"] [data-schedule-title]').boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 5); await page.mouse.down(); await page.mouse.move(box.x + 30, box.y + 60); await page.mouse.up();
  await expect(sheet.locator('[data-swipe-row="swipe-2"]')).not.toHaveAttribute('data-swipe-open', 'true');
  expect(errors).toEqual([]);
});

test('시작 시간을 고르면 끝나는 시간이 1시간 뒤로(할 일 창 녹음·일정 창)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watch(page);
  const sheet = await seed(page);
  const title = await startQuick(sheet);
  await title.fill('고객 통화');
  await sheet.getByRole('button', { name: '녹음 알림', exact: true }).click();
  const panel = sheet.locator('[data-quick-record]');
  await panel.getByLabel('시작 시간 시', { exact: true }).selectOption('15');
  await expect(panel.getByLabel('종료 시간 시', { exact: true })).toHaveValue('16');
  await panel.getByLabel('시작 시간 분', { exact: true }).selectOption('30');
  await expect(panel.getByLabel('종료 시간 시', { exact: true })).toHaveValue('16');
  await expect(panel.getByLabel('종료 시간 분', { exact: true })).toHaveValue('30');
  // 밤 11시 넘게는 23:55에서 멈춘다
  await panel.getByLabel('시작 시간 시', { exact: true }).selectOption('23');
  await expect(panel.getByLabel('종료 시간 시', { exact: true })).toHaveValue('23');
  await expect(panel.getByLabel('종료 시간 분', { exact: true })).toHaveValue('55');
  expect(errors).toEqual([]);
});

test('일정 창: 시작 시간을 고르면 끝나는 시간이 1시간 뒤로', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const errors = watch(page);
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '일정 등록', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '새 일정', exact: true });
  await dialog.getByLabel('시작 시간 시', { exact: true }).selectOption('10');
  await expect(dialog.getByLabel('종료 시간 시', { exact: true })).toHaveValue('11');
  await dialog.getByLabel('시작 시간 분', { exact: true }).selectOption('15');
  await expect(dialog.getByLabel('종료 시간 분', { exact: true })).toHaveValue('15');
  expect(errors).toEqual([]);
});
