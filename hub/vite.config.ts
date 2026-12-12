import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// 배포 확인용 버전 파일(Cloudflare 빌드는 CF_PAGES_COMMIT_SHA)
function commitSha() {
  if (process.env.CF_PAGES_COMMIT_SHA) return process.env.CF_PAGES_COMMIT_SHA.slice(0, 7);
  try { return execSync('git rev-parse --short=7 HEAD').toString().trim(); } catch { return 'dev'; }
}
// 앱 버전(2026-12-12 version-bump 스킬): package.json 한 곳만 올리면 화면 설정 줄·version.json이 따라온다
const APP_RELEASE = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version as string;
const versionFile = (): Plugin => ({
  name: 'minihub-version-file',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ app: 'hub', version: APP_RELEASE, commit: commitSha(), builtAt: new Date().toISOString() }) });
  },
});

export default defineConfig({
  // 켤 때 새 버전 알림이 version.json과 비교할 이 화면의 커밋
  define: { __APP_RELEASE__: JSON.stringify(APP_RELEASE), __APP_COMMIT__: JSON.stringify(commitSha()), __APP_BUILT__: JSON.stringify(new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)) },
  plugins: [
    versionFile(),
    react(),
    // 앱처럼 설치(PWA): 홈 화면·작업 표시줄에 토몽이 아이콘. 화면 파일만 저장해 두고 /api 응답은 저장하지 않는다(늘 서버에서 새로).
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: '미니허브 (MINIHUB) · 미니 가족 대시보드',
        short_name: '미니허브',
        description: '미니로그·미니어리 활동을 한곳에 모아 보고 비교하는 대시보드',
        lang: 'ko',
        theme_color: '#FFF9F4',
        background_color: '#FFF9F4',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 한글 손글씨 글꼴은 조각이 많아 미리 받지 않고, 화면에 쓰인 조각만 받아 저장한다.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        runtimeCaching: [{
          urlPattern: ({ request, sameOrigin }) => sameOrigin && request.destination === 'font',
          handler: 'CacheFirst',
          options: { cacheName: 'fonts', expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 365 } },
        }],
        navigateFallbackDenylist: [/^\/api\//, /^\/code-hash\.html$/, /^\/version\.json$/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  // ../shared 폴더(공통 코드)를 개발 서버에서 읽을 수 있게 한다.
  server: { fs: { allow: ['..'] } },
});
