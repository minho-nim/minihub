import { expect, test } from '@playwright/test';
import { CODE_D } from '../playwright.config';
import { login, pngBytes } from './helpers';

const plusDays = (n: number) => new Date(Date.now() + 9 * 3600000 + n * 86400000).toISOString().slice(0, 10);

test('캘린더 달력: 협찬은 시작~마감 가로 띠, 사진 있는 원고는 대표 사진 카드(승인 표시), 목록 API에 대표 사진', async ({ page }) => {
  await login(page, CODE_D);
  await page.getByRole('button', { name: '새 원고' }).click();
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash)); // 새 원고 주소가 잡힌 뒤에 읽는다
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  await page.locator('input[type=file]').first().setInputFiles({ name: '표지.png', mimeType: 'image/png', buffer: pngBytes(40, 40, [200, 90, 60]) });
  await expect(page.getByText('1/20장')).toBeVisible();
  const ids = await page.evaluate(async ([id, today, soon]) => {
    await fetch(`/api/drafts/${id}`, { method: 'PUT', body: JSON.stringify({ title: '띠시험 원고', status: 'approved', planned_on: today }) });
    const c = await (await fetch('/api/campaigns', { method: 'POST', body: JSON.stringify({ brand: '띠시험상점', status: 'in_progress', deadline: soon }) })).json();
    const list = await (await fetch('/api/drafts')).json() as { drafts: { id: string; cover_id: string | null }[] };
    return { campaign: c.campaign.id as string, cover: list.drafts.find(d => d.id === id)?.cover_id ?? null };
  }, [id, plusDays(0), plusDays(3)]);
  expect(ids.cover).toMatch(/^[0-9a-f-]{36}$/);
  await page.reload();
  await page.goto('/#calendar');
  await page.getByRole('tab', { name: '달력' }).click();
  await expect(page.locator('.cal-band').filter({ hasText: '띠시험상점' }).first()).toBeVisible();
  const card = page.locator('.cal-card').filter({ hasText: '띠시험 원고' });
  await expect(card).toContainText('승인 · 띠시험 원고');
  await expect(card.locator('img')).toHaveAttribute('src', `/api/photos/${ids.cover}`);
  await page.evaluate(async ({ id, c }) => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); await fetch(`/api/campaigns/${c}`, { method: 'DELETE' }); }, { id, c: ids.campaign });
});
