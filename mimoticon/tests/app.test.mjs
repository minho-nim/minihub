import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { unzipSync } from 'fflate';
import { chromium } from 'playwright';
import { preview } from 'vite';

function verifyPng(bytes, width, height, limit) {
  const data = Buffer.from(bytes);
  assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(data.readUInt32BE(16), width);
  assert.equal(data.readUInt32BE(20), height);
  assert.equal(data[25], 6);
  assert.ok(data.length <= limit);
  let density;
  for (let offset = 8; offset < data.length; offset += 12 + data.readUInt32BE(offset)) {
    if (data.toString('ascii', offset + 4, offset + 8) === 'pHYs') {
      density = [data.readUInt32BE(offset + 8), data.readUInt32BE(offset + 12), data[offset + 16]];
    }
  }
  assert.deepEqual(density, [2835, 2835, 1]);
}

test('이마·볼·턱 편집, 장면 저장과 두 플랫폼 제출용 ZIP', async () => {
  const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
  const executablePath = process.env.MIMOTICON_CHROMIUM;
  try {
    const browser = await chromium.launch(executablePath ? { executablePath } : undefined);
    try {
      for (const width of [390, 1400]) {
        const page = await browser.newPage({ viewport: { width, height: 900 } });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
        const address = server.httpServer.address();
        let signedIn = false;
        const activity = [];
        await page.route('**/api/me', route => route.fulfill({ json: { user: signedIn ? 'C' : null } }));
        await page.route('**/api/login', route => { signedIn = true; return route.fulfill({ json: { user: 'C' } }); });
        await page.route('**/api/logout', route => { signedIn = false; return route.fulfill({ json: { ok: true } }); });
        await page.route('**/api/activity', route => {
          activity.push(route.request().postDataJSON());
          return route.fulfill({ json: { ok: true } });
        });
        await page.goto(`http://127.0.0.1:${address.port}/`);
        await page.getByLabel('로그인 코드').fill('테스트');
        await page.getByRole('button', { name: '로그인', exact: true }).click();
        await page.getByRole('button', { name: '새 캐릭터 만들기' }).click();
        assert.ok(await page.getByRole('heading', { name: '윤곽 자세히' }).isVisible());
        assert.equal(await page.getByRole('button', { name: '둥근 네모' }).isVisible(), false);
        const path = page.locator('.artboard [data-layer="face"] path');
        let last = await path.getAttribute('d');
        for (const label of ['이마: 봉긋한 이마', '볼: 통통한 볼', '턱: 뾰족한 턱']) {
          await page.getByRole('button', { name: label, exact: true }).click();
          const next = await path.getAttribute('d');
          assert.notEqual(next, last);
          last = next;
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        const screenshotDir = process.env.MIMOTICON_SCREENSHOTS;
        if (screenshotDir) await page.screenshot({ path: `${screenshotDir}/미모티콘-개발-${width}px.png`, fullPage: true });

        await page.getByRole('button', { name: '외형 완성 · 세트 보기' }).click();
        await page.getByRole('button', { name: '장면 복제' }).click();
        await page.getByRole('textbox', { name: '글자' }).fill('축하해요!');
        assert.equal(await path.getAttribute('d'), last);
        await page.getByRole('button', { name: '배경 고르기 (선택)' }).click();
        await page.getByRole('button', { name: '점무늬' }).click();
        assert.equal(await page.locator('.artboard text').textContent(), '축하해요!');
        await page.getByRole('navigation').getByRole('button', { name: '만들기' }).click();
        await page.getByRole('button', { name: '턱: 짧고 납작한 턱' }).click();
        const newOutline = await path.getAttribute('d');
        assert.notEqual(newOutline, last);
        await page.getByRole('button', { name: '외형 완성 · 세트 보기' }).click();
        const thumbnails = page.locator('.set-grid button');
        assert.deepEqual(await thumbnails.locator('[data-layer="face"] path').evaluateAll(items => items.map(item => item.getAttribute('d'))),
          [newOutline, newOutline]);
        assert.deepEqual(await thumbnails.locator('[data-layer="back"]').evaluateAll(items => items.map(item => item.childElementCount)), [0, 2]);
        await page.reload();
        await page.getByRole('button', { name: /내 캐릭터.*2장/ }).click();
        assert.equal(await page.locator('.artboard text').textContent(), '축하해요!');
        await page.getByRole('navigation').getByRole('button', { name: '내보내기' }).click();
        assert.ok(await page.getByRole('button', { name: '제출용 ZIP 내려받기' }).isDisabled());
        const one = page.waitForEvent('download');
        await page.getByRole('button', { name: '한 장 PNG' }).click();
        verifyPng(await readFile(await (await one).path()), 740, 740, Infinity);

        if (width === 1400) {
          const backup = await page.evaluate(() => JSON.parse(localStorage.getItem('mimoticon-projects-C')));
          for (const [platform, count, entryWidth, entryHeight, limit] of [
            ['ogq', 24, 740, 640, 1_000_000], ['kakao', 32, 360, 360, 150_000],
          ]) {
            const base = backup.projects[0].scenes[0].drawing;
            const scenes = Array.from({ length: count }, (_, index) => ({
              id: String(index), drawing: { ...base, words: `장면 ${index + 1}` },
            }));
            const file = JSON.stringify({ version: 1, projects: [{ id: platform, name: platform, active: '0', scenes }] });
            await page.getByRole('button', { name: '내 작업' }).click();
            await page.getByLabel('작업 불러오기').setInputFiles({ name: '작업.json', mimeType: 'application/json', buffer: Buffer.from(file) });
            await page.getByRole('button', { name: new RegExp(`${platform}.*${count}장`) }).click();
            await page.getByRole('navigation').getByRole('button', { name: '내보내기' }).click();
            await page.getByLabel('제출할 곳').selectOption(platform);
            const zipped = page.waitForEvent('download');
            await page.getByRole('button', { name: '제출용 ZIP 내려받기' }).click();
            const files = unzipSync(await readFile(await (await zipped).path()));
            assert.equal(Object.keys(files).length, count + (platform === 'ogq' ? 2 : 1));
            for (let index = 1; index <= count; index++) verifyPng(files[`${index}.png`], entryWidth, entryHeight, limit);
            if (platform === 'ogq') {
              verifyPng(files['main.png'], 240, 240, limit);
              verifyPng(files['tab.png'], 96, 74, limit);
            } else verifyPng(files['icon.png'], 78, 78, 16_000);
          }
        }
        assert.ok(activity.some(event => event.kind === 'character' && event.count === 1));
        assert.ok(activity.some(event => event.kind === 'export' && event.count === 1));
        await page.getByRole('button', { name: '로그아웃' }).click();
        await page.getByRole('button', { name: '로그인', exact: true }).waitFor();
        assert.deepEqual(errors, []);
        await page.close();
      }
    } finally { await browser.close(); }
  } finally { await server.close(); }
});
