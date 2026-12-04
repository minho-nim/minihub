// 녹음 알람(2026-12-04 소유자 "아이폰 알람 버튼만 누르면 녹음", 시안대로): 아이폰에서만 보이고, 누를 때만 단축어를 연다
import { test, expect, devices } from '@playwright/test';

test.describe('아이폰', () => {
  test.use({ userAgent: devices['iPhone 13'].userAgent, viewport: { width: 390, height: 844 } });
  test('일정에 녹음 알람을 켜면 하루 안에 알람 맞추기, 맞추면 표시가 바뀐다', async ({ page }) => {
    const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/net::ERR_|shortcuts:/.test(m.text())) errors.push(m.text()); });
    await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
    await page.clock.setFixedTime(new Date(2026, 11, 8, 10, 0));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '일정 등록', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '새 일정', exact: true });
    await dialog.getByLabel('일정 제목', { exact: true }).fill('주간 회의');
    await dialog.getByLabel('시작 시간 시', { exact: true }).selectOption('13');
    await dialog.getByLabel('종료 시간 시', { exact: true }).selectOption('14');
    await dialog.getByRole('button', { name: /상세 옵션/ }).click();
    const field = dialog.locator('[data-record-alarm]');
    await field.getByRole('checkbox').check();
    await expect(field.getByRole('button', { name: /아이폰 알람 맞추기 · 오늘 12:59/ })).toBeVisible();
    await field.scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'test-results/record-alarm-field-390.png' });
    await dialog.getByRole('button', { name: '등록', exact: true }).click();
    await expect(page.locator('[data-schedule-overlay]')).toHaveCount(0);
    // 저장하면 화면 위에 '녹음 알람 맞추기' 한 줄(등록 알림이 사라진 뒤)
    const bar = page.getByRole('region', { name: '녹음 알람' });
    await page.getByRole('button', { name: '닫기' }).first().click().catch(() => {});
    await expect(bar).toContainText('주간 회의', { timeout: 15000 });
    await expect(bar).toContainText('오늘 12:59');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: 'test-results/record-alarm-bar-390.png' });
    // 누르면 단축어를 열고(시험 브라우저는 열지 못해도 됨) 맞췄다고 기억 → 한 줄이 사라짐
    await bar.getByRole('button', { name: '녹음 알람 맞추기' }).click();
    await expect(bar).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('minially.recordAlarm') || '{}'))).toMatchObject({});
    const saved = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('minially.recordAlarm') || '{}'))[0]);
    expect(saved).toMatchObject({ on: true, set: '2026-12-08 12:59', title: '주간 회의' });
    expect(errors).toEqual([]);
  });
});

test('아이폰이 아니면 녹음 알람 칸이 없다', async ({ page }) => {
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '일정 등록', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '새 일정', exact: true });
  await dialog.getByRole('button', { name: /상세 옵션/ }).click();
  await expect(dialog.locator('[data-record-alarm]')).toHaveCount(0);
});
