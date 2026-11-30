import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft } from './helpers';
import { excludedBy, preApplyCheck, readExcludes, weekLoad, weeklyPace, weekOf } from '../src/campaignRules';
import { appendAffiliate, readAffiliateUrl } from '../src/affiliate';
import { applyByFrom } from '../functions/_campaignUrl';

const MOCK = 'http://127.0.0.1:8898';

test('체험단 규칙: 제외 품목·이번 주 여유·신청 전 확인·마감 읽기·제휴 문구', () => {
  const ex = readExcludes({ groups: ['health', 'nope'], words: ['렌즈', ' ', '<b>'] });
  expect(ex).toEqual({ groups: ['health'], words: ['렌즈', 'b'] });
  expect(excludedBy('○○ 유산균 체험단', ex)).toEqual({ label: '건강식품', word: '유산균' });
  expect(excludedBy('원데이 컬러 렌즈', ex)).toEqual({ label: '렌즈', word: '렌즈' });
  expect(excludedBy('카페 신메뉴', ex)).toBeNull();
  expect(weekOf('2026-12-03')).toEqual(['2026-11-30', '2026-12-06']);
  expect(weeklyPace(['2026-11-20'], '2026-11-30')).toBeNull(); // 기록 적음
  const posted = Array.from({ length: 16 }, (_, i) => new Date(Date.parse('2026-11-29T00:00:00Z') - i * 3.5 * 86400000).toISOString().slice(0, 10));
  expect(weeklyPace(posted, '2026-11-30')).toBe(2);
  const due = (id: string, d: string) => ({ id, status: 'in_progress', deadline: d, brand: 'b', title: 't' });
  expect(weekLoad([], 0, posted, '2026-11-30').signal).toBe('ok');
  expect(weekLoad([due('a', '2026-12-02')], 1, posted, '2026-11-30').signal).toBe('tight');
  expect(weekLoad([due('a', '2026-12-02'), due('b', '2026-12-04')], 1, posted, '2026-11-30').signal).toBe('over');
  expect(weekLoad([], 0, [], '2026-11-30')).toMatchObject({ signal: 'unknown', text: expect.stringContaining('판단하기 일러요') });
  const pre = preApplyCheck({ id: 'x', status: 'interested', deadline: '2026-12-03', brand: '무신사', title: '유산균 체험단', provided: '' },
    [due('a', '2026-12-01'), due('b', '2026-12-05')], ex, ['2026-12-01', '2026-12-02', '2026-12-04']);
  expect(pre[0]).toMatchObject({ label: '제외 품목이에요', ok: false });
  expect(pre[1]).toMatchObject({ ok: false, hint: '그 주에 이미 마감 2건' });
  expect(pre[2]).toMatchObject({ ok: false, hint: '그 주 일정 3일 있어요' });
  // 공고 글에서 신청 마감(기간이면 끝 날짜, 연도 없으면 올해·지났으면 내년)
  expect(applyByFrom('모집기간 2026.11.20 ~ 2026.12.05 발표 12.08', '2026-11-30')).toBe('2026-12-05');
  expect(applyByFrom('신청 마감: 12월 3일까지', '2026-11-30')).toBe('2026-12-03');
  expect(applyByFrom('신청 1/5 까지', '2026-11-30')).toBe('2027-01-05');
  expect(applyByFrom('그냥 글 2026.12.01', '2026-11-30')).toBeNull();
  // 제휴: 종류에 맞는 https 주소만, 문구와 함께, 두 번 넣지 않음
  expect(readAffiliateUrl('http://link.coupang.com/a/x', 'coupang')).toHaveProperty('error');
  expect(readAffiliateUrl('https://evil.example/a', 'coupang')).toHaveProperty('error');
  expect(readAffiliateUrl('https://link.coupang.com/a/bXyz', 'coupang')).toEqual({ url: 'https://link.coupang.com/a/bXyz' });
  const body = appendAffiliate('본문', 'coupang', 'https://link.coupang.com/a/bXyz', '소금빵 틀');
  expect(body).toBe('본문\n\n이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.\n소금빵 틀 https://link.coupang.com/a/bXyz\n');
  expect(appendAffiliate(body, 'coupang', 'https://link.coupang.com/a/bXyz')).toBe(body);
});

for (const width of [1400, 390]) test(`체험단 찾기(${width}px): 제외 품목 흐리게·본 공고 주소로 담기·쇼핑몰 바로가기·이번 주 여유·신청 전 확인`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await login(page, CODE_C);
  await page.evaluate(async () => { await fetch('/api/campaigns/plan', { method: 'PUT', body: JSON.stringify({ excludes: { groups: [], words: [] } }) }); });
  await page.goto('/#campaigns');
  await page.getByRole('tab', { name: '관심·신청' }).click();
  await expect(page.getByRole('group', { name: '이번 주 후기 여유' })).toContainText('판단하기 일러요');
  if ((await page.locator('.finder').getAttribute('open')) === null) await page.locator('.finder > summary').click();
  await page.getByLabel('지역').fill(''); await page.getByLabel('분야').fill('');
  // 제외 품목: 직접 쓴 '커피' → 캡슐커피머신 공고가 흐리게 + 이유, 맨 뒤로
  const ex = page.getByRole('group', { name: '제외 품목' });
  await ex.getByLabel('제외할 말 직접 쓰기').fill('커피');
  await ex.getByRole('button', { name: '+ 더하기' }).click();
  await ex.getByRole('button', { name: '술' }).click();
  await expect(ex.getByRole('button', { name: '술' })).toHaveAttribute('aria-pressed', 'true');
  const feed = page.getByRole('region', { name: /새 공고/ });
  await expect(feed).toContainText('제외 품목 1개는 흐리게');
  const dim = feed.getByRole('listitem').filter({ hasText: '캡슐커피머신' });
  await expect(dim).toHaveClass(/excluded/);
  await expect(dim).toContainText("커피 제외 품목이라 흐리게 · '커피'");
  await expect(feed.getByRole('listitem').last()).toContainText('캡슐커피머신');
  await expect.poll(async () => (await page.evaluate(async () => (await (await fetch('/api/campaigns/plan')).json()).excludes))).toEqual({ groups: ['alcohol'], words: ['커피'] });
  // 쇼핑몰 바로가기: 새 창, 안전한 링크
  const malls = page.getByRole('group', { name: '쇼핑몰 체험단 바로가기' });
  await malls.locator('summary').click();
  await expect(malls.getByRole('link', { name: '무신사 열기' })).toHaveAttribute('href', 'https://www.musinsa.com/');
  await expect(malls.getByRole('link', { name: '무신사 체험단 검색' })).toHaveAttribute('rel', 'noopener noreferrer');
  // 본 공고 담기: 공개 페이지 → 제목·사이트·신청 마감을 읽어 관심으로
  const form = page.getByRole('form', { name: '공고 주소로 담기' });
  await form.getByLabel(/본 공고 담기/).fill(`${MOCK}/campaign/open.html?w=${width}`);
  await form.getByRole('button', { name: '관심에 담기' }).click();
  await expect(form.getByRole('status')).toContainText("'겨울 머플러 체험단 & 후기 이벤트'을(를) 관심에 담았어요. 신청 마감 12/05");
  // 로그인 페이지로 보내는 공고 → 못 읽음, 직접 적기
  await form.getByLabel(/본 공고 담기/).fill(`${MOCK}/campaign/login`);
  await form.getByRole('button', { name: '관심에 담기' }).click();
  await expect(form.getByRole('alert')).toContainText('이 공고는 읽을 수 없어요');
  await expect(form.getByRole('button', { name: '제목·마감 직접 적기' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.locator('.finder').screenshot({ path: `test-results/campaign-finder-${width}.png` });
  // 신청 전 확인 → 신청했어요
  const card = page.locator('.campaigns > li').filter({ hasText: '겨울 머플러 체험단' }).first();
  await card.getByRole('button', { name: '신청 전 확인' }).click();
  const check = card.getByRole('group', { name: '신청 전 확인' });
  await expect(check).toContainText('제외 품목 아님');
  await expect(check).toContainText('조건');
  await check.screenshot({ path: `test-results/pre-apply-${width}.png` });
  await check.getByRole('button', { name: '신청했어요' }).click(); // 목록의 '신청했어요'와 같은 일
  await expect(card.locator('.badge')).toContainText('신청함');
  expect(errors).toEqual([]);
  await page.evaluate(async () => {
    await fetch('/api/campaigns/plan', { method: 'PUT', body: JSON.stringify({ excludes: { groups: [], words: [] } }) });
    const { campaigns } = await (await fetch('/api/campaigns')).json();
    for (const c of campaigns) if (/campaign\/open\.html/.test(c.source_url)) await fetch(`/api/campaigns/${c.id}`, { method: 'DELETE' });
  });
});

test('후기 조건: 원고 점검에 마감 줄, 협찬 카드에 진행 막대 · 제휴 링크 넣기 · 제휴 수익 적기', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await login(page, CODE_C);
  const id = await newDraft(page);
  await page.locator('#title').fill('카카오 겨울 담요 후기');
  const deadline = new Date(Date.now() + 9 * 3600000 + 6 * 86400000).toISOString().slice(0, 10);
  const campId = await page.evaluate(async ({ id, deadline }) => (await (await fetch('/api/campaigns', { method: 'POST', body: JSON.stringify({ brand: '카카오', title: '겨울 담요', status: 'in_progress', draft_id: id, deadline,
    guide: { keywords: [], hashtags: ['카카오체험단'], min_photos: 5, min_chars: 200, links: [], visit_on: null, notes: '', avoid: [] } }) })).json()).campaign.id as string, { id, deadline });
  await page.waitForTimeout(1200); // 제목 자동 저장
  await page.reload(); // 원고 점검은 열 때 연결된 협찬을 읽는다
  await expect(page.locator('#title')).toHaveValue('카카오 겨울 담요 후기');
  // 제휴 링크 넣기 → 본문 끝에 문구+링크
  const aff = page.locator('details.affiliate-box');
  await aff.locator(':scope > summary').click();
  await aff.getByLabel('제휴 링크 주소').fill('https://evil.example/x');
  await aff.getByRole('button', { name: '본문 끝에 넣기' }).click();
  await expect(aff.getByRole('alert')).toContainText('쿠팡 파트너스 주소가 아닌 것 같아요');
  await aff.getByLabel('제휴 링크 주소').fill('https://link.coupang.com/a/test1');
  await aff.getByRole('button', { name: '본문 끝에 넣기' }).click();
  await expect(aff.getByRole('status')).toContainText('대가성 문구와 함께 넣었어요');
  await expect.poll(async () => (await page.evaluate(async id => (await (await fetch(`/api/drafts/${id}`)).json()).draft.body, id))).toContain('쿠팡 파트너스 활동의 일환으로');
  // 원고 점검: 후기 마감 D-6
  const checkBox = page.getByRole('region', { name: '원고 점검' });
  await checkBox.getByRole('button', { name: '전체 보기' }).click();
  await expect(checkBox.getByText(`후기 마감 ${deadline.slice(5).replace('-', '/')}(D-6)`)).toBeVisible();
  await expect(checkBox).toContainText('해시태그 #카카오체험단');
  // 협찬 카드: 진행 막대(사진 0/5 · 글자 n/200 · 해시태그 0/1)
  await page.goto('/#campaigns');
  const card = page.locator('.campaigns > li').filter({ hasText: '겨울 담요' }).first();
  const bars = card.getByRole('group', { name: '후기 조건 진행' });
  await expect(bars).toContainText('사진 0/5');
  await expect(bars).toContainText('/200');
  await expect(bars).toContainText('해시태그 0/1');
  await card.screenshot({ path: 'test-results/progress-bars.png' });
  // 제휴 수익 적기 → 이번 달 제휴 수익
  await page.getByRole('button', { name: '협찬 메뉴' }).click();
  await page.getByRole('button', { name: '제휴 수익 적기' }).click();
  const income = page.getByRole('form', { name: '제휴 수익 적기' });
  await income.getByLabel('수익(원)').fill('12,300');
  await income.getByLabel('링크 수(선택)').fill('4');
  await income.getByLabel('클릭(선택)').fill('38');
  await income.getByRole('button', { name: '저장' }).click();
  const box = page.getByRole('region', { name: /이번 달 제휴 수익/ });
  await expect(box).toContainText('12,300원');
  await expect(box).toContainText('쿠팡 파트너스 · 12,300원 · 링크 4개 · 클릭 38');
  await box.screenshot({ path: 'test-results/affiliate-income.png' });
  await page.evaluate(async campId => {
    await fetch(`/api/campaigns/${campId}`, { method: 'DELETE' });
    const { campaigns } = await (await fetch('/api/campaigns')).json();
    for (const c of campaigns) if (c.kind === 'affiliate') await fetch(`/api/campaigns/${c.id}`, { method: 'DELETE' });
  }, campId);
});
