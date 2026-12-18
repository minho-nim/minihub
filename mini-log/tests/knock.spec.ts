import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft, pngBytes } from './helpers';
import { cleanState } from '../src/thumbDraw';

// 투명자막(글자 속 사진, 2026-12-05 소유자 승인 시안): 바깥 검정·흰색·흐린 사진 × 글자 위치 가운데·아래

test('투명자막 저장 모양 검사: 바깥·글자 속 표시가 남고 이상한 값은 빠진다', () => {
  const s = cleanState({ ratio: '4:5', paper: 'knock', knockBg: 'blur', layers: [{ text: '제주바다', knock: true }, { text: '작게', knock: 'yes' }] }, ['p1']);
  expect(s).toMatchObject({ paper: 'knock', knockBg: 'blur' });
  expect(s!.layers.map(l => l.knock)).toEqual([true, undefined]);
  expect(cleanState({ ratio: '1:1', paper: 'knock', knockBg: 'red', layers: [] }, [])!.knockBg).toBeUndefined();
});

for (const width of [1400, 390]) {
  test(`투명자막 틀 ${width}: 글자 안에만 사진, 바깥 3가지·위치 2가지`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errors.push(m.text()); });
    await login(page, CODE_C);
    const id = await newDraft(page);
    await page.locator('input[type=file]').first().setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: pngBytes(80, 60, [200, 120, 80]) });
    await expect(page.getByText('1/20장')).toBeVisible();
    await page.getByLabel('제목').fill('제주바다');
    await expect(page.getByText('저장됨')).toBeVisible();
    await page.getByRole('button', { name: '썸네일 만들기' }).click();
    await page.getByRole('button', { name: /^틀에서 직접 시작/ }).click();
    await page.getByRole('button', { name: '틀: 글자 속 사진' }).click();
    await page.getByRole('tab', { name: '사진' }).click(); // 바깥 색·글자 위치는 사진 칸
    const preview = page.getByRole('img', { name: /^썸네일 미리보기/ });
    await expect(preview).toHaveAttribute('aria-label', '썸네일 미리보기: 솔직 후기 / 제주바다');
    const outside = page.getByRole('group', { name: '글자 속 사진 바깥' });
    await expect(outside.getByRole('button', { name: '검정' })).toHaveAttribute('aria-pressed', 'true');

    // 캔버스 픽셀: 모서리는 바깥 색, 글자 안에는 사진 색(200,120,80)이 보인다
    const pixels = () => preview.evaluate((c: HTMLCanvasElement) => {
      const ctx = c.getContext('2d')!;
      const corner = [...ctx.getImageData(4, 4, 1, 1).data.slice(0, 3)];
      const all = ctx.getImageData(0, 0, c.width, c.height).data;
      let photo = 0;
      for (let i = 0; i < all.length; i += 16) if (Math.abs(all[i] - 200) < 12 && Math.abs(all[i + 1] - 120) < 12 && Math.abs(all[i + 2] - 80) < 12) photo++;
      return { corner, photo };
    });
    await expect.poll(async () => (await pixels()).photo).toBeGreaterThan(200);
    expect((await pixels()).corner).toEqual([17, 17, 17]);
    await outside.getByRole('button', { name: '흰색' }).click();
    await expect.poll(async () => (await pixels()).corner).toEqual([255, 255, 255]);
    await outside.getByRole('button', { name: '흐린 사진' }).click();
    // 흐린 사진 + 어둡게(절반): 모서리가 사진 색의 절반쯤
    await expect.poll(async () => { const c = (await pixels()).corner; return Math.abs(c[0] - 100) < 15 && Math.abs(c[1] - 60) < 15; }).toBe(true);

    // 글자 위치: 아래로 → 큰 글자가 아래로 옮겨진다
    const pos = page.getByRole('group', { name: '글자 위치' });
    await expect(pos.getByRole('button', { name: '가운데' })).toHaveAttribute('aria-pressed', 'true');
    await pos.getByRole('button', { name: '아래' }).click();
    await expect(pos.getByRole('button', { name: '아래' })).toHaveAttribute('aria-pressed', 'true');
    // 글자를 고르면 '글자 속에 사진'을 끄고 켤 수 있다
    await outside.getByRole('button', { name: '검정' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await preview.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `test-results/knock-${width}.png` });
    expect(errors).toEqual([]);
    await page.evaluate(async draftId => { await fetch(`/api/drafts/${draftId}`, { method: 'DELETE' }); }, id);
  });
}
