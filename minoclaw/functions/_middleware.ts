import { requireSession, USERS, type Session } from '../../shared/server/auth';
import { json, type HubContext } from '../../shared/server/d1';

const open = new Set(['/signin', '/signin.js', '/signin.css', '/version.json',
  '/api/login', '/api/logout', '/api/passkey/login-options', '/api/passkey/login']);

export type Context = HubContext & { data: { session: Session }; next(): Promise<Response> };

export async function onRequest(ctx: Context) {
  const { pathname } = new URL(ctx.request.url);
  const api = pathname.startsWith('/api/');
  if (!open.has(pathname) || api) {
    if (!USERS.some(user => user === ctx.env.MINOCLAW_OWNER))
      return json({ error: '미노클로 소유자 설정이 필요해요.' }, 503);
  }
  if (!open.has(pathname)) {
    const auth = await requireSession(ctx, 'minoclaw');
    if (auth instanceof Response) {
      if (!api && auth.status === 401)
        return new Response(null, { status: 302, headers: { location: '/signin', 'cache-control': 'no-store' } });
      return auth;
    }
    if (auth.session.user !== ctx.env.MINOCLAW_OWNER)
      return json({ error: '소유자만 플레이할 수 있어요.' }, 403);
    ctx.data.session = auth.session;
  }
  const result = await ctx.next();
  const response = new Response(result.body, result);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}
