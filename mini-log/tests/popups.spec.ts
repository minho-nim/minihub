import { expect, test } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login, useMonthView, openSettingsGroup } from './helpers';

// 팝업으로 바꾼 화면(소유자 결정 2026-11-29: 1-A 2-B 3-B 4 팝오버 5-B 6-A)과 단계 칸 바로 이동
const kst = (days = 0) => new Date(Date.now() + 9 * 3600000 + days * 86400000).toISOString().slice(0, 10);

test('캘린더 빠른 추가: 날짜를 두 번 누르면 옆에 작은 판 → 제목만 적고 추가하면 달력에 바로', async ({ page }) => {
  await login(page, CODE_C);
  await useMonthView(page);
  const target = kst(3);
  await page.getByRole('button', { name: '캘린더', exact: true }).click();
  const cell = page.getByRole('gridcell', { name: new RegExp(`^${Number(target.slice(5, 7))}월 ${Number(target.slice(8))}일,`) });
  await cell.dblclick();
  const pop = page.getByRole('dialog', { name: /빠른 추가$/ });
  await expect(pop).toBeVisible();
  await pop.getByRole('button', { name: '추가' }).click();
  await expect(pop.getByRole('alert')).toHaveText('제목을 적어 주세요.');
  await pop.getByLabel('원고 제목').fill('빠른추가 시험 원고');
  await pop.getByRole('button', { name: '추가' }).click();
  await expect(pop).toHaveCount(0);
  await expect(page.getByRole('gridcell', { name: new RegExp(`^${Number(target.slice(5, 7))}월 ${Number(target.slice(8))}일,`) })).toContainText('빠른추가 시험 원고');
  await expect(page.getByRole('heading', { name: '캘린더' })).toBeVisible(); // 달력에 그대로
  // Esc로 닫힘
  await page.getByRole('button', { name: '+ 빠른 추가' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: /빠른 추가$/ })).toHaveCount(0);
  await page.evaluate(async () => { for (const d of (await (await fetch('/api/drafts')).json()).drafts) if (d.title === '빠른추가 시험 원고') await fetch(`/api/drafts/${d.id}`, { method: 'DELETE' }); });
});

test('새 협찬 팝업: 단계 칸을 누르면 그 묶음으로 이동, 연결 창 단계 칸도 눌러서 이동', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 700 });
  await login(page, CODE_D);
  await page.getByRole('button', { name: '협찬', exact: true }).click();
  await page.getByRole('button', { name: '새 협찬' }).first().click();
  const sheet = page.getByRole('dialog', { name: '새 협찬' });
  await expect(sheet).toBeVisible();
  await sheet.getByRole('list', { name: '단계' }).getByRole('button', { name: /공고·가이드/ }).click();
  await expect(sheet.getByLabel('제공 내용(선택)')).toBeInViewport();
  await expect(sheet.getByRole('list', { name: '단계' }).getByRole('button', { name: /공고·가이드/ })).toHaveAttribute('aria-current', 'step');
  await sheet.getByRole('button', { name: '새 협찬 닫기' }).click();
  // 연결 창: 1단계에서 '3 붙여 넣기'를 바로 누른다
  await page.getByRole('button', { name: '설정', exact: true }).click();
  await openSettingsGroup(page, '연결');
  const card = page.locator('section[aria-labelledby="connect-title"]');
  await card.getByRole('listitem').filter({ hasText: 'Gmail' }).getByRole('button', { name: '연결하기' }).click();
  const wiz = page.getByRole('dialog');
  await wiz.getByRole('button', { name: /^3단계 붙여 넣기/ }).click();
  await expect(wiz.locator('.wiz-steps li.now')).toContainText('붙여 넣기');
  await expect(wiz.getByRole('button', { name: /^4단계/ })).toBeDisabled(); // 시험 결과가 없으면 4단계는 못 감
});
