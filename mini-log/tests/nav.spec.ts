import { expect, test } from '@playwright/test';
import { CODE_D } from '../playwright.config';
import { login, newDraft } from './helpers';

test('넓은 화면 메뉴(2026-12-11 시안 D2): 위 막대(찾기·도구함·설정) + 아래 메뉴 오늘·글·협찬, 글 안 목록·달력, 협찬 안 메일, 도구함 안 탭', async ({ page }) => {
  await login(page, CODE_D);
  const dock = page.getByRole('navigation', { name: '미니로그 메뉴' });
  await expect(dock.getByRole('button', { name: /^(오늘|글|협찬)/ })).toHaveCount(3);
  await expect(dock.getByRole('button', { name: '새 원고' })).toBeVisible();
  await expect(page.locator('.side')).toHaveCount(0); // 옆 메뉴는 화면에서 뺌(코드는 SIDE_MENU로 남김)
  await dock.getByRole('button', { name: /^글(\s|$)/ }).click();
  await expect(page).toHaveURL(/#mine$/);
  await expect(dock.getByRole('button', { name: /^글(\s|$)/ })).toHaveAttribute('aria-current', 'true');
  const posts = page.getByRole('navigation', { name: '글 메뉴' });
  await posts.getByRole('button', { name: '달력', exact: true }).click();
  await expect(page).toHaveURL(/#calendar$/);
  await expect(dock.getByRole('button', { name: /^글(\s|$)/ })).toHaveAttribute('aria-current', 'true');
  // 협찬 안 메일(협찬 칸에 불이 남는다)
  await dock.getByRole('button', { name: /^협찬/ }).click();
  const deal = page.getByRole('navigation', { name: '협찬 메뉴' });
  await deal.getByRole('button', { name: /^메일/ }).click();
  await expect(page).toHaveURL(/#mail$/);
  await expect(dock.getByRole('button', { name: /^협찬/ })).toHaveAttribute('aria-current', 'true');
  // 도구함은 위 막대에서, 안에서 글감·문체·대시보드·월간보고·블로그를 오간다
  const top = page.locator('header.lg-top');
  await top.getByRole('button', { name: /^도구함/ }).click();
  const tools = page.getByRole('navigation', { name: '도구함 메뉴' });
  await expect(tools.getByRole('button', { name: /^(글감|문체|대시보드|월간보고|블로그)$/ })).toHaveText(['글감', '문체', '대시보드', '월간보고', '블로그']);
  // 2026-12-12 '2가': ☆로 위 막대에 고정하면 칩으로 바로 가고, 새로고침해도 기억, 풀면 사라진다
  await tools.getByRole('button', { name: '위 막대에 고정: 문체' }).click();
  const pin = top.getByRole('button', { name: '★ 문체' });
  await expect(pin).toBeVisible();
  await page.reload();
  await expect(pin).toBeVisible();
  await page.goto(`${new URL(page.url()).origin}/#mine`);
  await pin.click();
  await expect(page).toHaveURL(/#style$/);
  await tools.getByRole('button', { name: '고정 풀기: 문체' }).click();
  await expect(pin).toHaveCount(0);
  await tools.getByRole('button', { name: '대시보드', exact: true }).click();
  await expect(page).toHaveURL(/#dashboard$/);
  await tools.getByRole('button', { name: '블로그', exact: true }).click();
  await page.getByRole('group', { name: '블로그 화면 고르기' }).getByRole('button', { name: '블로그 구조' }).click();
  await expect(page).toHaveURL(/#structure$/);
  await expect(page.getByRole('heading', { name: '블로그 구조' })).toBeVisible();
  for (const w of [1400, 1280]) {
    await page.setViewportSize({ width: w, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/nav-d2-${w}.png` });
  }
  await top.getByRole('button', { name: '설정', exact: true }).click();
  await expect(page).toHaveURL(/#settings$/);
});

test('휴대폰 메뉴(시안 D2): 아래 메뉴 오늘·글·협찬 + 새 원고 + 찾기, 원고를 쓰는 동안은 아래 메뉴를 숨긴다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, CODE_D);
  const dock = page.getByRole('navigation', { name: '미니로그 메뉴' });
  await expect(dock).toBeVisible();
  await expect(dock.getByRole('button', { name: /^(오늘|글|협찬)/ })).toHaveCount(3);
  await dock.getByRole('button', { name: /^협찬/ }).click();
  await expect(page).toHaveURL(/#campaigns$/);
  await page.getByRole('navigation', { name: '협찬 메뉴' }).getByRole('button', { name: '메일', exact: true }).click();
  await expect(page).toHaveURL(/#mail$/);
  await page.locator('header.lg-top').getByRole('button', { name: /^도구함/ }).click();
  await expect(page).toHaveURL(/#ideas$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.locator('header.lg-top').getByRole('button', { name: '설정', exact: true }).click();
  await expect(page).toHaveURL(/#settings$/);
  await dock.getByRole('button', { name: /^글(\s|$)/ }).click();
  await expect(page).toHaveURL(/#mine$/);
  await newDraft(page);
  await expect(page.getByLabel('제목')).toBeVisible();
  await expect(dock).toBeHidden();
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over).toBeLessThanOrEqual(0);
});

test('빠른 찾기(Ctrl K): 글자로 화면·원고를 찾아 Enter로 열고, Esc로 닫는다', async ({ page }) => {
  await login(page, CODE_D);
  await newDraft(page);
  await page.getByLabel('제목').fill('소금빵 가게 후기');
  await expect(page.getByText('저장됨')).toBeVisible();
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: '빠른 찾기' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('빠른 찾기 글자').fill('캘린');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#calendar$/);
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: /원고·화면 찾기/ }).click(); // R8: 찾기는 위 막대 하나
  await dialog.getByLabel('빠른 찾기 글자').fill('소금빵');
  await expect(dialog.getByRole('option')).toHaveText([/소금빵 가게 후기/]);
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('제목')).toHaveValue('소금빵 가게 후기');
  await page.keyboard.press('Control+k');
  await dialog.getByLabel('빠른 찾기 글자').fill('없는말없는말');
  await expect(dialog).toContainText('찾은 것이 없어요');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('첫 안내 3단계: 원고가 없을 때 처음 한 번 창으로 뜨고, 넘겨 보다 다 보면 다시 안 보인다', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('intro.on', '1'));
  // 다른 시험이 만든 원고와 상관없이 '원고 없음' 상태를 본다(목록 응답만 비움)
  await page.route('**/api/drafts', route => (route.request().method() === 'GET' ? route.fulfill({ json: { drafts: [], more: false } }) : route.continue()));
  await login(page, CODE_D);
  await expect(page.getByRole('dialog', { name: '미니로그 시작하기' })).toBeVisible();
  await expect(page.getByRole('region', { name: '원고를 하나 시작해요' })).toBeVisible();
  await page.getByRole('button', { name: '다음 안내' }).click();
  await expect(page.getByRole('heading', { name: '밑줄을 따라 다듬어요' })).toBeVisible();
  await page.getByRole('button', { name: '다음 안내' }).click();
  await expect(page.getByRole('heading', { name: '올릴 날을 정하고 직접 올려요' })).toBeVisible();
  await page.getByRole('button', { name: '다 봤어요' }).click();
  await expect(page.locator('.first-steps')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: '사진과 경험으로 블로그 원고 만들기' })).toHaveCount(0); // R9: 위 '새 글 시작하기'와 겹치는 큰 카드는 뺌
  await expect(page.locator('.first-steps')).toHaveCount(0);
});

test('원고 서랍(2026-12-12 1가): 원고를 쓰다가 ☰ 원고로 다른 원고를 골라 넘어가고, 찾기·Esc가 된다', async ({ page }) => {
  await login(page, CODE_D);
  const first = await newDraft(page);
  await page.getByLabel('제목').fill('서랍 시험 첫 원고');
  await expect(page.getByText('저장됨')).toBeVisible();
  await newDraft(page);
  await page.getByLabel('제목').fill('서랍 시험 둘째 원고');
  await expect(page.getByText('저장됨')).toBeVisible();
  for (const w of [1400, 400]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.getByRole('button', { name: /☰ 원고/ }).click();
    const dd = page.getByRole('dialog', { name: '원고' });
    await expect(dd.getByRole('button', { name: /서랍 시험 둘째 원고/ })).toHaveAttribute('aria-current', 'true');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/draft-drawer-${w}.png`, animations: 'disabled' });
    await page.keyboard.press('Escape');
    await expect(dd).toHaveCount(0);
  }
  await page.getByRole('button', { name: /☰ 원고/ }).click();
  const dd = page.getByRole('dialog', { name: '원고' });
  await dd.getByLabel('원고 제목 찾기').fill('첫 원고');
  await expect(dd.getByRole('button', { name: /서랍 시험 둘째 원고/ })).toHaveCount(0);
  await dd.getByRole('button', { name: /서랍 시험 첫 원고/ }).click();
  await expect(dd).toHaveCount(0);
  await expect(page.getByLabel('제목')).toHaveValue('서랍 시험 첫 원고');
  await expect(page).toHaveURL(new RegExp(first));
});

test('원고 서랍 폭 조절(2026-12-12 소유자 \'서랍에 폭 조절만\'): 화살표 키로 넓히면 다시 열어도 그 폭, 두 번 누르면 처음 폭', async ({ page }) => {
  await login(page, CODE_D);
  await newDraft(page);
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.getByRole('button', { name: /☰ 원고/ }).click();
  const dd = page.getByRole('dialog', { name: '원고' });
  const bar = dd.getByRole('separator', { name: '서랍 폭 조절' });
  await expect(bar).toHaveAttribute('aria-valuenow', '340');
  await bar.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await expect(bar).toHaveAttribute('aria-valuenow', '440');
  expect(Math.round((await dd.boundingBox())!.width)).toBe(440);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /☰ 원고/ }).click();
  await expect(bar).toHaveAttribute('aria-valuenow', '440');
  await bar.dblclick();
  await expect(bar).toHaveAttribute('aria-valuenow', '340');
  await page.screenshot({ path: 'test-results/draft-drawer-width-1400.png', animations: 'disabled' });
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 400, height: 900 });
  await page.getByRole('button', { name: /☰ 원고/ }).click();
  await expect(bar).toBeHidden(); // 휴대폰은 손잡이 없이 화면 86%
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
