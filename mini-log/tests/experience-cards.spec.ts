import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login } from './helpers';

// 경험 적기(소유자 요청 2026-11-29: 채팅창 같은 큰 칸 말고): 항목 카드 + 빠른 칩, 저장은 '항목: 내용' 글 그대로
test('경험 항목 카드: 칸마다 적기·칩 누르기·채운 수, 저장은 항목 글, 휴대폰 폭', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, CODE_C);
  await page.getByRole('button', { name: '새 원고' }).click();
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash));
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  await page.getByRole('group', { name: '글 종류' }).getByRole('button', { name: '체험단·협찬' }).click();
  const list = page.getByRole('list', { name: '경험 항목' });
  await expect(list.getByRole('listitem')).toHaveCount(6);
  await expect(page.getByText('0/6 항목 채움')).toBeVisible();
  await page.getByLabel('업체·제공받은 것', { exact: true }).fill('구름베이커리 · 소금빵 2개');
  const good = page.getByRole('group', { name: '좋은 점·아쉬운 점 빠르게 고르기' });
  await good.getByRole('button', { name: '맛있어요' }).click();
  await good.getByRole('button', { name: '웨이팅이 길었어요' }).click();
  await expect(page.getByLabel('좋은 점·아쉬운 점', { exact: true })).toHaveValue('맛있어요, 웨이팅이 길었어요');
  await good.getByRole('button', { name: '맛있어요' }).click(); // 다시 누르면 빠짐
  await expect(page.getByLabel('좋은 점·아쉬운 점', { exact: true })).toHaveValue('웨이팅이 길었어요');
  await page.getByRole('group', { name: '공정위 문구 자리 빠르게 고르기' }).getByRole('button').first().click();
  await expect(page.getByText('3/6 항목 채움')).toBeVisible();
  await expect(page.getByText('저장됨')).toBeVisible();
  const saved = await page.evaluate(async id => (await (await fetch(`/api/drafts/${id}`)).json()).draft.experience, id);
  expect(saved).toBe('업체·제공받은 것: 구름베이커리 · 소금빵 2개\n가이드 필수 키워드: \n방문·사용 경험: \n좋은 점·아쉬운 점: 웨이팅이 길었어요\n정보(위치·가격·예약): \n공정위 문구 자리: 업체로부터 제품(서비스)을 무상으로 제공받아 작성한 후기입니다');
  // '한 번에 쓰기' 버튼은 화면에서 뺌(소유자 결정 2026-11-29)
  await expect(page.getByRole('group', { name: '경험 적는 방식' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: 'test-results/experience-cards-390.png', fullPage: false });
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});

test('협찬과 연결된 원고: 협찬 카드 내용 넣기 → 업체·제공·가이드 키워드·공정위 문구가 빈 칸에만', async ({ page }) => {
  await login(page, CODE_C);
  await page.getByRole('button', { name: '새 원고' }).click();
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash));
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  const camp = await page.evaluate(async id => (await (await fetch('/api/campaigns', { method: 'POST', body: JSON.stringify({ brand: '구름베이커리', provided: '소금빵 2개', status: 'in_progress', draft_id: id, guide: { keywords: ['성수 소금빵', '버터향'], hashtags: [], min_photos: null, min_chars: null, links: [], visit_on: null, notes: '', avoid: [] } }) })).json()).campaign?.id, id);
  await page.reload();
  await page.getByRole('group', { name: '글 종류' }).getByRole('button', { name: '체험단·협찬' }).click();
  await page.getByLabel('방문·사용 경험', { exact: true }).fill('토요일 오후 방문');
  await page.getByRole('button', { name: '협찬 카드 내용 넣기' }).click();
  await expect(page.getByLabel('업체·제공받은 것', { exact: true })).toHaveValue('구름베이커리 · 소금빵 2개');
  await expect(page.getByLabel('가이드 필수 키워드', { exact: true })).toHaveValue('성수 소금빵, 버터향');
  await expect(page.getByLabel('공정위 문구 자리', { exact: true })).toHaveValue('업체로부터 제품(서비스)을 무상으로 제공받아 작성한 후기입니다');
  await expect(page.getByLabel('방문·사용 경험', { exact: true })).toHaveValue('토요일 오후 방문'); // 쓴 칸은 그대로
  await expect(page.getByRole('button', { name: '협찬 카드 내용 넣기' })).toHaveCount(0);
  await page.evaluate(async ([id, camp]) => { if (camp) await fetch(`/api/campaigns/${camp}`, { method: 'DELETE' }); await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, [id, camp]);
});
