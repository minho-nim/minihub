import { expect, test } from '@playwright/test';
import { CODE_D } from '../playwright.config';
import { login, newDraft } from './helpers';

test('넓은 화면 메뉴(③): 오늘·내 글·캘린더·협찬 + 도구함, 도구는 메뉴에 고정·풀기, 분석은 화면 위 탭, 설정은 맨 아래', async ({ page }) => {
  await login(page, CODE_D);
  const nav = page.getByRole('navigation', { name: '미니로그 메뉴' });
  for (const name of ['내 글', '캘린더', '협찬']) await expect(nav.getByRole('button', { name, exact: true })).toBeVisible();
  const tools = nav.getByRole('button', { name: '도구함 묶음' });
  await expect(tools).toHaveAttribute('aria-expanded', 'false');
  await expect(nav.getByRole('button', { name: '메일', exact: true })).toBeHidden();
  await nav.getByRole('button', { name: '내 글', exact: true }).click();
  await expect(page).toHaveURL(/#mine$/);
  await expect(nav.getByRole('button', { name: '내 글', exact: true })).toHaveAttribute('aria-current', 'true');
  // 도구함을 펴면 글감·문체·대시보드·월간보고·블로그(K: 메일은 협찬 안 탭)
  await tools.click();
  await expect(tools).toHaveAttribute('aria-expanded', 'true');
  await expect(nav.getByRole('group', { name: '도구함' })).toHaveText(/도구함.*글감.*문체.*대시보드.*월간보고.*블로그/);
  await page.screenshot({ path: 'test-results/nav-tools-open-1400.png' });
  // 문체를 메뉴에 고정하면 도구함을 접어도 보이고, 새로고침해도 기억
  await nav.getByRole('button', { name: '메뉴에 고정: 문체' }).click();
  await tools.click();
  await expect(tools).toHaveAttribute('aria-expanded', 'false');
  await expect(nav.getByRole('button', { name: '문체', exact: true })).toBeVisible();
  await expect(nav.getByRole('button', { name: '글감', exact: true })).toBeHidden();
  await page.reload();
  await expect(nav.getByRole('button', { name: '문체', exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/nav-tools-pinned-1400.png' });
  // 고정 풀기는 도구함 안에서
  await tools.click();
  await nav.getByRole('button', { name: '고정 풀기: 문체' }).click();
  await expect(nav.getByRole('group', { name: '도구함' }).getByRole('button', { name: '문체', exact: true })).toBeVisible();
  // K: 메일은 협찬을 누르면 화면 위 탭으로(협찬 칸에 불이 남는다)
  await nav.getByRole('button', { name: /^협찬/ }).click();
  const deal = page.getByRole('navigation', { name: '협찬 메뉴' });
  await deal.getByRole('button', { name: /^메일/ }).click();
  await expect(page).toHaveURL(/#mail$/);
  await expect(nav.getByRole('button', { name: /^협찬/ })).toHaveAttribute('aria-current', 'true');
  await deal.getByRole('button', { name: '협찬', exact: true }).click();
  await expect(page).toHaveURL(/#campaigns$/);
  // 분석 화면은 화면 위 탭으로 서로 오간다
  await nav.getByRole('button', { name: '대시보드', exact: true }).click();
  await expect(page).toHaveURL(/#dashboard$/);
  const tabs = page.getByRole('navigation', { name: '분석 메뉴' });
  await tabs.getByRole('button', { name: '블로그', exact: true }).click();
  await expect(tabs.getByRole('button', { name: '블로그', exact: true })).toHaveAttribute('aria-current', 'true');
  await page.getByRole('group', { name: '블로그 화면 고르기' }).getByRole('button', { name: '블로그 구조' }).click();
  await expect(page).toHaveURL(/#structure$/);
  await expect(page.getByRole('heading', { name: '블로그 구조' })).toBeVisible();
  await expect(tabs.getByRole('button', { name: '블로그', exact: true })).toHaveAttribute('aria-current', 'true'); // 구조도 '블로그' 칸에 불
  for (const w of [1400, 1280]) {
    await page.setViewportSize({ width: w, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/nav-tools-${w}.png` });
  }
  await page.getByRole('button', { name: '설정', exact: true }).click();
  await expect(page).toHaveURL(/#settings$/);
  await expect(page.locator('.m-tabs')).toBeHidden(); // 넓은 화면에는 아래 탭 없음
});

test('휴대폰 메뉴(③): 아래 탭 오늘·내 글·캘린더·협찬·도구함, 도구함 안 칩, 원고를 쓰는 동안은 아래 탭을 숨긴다', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, CODE_D);
  const tabs = page.getByRole('navigation', { name: '미니로그 묶음' });
  await expect(tabs.getByRole('button')).toHaveText(['오늘', '내 글', '캘린더', '협찬', '도구함']);
  await expect(page.getByRole('navigation', { name: '미니로그 메뉴' })).toBeHidden();
  await tabs.getByRole('button', { name: '협찬 묶음' }).click();
  await expect(page).toHaveURL(/#campaigns$/);
  // K(2026-12-06): 메일은 협찬 안 칩
  await page.getByRole('navigation', { name: '협찬 메뉴' }).getByRole('button', { name: '메일', exact: true }).click();
  await expect(page).toHaveURL(/#mail$/);
  await expect(tabs.getByRole('button', { name: '협찬 묶음' })).toHaveAttribute('aria-current', 'true');
  await tabs.getByRole('button', { name: '도구함 묶음' }).click();
  await expect(page).toHaveURL(/#ideas$/);
  // 도구함 칩은 옆으로 넘기고, 설정 단추는 오른쪽에 붙어 있다
  const chips = page.getByRole('navigation', { name: '도구함 메뉴' });
  await expect(chips.getByRole('button', { name: '설정' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await tabs.getByRole('button', { name: '캘린더 묶음' }).click();
  await expect(page).toHaveURL(/#calendar$/);
  await page.getByRole('button', { name: '설정' }).click();
  await expect(page).toHaveURL(/#settings$/);
  await tabs.getByRole('button', { name: '내 글 묶음' }).click();
  await expect(page).toHaveURL(/#mine$/);
  await newDraft(page);
  await expect(page.getByLabel('제목')).toBeVisible();
  await expect(tabs).toBeHidden();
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
