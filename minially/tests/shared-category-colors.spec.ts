import { test, expect } from '@playwright/test';

test('공유자의 카테고리 색을 유지하고 다른 공유자·반복 회차·색상 갱신을 구분', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-14T09:00:00+09:00') });
  await page.route('**/fonts.googleapis.com/**', route => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  let originalColor = '#94BED9';
  await page.route('**/api/shared', route => {
    const other = route.request().headers().authorization?.includes('DDDDCCCCBBBBAAAA');
    return route.fulfill({ json: {
      name: other ? '지수' : '민호',
      // 공유자 둘이 같은 일정·카테고리 id를 사용해도 서로의 색을 덮지 않는다.
      schedules: [{ id: 'same', title: other ? '지수 약속' : '민호 반복', date: '2026-12-14', category: 'same-category', completed: false, ...(!other ? { recurrenceRuleId: 'r' } : {}) }],
      recurrenceRules: other ? [] : [{ id: 'r', scheduleId: 'same', frequency: 'weekly', weekdays: [1, 3], startDate: '2026-12-14', endDate: '2026-12-23' }],
      recurrenceExceptions: other ? [] : [
        { id: 'e1', ruleId: 'r', originalDate: '2026-12-16', action: 'modified', modifiedSchedule: { category: 'exercise', title: '운동 회차' } },
        { id: 'e2', ruleId: 'r', originalDate: '2026-12-21', action: 'modified', modifiedSchedule: { title: '이름만 바꾼 회차' } },
      ],
      categories: [{ id: 'same-category', name: '약속', color: other ? '#CF8FA8' : originalColor }, ...(!other ? [{ id: 'exercise', name: '운동', color: '#8DB596' }] : [])],
      tasks: [],
    } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: '일정 등록', exact: true }).waitFor();
  await page.evaluate(async () => {
    const path = '/src/db/indexedDB.ts', db = await import(path);
    await db.saveAppSettings({ ...(await db.getAppSettings()), sharedViews: [
      { id: 'owner-a', code: 'AAAABBBBCCCCDDDD', label: '민호', color: '#A08FC9', visible: true },
      { id: 'owner-b', code: 'DDDDCCCCBBBBAAAA', label: '지수', color: '#A08FC9', visible: true },
    ] });
  });
  await page.reload();
  const card = (date: string, title: string) => page.locator(`[data-calendar-date="${date}"] [data-shared-schedule="true"]`).filter({ hasText: title }).first();
  await expect(card('2026-12-14', '민호 반복')).toHaveCSS('border-left-color', 'rgb(148, 190, 217)');
  await expect(card('2026-12-14', '지수 약속')).toHaveCSS('border-left-color', 'rgb(207, 143, 168)');
  await expect(card('2026-12-16', '운동 회차')).toHaveCSS('border-left-color', 'rgb(141, 181, 150)');
  await expect(card('2026-12-21', '이름만 바꾼 회차')).toHaveCSS('border-left-color', 'rgb(148, 190, 217)');
  originalColor = '#E3B07C';
  await page.reload(); // 공유자가 바꾼 색을 다시 가져온다.
  await expect(card('2026-12-14', '민호 반복')).toHaveCSS('border-left-color', 'rgb(227, 176, 124)');
  await expect(card('2026-12-14', '지수 약속')).toHaveCSS('border-left-color', 'rgb(207, 143, 168)');
});
