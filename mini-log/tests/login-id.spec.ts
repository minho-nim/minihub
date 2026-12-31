import { expect, test } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login, openSettingsGroup } from './helpers';

// 개인 아이디·비밀번호와 얼굴·지문 로그인(소유자 결정 2026-11-29: 긴 코드는 예비로 그대로)
test('개인 아이디: 설정에서 만들고 → 로그아웃 → 아이디로 로그인(방법 기억), 틀리면 안내, 남과 같은 아이디는 막힘', async ({ page, browser }) => {
  await login(page, CODE_C);
  await page.getByRole('button', { name: '설정' }).first().click();
  await openSettingsGroup(page, '내 정보·로그인');
  const card = page.getByRole('region', { name: '로그인', exact: true });
  await card.getByLabel('새 아이디').fill('Tester-C');
  await card.getByLabel('새 비밀번호', { exact: true }).fill('123456');
  await card.getByLabel('새 비밀번호 한 번 더').fill('123457');
  await card.getByRole('button', { name: '아이디 만들기' }).click();
  await expect(card.getByRole('alert')).toHaveText('비밀번호 두 칸이 서로 달라요.');
  await card.getByLabel('새 비밀번호 한 번 더').fill('123456');
  await card.getByRole('button', { name: '아이디 만들기' }).click();
  await expect(card.getByRole('status')).toContainText("이제 아이디 'tester-c'로 들어올 수 있어요");
  await expect(card).toContainText('지금 아이디: tester-c');

  // 다른 사람(D)은 같은 아이디를 못 쓴다
  const other = await browser.newPage();
  await login(other, CODE_D);
  const taken = await other.evaluate(async () => { const r = await fetch('/api/login-id', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'tester-c', password: 'abcdef' }) }); return [r.status, (await r.json()).error]; });
  expect(taken).toEqual([409, '이미 쓰는 아이디예요. 다른 아이디로 정해 주세요.']);
  const bad = await other.evaluate(async () => (await fetch('/api/login-id', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: '가나다', password: 'abcdef' }) })).status);
  expect(bad).toBe(400);
  await other.close();

  // 로그아웃 → 아이디로 로그인
  await page.evaluate(async () => { await fetch('/api/logout', { method: 'POST' }); });
  await page.goto('/');
  await expect(page.getByRole('group', { name: '들어가는 방법' })).toBeVisible();
  await page.getByRole('group', { name: '들어가는 방법' }).getByRole('button', { name: '아이디 로그인' }).click();
  await page.getByLabel('아이디', { exact: true }).fill('tester-c');
  await page.getByLabel('비밀번호').fill('000000');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('아이디나 비밀번호가 맞지 않습니다.');
  await page.getByLabel('비밀번호').fill('123456');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.getByRole('button', { name: '새 원고' })).toBeVisible();
  // 다음에 열면 아이디 칸이 먼저
  await page.evaluate(async () => { await fetch('/api/logout', { method: 'POST' }); });
  await page.goto('/');
  await expect(page.getByLabel('아이디', { exact: true })).toBeVisible();
  // 긴 코드도 그대로 된다
  await page.getByRole('group', { name: '들어가는 방법' }).getByRole('button', { name: '코드 로그인' }).click();
  await page.getByLabel('로그인 코드').fill(CODE_C);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.getByRole('button', { name: '새 원고' })).toBeVisible();
  // 끄기
  await page.getByRole('button', { name: '설정' }).first().click();
  await openSettingsGroup(page, '내 정보·로그인');
  await page.getByRole('region', { name: '로그인', exact: true }).getByRole('button', { name: '아이디 로그인 끄기' }).click();
  expect(await page.evaluate(async () => (await (await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'tester-c', password: '123456' }) })).status))).toBe(401);
  await page.evaluate(() => localStorage.removeItem('minilog.login.method'));
});

test('개인 아이디: 10번 틀리면 그 아이디는 10분 잠김(맞는 비밀번호도), 긴 코드는 됨', async ({ page }) => {
  await login(page, CODE_D);
  await page.evaluate(async () => { await fetch('/api/login-id', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'lock-d', password: 'right-pass' }) }); });
  const tryLogin = (password: string) => page.evaluate(async password => (await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'lock-d', password }) })).status, password);
  for (let i = 0; i < 10; i++) expect(await tryLogin('nope-' + i)).toBe(401);
  expect(await tryLogin('right-pass')).toBe(429);
  expect(await page.evaluate(async () => (await fetch('/api/login-id')).status)).toBe(200); // 지금 세션은 그대로
  await page.evaluate(async () => { await fetch('/api/login-id', { method: 'DELETE' }); });
});

test('얼굴·지문 로그인: 이 기기 등록 → 로그아웃 → 얼굴·지문으로 들어가기 → 기기 지우면 못 들어옴', async ({ page }) => {
  // 패스키는 IP 주소에서 쓸 수 없어 localhost로 연다. 크롬 가상 인증기(지문 대신)
  const base = (test.info().project.use.baseURL ?? '').replace('127.0.0.1', 'localhost');
  await page.addInitScript(() => localStorage.setItem('minilog.intro.off', '1')); // 첫 실행 안내 창은 끈다
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await page.goto(base + '/');
  await page.getByLabel('로그인 코드').fill(CODE_C);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.getByRole('button', { name: '새 원고' })).toBeVisible();
  await page.getByRole('button', { name: '설정' }).first().click();
  await openSettingsGroup(page, '내 정보·로그인');
  const group = page.getByRole('group', { name: '얼굴·지문 로그인' });
  await group.getByRole('button', { name: '이 기기 등록하기' }).click();
  await expect(page.getByRole('region', { name: '로그인', exact: true }).getByRole('status')).toContainText('이 기기를 등록했어요');
  await expect(group.getByRole('list', { name: '등록한 기기' }).getByRole('listitem')).toHaveCount(1);

  await page.evaluate(async () => { await fetch('/api/logout', { method: 'POST' }); });
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Face ID · 지문으로 로그인' }).click();
  await expect(page.getByRole('button', { name: '새 원고' })).toBeVisible();

  // 기기를 지우면 그 기기로는 못 들어온다
  await page.getByRole('button', { name: '설정' }).first().click();
  await openSettingsGroup(page, '내 정보·로그인');
  await group.getByRole('button', { name: /지우기$/ }).click();
  await expect(group.getByRole('list', { name: '등록한 기기' })).toHaveCount(0);
  await page.evaluate(async () => { await fetch('/api/logout', { method: 'POST' }); });
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Face ID · 지문으로 로그인' }).click();
  await expect(page.getByRole('alert')).toContainText('등록된 얼굴·지문 로그인이 아니에요');
});

test('아이디 칸: 불러오기가 늦게 와도 먼저 적은 아이디를 지우지 않는다(느린 연결)', async ({ page }) => {
  await login(page, CODE_D);
  // 설정의 '지금 아이디' 불러오기를 일부러 늦춘다
  await page.route('**/api/login-id', async route => { if (route.request().method() === 'GET') await new Promise(r => setTimeout(r, 1500)); await route.continue(); });
  await page.getByRole('button', { name: '설정' }).first().click();
  await openSettingsGroup(page, '내 정보·로그인');
  const card = page.getByRole('region', { name: '로그인', exact: true });
  await card.getByLabel('새 아이디').fill('slow-d');
  await page.waitForResponse(r => r.url().includes('/api/login-id') && r.request().method() === 'GET');
  await page.waitForTimeout(200);
  await expect(card.getByLabel('새 아이디')).toHaveValue('slow-d');
});
