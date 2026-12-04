// N3A(2026-12-04 소유자): 상세 옵션의 알림은 고르기 칸 하나(반복 옆 한 줄), '프리셋으로 저장'은 등록 뒤 알림 줄에서 묻는다
import { expect, test } from '@playwright/test';
for (const width of [390, 1400]) test(`일정 상세 옵션: 반복·알림 한 줄, 등록 뒤 프리셋 저장 · ${width}px`, async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/'); await page.getByRole('button', { name: '일정 등록', exact: true }).first().click();
  const modal = page.getByRole('dialog', { name: '새 일정', exact: true });
  await modal.getByLabel('일정 제목', { exact: true }).fill('수영 강습');
  await modal.getByRole('button', { name: '+ 상세 옵션 (메모)', exact: true }).click();
  await expect(modal.getByRole('button', { name: '프리셋으로 저장', exact: true })).toHaveCount(0);
  const repeat = modal.getByLabel('반복', { exact: true }), remind = modal.getByRole('combobox', { name: '일정별 알림', exact: true });
  const [r, a] = [(await repeat.boundingBox())!, (await remind.boundingBox())!];
  expect(Math.abs(r.y - a.y)).toBeLessThan(8); expect(a.x).toBeGreaterThan(r.x + r.width - 1); // 같은 줄, 알림이 오른쪽
  expect(await modal.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: `test-results/schedule-options-${width}.png` });
  await modal.getByRole('button', { name: '등록', exact: true }).click(); await expect(modal).toHaveCount(0);
  const notice = page.getByRole('status', { name: '등록 완료 알림' });
  await notice.getByRole('button', { name: '프리셋으로 저장', exact: true }).click();
  await expect(notice.getByText('프리셋 저장됨', { exact: true })).toBeVisible();
  const presets = await page.evaluate(async () => { const path = '/src/db/indexedDB.ts'; return (await (await import(path)).getAllPresets()).map((p: { text: string; type: string }) => `${p.type}:${p.text}`); });
  expect(presets).toContain('title:수영 강습');
  expect(errors).toEqual([]);
});
