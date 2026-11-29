import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login } from './helpers';
import { POST_TYPES } from '../functions/_postTypes';

test('글 종류: 고르면 경험 칸에 뼈대, 바꾸면 뼈대만 바뀌고 직접 쓴 글은 그대로, AI 초안에 종류 안내, 새로고침 유지', async ({ page }) => {
  expect(Object.values(POST_TYPES).map(t => t.label)).toEqual(['고르지 않음', '맛집', '카페', '제품 리뷰', '여행·나들이', '체험단·협찬', '뷰티', '패션', '정보', '일상']);
  await login(page, CODE_C);
  await page.getByRole('button', { name: '새 원고' }).click();
  const types = page.getByRole('group', { name: '글 종류' });
  await types.getByRole('button', { name: '맛집' }).click();
  await expect(types.getByRole('button', { name: '맛집' })).toHaveAttribute('aria-pressed', 'true');
  // 소유자 결정(2026-11-29): 경험은 항목 카드로만 적는다(저장은 '항목: 내용' 글 그대로)
  const items = page.getByRole('list', { name: '경험 항목' }).getByRole('listitem');
  await expect(items).toHaveCount(POST_TYPES.food.outline.length);
  await types.getByRole('button', { name: '카페' }).click();
  await expect(items).toHaveCount(POST_TYPES.cafe.outline.length); // 뼈대만 있으면 새 뼈대로
  await page.getByLabel('카페 이름·위치', { exact: true }).fill('성수 토몽카페');
  { const t = types.getByRole('button', { name: /더 보기/ }); if (await t.getAttribute('aria-expanded') !== 'true') await t.click(); } // 화면 정리로 메뉴·접기 안에 들어가 먼저 연다
  await types.getByRole('button', { name: '제품 리뷰' }).click();
  await expect(page.getByText(/항목 밖에 적은 글도 그대로 들어가요: .*성수 토몽카페/)).toBeVisible(); // 직접 쓴 글은 그대로
  await types.getByRole('button', { name: '카페' }).click();
  await expect(page.getByLabel('카페 이름·위치', { exact: true })).toHaveValue('성수 토몽카페');
  await expect(page.getByText('저장됨')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('group', { name: '글 종류' }).getByRole('button', { name: '카페' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'AI로 초안 만들기' }).click();
  await expect(page.getByLabel('본문')).toHaveValue(/\(글 종류: 카페\)/);
  // 잘못된 종류는 거절
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  expect(await page.evaluate(async id => (await fetch(`/api/drafts/${id}`, { method: 'PUT', body: JSON.stringify({ post_type: 'nope' }) })).status, id)).toBe(400);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
