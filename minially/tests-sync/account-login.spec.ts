import { test, expect, type Page } from '@playwright/test';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { CODE_A, CODE_B } from '../playwright.sync.config';
import { device, login } from './helpers';

// 2026-12-06 소유자 "미니로그 방식 로그인을 미니어리에도": 아이디(미니허브·미니로그와 같음)·얼굴·지문 → 이 기기 토큰
const D1_DIR = '.wrangler/test-state/v3/d1/miniflare-D1DatabaseObject';
const dbFile = () => `${D1_DIR}/${readdirSync(D1_DIR).find(f => f.endsWith('.sqlite') && f !== 'metadata.sqlite')}`;
/** 미니허브 설정에서 아이디를 만든 것처럼 hub_logins에 직접 넣는다(같은 PBKDF2 규칙) */
function setHubLogin(user: string, id: string, password: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = pbkdf2Sync(password, Buffer.from(salt, 'hex'), 100000, 32, 'sha256').toString('hex');
  const db = new DatabaseSync(dbFile());
  db.prepare('INSERT OR REPLACE INTO hub_logins (user, login_id, salt, hash, iterations, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(user, id, salt, hash, 100000, Date.now());
  db.close();
}
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('minially-sync-v1') ?? 'null') as { code: string; via?: string } | null);
/** 서버의 그 공간 seq(로컬 서버가 가끔 늦게 답해도 멈추지 않게 시간 제한, 못 받으면 -1로 다시 시도) */
const seqWith = async (page: Page, code: string) => {
  try {
    const r = await page.request.get('/api/sync?since=0', { headers: { authorization: `Bearer ${code}` }, timeout: 8000 });
    return r.ok() ? (await r.json() as { seq: number }).seq : r.status();
  } catch { return -1; }
};
async function openAccount(page: Page) {
  const settings = page.getByRole('dialog', { name: '설정', exact: true });
  // 설정에서 로그아웃 → 다시 들어오면 설정 창이 열린 채 남아 있을 때가 있다(그때 바깥 버튼을 누르면 창에 가려 시간 초과)
  if (!(await settings.isVisible())) await page.getByRole('button', { name: '설정 및 프리셋' }).click();
  await settings.getByRole('button', { name: '공유·백업', exact: true }).click();
  await settings.getByRole('button', { name: /백업\/복원/ }).click();
  return settings;
}

test('아이디 로그인: 틀리면 안내, 맞으면 미니허브 코드와 같은 데이터 공간으로 들어오고, 로그아웃하면 그 토큰은 못 쓴다', async ({ browser }) => {
  const pc = await device(browser);
  const dialog = pc.getByRole('dialog', { name: '연결 코드 입력' });
  await dialog.getByRole('button', { name: '아이디', exact: true }).click();
  await dialog.getByLabel('아이디', { exact: true }).fill('mini-c');
  await dialog.getByLabel('비밀번호', { exact: true }).fill('wrong-pass');
  await dialog.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(dialog.getByRole('status')).toContainText('아이디나 비밀번호가 맞지 않습니다');

  setHubLogin('C', 'mini-c', 'pass-1234');
  await dialog.getByLabel('비밀번호', { exact: true }).fill('pass-1234');
  await dialog.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(pc.getByRole('button', { name: '일정 등록' })).toBeVisible({ timeout: 15000 });
  const state = await stored(pc);
  expect(state?.via).toBe('token');
  expect(state?.code).not.toBe(CODE_A.replace(/-/g, ''));
  await expect.poll(async () => [await seqWith(pc, state!.code), await seqWith(pc, CODE_A)].join(), { timeout: 30000 }).toMatch(/^(\d+),\1$/); // 같은 공간

  // 설정: 코드 대신 '아이디로 로그인했어요', 얼굴·지문 등록 칸
  const settings = await openAccount(pc);
  await expect(settings.getByText('아이디·얼굴·지문으로 로그인했어요')).toBeVisible();
  await expect(settings.getByLabel('내 연결 코드', { exact: true })).toHaveCount(0);
  await expect(settings.getByRole('group', { name: '얼굴·지문 로그인' })).toBeVisible();
  await settings.getByLabel('기기 연결').getByRole('button', { name: '로그아웃' }).click();
  await expect(pc.getByRole('dialog', { name: '연결 코드 입력' })).toBeVisible({ timeout: 15000 });
  expect(await seqWith(pc, state!.code)).toBe(401);
  // 다음에 열면 마지막에 쓴 '아이디'가 먼저
  await expect(pc.getByRole('dialog', { name: '연결 코드 입력' }).getByLabel('아이디', { exact: true })).toBeVisible();
});

test('얼굴·지문: 미니허브 코드로 들어와 이 기기 등록 → 로그아웃 → 얼굴·지문으로 들어오기 → 기기 지우면 못 들어옴', async ({ page }) => {
  // 패스키는 IP 주소에서 쓸 수 없어 localhost로 연다. 크롬 가상 인증기(지문 대신).
  // 기본 page를 쓴다: 직접 만든 컨텍스트·CDP를 시험 끝에 닫다가 가끔 멈춰(CI 시간 초과) 정리는 Playwright에 맡긴다(미니허브 시험과 같은 방식)
  const base = (test.info().project.use.baseURL ?? '').replace('127.0.0.1', 'localhost');
  page.on('dialog', d => d.accept());
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await page.route('**/fonts.googleapis.com/**', r => r.abort()); // 다른 시험(device)과 같게: 바깥 글꼴을 기다리지 않음
  await page.goto(base + '/');
  await login(page, CODE_A);
  let settings = await openAccount(page);
  const group = settings.getByRole('group', { name: '얼굴·지문 로그인' });
  await group.getByRole('button', { name: '이 기기 등록하기' }).click();
  await expect(group.getByRole('status')).toContainText('이 기기를 등록했어요');
  await expect(group.getByRole('list', { name: '등록한 기기' }).getByRole('listitem')).toHaveCount(1);
  await settings.getByLabel('기기 연결').getByRole('button', { name: '로그아웃' }).click();

  const dialog = page.getByRole('dialog', { name: '연결 코드 입력' });
  await dialog.getByRole('button', { name: '얼굴·지문으로 들어가기' }).click();
  await expect(page.getByRole('button', { name: '일정 등록' })).toBeVisible({ timeout: 15000 });
  const state = await stored(page);
  expect(state?.via).toBe('token');
  await expect.poll(async () => [await seqWith(page, state!.code), await seqWith(page, CODE_A)].join(), { timeout: 30000 }).toMatch(/^(\d+),\1$/);

  // 기기를 지우면 그 기기로는 못 들어온다
  settings = await openAccount(page);
  await settings.getByRole('group', { name: '얼굴·지문 로그인' }).getByRole('button', { name: /지우기$/ }).click();
  await expect(settings.getByRole('group', { name: '얼굴·지문 로그인' }).getByRole('list', { name: '등록한 기기' })).toHaveCount(0);
  await settings.getByLabel('기기 연결').getByRole('button', { name: '로그아웃' }).click();
  await page.getByRole('dialog', { name: '연결 코드 입력' }).getByRole('button', { name: '얼굴·지문으로 들어가기' }).click();
  await expect(page.getByRole('dialog', { name: '연결 코드 입력' }).getByRole('status')).toContainText('등록된 얼굴·지문 로그인이 아니에요');
});

test('얼굴·지문: 미니허브에 없는 예전 미니어리 전용 코드로는 등록할 수 없다고 안내', async ({ browser }) => {
  const old = await device(browser);
  await login(old, CODE_B);
  const s2 = await openAccount(old);
  await expect(s2.getByRole('group', { name: '얼굴·지문 로그인' }).getByRole('status')).toContainText('미니허브 코드나 아이디로 로그인한 뒤에');
  await old.context().close();
});

test('토큰 API: 다른 사이트에서 부르면 403, 아이디 없이 부르면 401', async ({ request }) => {
  expect((await request.post('/api/login-token', { data: { id: 'x', password: 'y' }, headers: { origin: 'https://evil.example' } })).status()).toBe(403);
  expect((await request.post('/api/login-token', { data: {} })).status()).toBe(401);
  expect((await request.get('/api/passkeys')).status()).toBe(401);
});
