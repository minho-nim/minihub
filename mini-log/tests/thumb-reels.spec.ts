import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, pngPixels, newDraft } from './helpers';
import { makeReelsDrafts } from '../src/thumbDrafts';
import { behind, height } from '../src/thumbDraw';
import { readThumbText } from '../functions/_thumbText';

const product = () => pngPixels(240, 180, (x, y) => (Math.hypot(x - 120, y - 90) < 55 ? [235, 120, 30] : [255, 255, 255]));

test('릴스 커버 글자 규칙: 여러 글씨 칸, 원고에 없는 숫자는 버림, 7가지 형식은 9:16 안전 영역 안', () => {
  const src = '성수 소금빵 오픈런. 소금빵 3,500원, 8시 오픈. 줄이 3곳 중 제일 길었어요.';
  const t = readThumbText({ title: '성수 소금빵\n오픈런', accent: '소금빵', sub: 's', kicker: '성수 빵집이 아주 아주 긴 머리말', info: '3,500원', tags: ['#겉바속촉', '웨이팅', '', '주차', '다섯'], list: ['소금빵', '앙버터'], question: '오픈런 할 만할까?', number: '3,500원' }, src)!;
  expect(t.kicker).toBe('성수 빵집이 아주 아주');
  expect(t.tags).toEqual(['겉바속촉', '웨이팅', '주차', '다섯']);
  expect(t.number).toBe('3,500원');
  expect(readThumbText({ title: '제목', number: '99,999원' }, src)!.number).toBe(''); // 원고에 없는 숫자
  expect(readThumbText({ title: '제목', number: '많이' }, src)!.number).toBe(''); // 숫자가 아님

  const withCut = makeReelsDrafts('성수 소금빵', t, { bbox: { x: 60, y: 30, w: 120, h: 120 }, w: 240, h: 180 });
  expect(withCut.map(d => d.name)).toEqual(['릴스 훅 3단', '릴스 숫자 강조', '릴스 글자 뒤 사물', '릴스 자막바', '릴스 스티커 태그', '릴스 목록', '릴스 질문', expect.stringMatching(/^릴스 자막 레시피 · /)]);
  for (const d of withCut) {
    expect(d.s.ratio).toBe('9:16');
    expect(d.s.layers!.length).toBeGreaterThanOrEqual(2); // 글씨가 여러 개
    // 중요한 글자는 위 12%·아래 22%(가려지는 곳)를 피한다
    for (const l of d.s.layers!) { expect(l.y).toBeGreaterThan(0.12); expect(l.y).toBeLessThan(0.78); }
  }
  expect(withCut[1].s.layers!.some(l => l.text === '3,500원' && l.size >= 200)).toBe(true); // 숫자 강조
  expect(withCut[2].s).toMatchObject({ cut: true, photoAt: 1, paper: 'photo' }); // 제목 다음에 오려낸 제품
  expect(withCut[4].s.layers!.filter(l => l.text.startsWith('#'))).toHaveLength(4);
  expect(withCut[5].s.layers!.map(l => l.text)).toEqual(expect.arrayContaining(['1  소금빵', '2  앙버터']));
  expect(withCut[6].s.layers!.some(l => l.text === '오픈런 할 만할까?')).toBe(true);
  // 오려낸 모양이 없으면 '큰 제목'으로
  expect(makeReelsDrafts('성수 소금빵', t, null)[2]).toMatchObject({ name: '릴스 큰 제목', s: { cut: false } });
  expect(height('9:16')).toBe(1920);
  const fake = { img: {} as CanvasImageSource, w: 1, h: 1, cut: { img: {} as CanvasImageSource, bbox: { x: 0, y: 0, w: 1, h: 1 } } };
  expect(behind({ ...withCut[2].s, layers: [], photoId: null, ratio: '9:16', dim: 0, zoom: 1, ox: 0, oy: 0, guide: false }, fake)).toBe(true);
  expect(behind({ ...withCut[5].s, layers: [], photoId: null, ratio: '9:16', dim: 0, zoom: 1, ox: 0, oy: 0, guide: false }, fake)).toBe(false); // 단색 바탕은 원래 오려낸 모양
});

test('썸네일: 릴스 커버·글씨 여러 개 → AI가 짠 머리말·정보·태그·목록·질문으로 9:16 시안 8장(자막 레시피 포함), 골라서 넣기', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, CODE_C);
  await newDraft(page);
  await page.waitForFunction(() => /^#[a-z]+\/[0-9a-f-]{36}/.test(location.hash));
  const id = await page.evaluate(() => location.hash.split('/')[1]);
  await page.locator('input[type=file]').first().setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: product() });
  await expect(page.getByText('1/20장')).toBeVisible();
  await page.getByLabel('제목').fill('성수 소금빵 맛집');
  await expect(page.getByText('저장됨')).toBeVisible();
  await page.getByRole('button', { name: '썸네일 만들기' }).click();
  await page.getByLabel('시안 종류', { exact: true }).selectOption('reels');
  await page.getByRole('button', { name: 'AI 릴스 시안 8장' }).click();
  const cards = page.getByRole('group', { name: '시안 고르기' }).getByRole('button', { name: /^시안 \d/ });
  await expect(cards).toHaveCount(8, { timeout: 60000 });
  await expect(page.getByRole('button', { name: '시안 3: 릴스 큰 제목' })).toBeVisible(); // 오려내기를 안 켰으면 큰 제목
  await page.getByRole('button', { name: '시안 5: 릴스 스티커 태그' }).click();
  const preview = page.getByRole('img', { name: /^썸네일 미리보기/ });
  await expect(preview).toHaveAttribute('aria-label', /#겉바속촉 \/ #웨이팅 \/ #버터향 \/ #주차/);
  await page.getByRole('tab', { name: '사진' }).click();
  await expect(page.getByLabel('비율', { exact: true })).toHaveValue('9:16');
  await page.getByRole('tab', { name: '시작' }).click();
  await page.getByRole('button', { name: '시안 2: 릴스 숫자 강조' }).click();
  await expect(preview).toHaveAttribute('aria-label', /^썸네일 미리보기: 성수 빵집 \/ 소금빵 \//); // 원고에 없는 숫자(99,999원)는 버리고 강조 단어로
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: 'test-results/thumb-reels-390.png' });
  expect(errors).toEqual([]);
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
