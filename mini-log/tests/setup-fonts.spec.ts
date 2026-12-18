import { expect, test } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login, pngBytes, newDraft } from './helpers';
import { cleanChecks, cleanFontName, fontHint, readIntros, sniffFont, templateText } from '../functions/_setup';
import { readThumbText } from '../functions/_thumbText';

// 형식만 맞춘 가짜 글씨체(브라우저는 못 읽음 → 화면은 기본 글씨로, 안내만)
const fakeWoff2 = () => Buffer.concat([Buffer.from('wOF2'), Buffer.alloc(60, 1)]);

test('세팅 점검·글씨체·썸네일 글자 규칙: 체크 키 허용 목록, 서체 추천, 소개글·썸네일 글자 답 검사, 글씨체 형식', () => {
  expect(cleanChecks(['age', 'nope', 'age', 'font'])).toEqual(['age', 'font']);
  expect(cleanChecks('age')).toBeNull();
  expect(fontHint([{ type: 'food', count: 7 }, { type: 'info', count: 3 }])).toMatchObject({ font: '마루부리', align: '가운데 정렬', share: 70 });
  expect(fontHint([{ type: 'info', count: 5 }, { type: 'cafe', count: 1 }]).font).toBe('나눔고딕');
  expect(templateText('food')).toContain('■ 주문한 메뉴와 가격');
  expect(readIntros({ intros: ['a\nb\nc', '<b>x</b>', 'a\nb', 3] })).toEqual(['a\nb', 'b x /b']);
  expect(sniffFont(new Uint8Array([0, 1, 0, 0]))).toBe('font/ttf');
  expect(sniffFont(new TextEncoder().encode('OTTO'))).toBe('font/otf');
  expect(sniffFont(new TextEncoder().encode('<svg'))).toBeNull();
  expect(cleanFontName(encodeURIComponent('내 손글씨<script>.ttf'))).toBe('내 손글씨script');
  expect(readThumbText({ title: '성수 소금빵 오픈런 아주 긴 제목\n두 번째 줄\n세 번째', accent: '없는말', sub: 's' })).toEqual({ title: '성수 소금빵 오픈런 아주\n두 번째 줄', accent: '', sub: 's', brand: '', tip: '', bubble: '', kicker: '', info: '', tags: [], list: [], question: '', number: '', deco: '' }); // 릴스 커버용 칸은 없으면 빈 값
  expect(readThumbText({ title: '' })).toBeNull();
});

test('세팅 점검 탭: 체크 저장·새로고침 유지, AI 소개글 3안(메일은 화면에서만 붙임)·템플릿 복사, 내 글씨체 올리기·지우기, 남은 못 봄', async ({ page, browser, request }) => {
  expect((await request.get('/api/setup')).status()).toBe(401);
  expect((await request.get('/api/fonts')).status()).toBe(401);
  await login(page, CODE_C);
  await page.goto('/#blog');
  await page.getByRole('tab', { name: '세팅 점검' }).click();
  const card = page.locator('section[aria-labelledby="setup-title"]');
  await card.getByLabel('페이지당 글 1개').check();
  await expect(card.locator('.step-sub')).toHaveText('1/8');
  await page.reload();
  await page.getByRole('tab', { name: '세팅 점검' }).click();
  await expect(card.getByLabel('페이지당 글 1개')).toBeChecked();
  // 소개글: 글이 하나 이상 있어야 함 → 원고 하나 만들고
  const id = await page.evaluate(async () => (await (await fetch('/api/drafts', { method: 'POST', body: JSON.stringify({ title: '성수 소금빵 후기' }) })).json()).draft.id as string);
  await card.getByLabel('협업 메일', { exact: true }).fill('me@example.com');
  await card.getByRole('button', { name: 'AI 소개글 3안' }).click();
  const intros = card.locator('.setup-intros li');
  await expect(intros).toHaveCount(2); // 중복·숫자는 서버가 뺌
  await expect(intros.first()).toContainText('직접 다녀와 솔직하게 적어요');
  await expect(intros.first()).toContainText('협업 문의: me@example.com');
  await expect(card.locator('.setup-template')).toContainText('■');
  await card.getByLabel('페이지당 글 1개').uncheck();

  // 내 글씨체: 형식이 틀리면 거절, 맞으면 목록에, 지우기
  const fontCard = page.locator('section[aria-labelledby="myfont-title"]');
  await fontCard.locator('input[type=file]').setInputFiles({ name: 'bad.ttf', mimeType: 'font/ttf', buffer: Buffer.from('<svg>nope</svg>') });
  await expect(fontCard.getByRole('alert')).toContainText('TTF·OTF·WOFF');
  await fontCard.locator('input[type=file]').setInputFiles({ name: '내손글씨.woff2', mimeType: 'font/woff2', buffer: fakeWoff2() });
  await expect(fontCard.getByText('내손글씨', { exact: true })).toBeVisible();
  await expect(fontCard).toContainText('이 브라우저에서 못 읽는 파일');
  const fid = await page.evaluate(async () => (await (await fetch('/api/fonts')).json()).fonts[0].id as string);
  const other = await (await browser.newContext()).newPage();
  await login(other, CODE_D);
  // 올린 글씨체는 기본으로 다른 계정도 같이 쓴다(소유자 결정 2026-11-30, 미니허브 등록). 남의 것은 지우거나 설정을 바꿀 수 없다
  const seen = await other.evaluate(async () => (await (await fetch('/api/fonts')).json()).fonts as { id: string; mine: boolean; owner: string }[]);
  expect(seen.find(f => f.id === fid)).toMatchObject({ mine: false, owner: 'C' });
  expect(await other.evaluate(async fid => (await fetch(`/api/fonts/${fid}`)).status, fid)).toBe(200);
  expect(await other.evaluate(async fid => (await fetch(`/api/fonts/${fid}`, { method: 'DELETE' })).status, fid)).toBe(404);
  expect(await other.evaluate(async fid => (await fetch(`/api/fonts/${fid}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ shared: false }) })).status, fid)).toBe(404);
  // 주인이 '나만 쓰기'로 바꾸면 다른 계정은 다시 못 본다
  await fontCard.getByLabel('같이 쓰기').uncheck();
  await expect(fontCard.getByRole('status')).toContainText('이제 나만 써요');
  expect(await other.evaluate(async fid => (await fetch(`/api/fonts/${fid}`)).status, fid)).toBe(404);
  expect(await other.evaluate(async () => (await (await fetch('/api/fonts')).json()).fonts.length)).toBe(0);
  expect(await other.evaluate(async () => (await (await fetch('/api/setup')).json()).checks)).toEqual([]);
  await other.context().close();
  await fontCard.getByRole('button', { name: '글씨체 내손글씨 지우기' }).click();
  await expect(fontCard.getByText('내손글씨', { exact: true })).toHaveCount(0);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});

test('썸네일 T1·T2 틀(T3는 숨김)과 AI로 글자 짜기: 강조 단어·글자 바탕(말풍선 버튼 없음)·글꼴 고르기, JPG 받기', async ({ page }) => {
  await login(page, CODE_C);
  await newDraft(page);
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash));
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  await page.locator('input[type=file]').first().setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: pngBytes(80, 60, [200, 120, 80]) });
  await expect(page.getByText('1/20장')).toBeVisible();
  await page.getByLabel('제목').fill('성수 소금빵 맛집');
  await expect(page.getByText('저장됨')).toBeVisible();
  await page.getByRole('button', { name: '썸네일 만들기' }).click();
  const preview = page.getByRole('img', { name: /^썸네일 미리보기/ });
  await page.getByRole('button', { name: /^틀에서 직접 시작/ }).click();
  await page.getByRole('button', { name: '틀: T1 강조 3단' }).click();
  await expect(preview).toHaveAttribute('aria-label', '썸네일 미리보기: 성수 소금빵 맛집 / 솔직 후기');
  await page.getByRole('tab', { name: '글자' }).click();
  await page.getByRole('button', { name: /^더 꾸미기/ }).click();
  await expect(page.locator('#thumb-accent')).toHaveValue('소금빵'); // 제목에서 가장 긴 낱말
  await page.getByRole('tab', { name: '시작' }).click();
  await page.getByRole('button', { name: '틀: T2 모눈 노트' }).click();
  await expect(preview).toHaveAttribute('aria-label', /^썸네일 미리보기: 01 \/ 성수 소금빵 맛집/);
  // T4 포스터: 위 작은 라벨(테두리) → 큰 명조 제목 → 작은 설명(가게 이름은 AI·직접 넣을 때만)
  await page.getByRole('button', { name: '틀: T4 포스터' }).click();
  await expect(preview).toHaveAttribute('aria-label', '썸네일 미리보기: 솔직 후기 / 성수 소금빵 맛집 / 솔직 후기');
  await page.getByRole('button', { name: '틀: T2 모눈 노트' }).click();
  // 소유자 결정(2026-11-29): T3 토몽이 말풍선 틀은 화면에서 뺌
  await expect(page.getByRole('button', { name: '틀: T3 토몽이 말풍선' })).toHaveCount(0);
  // AI로 글자 짜기: 지금 틀(T2)에 AI 글자
  await page.getByRole('button', { name: 'AI로 글자 짜기' }).click();
  await expect(preview).toHaveAttribute('aria-label', '썸네일 미리보기: 01 / 성수 소금빵 오픈런 후기 / 아침 8시 반이 덜 붐벼요 / 구름베이커리 성수');
  await page.getByRole('button', { name: '틀: T1 강조 3단' }).click();
  await expect(preview).toHaveAttribute('aria-label', /^썸네일 미리보기: 구름베이커리 성수 \/ 성수 소금빵\n오픈런 후기 \/ 겉바속촉 버터 향 3,500원$/);
  await page.getByRole('tab', { name: '글자' }).click();
  await page.locator('#thumb-accent').fill('없는말');
  await expect(page.getByRole('group', { name: '강조 단어' })).toContainText('글자 안에 이 단어가 없어요');
  await page.locator('#thumb-accent').fill('오픈런');
  await page.getByRole('group', { name: '강조 글꼴' }).getByRole('button', { name: '기본' }).click();
  await page.getByLabel('글자 바탕', { exact: true }).selectOption('pill');
  // 소유자 결정(2026-11-29): 글자 바탕 '말풍선'은 화면에서 뺌
  await expect(page.getByLabel('글자 바탕', { exact: true }).locator('option', { hasText: '말풍선' })).toHaveCount(0);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '썸네일 받기(JPG)' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^minilog_thumbnail_\d{8}\.jpg$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
