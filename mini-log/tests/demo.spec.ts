import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { shiftDates } from '../src/demoDates';

const fixture = JSON.parse(readFileSync(new URL('../src/demoData.json', import.meta.url), 'utf8')) as { get: Record<string, unknown> };

// U7-B(2026-12-06 소유자): 로그인 없이 체험. 정해진 예시 데이터로 써 보는 시늉만, 서버·AI는 부르지 않는다.
const drafts = (fixture.get['/api/drafts'] as { drafts: { id: string; title: string; experience: string }[] }).drafts;
const tart = drafts.find(d => d.title.startsWith('성수 과일 타르트'))!;

/** 체험 중 서버로 나간 /api 요청을 모은다(하나도 없어야 한다) */
function watchApi(page: Page) {
  const hits: string[] = [];
  page.on('request', r => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/')) hits.push(`${r.method()} ${u.pathname}`); });
  return hits;
}
async function quiet(page: Page) {
  await page.addInitScript(() => { try { localStorage.setItem('minilog.stuck.off', '1'); localStorage.setItem('minilog.gate.skip', '1'); localStorage.setItem('minilog.confirm.auto', 'no'); } catch { /* 없음 */ } });
}

test('로그인 화면 → 체험해 보기: 예시 원고·협찬이 보이고, 서버로는 아무 요청도 가지 않는다', async ({ page }) => {
  await quiet(page);
  await page.goto('/');
  await page.getByLabel('로그인 코드').waitFor();
  const hits = watchApi(page);
  await page.getByRole('link', { name: '로그인 없이 체험해 보기' }).click();
  const bar = page.getByRole('status').filter({ hasText: '체험 모드' });
  await expect(bar).toBeVisible();
  await expect(page).toHaveURL(/\/(#.*)?$/);
  await expect(page.getByText('체험 사용자', { exact: false }).first()).toBeVisible();
  await page.goto('/#campaigns'); await page.reload();
  await expect(page.getByText('성수과일당').first()).toBeVisible();
  await expect(bar).toBeVisible();
  expect(hits).toEqual([]);
});

test('체험: 경험을 적은 원고에서 AI 초안을 누르면 정해진 예시 초안이 들어오고, 수정 요청 체크 목록이 보인다', async ({ page }) => {
  await quiet(page);
  await page.goto('/demo');
  await expect(page.getByRole('status').filter({ hasText: '체험 모드' })).toBeVisible();
  const hits = watchApi(page);
  // 앱이 켜지며 주소를 #drafts로 맞춘 뒤에 원고 주소로 간다(그 사이에 바꾸면 앱이 #drafts로 덮어써 가끔 첫 화면에 머묾)
  await expect(page).toHaveURL(/#drafts$/);
  await page.goto(`/#draft/${tart.id}`); await page.reload();
  await page.getByRole('button', { name: '← 경험' }).click(); // 넓은 화면은 한 단계씩(제목이 있어 초안 단계로 열림)
  await expect(page.getByLabel(/직접 겪은 내용/)).toHaveValue(tart.experience);
  await page.getByRole('button', { name: /^AI 초안 만들기/ }).click();
  await expect(page.getByLabel('본문')).toHaveValue(/딸기 타르트는 8,500원/);
  const rev = page.getByRole('region', { name: '업체 수정 요청' });
  await expect(rev).toContainText('성수과일당 수정 요청 2차');
  await rev.getByRole('checkbox').first().click();
  await expect(rev.getByRole('checkbox').first()).toBeChecked();
  expect(hits).toEqual([]);
});

test('체험: 막힌 기능은 로그인하면 쓸 수 있다고 알려 주고, 체험 끝내기로 로그인 화면에 돌아간다', async ({ page }) => {
  await quiet(page);
  await page.goto('/demo');
  const bar = page.getByRole('status').filter({ hasText: '체험 모드' });
  await expect(bar).toBeVisible();
  const res = await page.evaluate(async () => { const r = await fetch('/api/me', { method: 'PUT', body: JSON.stringify({ name: 'x' }) }); return { status: r.status, body: await r.json() as { error: string } }; });
  expect(res.status).toBe(403);
  expect(res.body.error).toContain('로그인하면 쓸 수 있어요');
  await bar.getByRole('button', { name: '체험 끝내기' }).click();
  await expect(page.getByLabel('로그인 코드')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('minilog.demo'))).toBeNull();
});

test('체험 예시 날짜는 오늘 기준으로 옮긴다', () => {
  const moved = shiftDates({ deadline: '2026-12-08', note: '그대로', updated_at: Date.UTC(2026, 11, 6) }, 3);
  expect(moved).toEqual({ deadline: '2026-12-11', note: '그대로', updated_at: Date.UTC(2026, 11, 9) });
});
