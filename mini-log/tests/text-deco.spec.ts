import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft, pngPixels } from './helpers';
import { makeDrafts, makeReelsDrafts } from '../src/thumbDrafts';
import { DECOS, decoPatch } from '../src/textDeco';
import { KIT } from '../src/fontKit';
import { readThumbText } from '../functions/_thumbText';
import { CAMPAIGN_SITES, siteLink } from '../src/campaignSites';

// 글자 꾸미기(캡컷 자막 레시피 · 2026-12-04 소유자 요청): 사람이 고르거나 AI가 원고 분위기로 골라 시안에 입힌다.
test('꾸미기 틀: 글씨체는 모두 앱에 있고, 고르면 글씨체·색이 바뀌며 AI는 정해진 이름만 쓸 수 있다', () => {
  const ids = new Set(KIT.map(f => f.id));
  for (const d of DECOS) expect(ids.has(d.font), d.id).toBe(true);
  expect(decoPatch('pink')).toMatchObject({ deco: 'pink', font: 'kit:chosun-gulim', color: '#FF3CCE', bg: 'none', bold: false });
  expect(decoPatch(null)).toEqual({ deco: undefined });
  expect(readThumbText({ title: '제목', deco: 'pink' })?.deco).toBe('pink');
  expect(readThumbText({ title: '제목', deco: '<script>' })?.deco).toBe('');
  // 블로그·릴스 시안 마지막 장은 자막 레시피(AI가 고른 꾸미기, 없으면 제목으로 정한 것)
  const blog = makeDrafts('성수 소금빵', { title: '성수 소금빵', deco: 'clean' }, '1:1', null);
  expect(blog).toHaveLength(8);
  expect(blog[7].name).toBe('자막 레시피 · 클린 글로우');
  expect(blog[7].s.layers?.[0]).toMatchObject({ deco: 'clean', font: 'kit:nexon-lv2' });
  const reels = makeReelsDrafts('성수 소금빵', null, null);
  expect(reels).toHaveLength(8);
  expect(reels[7].name).toMatch(/^릴스 자막 레시피 · /);
  expect(makeDrafts('같은 제목', null, '1:1', null)[7].name).toBe(makeDrafts('같은 제목', null, '1:1', null)[7].name);
});

test('체험단 사이트 100곳: 주소는 https만, 확인 못 한 곳은 네이버 검색', () => {
  expect(CAMPAIGN_SITES).toHaveLength(100);
  expect(new Set(CAMPAIGN_SITES.map(s => s.name)).size).toBe(100);
  for (const s of CAMPAIGN_SITES) {
    if (s.url) expect(s.url, s.name).toMatch(/^https:\/\/[a-z0-9.-]+\/$/);
    expect(s.note.length, s.name).toBeGreaterThan(3);
  }
  expect(siteLink({ name: '체험인', note: 'x' })).toBe(`https://search.naver.com/search.naver?query=${encodeURIComponent('체험인 체험단')}`);
});

test('썸네일: AI 시안의 자막 레시피를 고르고, 글자 꾸미기에서 다른 틀로 바꾼다(글씨체는 고를 때만 받음)', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const fonts: string[] = [];
  page.on('response', r => { if (r.url().includes('/fonts/')) fonts.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  await login(page, CODE_C);
  await newDraft(page);
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash));
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  await page.locator('input[type=file]').first().setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: pngPixels(240, 180, (x, y) => [120 + (x % 60), 160, 200 - (y % 40)]) });
  await expect(page.getByText('1/20장')).toBeVisible();
  await page.getByLabel('제목').fill('성수 소금빵 맛집');
  await expect(page.getByText('저장됨')).toBeVisible();
  expect(fonts).toEqual([]); // 앱을 열 때는 글씨체 모음을 받지 않는다
  // 내 글씨체 하나를 올려 둔다(꾸미기 글씨체 목록에서 고르기 시험용, 끝나면 지움)
  const up = await page.request.post('/api/fonts', { data: readFileSync('public/fonts/hankyoreh.woff2'), headers: { origin: new URL(page.url()).origin, 'content-type': 'application/octet-stream', 'x-font-name': encodeURIComponent('내 꾸미기 글씨') } });
  expect(up.status()).toBe(201);
  const fid = (await up.json()).font.id as string;
  await page.getByRole('button', { name: '썸네일 만들기' }).click();
  await page.getByRole('button', { name: 'AI 시안 8장' }).click();
  const pick = page.getByRole('button', { name: '시안 8: 자막 레시피 · 포인트 컬러' }); // 가짜 AI가 'pink'를 고름
  await expect(pick).toBeVisible({ timeout: 60000 });
  // 올린 글씨체가 있으면 자막 레시피 모양 그대로 '내 글씨체' 시안이 9번째로 더해진다
  await expect(page.getByRole('button', { name: '시안 9: 내 글씨체 · 내 꾸미기 글씨' })).toBeVisible();
  await pick.click();
  await expect(page.getByLabel('글자 내용')).toHaveValue('성수 소금빵\n오픈런 후기');
  await expect.poll(() => fonts).toContain('200 /fonts/chosun-gulim.woff2');
  const box = page.locator('details.deco-pick');
  await expect(box).toHaveAttribute('open', '');
  await expect(box.getByRole('button', { name: /포인트 컬러/ })).toHaveAttribute('aria-pressed', 'true');
  await box.getByRole('button', { name: /이중획 타이틀/ }).click();
  await expect(box.getByRole('button', { name: /이중획 타이틀/ })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => fonts).toContain('200 /fonts/hankyoreh.woff2');
  await box.getByLabel('무료 글씨체 모음').selectOption('flowershop');
  await expect.poll(() => fonts).toContain('200 /fonts/flowershop-daughter.woff2');
  // 올린 글씨체도 같은 목록('내 글씨체' 묶음)에서 고른다: 꾸미기 모양은 그대로, 글씨체만 바뀐다
  await expect(box.getByRole('option', { name: '내 꾸미기 글씨' })).toHaveCount(1);
  await box.getByLabel('무료 글씨체 모음').selectOption(`my:${fid}`);
  await expect.poll(() => fonts).toContain(`200 /api/fonts/${fid}`);
  await expect(box.getByLabel('무료 글씨체 모음')).toHaveValue(`my:${fid}`);
  await expect(box.getByRole('button', { name: /이중획 타이틀/ })).toHaveAttribute('aria-pressed', 'true');
  await box.getByRole('button', { name: '꾸미기 없음' }).click();
  await expect(box.getByRole('button', { name: '꾸미기 없음' })).toHaveAttribute('aria-pressed', 'true');
  for (const w of [1400, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await box.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/text-deco-${w}.png` });
  }
  // 준비된 썸네일에도 '내 글씨체' 시안이 추천 다음(두 번째)에 오고, 누르면 편집기가 그 글씨체로 열린다
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  const ready = page.getByRole('group', { name: '준비된 썸네일' });
  await expect(ready).toBeVisible({ timeout: 30000 });
  await expect(ready.locator('.thumb-draft').nth(1)).toHaveAccessibleName('시안 9: 내 글씨체 · 내 꾸미기 글씨');
  for (const w of [1400, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await ready.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/my-font-ready-${w}.png` });
  }
  await ready.locator('.thumb-draft').nth(1).click();
  await expect(page.getByRole('group', { name: '글꼴', exact: true }).getByRole('button', { name: '내 꾸미기 글씨' })).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
  await page.evaluate(async fid => { await fetch(`/api/fonts/${fid}`, { method: 'DELETE' }); }, fid);
});

test('체험단 찾기: 사이트 100곳을 특징으로 찾고 링크 연결하기로 연다', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await login(page, CODE_C);
  await page.getByRole('button', { name: '협찬', exact: true }).click();
  await page.getByRole('tab', { name: '관심·신청' }).click();
  const finder = page.locator('details.finder');
  if (!(await finder.evaluate(e => (e as HTMLDetailsElement).open))) await finder.locator('> summary').click();
  const more = finder.locator('details.finder-more');
  if (!(await more.evaluate(e => (e as HTMLDetailsElement).open))) await more.locator('> summary').click();
  const sites = page.locator('details.sites');
  await sites.locator('> summary').click();
  await expect(sites.locator('.site-list li')).toHaveCount(12);
  await sites.getByRole('button', { name: /곳 더 보기/ }).click();
  await expect(sites.locator('.site-list li')).toHaveCount(100);
  await sites.getByLabel('사이트 이름이나 특징으로 찾기').fill('숏폼');
  await expect(sites.getByRole('link', { name: '위리뷰 링크 연결하기' })).toHaveAttribute('href', 'https://www.wereview.fun/');
  await expect(sites.getByRole('link', { name: '위리뷰 링크 연결하기' })).toHaveAttribute('rel', 'noopener noreferrer');
  await sites.getByLabel('사이트 이름이나 특징으로 찾기').fill('미블');
  await expect(sites.locator('.site-list li').first()).toContainText('새 공고 받아옴');
  await sites.getByLabel('사이트 이름이나 특징으로 찾기').fill('체험인');
  await expect(sites.getByRole('link', { name: '체험인 네이버에서 찾기' })).toHaveAttribute('href', /search\.naver\.com/);
  for (const w of [1400, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    await sites.getByLabel('사이트 이름이나 특징으로 찾기').fill('');
    await sites.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/campaign-sites-${w}.png` });
  }
  expect(errors).toEqual([]);
});
