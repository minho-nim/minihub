import { expect, test } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login } from './helpers';

// F3(2026-12-06): 업체 수정 요청은 협찬 한 곳에 저장, 원고 옆 체크 목록·협찬 카드 기록 두 곳에서 본다. 본인만
test('수정 요청: 담기·회차·체크·지우기는 본인 협찬에서만, 원고 옆에서 누르면 본문을 찾아 고른다', async ({ browser }) => {
  const c = await browser.newPage();
  await login(c, CODE_C);
  const made = await c.evaluate(async () => {
    const draft = (await (await fetch('/api/drafts', { method: 'POST', body: JSON.stringify({}) })).json()).draft;
    await fetch(`/api/drafts/${draft.id}`, { method: 'PUT', body: JSON.stringify({ title: '수정 요청 시험 원고', body: '첫 문단이에요.\n주차는 건물 뒤편에 있어요.\n가격은 만 원이에요.', experience: '', status: 'draft' }) });
    const camp = (await (await fetch('/api/campaigns', { method: 'POST', body: JSON.stringify({ brand: '수정시험업체', status: 'in_progress', draft_id: draft.id }) })).json()).campaign;
    const url = `/api/campaigns/${camp.id}/revisions`;
    const r1 = await (await fetch(url, { method: 'POST', body: JSON.stringify({ text: "'주차' 안내를 더 자세히\n가격 문구 빼 주세요" }) })).json();
    const r2 = await (await fetch(url, { method: 'POST', body: JSON.stringify({ text: '사진 순서 바꿔 주세요', new_round: true, from: 'mail' }) })).json();
    return {
      draft: draft.id as string, camp: camp.id as string, first: r1.revisions.length, rounds: r2.revisions.map((r: { round: number }) => r.round),
      from: r2.revisions[2].from, empty: (await fetch(url, { method: 'POST', body: JSON.stringify({ text: '  ' }) })).status,
      badItem: (await fetch(url, { method: 'PATCH', body: JSON.stringify({ id: '../x', done: true }) })).status,
    };
  });
  expect(made).toMatchObject({ first: 2, rounds: [1, 1, 2], from: 'mail', empty: 400, badItem: 400 });

  // 다른 사람은 못 보고 못 담는다
  const d = await browser.newPage();
  await login(d, CODE_D);
  const other = await d.evaluate(async id => ({
    get: (await fetch(`/api/campaigns/${id}/revisions`)).status,
    post: (await fetch(`/api/campaigns/${id}/revisions`, { method: 'POST', body: JSON.stringify({ text: '남의 것' }) })).status,
    list: (await (await fetch('/api/campaigns/revisions')).json()).items.length,
  }), made.camp);
  expect(other).toEqual({ get: 404, post: 404, list: 0 });
  // 로그인 안 함·다른 사이트: 막힌다
  const anon = await browser.newPage();
  await anon.goto('/');
  const out = await anon.evaluate(async id => ({
    list: (await fetch('/api/campaigns/revisions')).status,
    post: (await fetch(`/api/campaigns/${id}/revisions`, { method: 'POST', body: JSON.stringify({ text: 'x' }) })).status,
    del: (await fetch('/api/account/delete', { method: 'POST', body: JSON.stringify({ confirm: '모두 지우기' }) })).status,
  }), made.camp);
  expect(out).toEqual({ list: 401, post: 401, del: 401 });
  const cross = await c.request.post(`/api/campaigns/${made.camp}/revisions`, { headers: { origin: 'https://evil.example' }, data: { text: 'x' } });
  expect(cross.status()).toBe(403);

  // 원고 옆: 2차 요청이 보이고, 누르면 본문에서 찾아 고른다 / 1차 요청 낱말도 찾는다
  await c.goto(`/#draft/${made.draft}`);
  await c.reload();
  const box = c.getByRole('region', { name: '업체 수정 요청' });
  await expect(box).toContainText('수정시험업체 수정 요청 2차 · 1개 남음');
  await box.getByRole('button', { name: '사진 순서 바꿔 주세요' }).click();
  await expect(box).toContainText('맞는 곳을 못 찾았어요'); // 본문에 없는 말이면 직접 찾게 안내
  await box.getByRole('checkbox', { name: "'사진 순서 바꿔 주세요' 고침" }).click();
  await expect(box.getByRole('checkbox', { name: "'사진 순서 바꿔 주세요' 고침" })).toBeChecked();
  await expect(box).toContainText('다 고침');
  // 협찬 카드: 회차별 기록 + 고친 내용 복사(보내지 않음)
  await c.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await c.goto('/#campaigns');
  const hist = c.locator('details.rev-history').filter({ hasText: '수정 요청 2차' });
  await hist.locator('summary').click();
  await expect(hist).toContainText('1차');
  await expect(hist).toContainText("'주차' 안내를 더 자세히");
  await hist.getByRole('button', { name: '고친 내용 복사' }).click();
  await expect(hist).toContainText('고친 내용을 복사했어요');
  expect(await c.evaluate(() => navigator.clipboard.readText())).toContain('2차 수정 요청 주신 부분 반영했어요.\n- 사진 순서 바꿔 주세요');
  // 지우기
  await hist.getByRole('button', { name: "'가격 문구 빼 주세요' 지우기" }).click();
  await expect(hist).not.toContainText('가격 문구 빼 주세요');

  await c.evaluate(async ({ camp, draft }) => { await fetch(`/api/campaigns/${camp}`, { method: 'DELETE' }); await fetch(`/api/drafts/${draft}`, { method: 'DELETE' }); }, made);
});

test('본문에서 찾기 규칙: 따옴표 안 말 → 긴 낱말 순, 없으면 null', async () => {
  const { findInBody } = await import('../src/Revisions');
  const body = '첫 문단이에요.\n주차는 건물 뒤편에 있어요.\n가격은 만 원이에요.';
  expect(findInBody(body, "'주차' 안내를 더 자세히")).toEqual({ start: body.indexOf('주차'), end: body.indexOf('주차') + 2 });
  expect(findInBody(body, '가격 문구 빼 주세요')?.start).toBe(body.indexOf('가격'));
  expect(findInBody(body, '영업시간 넣어 주세요')).toBeNull();
});
