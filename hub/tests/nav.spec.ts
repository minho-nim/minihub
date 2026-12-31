import { expect, test, type Page } from '@playwright/test';
import { CODE_C } from '../playwright.config';

async function login(page: Page) {
  await page.goto('/');
  await page.getByLabel('로그인 코드').fill(CODE_C);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.locator('.scope')).toBeVisible();
}

test('넓은 화면: 아래 알약 메뉴 4개(한눈에·비교·월간 보고·앱 연결)로 보기를 바꾸고, 설정은 오른쪽 서랍', async ({ page }) => {
  await login(page);
  const dock = page.getByRole('navigation', { name: '미니허브 메뉴' });
  await expect(dock.getByRole('link')).toHaveText(['한눈에', '비교', '월간 보고', '앱 연결']);
  await expect(dock.getByRole('link', { name: '한눈에' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: /눈에 띄는 것/ })).toBeVisible();
  await dock.getByRole('link', { name: '월간 보고' }).click();
  await expect(dock.getByRole('link', { name: '월간 보고' })).toHaveAttribute('aria-current', 'page');
  await expect(page).toHaveURL(/#monthly$/);
  await expect(page.locator('#overview')).toBeHidden();
  await expect(page.locator('#monthly')).toBeVisible();
  await page.getByRole('button', { name: '설정 열기' }).click();
  const drawer = page.getByRole('dialog', { name: '설정' });
  await expect(drawer).toBeVisible();
  await expect(page.getByRole('button', { name: '설정 닫기' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/#monthly$/);
  await expect(page.getByRole('navigation', { name: '미니허브 아래 탭' })).toHaveCount(0);
});

test('휴대폰: 알약 메뉴로 비교를 열면 사람별 표가 사람마다 카드로 보이고, 옛 주소 #usage는 내 AI 사용량으로 열린다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  const dock = page.getByRole('navigation', { name: '미니허브 메뉴' });
  await expect(dock).toBeVisible();
  await page.getByRole('button', { name: '두 사람 같이' }).click();
  await dock.getByRole('link', { name: '비교' }).click();
  await expect(page).toHaveURL(/#compare$/);
  await expect(page.locator('.people tr.user-row').first()).toBeVisible();
  await expect(page.locator('#overview')).toBeHidden();
  await dock.getByRole('link', { name: '앱 연결' }).click(); // 2026-12-12: 앱 연결도 아래 메뉴에서 바로
  await expect(page).toHaveURL(/#apps$/);
  await expect(page.getByRole('heading', { name: '앱 연결' })).toBeVisible();
  expect((await page.getByRole('link', { name: '미니어리 열기' }).boundingBox())!.height).toBeLessThanOrEqual(40); // 얇은 열기 버튼(2026-12-12)
  await page.screenshot({ path: 'test-results/hub-dock-apps-390.png', animations: 'disabled' });
  await dock.getByRole('link', { name: '비교' }).click();
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: '설정 열기' }).click();
  await expect(page.getByRole('dialog', { name: '설정' })).toBeVisible();
  await page.getByRole('button', { name: '설정 닫기' }).click();
  await page.goto('/#usage');
  await expect(page.locator('#usage')).toBeVisible();
  await expect(page.getByRole('button', { name: '나만', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '두 사람 같이' }).click(); // 다른 시험은 '두 사람 같이'를 본다
});

test('빠른 찾기(Ctrl K): 글자로 화면을 찾아 Enter로 가고, 보는 범위도 바꾼다', async ({ page }) => {
  await login(page);
  const dialog = page.getByRole('dialog', { name: '빠른 찾기' });
  // 화면이 막 떴을 때는 단축키를 받을 준비(키 듣기)가 아직일 수 있어, 창이 열릴 때까지 다시 누른다(열려 있으면 누르지 않음)
  await expect(async () => {
    if (!(await dialog.isVisible())) await page.keyboard.press('Control+k');
    await expect(dialog).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15000 });
  await dialog.getByLabel('빠른 찾기 글자').fill('월간');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#monthly$/);
  await page.getByRole('button', { name: '빠른 찾기' }).click();
  await dialog.getByLabel('빠른 찾기 글자').fill('나만');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: '나만', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Control+k');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: '두 사람 같이' }).click(); // 다른 시험은 '두 사람 같이'를 본다
});

test('미니로그 한도 안내 주소(#today-usage): 나만 보기였어도 비교의 오늘 Gemini 사용 칸이 열리고, 기본 보기 설정은 그대로', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: '나만', exact: true }).click();
  await page.goto('/#today-usage');
  await page.reload();
  await expect(page.getByRole('heading', { name: /오늘 Gemini 사용/ })).toBeVisible();
  await expect(page.getByRole('button', { name: '두 사람 같이' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => localStorage.getItem('minihub.scope'))).toBe('me');
});
