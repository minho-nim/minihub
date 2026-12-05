// 기능 과다 정리(2026-12-04 소유자 N1A·N2B·N4B): 설정 4묶음 목록, 할 일 머리 두 줄, 달력 머리 한 줄 — 1400·390 화면 확인
import { expect, test } from '@playwright/test';
for (const width of [1400, 390]) test(`설정 목록·할 일 머리·달력 한 줄 · ${width}px`, async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/demo'); await page.getByRole('button', { name: '일정 등록', exact: true }).first().waitFor();
  const noOverflow = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // N4B: 월 이동과 보기·등록이 한 묶음(한 줄)
  const bar = page.getByRole('group', { name: '일정 만들기' });
  const [prev, view] = [(await bar.getByTitle('이전').boundingBox())!, (await bar.getByRole('button', { name: '월간', exact: true }).boundingBox())!];
  if (width >= 768) expect(Math.abs((prev.y + prev.height / 2) - (view.y + view.height / 2))).toBeLessThan(6);
  await noOverflow(); await page.screenshot({ path: `test-results/n4-calendar-${width}.png` });
  // N1A: 설정은 4묶음 목록 → 누르면 ‹ 뒤로
  await page.getByRole('button', { name: width < 768 ? '설정' : '설정 및 프리셋', exact: true }).filter({ visible: true }).first().click();
  const settings = page.getByRole('dialog', { name: '설정', exact: true });
  await expect(settings.getByRole('list', { name: '설정 묶음' }).getByRole('button')).toHaveText([/^내 단어/, /^달력/, /^공유·백업/, /^정보/]);
  await noOverflow(); await page.screenshot({ path: `test-results/n1-settings-${width}.png` });
  await settings.getByRole('button', { name: '정보', exact: true }).click();
  await expect(settings.getByRole('group', { name: '자주 쓰는 단축키' })).toBeVisible();
  await settings.getByRole('button', { name: '설정 목록으로' }).click();
  await expect(settings.getByRole('list', { name: '설정 묶음' })).toBeVisible();
  await settings.getByRole('button', { name: '설정 닫기' }).click();
  // N2B: 할 일 머리 두 줄
  await page.getByRole('button', { name: '할 일', exact: true }).filter({ visible: true }).first().click();
  await expect(page.getByRole('group', { name: '보는 범위' })).toBeVisible();
  await noOverflow(); await page.screenshot({ path: `test-results/n2-tasks-${width}.png` });
  expect(errors.filter(e => !/Service Worker|favicon/.test(e))).toEqual([]);
});
