// 녹음 알림(2026-12-05 소유자 "알림만, 장소는 매번 바뀌어 · 미노피아처럼 알림"): 일정에 녹음 알림·장소를 켜면 서버가 시작 시각에 웹 푸시,
// 알림을 눌러 열면 그 장소 근처인지 GPS로 확인하고 녹음 시작 버튼. 앱은 마이크를 켜지 않는다(단축어가 음성 메모로 녹음).
import { test, expect, devices, type Page } from '@playwright/test';
import { startQuick } from './helpers/category';

const watch = (page: Page) => { const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/net::ERR_|shortcuts:|api\//.test(m.text())) errors.push(m.text()); }); return errors; };
const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const SPOT = { latitude: 37.5665, longitude: 126.978 };

async function newRecordSchedule(page: Page, title: string) {
  await page.getByRole('button', { name: '일정 등록', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '새 일정', exact: true });
  await dialog.getByLabel('일정 제목', { exact: true }).fill(title);
  await dialog.getByLabel('시작 시간 시', { exact: true }).selectOption('13');
  await dialog.getByLabel('종료 시간 시', { exact: true }).selectOption('14');
  // A(2026-12-05): 녹음 알림은 상세 옵션을 펼치지 않아도 시간 바로 아래에 있다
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
    // 장소 칸은 접혀 있고(장소는 보통 일정 이름에 있음), 이 기기 알림이 꺼져 있으면 켜는 법 위치를 알려 준다
    await expect(field.getByLabel('녹음 장소 찾기')).toHaveCount(0);
    await expect(field).toContainText('켜는 법: 설정 › 달력 › 녹음 알림');
    await field.getByRole('button', { name: '장소 넣기(선택)' }).click();
    // 로그인 전에는 장소 찾기 대신 이름만 적어 둔다
    await field.getByLabel('녹음 장소 찾기').fill('카페 2층');
    await field.getByRole('button', { name: '찾기' }).click();
    await expect(field.getByRole('status')).toContainText('로그인(동기화)한 뒤에');
    await expect(field).toContainText('이름만(위치 확인 없음)');
    await field.getByRole('button', { name: '지금 여기' }).click();
    await expect(field).toContainText('위치 참고 가능');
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

  test('할 일 창 마이크(B): 눌러 시간·장소를 잡고 등록하면 녹음 알림 일정, 사진 버튼은 글 읽기 아이콘(C1)', async ({ page }) => {
    const errors = watch(page);
    await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
    await page.clock.setFixedTime(new Date(2026, 11, 8, 12, 55));
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-calendar-date="2026-12-08"]').click();
    const sheet = page.getByRole('dialog', { name: '날짜별 일정', exact: true });
    const title = await startQuick(sheet);
    await title.fill('고객 통화');
    // 프리셋 글자는 그대로, 날짜는 짧게
    await expect(sheet.getByRole('button', { name: '프리셋', exact: true })).toBeVisible();
    await expect(sheet.locator('[data-composer-input]')).toContainText('12/8');
    const mic = sheet.getByRole('button', { name: '녹음 알림', exact: true });
    await expect(mic).toHaveAttribute('aria-pressed', 'false');
    await mic.click();
    await expect(mic).toHaveAttribute('aria-pressed', 'true');
    const panel = sheet.locator('[data-quick-record]');
    await panel.getByLabel('시작 시간 시', { exact: true }).selectOption('13');
    await panel.getByLabel('종료 시간 시', { exact: true }).selectOption('14');
    await noOverflow(page);
    await page.screenshot({ path: 'test-results/record-quick-fold-390.png' });
    await panel.getByRole('button', { name: '장소 넣기(선택)' }).click();
    await panel.getByRole('button', { name: '지금 여기' }).click();
    await expect(panel).toContainText('위치 참고 가능');
    // 위치를 잡으면 찾기 줄은 접힌다
    await expect(panel.getByLabel('녹음 장소 찾기')).toHaveCount(0);
    await noOverflow(page);
    await page.screenshot({ path: 'test-results/record-quick-390.png' });
    // 한 번 더 누르면 꺼진다 → 다시 켜기
    await mic.click();
    await expect(panel).toHaveCount(0);
    await mic.click();
    await panel.getByLabel('시작 시간 시', { exact: true }).selectOption('13');
    await panel.getByLabel('종료 시간 시', { exact: true }).selectOption('14');
    await sheet.getByRole('button', { name: '등록', exact: true }).click();
    await expect(title).toHaveValue('');
    const saved = await page.evaluate(async () => { const path = '/src/db/indexedDB.ts'; return (await (await import(path)).exportAllData()) as { schedules: Array<{ title: string }> }; }).then(d => d.schedules.find(s => s.title === '고객 통화'));
    expect(saved).toMatchObject({ startTime: '13:00', endTime: '14:00', record: {} });
    expect(errors).toEqual([]);
  });

  test('알림에서 녹음 단축어 열기를 한 번 요청하고 재시도한다(OS 실행은 모의)', async ({ page }) => {
    const errors = watch(page);
    await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
    // Linux Chromium에는 Shortcuts 앱이 없다. OS 전달 경계만 가짜로 받고 실제 URL 생성·UI를 확인한다.
    await page.route('**/src/utils/recordAlarm.ts*', async route => {
      const response = await route.fetch(), body = await response.text();
      const handoff = /window\.location\.href\s*=\s*recordUrl\(\);/;
      expect(body).toMatch(handoff);
      await route.fulfill({response,body:body.replace(handoff, 'window.__recordRequests = [...(window.__recordRequests || []), recordUrl()];')});
    });
    await page.goto('/?record=s1&t=' + encodeURIComponent('주간 회의'), { waitUntil: 'domcontentloaded' });
    const now = page.getByRole('dialog', { name: '녹음할 시간' });
    await expect(now).toContainText('주간 회의');
    await expect(now).toContainText('녹음 단축어 열기를 요청했어요');
    await expect(now.getByRole('button', { name: '녹음 시작' })).toBeVisible();
    const url = 'shortcuts://run-shortcut?name=' + encodeURIComponent('미니어리 녹음 시작');
    expect(await page.evaluate(() => (window as any).__recordRequests)).toEqual([url]);
    await now.getByRole('button', {name:'녹음 시작',exact:true}).click();
    expect(await page.evaluate(() => (window as any).__recordRequests)).toEqual([url,url]);
    expect(errors).toEqual([]);
  });

  test('설정 › 달력 › 녹음 알림: 한 단계씩 넘기며 준비(소개 → 홈 화면 → 로그인 → 알림 → 단축어 → 끝)', async ({ page, context }) => {
    const errors = watch(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '설정 및 프리셋' }).click();
    const settings = page.getByRole('dialog', { name: '설정', exact: true });
    await settings.getByRole('button', { name: '달력', exact: true }).click();
    await settings.getByRole('button', { name: '녹음 알림', exact: true }).click();
    const guide = settings.locator('[data-record-guide]');
    await expect(guide.getByRole('region', { name: '녹음 알림 소개' })).toContainText('주간 회의 · 녹음 시작');
    await expect(guide.getByRole('button', { name: '이전 단계' })).toBeDisabled();
    await noOverflow(page);
    await page.screenshot({ path: 'test-results/record-guide-390.png' });
    await guide.getByRole('button', { name: '시작하기' }).click();
    await expect(guide.getByRole('region', { name: '홈 화면에 추가' })).toContainText('1 / 4 · 아이폰만');
    await page.screenshot({ path: 'test-results/record-guide-390-home.png' });
    await guide.getByRole('button', { name: '추가했어요' }).click();
    const login = guide.getByRole('region', { name: '로그인(동기화)' });
    await expect(login).toContainText('2 / 4');
    await guide.getByRole('button', { name: '이전 단계' }).click();
    await expect(guide.getByRole('region', { name: '홈 화면에 추가' })).toBeVisible();
    await guide.getByRole('button', { name: '추가했어요' }).click();
    // 로그인 안 했으면 '로그인하러 가기'가 공유 화면으로 보낸다
    await login.getByRole('button', { name: '로그인하러 가기' }).click();
    await expect(settings.getByRole('button', { name: '공유', exact: true })).toBeVisible();
    await settings.getByRole('button', { name: '설정 목록으로' }).click().catch(() => {});
    await page.screenshot({ path: 'test-results/record-guide-390-login.png' });
    expect(errors).toEqual([]);
  });

  test('녹음 알림 안내: 로그인 전에는 로그인 단계에서 멈춘다(진행 막대 2칸)', async ({ page, context }) => {
    const errors = watch(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '설정 및 프리셋' }).click();
    const settings = page.getByRole('dialog', { name: '설정', exact: true });
    await settings.getByRole('button', { name: '달력', exact: true }).click();
    await settings.getByRole('button', { name: '녹음 알림', exact: true }).click();
    const guide = settings.locator('[data-record-guide]');
    await guide.getByRole('button', { name: '시작하기' }).click();
    await guide.getByRole('button', { name: '추가했어요' }).click();
    // 로그인 단계는 로그인해야 넘어가므로, 알림 단계는 진행 막대 대신 데이터 속성으로 확인
    await expect(guide).toHaveAttribute('data-step', 'login');
    await expect(guide.getByRole('progressbar', { name: '녹음 알림 준비' })).toHaveAttribute('aria-valuenow', '2');
    await noOverflow(page);
    expect(errors).toEqual([]);
  });
});

test('PC: 일정 창에도 녹음 알림, 화면 위 줄은 없고 안내는 홈 화면·단축어 단계 없이', async ({ page }) => {
  const errors = watch(page);
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.clock.setFixedTime(new Date(2026, 11, 8, 12, 55));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const { dialog, field } = await newRecordSchedule(page, 'PC 회의');
  await field.getByRole('button', { name: '장소 넣기(선택)' }).click();
  await expect(field.getByRole('button', { name: '지금 여기' })).toBeVisible();
  await page.screenshot({ path: 'test-results/record-field-1400.png' });
  await dialog.getByRole('button', { name: '등록', exact: true }).click();
  await expect(page.getByRole('region', { name: '녹음 알림' })).toHaveCount(0);
  await page.getByRole('button', { name: '설정 및 프리셋' }).click();
  const settings = page.getByRole('dialog', { name: '설정', exact: true });
  await settings.getByRole('button', { name: '달력', exact: true }).click();
  await settings.getByRole('button', { name: '녹음 알림', exact: true }).click();
  const guide = settings.locator('[data-record-guide]');
  await expect(guide.getByRole('region', { name: '녹음 알림 소개' })).toBeVisible();
  await guide.getByRole('button', { name: '시작하기' }).click();
  // PC는 홈 화면 단계가 없고 로그인부터(단축어 단계도 없음: 1 / 2)
  await expect(guide.getByRole('region', { name: '로그인(동기화)' })).toContainText('1 / 2');
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/record-guide-1400.png' });
  expect(errors).toEqual([]);
});

// 위치 확인은 기기와 상관없다. 아이폰은 열리자마자 단축어 주소로 넘어가 크로미움 위치 요청이 멈추므로 안드로이드로 본다
test.describe('안드로이드', () => {
  test.use({ userAgent: devices['Pixel 7'].userAgent, viewport: { width: 390, height: 844 }, permissions: ['geolocation'], geolocation: SPOT });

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
});

// 2026-12-05 소유자 '앱이 열려 있을 때만 되네': 앱을 닫아도 알림이 오려면 서버 예약이 돌아야 한다. 멈췄으면 설정 안내에서 바로 보이게
test('녹음 알림 안내 끝 단계: 서버 예약이 멈췄으면 알려 주고, 다시 확인하면 돌고 있다고 보여 준다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watch(page);
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
  await page.route(/\/api\/sync/, r => r.abort());
  let cronAt = Date.now() - 3 * 3600000;
  await page.route(/\/api\/record-push$/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ public_key: 'k', devices: 1, cron_at: cronAt }) }));
  await page.addInitScript(() => {
    localStorage.setItem('minially-sync-v1', JSON.stringify({ code: 'TESTCODE0000', lastSeq: 0 }));
    // 이 기기는 알림을 켠 상태로 흉내
    const fake = { pushManager: { getSubscription: async () => ({ endpoint: 'https://push.example/1' }) } };
    Object.defineProperty(navigator.serviceWorker, 'getRegistration', { value: async () => fake });
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '설정 및 프리셋' }).click();
  const settings = page.getByRole('dialog', { name: '설정', exact: true });
  await settings.getByRole('button', { name: '달력', exact: true }).click();
  await settings.getByRole('button', { name: '녹음 알림', exact: true }).click();
  const status = settings.locator('[data-cron-status]');
  await expect(status).toHaveAttribute('data-cron-status', 'stopped');
  await expect(status).toContainText('서버 예약이 멈춰 있어요 · 마지막 3시간 전');
  await expect(status).toContainText('앱을 닫으면 녹음 알림이 안 와요');
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/record-cron-stopped-390.png' });
  cronAt = Date.now() - 60000;
  await status.getByRole('button', { name: '다시 확인' }).click();
  await expect(status).toHaveAttribute('data-cron-status', 'ok');
  await expect(status).toContainText('1분 전 확인');
  expect(errors).toEqual([]);
});
