import { expect, test, type Page } from '@playwright/test';
import { CODE_D } from '../playwright.config';
import { login, newDraft } from './helpers';
import { guideFor } from '../src/StuckHelp';

// 막혔을 때 안내 팝업(시안 3A, 소유자 결정 2026-12-01)
const fail = (page: Page, o: Record<string, unknown>) => page.evaluate(d => window.dispatchEvent(new CustomEvent('app:api', { detail: d })), o);

test('어떤 안내가 뜨는지: 키 없음·키 틀림은 바로, 그 밖에는 두 번째 실패부터(규칙)', () => {
  expect(guideFor({ path: '/api/drafts/x/generate', method: 'POST', ok: false, status: 400, message: '', code: 'no_key' })).toMatchObject({ id: 'ai-no-key', immediate: true });
  expect(guideFor({ path: '/api/drafts/x/generate', method: 'POST', ok: false, status: 429, message: '한도', code: 'quota_exceeded' })).toMatchObject({ id: 'ai-limit' });
  expect(guideFor({ path: '/api/mail', method: 'GET', ok: false, status: 400, message: '네이버 메일에 로그인하지 못했어요. 앱 비밀번호를 확인해 주세요.' })).toMatchObject({ id: 'mail-login', immediate: true });
  expect(guideFor({ path: '/api/x', method: 'GET', ok: false, status: 0, message: '인터넷 연결을 확인해 주세요.' }).id).toBe('offline');
  expect(guideFor({ path: '/api/x', method: 'GET', ok: false, status: 500, message: '알 수 없는 오류' }).id).toMatch(/^fail:/);
});

test('막혔을 때 안내: 키 없는 AI는 바로, 같은 일 두 번 실패하면, 처음 큰 기능은 한 번만 · 오늘은 다시 보지 않기', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('stuck.on', '1'));
  await login(page, CODE_D);
  await page.evaluate(() => { localStorage.removeItem('minilog.stuck.off'); localStorage.removeItem('minilog.stuck.first'); localStorage.removeItem('minilog.stuck.mute'); });
  await page.reload();
  const id = await newDraft(page);
  const pop = page.getByRole('dialog', { name: /AI를 쓰려면 Gemini 키가 필요해요/ });
  // D는 Gemini 키가 없다 → 서버 실패를 받은 첫 번에 안내(화면 대신 쏘아 본다: 실제 응답 모양과 같음)
  await fail(page, { path: `/api/drafts/${id}/generate`, method: 'POST', ok: false, status: 400, message: 'Gemini 키가 아직 연결되지 않았어요.', code: 'no_key' });
  await expect(pop).toBeVisible();
  await expect(pop.getByRole('link', { name: '허브 설정 열기' })).toHaveAttribute('href', 'https://minihub.pages.dev/#settings');
  await expect(pop.getByRole('link', { name: '허브 설정 열기' })).toHaveAttribute('rel', 'noopener noreferrer');
  await page.keyboard.press('Escape');
  await expect(pop).toHaveCount(0);
  // 같은 일 한 번 실패 → 안 뜸, 두 번째 → 뜸, 성공하면 다시 셈
  const photo = { path: `/api/drafts/${id}/photos`, method: 'POST', ok: false, status: 413, message: '사진이 너무 커요.' };
  await fail(page, photo);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await fail(page, photo);
  const p2 = page.getByRole('dialog', { name: '사진을 두 번 연속 올리지 못했어요' });
  await expect(p2).toBeVisible();
  await p2.getByLabel('오늘은 이 안내 다시 보지 않기').check();
  await p2.getByRole('button', { name: '닫고 다시 해 보기' }).click();
  await fail(page, photo); await fail(page, photo);
  await expect(page.getByRole('dialog')).toHaveCount(0); // 오늘은 다시 안 뜸
  // 메일 로그인 실패 → 설정 › 연결로 바로
  await fail(page, { path: '/api/mail', method: 'GET', ok: false, status: 400, message: '네이버 메일에 로그인하지 못했어요.' });
  const p3 = page.getByRole('dialog', { name: '메일에 들어가지 못했어요' });
  await p3.getByRole('button', { name: '설정 › 연결 열기' }).click();
  await expect(page).toHaveURL(/#settings$/);
  await expect(page.locator('#set-connect')).toHaveAttribute('open', '');
  // 처음 큰 기능: 한 번에 만들기는 처음 한 번만
  await page.goto(`/#draft/${id}`);
  await page.getByLabel('제목').fill('첫 안내 시험'); await page.getByLabel('본문').fill('안내 팝업이 처음 한 번만 떠요. 본문은 스무 글자를 넘겨요.');
  await expect(page.getByText('저장됨')).toBeVisible();
  await page.getByRole('button', { name: '한 번에 만들기' }).click();
  const first = page.getByRole('dialog', { name: '한 번에 만들기는 이렇게 써요' });
  await expect(first).toBeVisible();
  await first.getByRole('button', { name: '알겠어요' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: '한 번에 만들기' }).click();
  await expect(page.getByRole('dialog', { name: '한 번에 만들기' })).toBeVisible();
  await expect(first).toHaveCount(0);
  await page.evaluate(async i => { await fetch(`/api/drafts/${i}`, { method: 'DELETE' }); localStorage.setItem('minilog.stuck.off', '1'); localStorage.setItem('minilog.intro.off', '1'); if (!localStorage.getItem('minilog.editor.expmore')) localStorage.setItem('minilog.editor.expmore', '1'); }, id);
});
