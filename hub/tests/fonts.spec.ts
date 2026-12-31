import { expect, test } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { CODE_C, CODE_D } from '../playwright.config';

// 글씨체 같이 쓰기(소유자 결정 2026-11-30): 미니로그에서 올린 글씨체가 허브에 등록, 같이 쓰기면 다른 계정에도 보임, 주인만 바꿈
const D1_DIR = '.wrangler/test-state/v3/d1/miniflare-D1DatabaseObject';
test('글씨체: 허브에 두 계정 글씨체, 내 것만 같이 쓰기를 끄고 켬, 끄면 상대에게 안 보임', async ({ page, browser }) => {
  await page.goto('/'); await page.getByLabel('로그인 코드').fill(CODE_C); await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.locator('.scope')).toBeVisible();
  const db = new DatabaseSync(`${D1_DIR}/${readdirSync(D1_DIR).find(f => f.endsWith('.sqlite') && f !== 'metadata.sqlite')}`);
  db.exec("DELETE FROM minilog_fonts WHERE id LIKE '00000000-0000-4000-8000-00000000000%'");
  db.exec("INSERT INTO minilog_fonts (id, user, name, r2_key, content_type, size, created_at, shared) VALUES ('00000000-0000-4000-8000-000000000001', 'C', '씨손글씨', 'C/fonts/x', 'font/woff2', 20480, 1, 1), ('00000000-0000-4000-8000-000000000002', 'D', '디손글씨', 'D/fonts/y', 'font/ttf', 40960, 2, NULL), ('00000000-0000-4000-8000-000000000003', 'D', '디비밀', 'D/fonts/z', 'font/ttf', 1024, 3, 0)");
  await page.reload();
  await page.getByRole('button', { name: '설정 열기' }).click(); // 설정은 오른쪽 서랍(2026-12-11 시안)
  const panel = page.getByRole('region', { name: '글씨체' });
  await expect(panel).toContainText('씨손글씨');
  await expect(panel).toContainText('디손글씨');
  await expect(panel).not.toContainText('디비밀');
  const mine = panel.getByRole('listitem').filter({ hasText: '씨손글씨' });
  await expect(mine.getByRole('checkbox', { name: '같이 쓰기' })).toBeChecked();
  await expect(panel.getByRole('listitem').filter({ hasText: '디손글씨' }).getByRole('checkbox')).toHaveCount(0);
  // 남의 글씨체는 못 바꾼다
  expect(await page.evaluate(async () => (await fetch('/api/fonts', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: '00000000-0000-4000-8000-000000000002', shared: false }) })).status)).toBe(404);
  await mine.getByRole('checkbox', { name: '같이 쓰기' }).uncheck();
  await expect.poll(() => (db.prepare("SELECT shared FROM minilog_fonts WHERE id = '00000000-0000-4000-8000-000000000001'").get() as { shared: number }).shared).toBe(0);
  const other = await (await browser.newContext()).newPage();
  await other.goto('/'); await other.getByLabel('로그인 코드').fill(CODE_D); await other.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(other.locator('.scope')).toBeVisible();
  await other.getByRole('button', { name: '설정 열기' }).click();
  const otherPanel = other.getByRole('region', { name: '글씨체' });
  await expect(otherPanel).toContainText('디비밀');
  await expect(otherPanel).not.toContainText('씨손글씨');
  await panel.screenshot({ path: 'test-results/hub-fonts.png' });
  await other.context().close();
  db.exec("DELETE FROM minilog_fonts WHERE id LIKE '00000000-0000-4000-8000-00000000000%'");
  db.close();
});
