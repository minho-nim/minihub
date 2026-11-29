import { expect, test } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login, newDraft } from './helpers';
import { perfRows } from '../src/ChannelStats';

test('글별 채널 성과 계산: 블로그+올린 곳 숫자를 글 한 줄로, 반응(좋아요+댓글+저장) 많은 순', () => {
  const rows = perfRows(
    [{ id: 'a', title: '빵집' }, { id: 'b', title: '' }, { id: 'c', title: '안 올린 글' }],
    [{ draft_id: 'a', url: 'https://blog.naver.com/x/1', views: 1000, likes: 10, comments: 2 }, { draft_id: null, url: 'https://blog.naver.com/x/2', views: 5, likes: 1, comments: 0 }],
    [{ draft_id: 'b', channel: 'instagram', views: 300, likes: 40, comments: 5, saves: 8 }, { draft_id: 'a', channel: 'threads', views: 50, likes: null, comments: 1 }],
  );
  expect(rows.map(r => r.draftId)).toEqual(['b', 'a']); // 안 올린 글·원고 없는 블로그 글은 빠짐
  expect(rows[0]).toMatchObject({ title: '제목 없는 원고', reactions: 53, views: 300 });
  expect(rows[1]).toMatchObject({ reactions: 13, views: 1050 });
  expect(rows[1].blog?.url).toBe('https://blog.naver.com/x/1');
});

test('올린 곳 숫자: 올렸어요를 누른 곳만 칸이 생기고, 저장하면 내 글 → 채널 성과에 잘된 글로 나온다(남의 것·잘못된 숫자는 막음)', async ({ page, browser }) => {
  await login(page, CODE_C);
  const id = await newDraft(page);
  await page.getByLabel('제목').fill('성과판 시험 글');
  await expect(page.getByText('저장됨')).toBeVisible();
  // 아직 아무 데도 안 올렸으면 숫자 칸이 없다, 올리기 전에는 숫자를 못 넣는다
  await expect(page.getByRole('group', { name: '올린 곳 숫자' })).toHaveCount(0);
  const early = await page.evaluate(async id => (await fetch(`/api/drafts/${id}/shares`, { method: 'PATCH', body: JSON.stringify({ channel: 'threads', views: 1 }) })).status, id);
  expect(early).toBe(409);

  // 한 번에 만들기에서 스레드를 올렸어요 → 닫으면 숫자 칸이 생긴다
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}/shares`, { method: 'PUT', body: JSON.stringify({ channel: 'threads', shared: true, text: '스레드 글' }) }); }, id);
  await page.getByRole('button', { name: '한 번에 만들기' }).click();
  await page.getByRole('dialog', { name: '한 번에 만들기' }).getByRole('button', { name: '한 번에 만들기 닫기' }).click();
  const box = page.getByRole('group', { name: '올린 곳 숫자' });
  await expect(box.getByRole('form', { name: '스레드 숫자' })).toBeVisible();
  await box.getByLabel('스레드 조회·도달').fill('1,200');
  await box.getByLabel('스레드 좋아요').fill('45');
  await box.getByLabel('스레드 댓글').fill('6');
  await box.getByRole('button', { name: '저장' }).click();
  await expect(page.getByRole('status').filter({ hasText: '스레드 숫자를 저장했어요' })).toBeVisible();
  await expect(box).toContainText('기준');

  // 잘못된 숫자·남의 원고는 막는다
  const bad = await page.evaluate(async id => (await fetch(`/api/drafts/${id}/shares`, { method: 'PATCH', body: JSON.stringify({ channel: 'threads', likes: -3 }) })).status, id);
  expect(bad).toBe(400);
  const other = await browser.newPage();
  await login(other, CODE_D);
  expect(await other.evaluate(async id => (await fetch(`/api/drafts/${id}/shares`, { method: 'PATCH', body: JSON.stringify({ channel: 'threads', likes: 999 }) })).status, id)).toBe(404);
  await other.close();

  // 내 글 → 채널 성과
  await page.getByRole('button', { name: '내 글', exact: true }).first().click();
  await page.getByRole('group', { name: '보기' }).getByRole('button', { name: '채널 성과' }).click();
  const table = page.getByRole('table', { name: '글별 채널 성과' });
  const row = table.getByRole('row').filter({ hasText: '성과판 시험 글' });
  await expect(row).toContainText('반응 51');
  await expect(row).toContainText('1,200');
  await expect(row).toContainText('잘된 글');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
