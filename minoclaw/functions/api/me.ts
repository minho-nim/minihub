import { json } from '../../../shared/server/d1';
import { renewCookie } from '../../../shared/server/auth';
import type { Context } from '../_middleware';

export async function onRequestGet({ request, env, data }: Context) {
  const cookie = await renewCookie(request, env.DB!);
  return json({ user: data.session.user }, 200, cookie ? { 'set-cookie': cookie } : {});
}
