import { expect, test, type Page } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login, openSettingsGroup } from './helpers';
import { maskSecrets, readReport } from '../../shared/server/reports';

// 출시 준비(소유자 결정 2026-12-01): O1 화면 오류 기록·O2 문의·의견·O3 없는 주소·Q4 앱 확인 창·Q6 버전 줄
const call = (page: Page, path: string, method = 'GET', body?: unknown) => page.evaluate(async ([p, m, b]) => {
  const r = await fetch(p as string, { method: m as string, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
  return { status: r.status, data: await r.json().catch(() => null) };
}, [path, method, body] as const);

test('기록 글 다듬기: 키처럼 보이는 글자는 가리고, 종류·빈 글은 거절', () => {
  expect(maskSecrets('키 AIzaSyA1234567890abcdefXYZ 노출')).toBe('키 AIza… 노출');
  expect(maskSecrets('토큰 abcdefghijklmnopqrstuvwxyz0123456789 끝')).toBe('토큰 … 끝');
  expect(readReport({ kind: 'feedback', text: '  좋아요  ' })).toMatchObject({ kind: 'feedback', text: '좋아요' });
  expect(readReport({ kind: 'spam', text: 'x' })).toBeNull();
  expect(readReport({ kind: 'error', text: '   ' })).toBeNull();
  expect(readReport({ kind: 'error', text: 'ㄱ'.repeat(900) })!.text.length).toBe(500);
});

test('오류·의견 기록 API: 로그인 필요, 본인 것만 보이고, 같은 오류는 10분에 한 번', async ({ page, browser, request }) => {
  expect((await request.get('/api/reports')).status()).toBe(401);
  expect((await request.post('/api/reports', { data: { kind: 'feedback', text: 'x' } })).status()).toBe(401);
  await login(page, CODE_C);
  expect((await call(page, '/api/reports', 'POST', { kind: 'nope', text: 'x' })).status).toBe(400);
  const text = `시험 오류 ${Date.now()}`;
  expect((await call(page, '/api/reports', 'POST', { kind: 'error', text, where: '#drafts', version: 'test' })).data.saved).toBe(true);
  expect((await call(page, '/api/reports', 'POST', { kind: 'error', text, where: '#drafts', version: 'test' })).data.saved).toBe(false); // 같은 오류는 한 번
  const mine = (await call(page, '/api/reports?kind=error')).data.reports as { text: string; app: string }[];
  expect(mine.some(r => r.text === text && r.app === 'minilog')).toBe(true);
  const other = await browser.newPage();
  await login(other, CODE_D);
  const theirs = (await call(other, '/api/reports?kind=error')).data.reports as { text: string }[];
  expect(theirs.some(r => r.text === text)).toBe(false);
  await other.close();
});

test('설정 › 문의·의견: 보내면 내가 보낸 것에 남고, 맨 아래 빌드 줄이 보인다', async ({ page }) => {
  await login(page, CODE_D);
  await page.goto('/#settings');
  await openSettingsGroup(page, '문의·의견');
  const box = page.getByRole('region', { name: '문의·의견 보내기' });
  const msg = `휴대폰에서 사진 순서 바꾸기가 어려워요 ${Date.now()}`;
  await box.getByLabel('문의·의견').fill(msg);
  await box.getByRole('button', { name: '보내기' }).click();
  await expect(box.getByRole('status')).toContainText('보냈어요');
  await box.locator('summary', { hasText: '내가 보낸 것' }).click();
  await expect(box).toContainText(msg);
  await expect(page.getByRole('region', { name: /화면 오류 기록/ })).toBeVisible();
  await expect(page.locator('.app-version')).toContainText(/미니로그 v\d+\.\d+\.\d+ · 빌드 \S+ · \d{4}-\d{2}-\d{2}/);
});

test('없는 주소는 앱 대신 "없는 화면" 안내와 처음으로', async ({ page }) => {
  await page.goto('/아무거나/없는길');
  await expect(page.getByRole('heading', { name: '없는 화면이에요' })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex'); // index.html에 원래 있음
  await page.getByRole('link', { name: '처음으로' }).click();
  await expect(page.getByLabel('로그인 코드')).toBeVisible();
});

test('앱 확인 창(Q4): 취소하면 그대로, 확인하면 지워지고 Esc로도 닫힌다', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('confirm.on', '1'));
  await login(page, CODE_D);
  await call(page, '/api/coupang/key', 'PUT', { access_key: 'goodkey0-1234', secret_key: 'secretsecret01' });
  await page.goto('/#settings');
  await openSettingsGroup(page, '연결');
  const box = page.locator('#set-connect').getByRole('region', { name: /쿠팡 파트너스/ });
  await box.getByRole('button', { name: '지우기' }).click();
  const ask = page.getByRole('alertdialog', { name: '확인' });
  await expect(ask).toContainText('쿠팡 파트너스 키를 지울까요?');
  await ask.getByRole('button', { name: '취소' }).click();
  await expect(ask).toHaveCount(0);
  await expect(box.getByText('연결됨')).toBeVisible();
  await box.getByRole('button', { name: '지우기' }).click();
  await page.keyboard.press('Escape');
  await expect(ask).toHaveCount(0);
  await box.getByRole('button', { name: '지우기' }).click();
  await ask.getByRole('button', { name: '네, 할게요' }).click();
  await expect(box.getByText('연결 안 함')).toBeVisible();
});

test('version.json에 package.json 버전 번호가 있다(배포 뒤 번호로 반영 확인, 2026-12-12)', async ({ request }) => {
  const { readFileSync } = await import('node:fs');
  const want = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version as string;
  const got = await (await request.get('/version.json')).json() as { version?: string; commit?: string };
  expect(got.version).toBe(want);
  expect(got.version).toMatch(/^\d+\.\d+\.\d+$/);
});
