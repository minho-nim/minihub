import { deflateSync } from 'node:zlib';
import { expect, type Page } from '@playwright/test';

/** 시험용 단색 PNG(외부 파일 없이 만든다) */
export function pngBytes(width: number, height: number, rgb: [number, number, number]) {
  return pngPixels(width, height, () => rgb);
}

/** 시험용 PNG: 칸마다 색을 정한다(예: 흰 바탕에 주황 원) */
export function pngPixels(width: number, height: number, color: (x: number, y: number) => [number, number, number]) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf: Buffer) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 2;
  const raw = Buffer.concat(Array.from({ length: height }, (_, y) => Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: width }, (_, x) => color(x, y)).flat())])));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

export async function login(page: Page, code: string) {
  // 막혔을 때 안내 팝업은 일부러 오류를 내는 시험을 가리지 않게 끈다(stuck-help 시험만 켠다)
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('stuck.on')) localStorage.setItem('minilog.stuck.off', '1'); if (!sessionStorage.getItem('intro.on')) localStorage.setItem('minilog.intro.off', '1'); else localStorage.removeItem('minilog.intro.off'); if (!sessionStorage.getItem('confirm.on')) localStorage.setItem('minilog.confirm.auto', 'no'); if (!localStorage.getItem('minilog.cal.connect')) localStorage.setItem('minilog.cal.connect', '1'); if (!localStorage.getItem('minilog.editor.mode')) localStorage.setItem('minilog.editor.mode', 'all'); if (!localStorage.getItem('minilog.today.more')) localStorage.setItem('minilog.today.more', '1'); if (!localStorage.getItem('minilog.editor.tools')) localStorage.setItem('minilog.editor.tools', '1'); if (!localStorage.getItem('minilog.editor.expmore')) localStorage.setItem('minilog.editor.expmore', '1'); if (!sessionStorage.getItem('gate.on') && !localStorage.getItem('minilog.gate.skip')) localStorage.setItem('minilog.gate.skip', '1'); } catch { /* 없음 */ } });
  await page.goto('/');
  await page.getByLabel('로그인 코드').fill(code);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.getByRole('button', { name: '새 원고' })).toBeVisible();
}

/** '새 원고'를 누르고 새 원고 화면이 다 열린 뒤에 돌려준다(느린 CI에서 앞 원고 칸에 적거나 화면이 뜨기 전에 쓰지 않게). 새 원고 id */
export async function newDraft(page: Page) {
  const before = await page.evaluate(() => location.hash.split('/')[1] ?? '');
  await page.getByRole('button', { name: '새 원고' }).click();
  await page.waitForFunction(prev => { const id = location.hash.split('/')[1] ?? ''; return /^[0-9a-f-]{36}$/.test(id) && id !== prev; }, before, { timeout: 30000 });
  await expect(page.locator('#title')).toHaveValue('', { timeout: 30000 });
  return page.evaluate(() => location.hash.split('/')[1]);
}

/** 캘린더 '달력' 보기로(2026-12-05부터 기본도 달력, 썸네일 미리보기는 늘 보임). 이 기기 기억 값을 미리 넣는다 */
export async function useMonthView(page: Page) {
  await page.evaluate(() => { localStorage.setItem('minilog.calendar.view2', 'month'); });
}

/** 설정(U1 묶음 접기)에서 그 묶음을 연다. 이미 열려 있으면 그대로 */
export async function openSettingsGroup(page: Page, title: string) {
  const summary = page.locator('details.set-group > summary').filter({ has: page.locator('b', { hasText: new RegExp(`^${title}$`) }) });
  await summary.waitFor();
  const g = summary.locator('..');
  if (await g.getAttribute('open') === null) await summary.click();
  await expect(g).toHaveAttribute('open', '');
}

/** Q4 앱 확인 창: 다음에 뜨는 확인 창 하나를 '확인'으로(예전 page.once('dialog', d => d.accept())와 같음) */
export async function acceptNextConfirm(page: Page) {
  await page.evaluate(() => localStorage.setItem('minilog.confirm.auto', 'yes-once'));
}
/** 마지막으로 물은 확인 창 문장 */
export const lastConfirm = (page: Page) => page.evaluate(() => localStorage.getItem('minilog.confirm.last') ?? '');

/** 2026-12-11 시안 D2: 아래 메뉴는 오늘·글·협찬. 내 글·캘린더는 '글' 안 목록·달력, 메일은 '협찬' 안, 도구(글감·문체·대시보드·월간보고·블로그)는 위 막대 도구함 안 */
const TOOLS = new Set(['글감', '문체', '대시보드', '월간보고', '블로그']);
const IN_POSTS: Record<string, string> = { '내 글': '목록', 캘린더: '달력' };
export async function goMenu(page: Page, name: string) {
  const dock = page.getByRole('navigation', { name: '미니로그 메뉴' });
  if (name === '메일') {
    await dock.getByRole('button', { name: /^협찬/ }).click();
    await page.getByRole('navigation', { name: '협찬 메뉴' }).getByRole('button', { name: /^메일/ }).click();
    return;
  }
  if (name === '설정') { await page.getByRole('button', { name: '설정', exact: true }).first().click(); return; }
  if (IN_POSTS[name]) {
    await dock.getByRole('button', { name: /^글(\s|$)/ }).click();
    await page.getByRole('navigation', { name: '글 메뉴' }).getByRole('button', { name: IN_POSTS[name], exact: true }).click();
    return;
  }
  if (TOOLS.has(name)) {
    await openTools(page);
    await page.getByRole('navigation', { name: '도구함 메뉴' }).getByRole('button', { name: new RegExp(`^${name}(\\s|$)`) }).click();
    return;
  }
  // 메뉴 이름 뒤에 숫자 배지 설명이 붙을 수 있어 앞부분으로 찾는다
  await dock.getByRole('button', { name: new RegExp(`^${name}(\\s|$)`) }).click();
}
/** 위 막대 도구함을 연다(도구 화면과 '도구함 메뉴' 탭이 나온다) */
export async function openTools(page: Page) {
  await page.locator('header.lg-top').getByRole('button', { name: /^도구함/ }).click();
}
