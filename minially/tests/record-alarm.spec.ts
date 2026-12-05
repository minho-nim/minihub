// 녹음 알림(2026-12-05 소유자 "알림만, 장소는 매번 바뀌어 · 미노피아처럼 알림"): 일정에 녹음 알림·장소를 켜면 서버가 시작 시각에 웹 푸시,
// 알림을 눌러 열면 그 장소 근처인지 GPS로 확인하고 녹음 시작 버튼. 앱은 마이크를 켜지 않는다(단축어가 음성 메모로 녹음).
import { test, expect, devices, type Page } from '@playwright/test';

const watch = (page: Page) => { const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/net::ERR_|shortcuts:|api\//.test(m.text())) errors.push(m.text()); }); return errors; };
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const SPOT = { latitude: 37.5665, longitude: 126.978 };

async function newRecordSchedule(page: Page, title: string) {
  await page.getByRole('button', { name: '일정 등록', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '새 일정', exact: true });
  await dialog.getByLabel('일정 제목', { exact: true }).fill(title);
  await dialog.getByLabel('시작 시간 시', { exact: true }).selectOption('13');
  await dialog.getByLabel('종료 시간 시', { exact: true }).selectOption('14');
  await dialog.getByRole('button', { name: /상세 옵션/ }).click();
  const field = dialog.locator('[data-record-alarm]');
  await field.getByRole('checkbox').check();
  return { dialog, field };
}

test.describe('아이폰', () => {
  test.use({ userAgent: devices['iPhone 13'].userAgent, viewport: { width: 390, height: 844 }, permissions: ['geolocation'], geolocation: SPOT });

  test('일정에 녹음 알림을 켜고 지금 여기로 장소를 잡으면, 녹음할 때 화면 위 줄 → 근처 확인·녹음 시작', async ({ page }) => {
    const errors = watch(page);
    await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
    await page.clock.setFixedTime(new Date(2026, 11, 8, 12, 55));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const { dialog, field } = await newRecordSchedule(page, '고객 인터뷰');
    // 로그인 전에는 장소 찾기 대신 이름만 적어 둔다
    await field.getByLabel('녹음 장소 찾기').fill('카페 2층');
    await field.getByRole('button', { name: '찾기' }).click();
    await expect(field.getByRole('status')).toContainText('로그인(동기화)한 뒤에');
    await expect(field).toContainText('이름만(위치 확인 없음)');
    await field.getByRole('button', { name: '지금 여기' }).click();
    await expect(field).toContainText('위치 확인 가능');
    await expect(field).toContainText('카페 2층');
    await field.scrollIntoViewIfNeeded();
    await noOverflow(page);
    await page.screenshot({ path: 'test-results/record-field-390.png' });
    await dialog.getByRole('button', { name: '등록', exact: true }).click();
    await page.getByRole('button', { name: '닫기' }).first().click().catch(() => {});
    const bar = page.getByRole('region', { name: '녹음 알림' });
    await expect(bar).toContainText('지금 · 카페 2층', { timeout: 15000 });
    await expect(bar).toContainText('고객 인터뷰');
    await noOverflow(page);
    await page.screenshot({ path: 'test-results/record-bar-390.png' });
    await bar.getByRole('button', { name: '녹음하기' }).click();
    const now = page.getByRole('dialog', { name: '녹음할 시간' });
    await expect(now.getByRole('status')).toContainText('지금 그 장소 근처예요 · 10m');
    await expect(now.getByRole('button', { name: '녹음 시작' })).toBeVisible();
    await expect(bar).toHaveCount(0);
    await page.screenshot({ path: 'test-results/record-now-near-390.png' });
    await page.keyboard.press('Escape');
    await expect(now).toHaveCount(0);
    await expect(bar).toBeVisible();
    await bar.getByRole('button', { name: '녹음 알림 나중에' }).click();
    await expect(bar).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('알림을 눌러 열면(주소에 녹음 정보) 떨어진 거리를 알려 주고 주소는 지운다', async ({ page, context }) => {
    const errors = watch(page);
    await context.setGeolocation({ latitude: 37.5755, longitude: 126.978 }); // 약 1km 떨어짐
    await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
    await page.goto('/?record=s1&t=' + encodeURIComponent('주간 회의') + '&p=' + encodeURIComponent('3층 회의실') + `&lat=${SPOT.latitude}&lng=${SPOT.longitude}`, { waitUntil: 'domcontentloaded' });
    const now = page.getByRole('dialog', { name: '녹음할 시간' });
    await expect(now).toContainText('주간 회의');
    await expect(now).toContainText('3층 회의실');
    await expect(now.getByRole('status')).toContainText('그 장소에서 1.0km 떨어져 있어요');
    expect(new URL(page.url()).search).toBe('');
    await context.setGeolocation(SPOT);
    await now.getByRole('button', { name: '위치 다시 확인' }).click();
    await expect(now.getByRole('status')).toContainText('근처예요');
    await noOverflow(page);
    await page.screenshot({ path: 'test-results/record-now-far-390.png' });
    expect(errors).toEqual([]);
  });

  test('설정 › 달력 › 녹음 알림: 한눈에·준비 단계·단축어 하나', async ({ page, context }) => {
    const errors = watch(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '설정 및 프리셋' }).click();
    const settings = page.getByRole('dialog', { name: '설정', exact: true });
    await settings.getByRole('button', { name: '달력', exact: true }).click();
    await settings.getByRole('button', { name: '녹음 알림', exact: true }).click();
    const guide = settings.locator('[data-record-guide]');
    await expect(guide.getByRole('region', { name: '녹음 알림 한눈에' })).toContainText('녹음 시작 · 주간 회의');
    await expect(guide.getByRole('region', { name: '홈 화면에 추가' })).toContainText('홈 화면에 추가');
    await expect(guide.getByRole('region', { name: '로그인(동기화)' })).toContainText('내 연결 코드로 로그인');
    const on = guide.getByRole('region', { name: '이 기기에서 알림 켜기' });
    await expect(on.getByRole('button', { name: '녹음 알림 켜기' })).toBeDisabled();
    await expect(on).toContainText('먼저 홈 화면에 추가한 앱으로 열어 주세요.');
    const shortcut = guide.getByRole('region', { name: '(선택) 녹음 단축어 하나 만들기' });
    await shortcut.getByRole('button', { name: '단축어 이름 복사' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('미니어리 녹음 시작');
    await expect(shortcut.getByRole('button', { name: '녹음 시작 시험' })).toBeVisible();
    await noOverflow(page);
    await page.screenshot({ path: 'test-results/record-guide-390.png' });
    await shortcut.scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'test-results/record-guide-390-b.png' });
    expect(errors).toEqual([]);
  });
});

test('PC: 일정 창에도 녹음 알림(휴대폰과 같이 쓰려고), 화면 위 줄은 없고 설정은 휴대폰에서 켜라고 안내', async ({ page }) => {
  const errors = watch(page);
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.clock.setFixedTime(new Date(2026, 11, 8, 12, 55));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const { dialog, field } = await newRecordSchedule(page, 'PC 회의');
  await expect(field.getByRole('button', { name: '지금 여기' })).toBeVisible();
  await page.screenshot({ path: 'test-results/record-field-1400.png' });
  await dialog.getByRole('button', { name: '등록', exact: true }).click();
  await expect(page.getByRole('region', { name: '녹음 알림' })).toHaveCount(0);
  await page.getByRole('button', { name: '설정 및 프리셋' }).click();
  const settings = page.getByRole('dialog', { name: '설정', exact: true });
  await settings.getByRole('button', { name: '달력', exact: true }).click();
  await settings.getByRole('button', { name: '녹음 알림', exact: true }).click();
  const guide = settings.locator('[data-record-guide]');
  await expect(guide).toContainText('휴대폰의 미니어리에서도 켜 주세요');
  await expect(guide.getByRole('region', { name: '홈 화면에 추가' })).toHaveCount(0);
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/record-guide-1400.png' });
  expect(errors).toEqual([]);
});
