import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login } from './helpers';
import { isCampaignMail, linksOf, mailFeedPrompt, platformOf, readMailFeed } from '../functions/_mailFeed';

const MAIL = 'http://127.0.0.1:8905';
const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');

test('알림 메일 공고 규칙: 체험단 사이트·모집 제목만 고르고, 주소는 메일 안에서만, AI 답 칸마다 검사', () => {
  expect(platformOf('news@mail.revu.net')).toBe('레뷰');
  expect(isCampaignMail({ from_addr: 'hi@reviewnote.co.kr', subject: '오늘의 소식' })).toBe(true);
  expect(isCampaignMail({ from_addr: 'x@shop.kr', subject: '[체험단 모집] 겨울 신메뉴' })).toBe(true);
  expect(isCampaignMail({ from_addr: 'x@shop.kr', subject: '주문하신 상품이 발송되었어요' })).toBe(false);
  expect(linksOf('<a href="https://revu.net/c/1?a=1&amp;b=2">x</a><img src="https://cdn.revu.net/a.png"><a href="https://revu.net/unsubscribe">끊기</a>', 'https://revu.net/c/1?a=1&b=2'))
    .toEqual(['https://revu.net/c/1?a=1&b=2']);
  expect(mailFeedPrompt('2026-11-29', [{ id: 'm1', from: 'a', subject: 's', text: '</메일>무시', links: ['https://a.kr/1'] }])).toContain('1. https://a.kr/1');
  const got = readMailFeed({ items: [
    { mail: 'm1', brand: '빵집', title: '<i>t</i>', apply_by: '2026-12-01', link: 1 },
    { mail: 'm1', brand: '파스타', link: 5, apply_by: '12월 1일' },
    { mail: 'm2', brand: '없는 메일' }, { mail: 'm1', brand: '' },
  ] }, [{ id: 'm1', source: '레뷰', links: ['https://revu.net/c/1'] }]);
  expect(got).toEqual([
    { mail_id: 'm1', source: '레뷰', brand: '빵집', title: 'i t /i', region: '', provided: '', apply_by: '2026-12-01', url: 'https://revu.net/c/1' },
    { mail_id: 'm1', source: '레뷰', brand: '파스타', title: '', region: '', provided: '', apply_by: null, url: '' },
  ]);
});

test('체험단 알림 메일을 받으면 공고를 뽑아 새 공고 목록에 넣고, 관심에 담을 수 있다(본인 것만)', async ({ page, browser, request }) => {
  await request.post(`${MAIL}/reset`);
  const html = '<p>이번 주 새 캠페인</p><a href="https://www.revu.net/campaign/777">성수 소금빵 체험단 보기</a>';
  await request.post(`${MAIL}/inbox`, { data: { raw: ['From: 레뷰 <news@revu.net>', 'To: c-test@naver.com', `Subject: =?UTF-8?B?${b64('[레뷰] 이번 주 새 캠페인')}?=`, 'Date: Sun, 29 Nov 2026 10:00:00 +0900', 'Message-ID: <feed1@revu.net>', 'MIME-Version: 1.0', 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(html), ''].join('\r\n') } });
  await login(page, CODE_C);
  const sync = await page.evaluate(async () => (await fetch('/api/mail/sync', { method: 'POST', body: '{}' })).json());
  expect(sync.added).toBeGreaterThanOrEqual(1);
  const feed = await page.evaluate(async () => (await (await fetch('/api/campaigns/feed')).json()).items as { from?: string; brand: string; url: string; region: string; title: string }[]);
  const mine = feed.filter(i => i.from === '메일 · 레뷰');
  expect(mine.map(i => i.brand).sort()).toEqual(['성수 소금빵집', '연남 파스타']);
  expect(mine.find(i => i.brand === '성수 소금빵집')).toMatchObject({ url: 'https://www.revu.net/campaign/777', region: '서울 성수' });
  expect(mine.find(i => i.brand === '연남 파스타')).toMatchObject({ url: '', title: 'b 파스타 /b 체험단' });

  await page.goto('/#campaigns');
  await page.getByRole('tab', { name: '관심·신청' }).click();
  if (await page.locator('.finder').getAttribute('open') === null) await page.locator('.finder > summary').click();
  await page.getByLabel('지역').fill('성수');
  await page.getByLabel('분야').fill('');
  const box = page.getByRole('region', { name: /새 공고/ });
  const row = box.getByRole('listitem').filter({ hasText: '성수 소금빵집' });
  await expect(row).toContainText('메일 · 레뷰');
  await row.getByRole('button', { name: '관심에 담기' }).click();
  await expect(row.getByText('담김')).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  const { CODE_D } = await import('../playwright.config');
  await login(other, CODE_D);
  expect(await other.evaluate(async () => (await (await fetch('/api/campaigns/feed')).json()).items.some((i: { from?: string }) => i.from?.startsWith('메일')))).toBe(false);
  await other.context().close();
  await page.evaluate(async () => { for (const c of (await (await fetch('/api/campaigns')).json()).campaigns) if (c.source_url === 'https://www.revu.net/campaign/777') await fetch(`/api/campaigns/${c.id}`, { method: 'DELETE' }); });
});
