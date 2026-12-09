import { createHash } from 'node:crypto';
import { defineConfig } from '@playwright/test';

// 서버까지 포함한 시험: 빌드 결과를 Cloudflare Pages 로컬 서버 + 로컬 D1로 띄운다(AI를 쓰지 않아 가짜 Gemini 없음).
export const CODE_C = 'TESTC0DE-1234-ABCD';
export const CODE_D = 'TESTD0DE-5678-WXYZ';
const hash = (code: string) => createHash('sha256').update(code.replace(/-/g, '')).digest('hex');
const PORT = 8814; // 다른 앱과 겹치지 않게(hub 8813, mini-log 8812, minially 8799)

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 60000,
  use: { baseURL: `http://127.0.0.1:${PORT}`, ...(process.env.MIMOTICON_CHROMIUM ? { launchOptions: { executablePath: process.env.MIMOTICON_CHROMIUM } } : { channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' }), viewport: { width: 1280, height: 900 }, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: [{
    command: `rm -rf .wrangler/test-state && npm run build && npx wrangler pages dev dist --ip 127.0.0.1 --port ${PORT} --d1 DB=minihub-test --persist-to .wrangler/test-state --binding USER_CODE_HASHES=C:${hash(CODE_C)},D:${hash(CODE_D)}`,
    url: `http://127.0.0.1:${PORT}/version.json`,
    reuseExistingServer: false,
    timeout: 120000,
  }],
});
