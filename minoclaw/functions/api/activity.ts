import { json, readJson } from '../../../shared/server/d1';
import type { Context } from '../_middleware';

export async function onRequestPost({ request, env, data }: Context) {
  const body = await readJson(request);
  const user = data.session.user;
  if (body?.forUser !== user) return json({ error: '다시 로그인해 주세요.' }, 403);
  const { id, kind } = body;
  if (typeof id !== 'string' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)
      || !['play', 'win', 'scan'].some(value => value === kind))
    return json({ error: '잘못된 기록이에요.' }, 400);
  await env.DB!.prepare('INSERT INTO minoclaw_activity(user, event_id, kind, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(user, event_id) DO NOTHING')
    .bind(user, id, kind, Date.now()).run();
  return json({ ok: true });
}
