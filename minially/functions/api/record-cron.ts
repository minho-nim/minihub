// 녹음 알림 보내기(예약 실행): cron-job.org가 1분마다 x-cron-token 머리에 RECORD_CRON_TOKEN을 넣어 POST로 부른다.
// 녹음 알림을 켠 일정 중 시작 1분 전~4분 뒤인 것을 찾아 그 공간의 기기들에 한 번씩 보낸다(같은 일정·시각은 한 번만).
// 돌려주는 것은 숫자뿐이다(일정 내용 없음).
import { json, type Context } from '../_lib';
import { cronAllowed, ensurePushSchema, pushSpace, vapidKeys, type PushEnv } from '../_push';
import { cleanRecord, isDue, kstDate, kstStartMs } from '../../src/utils/recordDue';

export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!cronAllowed(request, env as PushEnv)) return json({ error: '권한이 없어요.' }, 401);
  if (!env.DB) return json({ error: '서버 동기화가 아직 설정되지 않았습니다.' }, 503);
  const db = env.DB;
  await ensurePushSchema(db);
  await db.prepare("INSERT OR REPLACE INTO record_meta (name, at) VALUES ('cron', ?)").bind(Date.now()).run();
  const keys = await vapidKeys(env as PushEnv, db);
  if (!keys) return json({ skipped: 'no_keys' });
  const now = Date.now();
  const days = [kstDate(now - 6 * 60000), kstDate(now + 2 * 60000)];
  // 구독한 공간의 녹음 알림 일정만(오늘·자정 걸침)
  const rows = (await db.prepare(
    "SELECT r.space, r.id, r.data FROM sync_records r WHERE r.store = 'schedules' AND r.data IS NOT NULL AND json_extract(r.data, '$.record') IS NOT NULL " +
    "AND json_extract(r.data, '$.date') IN (?, ?) AND r.space IN (SELECT DISTINCT space FROM record_push) LIMIT 500",
  ).bind(days[0], days[1]).all<{ space: string; id: string; data: string }>()).results;
  const origin = new URL(request.url).origin;
  let due = 0, sent = 0, gone = 0, failed = 0;
  for (const row of rows) {
    let s: Record<string, unknown>;
    try { s = JSON.parse(row.data); } catch { continue; }
    if (s.completed === true) continue;
    const rec = cleanRecord(s.record), start = kstStartMs(s.date, s.startTime);
    if (!rec || start === null || !isDue(start, now)) continue;
    const title = typeof s.title === 'string' ? s.title.slice(0, 60) : '';
    const put = await db.prepare('INSERT OR IGNORE INTO record_sent (space, schedule_id, at, title, place, lat, lng, sent_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(row.space, row.id, start, title, rec.place ?? '', rec.lat ?? null, rec.lng ?? null, now).run() as { meta?: { changes?: number } };
    if (!put?.meta?.changes) continue; // 이미 보냄(다른 실행이 먼저 넣음)
    due++;
    const r = await pushSpace(db, row.space, keys, origin);
    sent += r.sent; gone += r.gone; failed += r.failed;
  }
  // 하루 지난 보낸 기록은 지운다
  await db.prepare('DELETE FROM record_sent WHERE sent_at < ?').bind(now - 86400000).run();
  return json({ due, sent, gone, failed });
};
