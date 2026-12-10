import { requireSession } from '../../../shared/server/auth';
import { json, readJson, type HubContext } from '../../../shared/server/d1';

const eventId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'mimoticon');
  if (auth instanceof Response) return auth;
  const body = await readJson(ctx.request);
  const { id, kind, count, forUser } = body ?? {};
  // 기다리던 요청 사이에 다른 계정으로 바뀌었으면 그 계정으로 기록하지 않는다.
  if (forUser !== auth.session.user) return json({ error: '활동을 기록한 계정으로 다시 들어와 주세요.' }, 403);
  if (typeof id !== 'string' || !eventId.test(id) ||
      (kind !== 'character' && kind !== 'export') ||
      (kind === 'character' ? count !== 1 : count !== 1 && count !== 24 && count !== 32)) {
    return json({ error: '기록할 활동을 확인해 주세요.' }, 400);
  }
  await auth.db.prepare(
    'CREATE TABLE IF NOT EXISTS mimoticon_activity (user TEXT NOT NULL, kind TEXT NOT NULL, ' +
    'event_id TEXT NOT NULL, count INTEGER NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (user, kind, event_id))',
  ).run();
  await auth.db.prepare(
    'INSERT INTO mimoticon_activity (user, kind, event_id, count, created_at) VALUES (?, ?, ?, ?, ?) ' +
    'ON CONFLICT(user, kind, event_id) DO NOTHING',
  ).bind(auth.session.user, kind, id.toLowerCase(), count, Date.now()).run();
  return json({ ok: true });
};
