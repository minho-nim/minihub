// 2026-12-05 소유자 '12345 ㄱ': ① 오늘 화면 지금 할 일 하나 · ② 올리기 꼭 할 것 3개 · ④ 연결 먼저 · ⑤ PC 원고 한 단계씩
import { expect, test, type Page } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login, newDraft, pngBytes } from './helpers';

const call = (page: Page, path: string, method = 'GET', body?: unknown) => page.evaluate(async ([p, m, b]) => {
  const r = await fetch(p as string, { method: m as string, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
  return { status: r.status, data: await r.json().catch(() => null) };
}, [path, method, body] as const);
const kst = (days: number) => new Date(Date.now() + 9 * 3600000 + days * 86400000).toISOString().slice(0, 10);

test('① 오늘 화면: 진행 줄 · 지금 할 일 하나(이어서 하기/나중에) · 그다음 한 줄 · 나머지는 접기', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem('minilog.today.more')) localStorage.setItem('minilog.today.more', '0'); });
  await login(page, CODE_D);
  const made: string[] = [];
  for (const c of [{ brand: '지금할일빵집', status: 'in_progress', deadline: kst(0) }, { brand: '그다음카페', status: 'in_progress', deadline: kst(1) }]) made.push((await call(page, '/api/campaigns', 'POST', c)).data.campaign.id);
  const draft = (await call(page, '/api/drafts', 'POST', {})).data.draft.id;
  await call(page, `/api/drafts/${draft}`, 'PUT', { title: '진행줄 시험 원고', body: '본문이 있어요.' });
  try {
  await page.reload();
  const card = page.getByRole('region', { name: /좋은 하루예요/ });
  // 2A: 진행 줄은 '지금 할 일'(지금할일빵집 협찬, 진행 중)의 단계 — 신청 ✓ → 지금 진행
  const flow = card.getByRole('list', { name: '‘지금할일빵집’ 진행' });
  await expect(flow.getByRole('listitem')).toHaveText(['신청 ✓', '진행', '게시', '정산']);
  await expect(flow.locator('[aria-current="step"]')).toHaveText('진행');
  await expect(card.getByRole('list', { name: '‘진행줄 시험 원고’ 진행' })).toHaveCount(0); // 상관없는 원고 진행은 안 보인다
  // 지금 할 일 하나 + 그다음 한 줄, 나머지는 접혀 있다
  await expect(card.locator('.brief-hero')).toContainText('지금할일빵집 게시 마감');
  await expect(card.locator('.brief-then')).toContainText('그다음카페 게시 마감');
  const fold = card.locator('details.today-more');
  await expect(fold).not.toHaveAttribute('open', '');
  await expect(fold.locator('summary')).toContainText(/일정·메일·이번 주 펼치기/);
  await expect(page.getByRole('region', { name: '다가오는 7일' })).toBeHidden();
  // 나중에: 오늘만 뒤로 미루고 다음 일이 앞으로, 새로고침해도 기억
  await card.getByRole('button', { name: '나중에: 지금할일빵집 게시 마감' }).click();
  await expect(card.locator('.brief-hero')).toContainText('그다음카페 게시 마감');
  await page.reload();
  await expect(card.locator('.brief-hero')).toContainText('그다음카페 게시 마감');
  // 펼치면 다른 할 일·7일·메일·이번 주
  await fold.locator('summary').click();
  await expect(fold).toHaveAttribute('open', '');
  await expect(page.getByRole('region', { name: '다가오는 7일' })).toBeVisible();
  await expect(card).toContainText('나중에로 미룸'); // 미룬 일은 맨 뒤(그다음 또는 다른 할 일)에 표시
  // 이어서 하기는 그 화면으로
  await card.getByRole('button', { name: '열기: 그다음카페 게시 마감' }).click();
  await expect(page.getByRole('heading', { name: '협찬·수익' })).toBeVisible();
  } finally { // 실패해도 같은 계정을 쓰는 다른 시험에 남기지 않는다
    for (const id of made) await call(page, `/api/campaigns/${id}`, 'DELETE');
    await call(page, `/api/drafts/${draft}`, 'DELETE');
  }
});

test('② 올리기: 꼭 할 것 1 글 복사 → 2 사진 받기 → 3 게시 완료, 끝낸 번호는 ✓ · 다음 번호에 테두리, 나머지는 더 올리기 안', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await login(page, CODE_C);
  await newDraft(page);
  await page.locator('input[type=file]').setInputFiles([{ name: 'a.png', mimeType: 'image/png', buffer: pngBytes(40, 30, [200, 90, 80]) }]);
  await expect(page.getByRole('img', { name: /^사진 1:/ })).toBeVisible();
  await page.getByLabel('제목').fill('올리기 순서 시험');
  await page.getByLabel('본문').fill('첫 문단\n[사진 1]');
  await expect(page.getByText('저장됨')).toBeVisible();
  const kit = page.locator('.post-kit');
  const step = (n: number) => kit.locator(`li[data-kit-step="${n}"]`);
  await expect(step(1)).toHaveClass(/now/);
  await expect(kit.getByRole('button', { name: '인스타 글 복사' })).toHaveCount(0); // 더 올리기 안
  await kit.getByRole('button', { name: '글자만 복사' }).click();
  await expect(step(1)).toHaveClass(/done/);
  await expect(step(2)).toHaveClass(/now/);
  await kit.getByRole('button', { name: '번호 붙여 받기(1장)' }).click();
  await expect(page.getByText('사진 1장을 받았어요')).toBeVisible();
  await expect(step(2)).toHaveClass(/done/);
  await expect(step(3)).toHaveClass(/now/);
  await expect(step(3).getByRole('button', { name: '게시 완료' })).toBeVisible();
  await kit.getByRole('button', { name: /^더 올리기/ }).click();
  await expect(kit.getByRole('button', { name: '댓글 답글 초안' })).toBeVisible();
});

test('⑤ PC 원고 한 단계씩(1B): 위 줄은 지금 단계·다음과 점만, 점을 누르면 단계 목록, 옆 칸은 그 단계에 맞는 것만', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.addInitScript(() => localStorage.setItem('minilog.editor.mode', 'step'));
  await login(page, CODE_C);
  await newDraft(page);
  await page.locator('input[type=file]').first().setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: pngBytes(60, 40, [230, 120, 40]) });
  await expect(page.getByText('1/20장')).toBeVisible();
  await expect(page.getByRole('list', { name: '앞 단계 요약' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: '이 단계 도움말' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: '원고 진행 단계' });
  await expect(nav).toContainText('1 사진');
  await expect(nav).toContainText('다음: 경험');
  await expect(nav.locator('#ed-step-list')).toBeHidden(); // 단계 목록은 접혀 있다
  await nav.getByRole('button', { name: /단계 모두 보기/ }).click();
  await nav.locator('#ed-step-list').getByRole('button').nth(2).click(); // 초안 단계로
  await expect(nav.locator('#ed-step-list')).toBeHidden();
  await expect(nav).toContainText('3 초안');
  await expect(page.getByRole('list', { name: '앞 단계 요약' })).toHaveCount(0); // 1B: 앞 단계 요약 줄 없음
  // A(2026-12-18): 초안은 본문 + 옆 도움말만(점검 목록은 다음 단계), 점검은 걸린 것 목록이 가운데·본문은 접힘
  await expect(page.getByRole('region', { name: '이 단계 도움말' })).toContainText('초안');
  await expect(page.locator('#ed-check')).toHaveCount(0);
  await expect(page.getByLabel('본문')).toBeVisible();
  await nav.getByRole('button', { name: /단계 모두 보기/ }).click();
  await nav.locator('#ed-step-list').getByRole('button').nth(3).click(); // 점검
  await expect(nav).toContainText('4 점검');
  const mainCheck = page.locator('.editor-main .check-center');
  await expect(mainCheck).toBeVisible();
  await expect(page.getByLabel('본문')).toBeHidden();
  await page.locator('.check-body > summary').click();
  await expect(page.getByLabel('본문')).toBeVisible();
  await expect(page.getByRole('region', { name: '이 단계 도움말' })).toContainText('점검');
  await expect(page.getByRole('region', { name: '지금 할 일' })).toHaveCount(0); // ⑤ 한 단계씩에서는 '지금 할 일' 카드 없음
  await nav.getByRole('button', { name: /단계 모두 보기/ }).click();
  await nav.locator('#ed-step-list').getByRole('button', { name: /사진/ }).click();
  await expect(nav).toContainText('1 사진');
  for (const w of [1400, 390]) {
    await page.setViewportSize({ width: w, height: 860 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});

test('④ 연결 먼저: 연결이 없으면 할 일·순서·연결하러 가기/나중에 카드, 나중에는 한 줄로 줄고 연결하러 가기는 연결 칸을 편다', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('gate.on', '1'));
  await page.route('**/api/calendar/google', route => (route.request().method() === 'GET' ? route.fulfill({ json: { connected: false, events: [] } }) : route.continue()));
  await page.route('**/api/calendar/feed', route => (route.request().method() === 'GET' ? route.fulfill({ json: { on: false } }) : route.continue()));
  await login(page, CODE_D);
  await page.goto('/#calendar');
  const gcal = page.getByRole('region', { name: '구글 캘린더 연결' });
  await expect(gcal).toContainText('비공개 주소');
  await expect(page.locator('#gcal-url')).toHaveCount(0);
  await gcal.getByRole('button', { name: '구글 캘린더 연결하러 가기' }).click();
  await expect(page.locator('#gcal-url')).toBeVisible();
  const feed = page.getByRole('region', { name: '휴대폰 달력 알림 연결' });
  await feed.getByRole('button', { name: '휴대폰 달력 알림 나중에' }).click();
  await expect(feed).toHaveCount(0);
  await expect(page.getByRole('note').filter({ hasText: '휴대폰 달력 알림 연결 전이에요' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('note').filter({ hasText: '휴대폰 달력 알림 연결 전이에요' })).toBeVisible(); // 이 기기에 기억
  await page.getByRole('button', { name: '휴대폰 달력 알림 연결하러 가기' }).click();
  await expect(page.getByRole('button', { name: '구독 주소 만들기' })).toBeVisible();
  for (const w of [1400, 390]) {
    await page.setViewportSize({ width: w, height: 860 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await page.evaluate(() => localStorage.removeItem('minilog.gate.later'));
});
