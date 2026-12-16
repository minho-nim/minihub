import { withSeoulSky } from '../src/sky';
import { requireSession, USERS, type Session } from '../../shared/server/auth';
import { json, type HubContext } from '../../shared/server/d1';

const open = new Set(['/signin', '/signin.js', '/signin.css', '/version.json',
  '/icon.svg', '/icon-180.png', '/icon-192.png', '/icon-512.png', '/manifest.webmanifest',
  '/api/login', '/api/logout', '/api/passkey/login-options', '/api/passkey/login']);

export type Context = HubContext & { data: { session: Session }; next(): Promise<Response> };

export async function onRequest(ctx: Context) {
  const { pathname } = new URL(ctx.request.url);
  const api = pathname.startsWith('/api/');
  const trial = pathname === '/try' && ['GET', 'HEAD'].includes(ctx.request.method);
  if (!trial && !open.has(pathname)) {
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
  const response = new Response(result.body, result);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  if (trial) response.headers.set('Content-Security-Policy', "connect-src 'none'; form-action 'none'; frame-ancestors 'none'");
  if (ctx.request.method === 'GET' && (trial || pathname === '/' || pathname === '/index.html')) return withSeoulSky(response);
  return response;
}
