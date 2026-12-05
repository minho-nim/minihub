// 녹음 알림 시험: 로그인한 기기가 누르면 지금 그 기기로 '녹음 알림 시험' 알림을 한 번 보낸다(1분에 한 번까지).
import { json, ensureSchema, spaceFor, blocked, recordFailure, tooManyResponse, type Context } from '../_lib';
import { ensurePushSchema, pushSpace, vapidKeys, type PushEnv } from '../_push';

export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DB) return json({ error: '서버 동기화가 아직 설정되지 않았습니다.' }, 503);
  const db = env.DB;
  await ensureSchema(db);
  if (await blocked(db, request)) return tooManyResponse();
  const space = await spaceFor(request, env);
  if (!space) { await recordFailure(db, request); return json({ error: '로그인(동기화)한 뒤에 시험할 수 있어요.' }, 401); }
  await ensurePushSchema(db);
  const keys = await vapidKeys(env as PushEnv, db);
  if (!keys) return json({ error: '아직 알림을 보낼 수 없어요. 관리자가 예약 실행 토큰(RECORD_CRON_TOKEN)을 한 번 넣어야 해요.' }, 409);
  let endpoint = '';
  try { const b = await request.json() as { endpoint?: unknown }; endpoint = typeof b?.endpoint === 'string' ? b.endpoint : ''; } catch { /* 빈 요청 */ }
  const mine = await db.prepare('SELECT endpoint FROM record_push WHERE space = ? AND endpoint = ?').bind(space, endpoint).first<{ endpoint: string }>();
  if (!mine) return json({ error: '이 기기의 녹음 알림이 꺼져 있어요. 먼저 켜 주세요.' }, 409);
  const now = Date.now(), minute = Math.floor(now / 60000) * 60000;
  const put = await db.prepare('INSERT OR IGNORE INTO record_sent (space, schedule_id, at, title, place, lat, lng, sent_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)')
    .bind(space, 'test', minute, '녹음 알림 시험', '', now).run() as { meta?: { changes?: number } };
  if (!put?.meta?.changes) return json({ error: '시험 알림은 1분에 한 번만 보낼 수 있어요.' }, 429);
  const r = await pushSpace(db, space, keys, new URL(request.url).origin, endpoint);
  if (!r.sent) return json({ error: r.gone ? '이 기기의 알림 구독이 끝났어요. 녹음 알림을 다시 켜 주세요.' : '알림을 보내지 못했어요. 잠시 뒤 다시 해 주세요.' }, 502);
  return json({ ok: true });
};
