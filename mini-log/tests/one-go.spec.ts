import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft } from './helpers';

test('한 번에 만들기: 올릴 곳을 고르고 → 한 번에 만들고 → 곳마다 검토 완료해야 복사·열기·올렸어요가 켜지고, 고치면 다시 검토', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await login(page, CODE_C);
  const id = await newDraft(page);
  await page.getByLabel('제목').fill('성수 소금빵 맛집');
  await page.getByLabel('본문').fill('성수역 3번 출구에서 5분이에요. 버터 향이 정말 진하고 겉은 바삭해요. 가격은 3,500원이에요.');
  await page.getByLabel('해시태그').fill('#성수빵집 #소금빵');
  await expect(page.getByText('저장됨')).toBeVisible();
  await page.getByRole('button', { name: '한 번에 만들기' }).click();
  const dialog = page.getByRole('dialog', { name: '한 번에 만들기' });

  // ① 올릴 곳 고르기: 기본(인스타·스레드)에서 X 더하고 인스타 빼기 → 2곳
  await dialog.getByRole('checkbox', { name: /^X/ }).check();
  await dialog.getByRole('checkbox', { name: /^인스타 게시물/ }).uncheck();
  await dialog.getByLabel(/AI로 곳마다/).uncheck(); // 기본 글로
  await dialog.getByRole('button', { name: '고른 2곳 한 번에 만들기' }).click();

  // ② 검토: 고른 곳만 나오고, 검토 전엔 복사·열기·올렸어요가 꺼져 있다
  await expect(dialog.getByRole('region', { name: '스레드 검토' })).toBeVisible();
  await expect(dialog.getByRole('region', { name: 'X 검토' })).toBeVisible();
  await expect(dialog.getByRole('region', { name: '인스타 게시물 검토' })).toHaveCount(0);
  const threads = dialog.getByRole('region', { name: '스레드 검토' });
  await expect(threads.getByLabel('스레드 글')).toHaveValue(/성수 소금빵 맛집/);
  await expect(threads.getByRole('button', { name: '스레드 글 복사' })).toBeDisabled();
  await expect(threads.getByRole('checkbox', { name: '올렸어요' })).toBeDisabled();
  await expect(dialog.getByRole('list', { name: '단계' })).toContainText('검토 0/2');

  // 검토 완료 → ③ 올리기가 켜진다
  await threads.getByRole('checkbox', { name: '검토 완료' }).check();
  await expect(threads.getByRole('button', { name: '스레드 글 복사' })).toBeEnabled();
  await expect(threads.getByRole('link', { name: /스레드에서 열기/ })).toHaveAttribute('href', /threads/);
  // 고치면 다시 검토해야 한다
  await threads.getByLabel('스레드 글').fill('고친 스레드 글이에요');
  await expect(threads.getByRole('checkbox', { name: '검토 완료' })).not.toBeChecked();
  await expect(threads.getByRole('button', { name: '스레드 글 복사' })).toBeDisabled();
  await threads.getByRole('checkbox', { name: '검토 완료' }).check();
  await threads.getByRole('button', { name: '스레드 글 복사' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('고친 스레드 글이에요');
  // 올렸어요 → 기록(그때 올린 글과 함께)
  await threads.getByRole('checkbox', { name: '올렸어요' }).check();
  await expect.poll(() => page.evaluate(async id => (await (await fetch(`/api/drafts/${id}/shares`)).json()).channels.threads ?? 0, id)).toBeGreaterThan(0);
  await expect(dialog.getByRole('list', { name: '단계' })).toContainText('올리기 1/2');
  // 잘못 눌렀으면 내릴 수 있다: 글을 고쳐 검토가 풀려도 켜 둔 올렸어요는 끌 수 있다(2026-12-05 소유자)
  await threads.getByLabel('스레드 글').fill('다시 고친 글');
  await expect(threads.getByRole('checkbox', { name: '검토 완료' })).not.toBeChecked();
  await threads.getByRole('checkbox', { name: '올렸어요' }).uncheck();
  await expect.poll(() => page.evaluate(async id => (await (await fetch(`/api/drafts/${id}/shares`)).json()).channels.threads ?? 0, id)).toBe(0);
  await expect(threads.getByRole('checkbox', { name: '올렸어요' })).toBeDisabled();

  // X는 너무 길면 검토 완료를 못 누른다
  const x = dialog.getByRole('region', { name: 'X 검토' });
  await x.getByLabel('X 글').fill('가'.repeat(200));
  await expect(x.getByRole('checkbox', { name: '검토 완료' })).toBeDisabled();
  // 고른 곳은 이 기기가 기억한다
  expect(await page.evaluate(() => localStorage.getItem('minilog.onego.channels'))).toBe('["threads","x"]');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
