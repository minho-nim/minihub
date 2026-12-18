import { expect, test, type Page } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login, newDraft, openSettingsGroup } from './helpers';
import { COUPANG_PLAIN, fillGap } from '../src/publishGaps';
import { closingLines, linkList, reelsDefault, reelsText, storyText } from '../src/publishKit';
import { titleStats, plain } from '../functions/_topPosts';

// 블로그 키우기 묶음 ①~⑤(시안 A, 소유자 결정 2026-11-30)
const call = (page: Page, path: string, method = 'GET', body?: unknown) => page.evaluate(async ([p, m, b]) => {
  const r = await fetch(p as string, { method: m as string, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
  return { status: r.status, data: await r.json().catch(() => null) };
}, [path, method, body] as const);

test('글자 계산: 광고 문구 맨 앞으로·쿠팡 일반 주소·링크 목록·마무리 문구·릴스 기본 대본·상위 글 통계', () => {
  expect(fillGap('첫 문단\n\n둘째\n\n이 글은 업체에서 제품을 제공받아 작성했어요.', 'adtop')).toBe('이 글은 업체에서 제품을 제공받아 작성했어요.\n\n첫 문단\n\n둘째');
  expect(fillGap('광고 표시가 없어요\n\n그냥 글', 'adtop')).toBe('광고 표시가 없어요\n\n그냥 글');
  expect('https://www.coupang.com/vp/products/123 와 https://link.coupang.com/a/abc'.match(COUPANG_PLAIN)).toEqual(['https://www.coupang.com/vp/products/123']);
  expect(linkList('지도 https://naver.me/a, 그리고 https://naver.me/a 또 http://x.com 와 https://b.com/c.', 'https://blog.naver.com/me/1'))
    .toEqual(['https://blog.naver.com/me/1', 'https://naver.me/a', 'https://b.com/c']);
  expect(storyText('  ', 'https://u')).toBe('새 글 올렸어요: 새 글\nhttps://u');
  const c = closingLines('[출근 가방] 텀블러 후기', 'cafe');
  expect(c).toHaveLength(3);
  expect(c[0]).toContain('다녀오실 분들께');
  expect(c[1]).toContain('텀블러 후기 이야기는');
  const r = reelsDefault('성수 소금빵', '버터 향이 진해요. 겉은 바삭해요. 가격은 3,500원이에요.');
  expect(reelsText(r)).toContain('[릴스·클립 대본 20초]');
  expect(plain('<b>소금빵</b> &amp; 커피')).toBe('소금빵 & 커피');
  const s = titleStats(['성수 소금빵 웨이팅 꿀팁', '소금빵 성수 웨이팅 가격', '성수 소금빵 가격 후기'], '소금빵');
  expect(s.words.map(w => w.word)).toEqual(['성수', '가격', '웨이팅']);
  expect(s.avgTitle).toBe(13);
});

test('내 블로그 방향·시리즈: 저장·다시 읽기·길이 제한, 계정마다 따로, 로그인 필요', async ({ page, browser, request }) => {
  expect((await request.get('/api/direction')).status()).toBe(401);
  await login(page, CODE_C);
  const long = 'ㄱ'.repeat(90);
  const put = await call(page, '/api/direction', 'PUT', { line: long, series: ['출근 가방 털기', '출근 가방 털기', '', 'x'.repeat(40), ...Array.from({ length: 12 }, (_, i) => `시리즈${i}`)] });
  expect(put.status).toBe(200);
  expect(put.data.direction.line.length).toBe(60);
  expect(put.data.direction.series[0]).toBe('출근 가방 털기');
  expect(put.data.direction.series.length).toBeLessThanOrEqual(8);
  expect(new Set(put.data.direction.series).size).toBe(put.data.direction.series.length);
  expect(put.data.direction.series.every((x: string) => x.length <= 20)).toBe(true);
  // 화면: 설정 › 내 블로그 방향
  await call(page, '/api/direction', 'PUT', { line: '', series: [] });
  await page.goto('/#settings');
  await openSettingsGroup(page, '내 블로그 방향');
  const card = page.getByRole('region', { name: '내 블로그 방향' });
  await card.getByLabel('블로그 방향 한 줄').fill('40대 자기관리템을 솔직하게');
  await card.getByRole('button', { name: '저장' }).click();
  await expect(page.getByText('방향을 저장했어요.')).toBeVisible();
  await card.getByLabel('시리즈 이름').fill('출근 가방 털기');
  await card.getByLabel('시리즈 이름').press('Enter');
  await expect(card.getByRole('group', { name: '시리즈' })).toContainText('출근 가방 털기');
  // 글감: 시리즈로 쓰기 칩
  await page.goto('/#ideas');
  await expect(page.getByRole('group', { name: '시리즈로 쓰기' }).getByRole('button', { name: '출근 가방 털기' })).toBeVisible();
  // 다른 계정에는 보이지 않는다
  const other = await browser.newPage();
  await login(other, CODE_D);
  expect((await call(other, '/api/direction')).data.direction).toEqual({ line: '', series: [] });
  await other.close();
  await call(page, '/api/direction', 'PUT', { line: '', series: [] });
});

test('릴스·클립 대본: AI 대본은 내 방향을 따르고, 남의 원고는 안 됨', async ({ page, browser }) => {
  await login(page, CODE_C);
  const id = await newDraft(page);
  await page.getByLabel('제목').fill('성수 소금빵 맛집');
  await page.getByLabel('본문').fill('버터 향이 진하고 겉은 바삭해요. 성수역 3번 출구에서 5분 거리예요.');
  await expect(page.getByText('저장됨')).toBeVisible();
  await call(page, '/api/direction', 'PUT', { line: '동네 빵집을 솔직하게', series: [] });
  const r = await call(page, `/api/drafts/${id}/reels`, 'POST', {});
  expect(r.status).toBe(200);
  expect(r.data.hook).toContain('방향 반영');
  expect(r.data.script.length).toBeGreaterThan(0);
  const other = await browser.newPage();
  await login(other, CODE_D);
  expect((await call(other, `/api/drafts/${id}/reels`, 'POST', {})).status).toBe(404);
  await other.close();
  await call(page, '/api/direction', 'PUT', { line: '', series: [] });
  await call(page, `/api/drafts/${id}`, 'DELETE'); // 다른 시험이 빈 목록에서 시작하게
});

test('상위 글 참고: 키 없으면 안내, 키 있으면 평균 제목 길이·자주 나온 말(https 링크만), 로그인 필요', async ({ page, request }) => {
  expect((await request.get('/api/top-posts?q=소금빵')).status()).toBe(401);
  await login(page, CODE_D);
  await call(page, '/api/ideas/trend', 'DELETE');
  expect((await call(page, '/api/top-posts?q=소금빵')).data).toEqual({ connected: false, stats: null });
  expect((await call(page, '/api/top-posts?q=%20')).status).toBe(400);
  await call(page, '/api/ideas/trend', 'PUT', { client_id: 'test-id', client_secret: 'test-secret' });
  const got = await call(page, '/api/top-posts?q=소금빵');
  expect(got.data.connected).toBe(true);
  expect(got.data.stats.count).toBe(4);
  expect(got.data.stats.posts[0].title).toBe('성수 소금빵 맛집 웨이팅 꿀팁');
  expect(got.data.stats.posts[3].link).toBe('');
  expect(got.data.stats.words.map((w: { word: string }) => w.word)).toContain('성수');
  // 화면: 편집기 2단계의 접힌 칸
  const tid = await newDraft(page);
  await page.getByLabel('제목').fill('성수 소금빵 다녀옴');
  const box = page.locator('details.top-posts');
  await box.locator('summary').click();
  await box.getByLabel('상위 글 찾을 말').fill('소금빵');
  await box.getByRole('button', { name: '보기' }).click();
  await expect(box).toContainText('상위 4개 제목 평균');
  await expect(box.getByRole('link', { name: '성수 소금빵 맛집 웨이팅 꿀팁' })).toHaveAttribute('rel', 'noopener noreferrer');
  // 상위 글 요약(2026-12-18): AI가 공통으로 다룬 것·더 넣을 것을 정리, 빈 줄은 빼고 태그 글자는 글자로만
  expect((await request.post('/api/top-posts/summary', { data: { q: '소금빵' } })).status()).toBe(401);
  await box.getByRole('button', { name: '상위 4개 AI로 요약' }).click();
  await expect(box.getByRole('alert')).toContainText('Gemini 키'); // 이 계정은 Gemini 키가 없다
  await call(page, '/api/ideas/trend', 'DELETE');
  await call(page, `/api/drafts/${tid}`, 'DELETE');
});

test('상위 글 요약(2026-12-18): 공통으로 다룬 것·더 넣을 것, 빈 줄은 빼고 글자만', async ({ page }) => {
  await login(page, CODE_C);
  await call(page, '/api/ideas/trend', 'PUT', { client_id: 'test-id', client_secret: 'test-secret' });
  expect((await call(page, '/api/top-posts/summary', 'POST', { q: ' ' })).status).toBe(400);
  const got = await call(page, '/api/top-posts/summary', 'POST', { q: '소금빵' });
  expect(got.data.summary.covers).toEqual([{ point: '웨이팅 시간과 줄 서는 꿀팁', n: 3 }, { point: '소금빵 가격', n: 2 }]);
  expect(got.data.summary.adds[0]).toBe('주차 가능 여부');
  expect(got.data.summary.adds[1]).not.toContain('<');
  const tid = await newDraft(page);
  const box = page.locator('details.top-posts');
  await box.locator('summary').click();
  await box.getByLabel('상위 글 찾을 말').fill('소금빵');
  await box.getByRole('button', { name: '보기' }).click();
  await box.getByRole('button', { name: '상위 4개 AI로 요약' }).click();
  const sum = box.getByRole('region', { name: '상위 글 요약' });
  await expect(sum).toContainText('웨이팅 시간과 줄 서는 꿀팁 · 3개 글');
  await expect(sum.getByRole('listitem')).toHaveCount(4);
  await call(page, '/api/ideas/trend', 'DELETE');
  await call(page, `/api/drafts/${tid}`, 'DELETE');
});

test('촬영 체크리스트·올린 뒤 챙기기: 게시하면 카드가 나오고 복사하면 체크, 오늘 할 일에도 한 줄', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await login(page, CODE_C);
  const id = await newDraft(page);
  const shots = page.locator('details.shoot-check');
  await shots.locator('summary').click();
  await shots.getByRole('checkbox', { name: /꺼내는 손/ }).check();
  await expect(shots.locator('summary')).toContainText('1/4');
  await page.getByLabel('제목').fill('올린 뒤 시험 글');
  await page.getByLabel('본문').fill('지도 https://naver.me/abc 참고하세요.');
  await expect(page.getByText('저장됨')).toBeVisible();
  await call(page, `/api/drafts/${id}`, 'PUT', { status: 'published', published_url: 'https://blog.naver.com/me/999' });
  await page.reload();
  const card = page.getByRole('region', { name: '올린 뒤 챙기기' });
  await expect(card).toContainText('첫 1시간');
  await card.getByRole('button', { name: '복사 2개' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://blog.naver.com/me/999\nhttps://naver.me/abc');
  await expect(card.getByRole('checkbox', { name: /링크 목록 복사/ })).toBeChecked();
  await expect(card).toContainText('1/4');
  // 촬영 체크는 기기에 남는다
  await expect(page.locator('details.shoot-check summary')).toContainText('1/4');
  const brief = await call(page, '/api/brief');
  expect(brief.data.items.some((i: { kind: string; title: string }) => i.kind === 'after' && i.title.includes('올린 뒤 시험 글'))).toBe(true);
  await call(page, `/api/drafts/${id}`, 'DELETE');
});

test('설정 상태 줄 바로 반영(2A): 키를 넣거나 지우면 설정 연결 수·오늘 연결 계정 카드가 새로 읽지 않아도 바뀐다', async ({ page }) => {
  await login(page, CODE_D);
  await call(page, '/api/ideas/trend', 'DELETE'); await call(page, '/api/coupang/key', 'DELETE');
  await page.goto('/#drafts');
  const acc = page.getByRole('region', { name: '연결 계정' });
  // U1-A(2026-12-06): 연결 줄은 연결한 곳만 짧게 보인다
  await expect(acc).not.toContainText('네이버 API');
  await expect(acc).not.toContainText('쿠팡');
  // 다른 화면에서 연결이 바뀐 것을 알리면(같은 탭) 다시 읽는다
  await call(page, '/api/coupang/key', 'PUT', { access_key: 'goodkey0-1234', secret_key: 'secretsecret01' });
  await page.evaluate(() => window.dispatchEvent(new Event('minilog:connections')));
  await expect(acc).toContainText('쿠팡');
  // 설정: 연결 묶음에서 네이버 키 넣기 → 상태 줄 숫자가 바로 하나 늘어난다
  await page.goto('/#settings');
  await openSettingsGroup(page, '연결');
  const status = page.locator('#set-connect > summary .set-status');
  await expect(status).toHaveText(/^\d+\/\d+ 연결됨$/);
  await expect(status).not.toHaveText(/^0\//); // 위에서 넣은 쿠팡 키가 숫자에 반영될 때까지(느린 CI에서 다 읽기 전 숫자를 기준으로 잡지 않게)
  const before = Number((await status.innerText()).split('/')[0]);
  const box = page.locator('#set-connect').getByRole('group', { name: '네이버 검색량 키' });
  await box.getByRole('button', { name: '키 넣기' }).click();
  await box.getByLabel('Client ID', { exact: true }).fill('test-id');
  await box.getByLabel('Client Secret').fill('test-secret');
  await box.getByRole('button', { name: '저장' }).click();
  await expect(page.locator('#set-connect').getByText('이 계정의 네이버 API 키를 저장했어요.', { exact: true })).toBeVisible(); // 설정 안에서는 '설정에도 반영' 말이 없다
  await expect(status).toHaveText(`${before + 1}/${(await status.innerText()).split('/')[1].split(' ')[0]} 연결됨`);
  await call(page, '/api/ideas/trend', 'DELETE'); await call(page, '/api/coupang/key', 'DELETE');
});

test('기능 화면에서 키를 넣으면 "설정에도 반영됐어요"(2A)', async ({ page }) => {
  await login(page, CODE_D);
  await call(page, '/api/ideas/trend', 'DELETE');
  await page.goto('/#ideas');
  const box = page.getByRole('group', { name: '네이버 검색량 키' });
  await box.getByRole('button', { name: '키 넣기' }).click();
  await box.getByLabel('Client ID', { exact: true }).fill('test-id');
  await box.getByLabel('Client Secret').fill('test-secret');
  await box.getByRole('button', { name: '저장' }).click();
  await expect(page.getByText('이 계정의 네이버 API 키를 저장했어요. 설정에도 반영됐어요.')).toBeVisible();
  await call(page, '/api/ideas/trend', 'DELETE');
});
