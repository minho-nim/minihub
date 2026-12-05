import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft, goMenu } from './helpers';

test('댓글 답글 초안(4A): 붙여 넣은 댓글마다 원고로 답글 초안, 원고에 없는 건 확인 필요, 복사만(앱이 달지 않음)', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await login(page, CODE_C);
  const id = await newDraft(page);
  await page.getByLabel('제목').fill('소금빵집 후기');
  // 본문을 쓰자마자(자동 저장 전에) 눌러도 고치던 본문을 먼저 저장하고 답글 초안을 만든다
  await page.getByLabel('본문').fill('평일 저녁에 갔는데 웨이팅 20분 정도 했어요.\n\n소금빵이 바삭했어요.');
  { const t = page.getByRole('button', { name: /^더 올리기/ }); if (await t.getAttribute('aria-expanded') !== 'true') await t.click(); } // ② 더 올리기 안으로(2026-12-05)
  await page.getByRole('button', { name: '댓글 답글 초안' }).click();
  const box = page.getByRole('group', { name: '댓글 답글 초안' });
  await box.getByLabel(/댓글 붙여 넣기/).fill('웨이팅 얼마나 했어요?\n\n주차 되나요?');
  await box.getByRole('radio', { name: '짧게' }).click();
  await expect(box.getByRole('radio', { name: '짧게' })).toHaveAttribute('aria-checked', 'true');
  await box.getByRole('button', { name: '답글 초안' }).click();
  const list = box.getByRole('list', { name: '답글 초안' });
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(list.getByRole('listitem').nth(0)).toContainText('(짧게) 저는 20분 정도 기다렸어요!');
  await expect(list.getByRole('listitem').nth(0)).toContainText("원고의 '웨이팅 20분'을 보고 썼어요");
  await expect(list.getByRole('listitem').nth(1)).toContainText('원고에 없는 내용이라 확인이 필요해요');
  await box.getByRole('button', { name: '답글 2 복사' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('(짧게) 주차는 확인해 보고 알려 드릴게요!');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // 서버 검사: 댓글이 없으면 거절, 남의 원고는 못 씀
  const bad = await page.evaluate(async id => (await fetch(`/api/drafts/${id}/replies`, { method: 'POST', body: JSON.stringify({ comments: '  ' }) })).status, id);
  expect(bad).toBe(400);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});

test('이달의 글 소식(4B): 그달 게시한 글만 골라 메일 소식·이웃 공지 초안, 고쳐서 복사(앱이 보내지 않음)', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await login(page, CODE_C);
  const ids = await page.evaluate(async () => {
    const out: string[] = [];
    for (const [i, title] of ['이달 글 하나', '이달 글 둘', '아직 안 올린 글'].entries()) {
      const { draft } = await (await fetch('/api/drafts', { method: 'POST', body: JSON.stringify({ title }) })).json();
      await fetch(`/api/drafts/${draft.id}`, { method: 'PUT', body: JSON.stringify({ body: `${title} 본문이에요.` }) });
      if (i < 2) await fetch(`/api/drafts/${draft.id}`, { method: 'PUT', body: JSON.stringify({ status: 'published', published_url: `https://blog.naver.com/test/${i + 1}` }) });
      out.push(draft.id);
    }
    return out;
  });
  await page.reload();
  await goMenu(page, '내 글');
  await page.getByRole('button', { name: '이달의 소식' }).click();
  const dlg = page.getByRole('dialog', { name: '이달의 글 소식' });
  const list = dlg.getByRole('list', { name: '소식에 넣을 글' });
  await expect(list.getByText('이달 글 하나')).toBeVisible();
  await expect(list.getByText('아직 안 올린 글')).toHaveCount(0); // 게시한 글만
  await list.getByText('이달 글 하나').click();
  await list.getByText('이달 글 둘').click();
  await dlg.getByRole('radio', { name: '이웃 공지 글' }).click();
  await dlg.getByRole('button', { name: '초안 만들기' }).click();
  const text = dlg.getByLabel('소식 초안');
  await expect(text).toHaveValue(/^이달의 글 모음\n\n이번 달도 찾아 주셔서 고마워요\./);
  await expect(text).toHaveValue(/1\. 이달 글 둘\n {3}가짜 한 줄 소개 \d\n {3}https:\/\/blog\.naver\.com\/test\/2/);
  await text.fill('고친 소식');
  await dlg.getByRole('button', { name: '복사' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('고친 소식');
  // 서버: 게시 안 한 글만 주면 거절
  const st = await page.evaluate(async id => (await fetch('/api/newsletter', { method: 'POST', body: JSON.stringify({ draft_ids: [id], kind: 'mail' }) })).status, ids[2]);
  expect(st).toBe(400);
  await page.evaluate(async ids => { for (const id of ids) await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, ids);
});
