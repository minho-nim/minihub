// L1A(2026-12-04 소유자): 카드 도구는 처음엔 '도구 ▾' 하나로 접혀 있고, 한 번 열면 기억한다
import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft } from './helpers';

test('원고 카드 도구는 처음에 접혀 있고 열면 이 기기에 기억한다', async ({ page }) => {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('tools.set')) { localStorage.setItem('minilog.editor.tools', '0'); sessionStorage.setItem('tools.set', '1'); } } catch { /* 없음 */ } });
  await login(page, CODE_C);
  await page.setViewportSize({ width: 1400, height: 900 });
  const id = await newDraft(page);
  const tools = page.locator('details.card-tools');
  await expect(tools).toHaveCount(2);
  await expect(tools.first()).not.toHaveAttribute('open', '');
  await expect(page.getByText('도구 ▾').first()).toBeVisible();
  await tools.nth(1).locator(':scope > summary').click();
  await expect(tools.nth(1)).toHaveAttribute('open', '');
  // 열림 기억(toggle 이벤트)은 비동기라, 저장된 뒤에 새로 고친다(느린 CI에서 저장 전에 새로 고치던 문제)
  await page.waitForFunction(() => localStorage.getItem('minilog.editor.tools') === '1');
  await page.reload();
  await expect(page.locator('details.card-tools').first()).toHaveAttribute('open', '');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.locator('details.card-tools').first().evaluate(el => { (el as HTMLDetailsElement).open = false; });
  await page.screenshot({ path: 'test-results/editor-l1a-1400.png' });
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
