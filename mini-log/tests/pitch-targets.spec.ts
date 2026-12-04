import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login } from './helpers';
import { pitchTargets } from '../src/Proposal';

// 제안할 곳 후보(내 기록에서만 찾음, 지어내지 않음)와 오늘 보드 '새 공고' 칸(소유자 요청 2026-11-29)
test('제안 후보: 협찬 없이 글로 쓴 가게·두 달 넘은 예전 협찬만, 진행 중 업체·협찬 원고는 빼고 겹치면 한 번', () => {
  const drafts = [
    { id: 'a', title: '성수 소금빵 후기', status: 'published', experience: '가게 이름·위치: 구름베이커리 · 성수동\n맛: 좋음' },
    { id: 'b', title: '협찬 글', status: 'published', experience: '가게 이름·위치: 협찬빵집' },
    { id: 'c', title: '쓰는 중', status: 'draft', experience: '가게 이름·위치: 아직가게' },
    { id: 'd', title: '두 번째 후기', status: 'approved', experience: '카페 이름·위치: 구름베이커리' },
    { id: 'e', title: '진행 중', status: 'published', experience: '가게 이름·위치: 진행중카페' },
  ];
  const camps = [
    { brand: '협찬빵집', status: 'in_progress', draft_id: 'b' },
    { brand: '진행중카페', status: 'proposed' },
    { brand: '옛날카페', status: 'paid', paid_on: '2026-08-01' },
    { brand: '최근카페', status: 'paid', paid_on: '2026-11-20' },
  ];
  const t = pitchTargets(drafts, camps, '2026-11-29');
  expect(t.map(x => x.name)).toEqual(['구름베이커리', '옛날카페']);
  expect(t[0].reason).toContain('성수 소금빵 후기');
});

test('오늘 보드 새 공고 칸 → 보러 가기 누르면 체험단 찾기가 펼쳐져 있다, 제안서 화면에 후보 칸', async ({ page }) => {
  await login(page, CODE_C);
  const card = page.getByRole('region', { name: '이번 주' }); // 시안 3: 새 공고는 '이번 주' 카드의 한 칸
  await expect(card.getByRole('button', { name: '새 공고 보러 가기' })).toContainText(/전체 \d+|지역·분야를 정하면/);
  await card.getByRole('button', { name: '새 공고 보러 가기' }).click();
  await expect(page.locator('details.finder')).toHaveAttribute('open', '');
  await page.evaluate(() => { location.hash = '#proposal'; });
  await expect(page.getByText(/후보가 아직 없어요|내 기록에서 찾은 후보/)).toBeVisible();
});
