// 서비스 워커가 빈 푸시를 받고 부른다: 자기 구독 주소(브라우저와 푸시 회사만 아는 긴 주소)로 방금 보낸 녹음 알림 내용을 읽는다.
// 15분 안에 보낸 것만, 그 구독의 공간 것만 돌려준다.
import { json, type Context } from '../_lib';
import { ensurePushSchema } from '../_push';

export const onRequestPost = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DB) return json({ items: [] });
  const db = env.DB;
  await ensurePushSchema(db);
  let endpoint = '';
  try { const b = await request.json() as { endpoint?: unknown }; endpoint = typeof b?.endpoint === 'string' ? b.endpoint.slice(0, 1000) : ''; } catch { /* 빈 요청 */ }
  const sub = endpoint ? await db.prepare('SELECT space FROM record_push WHERE endpoint = ?').bind(endpoint).first<{ space: string }>() : null;
  if (!sub) return json({ items: [] });
  const rows = (await db.prepare('SELECT schedule_id, at, title, place, lat, lng FROM record_sent WHERE space = ? AND sent_at > ? ORDER BY sent_at DESC LIMIT 3')
    .bind(sub.space, Date.now() - 15 * 60000).all<{ schedule_id: string; at: number; title: string; place: string; lat: number | null; lng: number | null }>()).results;
  return json({ items: rows.map(r => ({ id: r.schedule_id, at: r.at, title: r.title, place: r.place, lat: r.lat, lng: r.lng })) });
};
