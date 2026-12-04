// 녹음 알림(2026-12-04 소유자 "알람이 아니고 알림, 그 날 그 시간 그 위치에서 녹음을 까먹지 않게"): 아이폰에서만 보이고, 누를 때만 단축어를 연다
import { test, expect, devices, type Page } from '@playwright/test';

const watch = (page: Page) => { const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/net::ERR_|shortcuts:/.test(m.text())) errors.push(m.text()); }); return errors; };
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test.describe('아이폰', () => {
  test.use({ userAgent: devices['iPhone 13'].userAgent, viewport: { width: 390, height: 844 } });
  test('일정에 녹음 알림을 켜고 장소를 적으면 바로 아이폰 알림 넣기, 넣으면 표시가 바뀐다', async ({ page }) => {
    const errors = watch(page);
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
    await field.getByLabel(/녹음할 장소/).fill('3층 회의실');
    await expect(field.getByRole('button', { name: /아이폰 알림 넣기 · 오늘 13:00/ })).toBeVisible();
    await field.scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'test-results/record-alarm-field-390.png' });
    await dialog.getByRole('button', { name: '등록', exact: true }).click();
    await expect(page.locator('[data-schedule-overlay]')).toHaveCount(0);
    const bar = page.getByRole('region', { name: '녹음 알림' });
    await page.getByRole('button', { name: '닫기' }).first().click().catch(() => {});
    await expect(bar).toContainText('주간 회의', { timeout: 15000 });
    await expect(bar).toContainText('오늘 13:00 · 3층 회의실');
    await noOverflow(page);
    await page.screenshot({ path: 'test-results/record-alarm-bar-390.png' });
    await bar.getByRole('button', { name: '아이폰 알림 넣기' }).click();
    await expect(bar).toHaveCount(0);
    const saved = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('minially.recordAlarm') || '{}'))[0]);
    expect(saved).toMatchObject({ on: true, set: '2026-12-08 13:00', title: '주간 회의', place: '3층 회의실' });
    expect(errors).toEqual([]);
  });

  test('녹음할 때가 되면 화면 위에 지금 녹음 시작', async ({ page }) => {
    const errors = watch(page);
    await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
    await page.clock.setFixedTime(new Date(2026, 11, 8, 12, 55));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '일정 등록', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '새 일정', exact: true });
    await dialog.getByLabel('일정 제목', { exact: true }).fill('고객 인터뷰');
    await dialog.getByLabel('시작 시간 시', { exact: true }).selectOption('13');
    await dialog.getByLabel('종료 시간 시', { exact: true }).selectOption('14');
    await dialog.getByRole('button', { name: /상세 옵션/ }).click();
    await dialog.locator('[data-record-alarm]').getByRole('checkbox').check();
    await dialog.locator('[data-record-alarm]').getByLabel(/녹음할 장소/).fill('카페 2층');
    await dialog.getByRole('button', { name: '등록', exact: true }).click();
    await page.getByRole('button', { name: '닫기' }).first().click().catch(() => {});
    const bar = page.getByRole('region', { name: '녹음 알림' });
    await expect(bar).toContainText('지금 · 카페 2층', { timeout: 15000 });
    await expect(bar.getByRole('button', { name: '지금 녹음 시작' })).toBeVisible();
    await noOverflow(page);
    await page.screenshot({ path: 'test-results/record-now-bar-390.png' });
    expect(errors).toEqual([]);
  });

  test('설정 › 달력 › 녹음 알림: 단축어 2개 안내·복사·시험 버튼', async ({ page, context }) => {
    const errors = watch(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '설정 및 프리셋' }).click();
    const settings = page.getByRole('dialog', { name: '설정', exact: true });
    await settings.getByRole('button', { name: '달력', exact: true }).click();
    await settings.getByRole('button', { name: '녹음 알림', exact: true }).click();
    const guide = settings.locator('[data-record-guide]');
    await expect(guide.getByRole('region', { name: '단축어 ‘미니어리 녹음 시작’ 만들기' })).toBeVisible();
    await expect(guide.getByRole('region', { name: '단축어 ‘미니어리 녹음 알림’ 만들기' })).toContainText('미리 알림 추가');
    await guide.getByRole('button', { name: '녹음 링크 복사' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('shortcuts://run-shortcut?name=' + encodeURIComponent('미니어리 녹음 시작'));
    await expect(guide.getByRole('button', { name: '2분 뒤 시험 알림' })).toBeVisible();
    await expect(guide.getByRole('button', { name: '녹음 시작 시험' })).toBeVisible();
    await noOverflow(page);
    await page.screenshot({ path: 'test-results/record-guide-390.png', fullPage: true });
    await guide.evaluate(el => el.scrollIntoView());
    for (const y of [0, 700, 1400, 2100]) { await settings.locator('[data-record-guide]').evaluate((el, y) => { let p: HTMLElement | null = el.parentElement; while (p && p.scrollHeight <= p.clientHeight) p = p.parentElement; p?.scrollTo(0, y); }, y); await page.screenshot({ path: `test-results/record-guide-390-${y}.png` }); }
    expect(errors).toEqual([]);
  });
});

test('아이폰이 아니면 일정 창에 녹음 알림 칸이 없고, 설정 안내는 보이되 시험은 아이폰에서', async ({ page }) => {
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '일정 등록', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '새 일정', exact: true });
  await dialog.getByRole('button', { name: /상세 옵션/ }).click();
  await expect(dialog.locator('[data-record-alarm]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '설정 및 프리셋' }).click();
  const settings = page.getByRole('dialog', { name: '설정', exact: true });
  await settings.getByRole('button', { name: '달력', exact: true }).click();
  await settings.getByRole('button', { name: '녹음 알림', exact: true }).click();
  await expect(settings.locator('[data-record-guide]')).toContainText('아이폰에서 미니어리를 열면');
  await page.screenshot({ path: 'test-results/record-guide-1400.png' });
});
