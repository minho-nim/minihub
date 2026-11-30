import { expect, test } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login, newDraft } from './helpers';
import { authorization, signedDate } from '../functions/_coupang';
import { readFoundCampaigns, readKeywords } from '../functions/_aiFind';

// 쿠팡 파트너스 공식 API·AI 검색(소유자 결정 2026-11-30): 사이트는 긁지 않고, 계정별 키, 결과는 후보 — 사람이 넣고 담는다
test('쿠팡 서명·AI 답 검사', async () => {
  expect(signedDate(Date.parse('2026-11-30T05:06:07Z'))).toBe('261130T050607Z');
  const h = await authorization({ access: 'acc-123', secret: 'sec' }, 'GET', '/v2/x', 'keyword=a&limit=10', Date.parse('2026-11-30T05:06:07Z'));
  expect(h).toMatch(/^CEA algorithm=HmacSHA256, access-key=acc-123, signed-date=261130T050607Z, signature=[0-9a-f]{64}$/);
  // 같은 입력이면 같은 서명(HMAC-SHA256(secret, 날짜+메서드+경로+쿼리))
  const { createHmac } = await import('node:crypto');
  expect(h.endsWith(createHmac('sha256', 'sec').update('261130T050607ZGET/v2/xkeyword=a&limit=10').digest('hex'))).toBe(true);
  const found = readFoundCampaigns('앞말 [{"title":"좋은 공고","site":"레뷰","url":"https://www.revu.net/c/1","deadline":"2099-01-02","why":"성수"},{"title":"x","url":"http://a.com"},{"title":"y","url":"https://10.0.0.1/a"},{"title":"z","url":"https://www.revu.net/c/1"}] 뒷말', '2026-11-30');
  expect(found).toEqual([{ title: '좋은 공고', site: '레뷰', url: 'https://www.revu.net/c/1', deadline: '2099-01-02', why: '성수' }]);
  expect(readFoundCampaigns('JSON 없음', '2026-11-30')).toEqual([]);
  expect(readKeywords({ keywords: ['소금빵 틀', '<b>', '영양제', '술잔', '소금빵 틀', '종이 봉투', '머핀 틀'] })).toEqual(['소금빵 틀', '종이 봉투', '머핀 틀']);
});

for (const width of [1400, 390]) test(`쿠팡 상품 찾기(${width}px): 키 연결 → AI 추천 → 검색(1시간 저장) → 넣기(대가성 문구), 잘못된 키·남의 키`, async ({ page, browser }) => {
  await page.setViewportSize({ width, height: 900 });
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await login(page, CODE_C);
  await page.evaluate(async () => { await fetch('/api/coupang/key', { method: 'DELETE' }); });
  const id = await newDraft(page);
  await page.locator('#title').fill('성수 소금빵 굽기');
  await page.locator('#body').fill('집에서 소금빵을 구웠어요. 틀이 있으면 모양이 예뻐요.');
  await page.waitForTimeout(1200);
  const aff = page.locator('details.affiliate-box');
  await aff.locator(':scope > summary').click();
  const cp = aff.getByRole('group', { name: '쿠팡 파트너스 상품 찾기' });
  // 잘못된 형식·키 → 거절
  const keyForm = cp.getByRole('form', { name: '쿠팡 파트너스 키 연결' });
  await keyForm.getByLabel('Access Key').fill('짧');
  await keyForm.getByLabel('Secret Key').fill('x');
  await keyForm.getByRole('button', { name: '키 연결' }).click();
  await expect(cp.getByRole('alert')).toContainText('Access Key와 Secret Key');
  await keyForm.getByLabel('Access Key').fill('badkey00-aaaa');
  await keyForm.getByLabel('Secret Key').fill('secretsecret01');
  await keyForm.getByRole('button', { name: '키 연결' }).click();
  await cp.getByLabel('찾을 상품').fill('소금빵 틀');
  await cp.getByRole('button', { name: '찾기' }).click();
  await expect(cp.getByRole('alert')).toContainText('키가 맞지 않아요');
  await page.evaluate(async () => { await fetch('/api/coupang/key', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ access_key: 'goodkey0-1234', secret_key: 'secretsecret01' }) }); });
  // 키 값은 돌려주지 않는다
  expect(JSON.stringify(await page.evaluate(async () => (await fetch('/api/coupang/key')).json()))).not.toContain('secretsecret01');
  await page.reload(); // 제휴 링크 칸은 연 상태를 기억한다(U2)
  await expect(aff).toHaveAttribute('open', '');
  // AI 추천 검색어(술·영양제 빼고, 겹침 없이)
  await cp.getByRole('button', { name: 'AI 추천' }).click();
  const chips = cp.getByRole('group', { name: 'AI 추천 검색어' });
  await expect(chips.getByRole('button')).toHaveText(['소금빵 틀', '종이 봉투']);
  const before = (await (await page.request.get('http://127.0.0.1:8898/__coupang-calls')).json()).calls as number;
  await chips.getByRole('button', { name: '소금빵 틀' }).click();
  const list = cp.locator('.coupang-list');
  await expect(list.getByRole('listitem')).toHaveCount(1); // 쿠팡이 아닌 주소는 버림
  await expect(list).toContainText('소금빵 틀 6구 b · 12,900원 · 로켓 · 주방용품');
  await expect(list.getByRole('link', { name: '보기' })).toHaveAttribute('rel', 'noopener noreferrer sponsored');
  // 같은 검색어는 1시간 저장(쿠팡을 다시 부르지 않음)
  await cp.getByRole('button', { name: '찾기' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  expect((await (await page.request.get('http://127.0.0.1:8898/__coupang-calls')).json()).calls).toBe(before + 1);
  await list.getByRole('button', { name: '넣기' }).click();
  await expect(cp.getByRole('status')).toContainText('대가성 문구와 함께');
  await expect.poll(async () => (await page.evaluate(async id => (await (await fetch(`/api/drafts/${id}`)).json()).draft.body, id))).toContain('쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.\n소금빵 틀 6구 b https://link.coupang.com/re/AFFSDP?pageKey=1');
  await expect(cp.locator('details.affiliate-programs')).toContainText('다른 제휴 프로그램');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await aff.screenshot({ path: `test-results/coupang-${width}.png` });
  // 다른 계정은 이 키를 못 쓴다
  const other = await (await browser.newContext()).newPage();
  await login(other, CODE_D);
  expect(await other.evaluate(async () => (await (await fetch('/api/coupang/key')).json()).connected)).toBe(false);
  expect(await other.evaluate(async () => (await fetch('/api/coupang/search?q=x')).status)).toBe(409);
  await other.context().close();
  expect(errors).toEqual([]);
  await page.evaluate(async id => { await fetch('/api/coupang/key', { method: 'DELETE' }); await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});

test('AI로 공고 찾기: 조건 없으면 안내, 찾은 후보(공개 https·안 지난 것만)를 관심에 담기', async ({ page }) => {
  await login(page, CODE_C);
  expect(await page.evaluate(async () => { await fetch('/api/campaigns/plan', { method: 'PUT', body: JSON.stringify({ finder: { region: '', topic: '' } }) }); return (await fetch('/api/campaigns/ai-search', { method: 'POST', body: '{}' })).status; })).toBe(400);
  await page.goto('/#campaigns');
  await page.getByRole('tab', { name: '관심·신청' }).click();
  if ((await page.locator('.finder').getAttribute('open')) === null) await page.locator('.finder > summary').click();
  await page.getByLabel('지역').fill('성수');
  const ai = page.getByRole('group', { name: 'AI로 공고 찾기' });
  await ai.getByRole('button', { name: 'AI로 찾기' }).click();
  await expect(ai.getByRole('listitem')).toHaveCount(2);
  await expect(ai).toContainText('성수 소금빵 체험단 모집');
  await expect(ai).toContainText('마감 12/10');
  await expect(ai.getByRole('listitem').filter({ hasText: '지난 공고' })).not.toContainText('마감');
  await expect(ai.getByRole('link', { name: '열어서 확인' }).first()).toHaveAttribute('href', 'https://www.revu.net/campaign/123');
  await ai.getByRole('listitem').filter({ hasText: '성수 소금빵' }).getByRole('button', { name: '관심에 담기' }).click();
  await expect(ai.getByRole('listitem').filter({ hasText: '성수 소금빵' }).getByText('담김')).toBeVisible();
  const c = await page.evaluate(async () => (await (await fetch('/api/campaigns')).json()).campaigns.find((x: { source_url: string }) => x.source_url === 'https://www.revu.net/campaign/123'));
  expect(c).toMatchObject({ status: 'interested', brand: '레뷰', apply_by: '2099-12-10' });
  await ai.screenshot({ path: 'test-results/ai-campaign-search.png' });
  await page.evaluate(async id => { await fetch(`/api/campaigns/${id}`, { method: 'DELETE' }); await fetch('/api/campaigns/plan', { method: 'PUT', body: JSON.stringify({ finder: { region: '', topic: '' } }) }); }, c.id);
});
