import { expect, test } from '@playwright/test';
// 이 시험은 내 문체를 분석해 두므로, '아직 정리하지 않았어요'를 보는 style.spec.ts 뒤에 돌도록 파일 이름을 stylenudge로 둔다(시험은 파일 이름 순서로 돈다).
import { CODE_C } from '../playwright.config';
import { login } from './helpers';

const post = '토요일에 다녀온 동네 빵집 후기예요. 진짜 오랜만에 소금빵을 먹었는데 완전 추천이에요 ㅎㅎ '.repeat(4);

test('더 내 스타일로 알림(2A): 내 문체를 맞춘 뒤 고쳐서 승인한 원고가 5개 쌓이면 첫 화면에 한 줄, 나중에는 다음 5개까지 숨김, 누르면 바로 다듬은 안', async ({ page }) => {
  test.setTimeout(120000);
  await login(page, CODE_C);
  // 내 문체를 지금 분석해 둔다 → 이 뒤로 고친 원고만 센다
  await page.evaluate(async text => {
    const { styles } = await (await fetch('/api/styles')).json();
    const mine = styles.find((s: { kind: string }) => s.kind === 'mine');
    await fetch(`/api/styles/${mine.id}`, { method: 'PUT', body: JSON.stringify({ samples: [text] }) });
    await fetch(`/api/styles/${mine.id}/analyze`, { method: 'POST', body: '{}' });
  }, post);
  const count = async () => (await page.evaluate(async () => (await (await fetch('/api/brief')).json()).style_new)) as number;
  expect(await count()).toBe(0);

  // AI 초안을 조금 고쳐 승인한 원고를 만든다
  const make = (n: number) => page.evaluate(async n => {
    const ids: string[] = [];
    for (let i = 0; i < n; i++) {
      const { draft } = await (await fetch('/api/drafts', { method: 'POST', body: JSON.stringify({}) })).json();
      const r = await (await fetch(`/api/drafts/${draft.id}/generate`, { method: 'POST', body: JSON.stringify({ experience: `동네 빵집에 다녀왔어요 ${i}. 소금빵이 맛있었어요.` }) })).json();
      const body = `${r.draft?.body ?? r.body}\n소금빵은 바삭했어요. 다음엔 크루아상도 먹어 볼게요.`;
      await fetch(`/api/drafts/${draft.id}`, { method: 'PUT', body: JSON.stringify({ body }) });
      await fetch(`/api/drafts/${draft.id}`, { method: 'PUT', body: JSON.stringify({ status: 'approved' }) });
      ids.push(draft.id);
    }
    return ids;
  }, n);
  const ids = await make(4);
  expect(await count()).toBe(4);
  await page.evaluate(() => localStorage.removeItem('minilog-style-nudge'));
  await page.reload();
  await expect(page.getByRole('region', { name: '오늘 보드' }).or(page.locator('.today'))).toBeVisible();
  await expect(page.getByRole('region', { name: '문체 다시 맞추기' })).toHaveCount(0);

  ids.push(...await make(1));
  expect(await count()).toBe(5);
  await page.reload();
  const nudge = page.getByRole('region', { name: '문체 다시 맞추기' });
  await expect(nudge).toContainText('고친 원고 5개가 쌓였어요');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // 나중에 → 다시 열어도 안 보인다(다음 5개까지)
  await nudge.getByRole('button', { name: '나중에' }).click();
  await expect(nudge).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.today')).toBeVisible();
  await expect(page.getByRole('region', { name: '문체 다시 맞추기' })).toHaveCount(0);

  // 누르면 문체 화면으로 가서 바로 바뀔 내용을 보여 준다(적용은 사람이)
  await page.evaluate(() => localStorage.removeItem('minilog-style-nudge'));
  await page.reload();
  await page.getByRole('region', { name: '문체 다시 맞추기' }).getByRole('button', { name: '문체 다시 맞추기' }).click();
  await expect(page.getByRole('region', { name: '바뀔 내 문체' })).toBeVisible();
  await expect(page.getByRole('region', { name: '바뀔 내 문체' }).getByRole('button', { name: '적용' })).toBeVisible();

  await page.evaluate(async ids => { for (const id of ids) await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, ids);
});
