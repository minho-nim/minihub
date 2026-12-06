import { expect, test } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login, openSettingsGroup } from './helpers';

// U7-A(2026-12-06): 기록 모두 지우기. 다른 시험 데이터를 지우지 않게 파일 이름을 zz로 두어 맨 마지막에 돈다(workers 1)
test('로그인 화면에 한 줄 소개, 설정에 약관 자리·기록 지우기(두 번 확인, 본인 것만)', async ({ browser }) => {
  const c = await browser.newPage();
  await c.goto('/');
  await expect(c.getByText('블로그 원고·사진·협찬 일정을 한곳에서 챙겨요')).toBeVisible();
  await login(c, CODE_C);
  const keep = await c.evaluate(async () => (await (await fetch('/api/drafts', { method: 'POST', body: JSON.stringify({ title: 'C의 남을 원고' }) })).json()).draft.id as string);

  const d = await browser.newPage();
  await login(d, CODE_D);
  const made = await d.evaluate(async () => {
    const draft = (await (await fetch('/api/drafts', { method: 'POST', body: JSON.stringify({ title: 'D의 지울 원고' }) })).json()).draft.id;
    await fetch('/api/campaigns', { method: 'POST', body: JSON.stringify({ brand: 'D의 지울 협찬' }) });
    return {
      draft,
      noConfirm: (await fetch('/api/account/delete', { method: 'POST', body: JSON.stringify({}) })).status,
      wrong: (await fetch('/api/account/delete', { method: 'POST', body: JSON.stringify({ confirm: '지워' }) })).status,
    };
  });
  expect([made.noConfirm, made.wrong]).toEqual([400, 400]);

  await d.goto('/#settings');
  await openSettingsGroup(d, '약관·계정');
  await expect(d.getByText('이용약관(준비 중)')).toBeVisible();
  await d.getByRole('button', { name: '기록 지우기…' }).click();
  const go = d.getByRole('button', { name: '영구히 지우기' });
  await expect(go).toBeDisabled();
  await d.getByLabel(/정말 지우려면/).fill('모두 지우기');
  await Promise.all([d.waitForURL(u => !u.hash.includes('settings')), go.click()]);
  await d.waitForLoadState('load');
  await expect(d.getByRole('button', { name: '새 원고' })).toBeVisible(); // 로그인은 그대로
  const after = await d.evaluate(async () => ({
    drafts: (await (await fetch('/api/drafts')).json()).drafts.length,
    campaigns: (await (await fetch('/api/campaigns')).json()).campaigns.length,
  }));
  expect(after).toEqual({ drafts: 0, campaigns: 0 });
  // C의 기록은 그대로
  expect(await c.evaluate(async id => (await fetch(`/api/drafts/${id}`)).status, keep)).toBe(200);
  await c.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, keep);
});
