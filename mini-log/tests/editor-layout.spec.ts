import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft } from './helpers';

test('원고 편집 2단: 넓은 화면은 옆 칸(점검·미리보기·올리기)과 집중, 휴대폰은 아래 바로가기 막대', async ({ page }) => {
  await login(page, CODE_C);
  await page.setViewportSize({ width: 1400, height: 900 });
  await newDraft(page);
  await page.getByLabel('제목').fill('2단 화면 시험');
  const side = page.getByRole('complementary', { name: '점검·미리보기·올리기' });
  await expect(side).toBeVisible();
  // 쓰는 칸과 옆 칸이 나란히(옆 칸이 오른쪽)
  const [w, s] = [await page.getByLabel('제목').boundingBox(), await side.boundingBox()];
  expect(s!.x).toBeGreaterThan(w!.x + w!.width);
  await expect(side.getByRole('heading', { name: /올리기·게시/ })).toBeAttached();
  // L1A: 옆 칸 위는 바로가기 탭 대신 '지금 할 일' 한 칸(단계 줄에는 남은 수만)
  const now = side.getByRole('region', { name: '지금 할 일' });
  await expect(now).toContainText('겪은 일 적기');
  await expect(side.getByRole('navigation', { name: '옆 칸 바로가기' })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: '원고 진행 단계' })).toContainText(/\d단계 남음/);
  await expect(page.getByRole('navigation', { name: '원고 진행 단계' }).getByRole('button', { name: /지금 할 일/ })).toBeHidden();
  await now.getByRole('button', { name: /경험 칸으로/ }).click();
  await expect(page.getByRole('heading', { name: /실제 방문·사용 경험/ })).toBeInViewport();
  // 집중: 옆 칸 위 '접기 ⟩'로 접고, 새로고침해도 기억, 오른쪽 끝 손잡이로 다시 편다. ⋯ 메뉴에서도 된다
  await side.getByRole('button', { name: '옆 칸 접기', exact: true }).click();
  await expect(side).toBeHidden();
  await page.reload();
  await expect(side).toBeHidden();
  await page.getByRole('button', { name: '옆 칸 펴기' }).click();
  await expect(side).toBeVisible();
  await page.getByRole('button', { name: '원고 메뉴' }).click();
  await page.getByRole('button', { name: '옆 칸 접기(집중)' }).click();
  await expect(side).toBeHidden();
  await page.getByRole('button', { name: '옆 칸 펴기' }).click();
  await expect(side).toBeVisible();

  // 휴대폰: 한 줄로, 아래 막대로 오간다
  await page.setViewportSize({ width: 390, height: 844 });
  const bar = page.getByRole('navigation', { name: '원고 화면 바로가기' });
  await expect(bar).toBeVisible();
  await page.getByRole('button', { name: '원고 메뉴' }).click();
  await expect(page.getByRole('button', { name: '옆 칸 접기(집중)' })).toBeHidden(); // 휴대폰엔 옆 칸이 없어 메뉴에서도 숨김
  await page.keyboard.press('Escape');
  await bar.getByRole('button', { name: '올리기' }).click();
  await expect(page.getByLabel('게시 예정일(캘린더에 표시)')).toBeInViewport();
  await bar.getByRole('button', { name: '쓰기' }).click();
  await expect(page.getByRole('heading', { name: /사진/ }).first()).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

  await page.evaluate(async () => { for (const d of (await (await fetch('/api/drafts')).json()).drafts) await fetch(`/api/drafts/${d.id}`, { method: 'DELETE' }); });
});
