import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft } from './helpers';
import { BOOKING_MARK, insertAffiliate, readAffiliateUrl } from '../src/affiliate';
import { bookingRule, buyGuideBlock, cleanBuyGuide } from '../functions/_buyGuide';
import { prepubSummary } from '../src/Keywords';

// 2026-12-06 소유자 고름: C-B 관련 글 자동(고칠 수 있게) · D-B 여행 링크 자리 · E-B 구매 안내 · B 점검 요약

test('D·E·B 검사 함수: 여행 링크 자리 채우기·구매 안내·점검 요약', () => {
  // D: 여행 제휴 주소만, 자리가 있으면 첫 자리에(문구는 한 번), 없으면 끝에
  expect(readAffiliateUrl('https://www.trip.com/t/abc', 'travel')).toEqual({ url: 'https://www.trip.com/t/abc' });
  expect(readAffiliateUrl('https://affiliate.klook.com/sl/x', 'travel')).toHaveProperty('url');
  expect(readAffiliateUrl('https://evil.example/trip.com', 'travel')).toHaveProperty('error');
  const body = `호텔 이야기\n${BOOKING_MARK}\n투어 이야기\n${BOOKING_MARK}`;
  const once = insertAffiliate(body, 'travel', 'https://www.agoda.com/a', '호텔');
  expect(once).toBe('호텔 이야기\n이 포스팅은 여행 제휴 활동의 일환으로, 예약 시 일정액의 수수료를 제공받습니다.\n호텔 https://www.agoda.com/a\n투어 이야기\n[예약 링크 자리]');
  const twice = insertAffiliate(once, 'travel', 'https://www.klook.com/b');
  expect(twice.endsWith('투어 이야기\nhttps://www.klook.com/b')).toBe(true);
  expect(twice.match(/여행 제휴 활동/g)).toHaveLength(1);
  expect(insertAffiliate('본문', 'travel', 'https://www.trip.com/c')).toContain('본문\n\n이 포스팅은 여행 제휴');
  expect(bookingRule('travel')).toContain(BOOKING_MARK);
  expect(bookingRule('food')).toBe('');

  // E: 아는 항목만
  expect(cleanBuyGuide(['who', 'price', 'who', 'x', 3])).toEqual(['who', 'price']);
  expect(cleanBuyGuide('who')).toEqual([]);
  expect(buyGuideBlock([])).toBe('');
  expect(buyGuideBlock(['compare'])).toContain('비교');

  // B: 제목 25자 안팎·묶음별 수정 수·협찬 표기
  const rows = prepubSummary('성수 브런치 카페 솔직 후기 주차 웨이팅 메뉴 가격 총정리', '본문', [{ kind: '키워드' }, { kind: '줄바꿈' }, { kind: '감탄 줄이기' }], true);
  expect(rows.map(r => [r.key, r.fixes])).toEqual([['title', 1], ['keyword', 1], ['info', 0], ['read', 2], ['ad', 1]]);
  expect(prepubSummary('성수 브런치 카페 솔직 후기 주차 꿀팁', '업체로부터 제공받아 썼어요', [], true).every(r => r.fixes === 0)).toBe(true);
});

for (const width of [1400, 390]) {
  test(`C·D·E 화면 ${width}: 관련 글 자동·구매 안내·여행 링크 자리`, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await login(page, CODE_C);
    const call = (path: string, method: string, data?: unknown) => page.evaluate(async ([u, m, d]) => { const r = await fetch(u as string, { method: m as string, ...(d === undefined ? {} : { body: JSON.stringify(d) }) }); return r.json(); }, [path, method, data] as const);
    // 게시한 내 글(주소 있음) 하나
    const made = await call('/api/drafts', 'POST', { title: `시험 삼아 쓴 다른 글 ${width}` });
    await call(`/api/drafts/${made.draft.id}`, 'PUT', { status: 'published', published_url: `https://blog.naver.com/me/rel${width}`, hashtags: ['시험'] });
    const list = await call('/api/drafts', 'GET');
    const pub = (list.drafts ?? []).find((d: { id: string }) => d.id === made.draft?.id);
    expect(pub, JSON.stringify(made).slice(0, 200)).toMatchObject({ status: 'published', published_url: `https://blog.naver.com/me/rel${width}` });
    await page.reload();

    const id = await newDraft(page);
    await call(`/api/drafts/${id}`, 'PUT', { post_type: 'travel' });
    await page.reload();
    await page.getByRole('textbox', { name: '어디·언제·누구와' }).fill('토요일에 바다 앞 호텔에서 가족과 1박 했어요. 체크인은 3시였어요.');
    // E: 마무리에 넣을 것 두 개
    const buy = page.getByRole('group', { name: /마무리에 넣을 것/ });
    await buy.getByLabel('추천 대상').check();
    await buy.getByLabel('가격·예약 방법').check();
    await page.getByRole('button', { name: 'AI로 초안 만들기' }).click();
    const body = page.getByLabel('본문');
    await expect(body).toHaveValue(/\(구매 안내: 2개\)/);
    // C: 끝에 관련 글이 붙고(본문 글자라 고칠 수 있음)
    await expect(body).toHaveValue(new RegExp(`\\n\\n함께 읽으면 좋은 글\\n(.+\\nhttps://\\S+\\n)?시험 삼아 쓴 다른 글 ${width}\\nhttps://blog.naver.com/me/rel${width}`));
    // D: 여행 글이면 [예약 링크 자리] → 점검이 알려 주고, 제휴 링크 넣기가 그 자리에 넣는다
    await expect(body).toHaveValue(/\[예약 링크 자리\]/);
    await expect(page.getByText('예약 링크 자리 채우기')).toBeVisible();
    const aff = page.locator('details.affiliate-box');
    await expect(aff.locator(':scope > summary')).toContainText('예약 링크 자리 1개 남음');
    await expect(aff.getByRole('link', { name: /트립닷컴 파트너/ })).toHaveAttribute('rel', 'noopener noreferrer');
    await aff.getByLabel('제휴 링크 주소').fill('https://www.trip.com/t/hotel1');
    await aff.getByRole('button', { name: '원고에 넣기' }).click();
    await expect(body).toHaveValue(/바다 앞 호텔이었어요\.\n이 포스팅은 여행 제휴 활동의 일환으로, 예약 시 일정액의 수수료를 제공받습니다\.\nhttps:\/\/www\.trip\.com\/t\/hotel1\n/);
    await expect(page.getByText('예약 링크 자리 채우기')).toHaveCount(0);
    await page.locator('.buy-pick').screenshot({ path: `test-results/next-buy-${width}.png` });
    await aff.screenshot({ path: `test-results/next-aff-${width}.png` });
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
