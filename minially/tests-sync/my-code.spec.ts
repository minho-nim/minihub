import { test, expect } from '@playwright/test';
import { CODE_A } from '../playwright.sync.config';
import { device, login } from './helpers';

test('내 연결 코드: 로그인한 뒤 설정에서 가려 둔 코드를 눈 버튼으로 10초 보고, 가린 채로 복사한다 · PC에선 자주 쓰는 단축키가 설정 정보 묶음에', async ({ browser }) => {
  const pc = await device(browser);
  await pc.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await login(pc, CODE_A);
  await pc.clock.install();
  await pc.getByRole('button', { name: '설정 및 프리셋' }).click();
  const settings = pc.getByRole('dialog', { name: '설정', exact: true });
  // N1A: 설정은 4묶음 목록 → 정보 › 단축키, 공유·백업 › 백업/복원
  await settings.getByRole('button', { name: '정보', exact: true }).click();
  await settings.getByRole('button', { name: '단축키', exact: true }).click();
  await expect(settings.getByRole('group', { name: '자주 쓰는 단축키' })).toContainText('Ctrl K');
  await settings.getByRole('button', { name: '설정 목록으로' }).click();
  await settings.getByRole('button', { name: '공유·백업', exact: true }).click();
  await settings.getByRole('button', { name: /백업\/복원/ }).click();
  const code = settings.getByLabel('내 연결 코드', { exact: true });
  await expect(code).toHaveText(/^[• ]+$/); // 처음엔 가림
  await settings.getByRole('button', { name: '내 연결 코드 복사' }).click();
  expect((await pc.evaluate(() => navigator.clipboard.readText())).toUpperCase()).toBe(CODE_A.replace(/-/g, '').toUpperCase()); // 저장된 코드(로그인할 때 그대로 넣으면 됨)
  await settings.getByRole('button', { name: '내 연결 코드 보기' }).click();
  await expect(code).not.toHaveText(/•/);
  await pc.clock.runFor(10500);
  await expect(code).toHaveText(/^[• ]+$/); // 10초 뒤 다시 가림
  expect(await pc.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
