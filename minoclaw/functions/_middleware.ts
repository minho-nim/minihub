import { withSeoulSky } from '../src/sky';
import { requireSession, USERS, type Session } from '../../shared/server/auth';
import { json, type HubContext } from '../../shared/server/d1';

const open = new Set(['/signin.js', '/signin.css', '/version.json',
  '/icon.svg', '/icon-180.png', '/icon-192.png', '/icon-512.png', '/manifest.webmanifest',
  '/api/login', '/api/logout', '/api/passkey/login-options', '/api/passkey/login']);

export type Context = HubContext & { data: { session: Session }; next(): Promise<Response> };

export async function onRequest(ctx: Context) {
  const url = new URL(ctx.request.url);
  const { pathname } = url;
  const read = ['GET', 'HEAD'].includes(ctx.request.method);
  const signin = read && ['/signin', '/signin/', '/signin.html'].includes(pathname);
  const api = pathname.startsWith('/api/');
  const trial = pathname === '/try' && read;
  const trialAsset = read && /^\/trial-[a-f0-9]{20}\.(?:js|woff2|webp)$/.test(pathname);
  // 저장한 로그인 주소로 다시 들어와도 유효한 세션이면 게임으로 돌아간다.
  if (signin) {
    if (ctx.request.headers.get('cookie')) {
      const auth = await requireSession(ctx, 'minoclaw');
      if (!(auth instanceof Response) && USERS.includes(auth.session.user)) {
        const location = url.searchParams.get('view') === 'preview' ? '/preview' : '/';
        return new Response(null, { status: 302, headers: { location, 'Cache-Control': 'private, no-store' } });
      }
      if (auth instanceof Response && auth.status !== 401) return auth;
    }
  } else if (pathname === '/api/trial-rooms' && ctx.request.method === 'POST') {
    // The guest endpoint authenticates a separate room-only capability.
    if (ctx.request.headers.has('cookie')) return json({error:'체험판에서 다시 시도해 주세요.'},403);
  } else if (!trial && !trialAsset && !open.has(pathname)) {
    const auth = await requireSession(ctx, 'minoclaw');
    if (auth instanceof Response) {
      if (!api && auth.status === 401)
        return new Response(null, { status: 302, headers: { location: pathname === '/preview' ? '/signin?view=preview' : '/signin', 'cache-control': 'no-store' } });
      return auth;
    }
    if (!USERS.includes(auth.session.user))
      return json({ error: '미니허브 계정으로 로그인해 주세요.' }, 403);
    ctx.data.session = auth.session;
  }
  const result = await ctx.next();
  // Pages may otherwise fall back to the account HTML for a missing file.
  if (trialAsset && result.ok) {
    const type = result.headers.get('content-type')?.split(';')[0];
    const valid = pathname.endsWith('.js') ? type === 'application/javascript' || type === 'text/javascript'
      : pathname.endsWith('.webp') ? type === 'image/webp'
      : type === 'font/woff2' || type === 'application/font-woff2';
    if (!valid) return new Response(null, { status: 404, headers: {'Cache-Control':'no-store'} });
  }
  const response = new Response(result.body, result);
  response.headers.set('Cache-Control', trialAsset && result.ok
    ? 'private, max-age=31536000, immutable' : 'private, no-store');
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  if (trialAsset && pathname.endsWith('.js')) {
    // The optional room worker has one network destination. The trial page
    // itself keeps its no-connect policy, including for first-party APIs.
    response.headers.set('Content-Security-Policy', "default-src 'none'; connect-src " + url.origin + "/api/trial-rooms");
  }
  if (trial) response.headers.set('Content-Security-Policy', "connect-src 'none'; form-action 'none'; frame-ancestors 'none'");
  if (ctx.request.method === 'GET' && (trial || pathname === '/' || pathname === '/index.html')) return withSeoulSky(response, true);
  return response;
}
