import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';

// 2026-12-06 소유자 "미니로그 방식 로그인을 미모티콘에도": 얼굴·지문(패스키) 로그인과 설정 > 로그인 칸

test('얼굴·지문 API: 로그인 없이 등록·목록은 401, 다른 사이트에서 부르면 403', async ({ request }) => {
  expect((await request.get('/api/passkeys')).status()).toBe(401);
  expect((await request.post('/api/passkey/register-options', { data: {} })).status()).toBe(401);
  expect((await request.post('/api/passkey/login-options', { data: {}, headers: { origin: 'https://evil.example' } })).status()).toBe(403);
});

test('얼굴·지문 로그인: 이 기기 등록 → 로그아웃 → 얼굴·지문으로 들어가기 → 기기 지우면 못 들어옴', async ({ page }) => {
  // 패스키는 IP 주소에서 쓸 수 없어 localhost로 연다. 크롬 가상 인증기(지문 대신)
  const base = (test.info().project.use.baseURL ?? '').replace('127.0.0.1', 'localhost');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await page.goto(base + '/');
  await page.getByRole('button', { name: '코드 로그인' }).click();
  await page.getByLabel('로그인 코드').fill(CODE_C);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.getByRole('heading', { name: /님, 반가워요/ })).toBeVisible();
  const card = page.getByRole('region', { name: '로그인', exact: true });
  const group = card.getByRole('group', { name: '얼굴·지문 로그인' });
  await group.getByRole('button', { name: '이 기기 등록하기' }).click();
  await expect(card.getByRole('status')).toContainText('이 기기를 등록했어요');
  await expect(group.getByRole('list', { name: '등록한 기기' }).getByRole('listitem')).toHaveCount(1);

  await page.evaluate(async () => { await fetch('/api/logout', { method: 'POST' }); });
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Face ID · 지문으로 로그인' }).click();
  await expect(page.getByRole('heading', { name: /님, 반가워요/ })).toBeVisible();

  await group.getByRole('button', { name: /지우기$/ }).click();
  await expect(group.getByRole('list', { name: '등록한 기기' })).toHaveCount(0);
  await page.evaluate(async () => { await fetch('/api/logout', { method: 'POST' }); });
  await page.goto(base + '/');
  await page.getByRole('button', { name: 'Face ID · 지문으로 로그인' }).click();
  await expect(page.getByRole('alert')).toContainText('등록된 얼굴·지문 로그인이 아니에요');
});

test('설정 > 로그인: 아이디를 만들면 아이디로 들어올 수 있다', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '코드 로그인' }).click();
  await page.getByLabel('로그인 코드').fill(CODE_C);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  const card = page.getByRole('region', { name: '로그인', exact: true });
  await card.getByLabel('새 아이디').fill('mimo-c');
  await card.getByLabel('새 비밀번호', { exact: true }).fill('pass-1234');
  await card.getByLabel('새 비밀번호 한 번 더').fill('pass-1234');
  await card.getByRole('button', { name: '아이디 만들기' }).click();
  await expect(card.getByRole('status')).toContainText("아이디 'mimo-c'");
  await page.evaluate(async () => { await fetch('/api/logout', { method: 'POST' }); });
  await page.goto('/');
  await page.getByRole('button', { name: '아이디 로그인' }).click();
  await page.getByLabel('아이디', { exact: true }).fill('mimo-c');
  await page.getByLabel('비밀번호', { exact: true }).fill('pass-1234');
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.getByRole('heading', { name: /님, 반가워요/ })).toBeVisible();
  await page.getByRole('region', { name: '로그인', exact: true }).getByRole('button', { name: '아이디 로그인 끄기' }).click();
});

test('로그인 전 /api/me는 오류 없이 user: null', async ({ request }) => {
  expect(await (await request.get('/api/me')).json()).toEqual({ user: null });
  expect((await request.get('/version.json')).ok()).toBe(true);
});
