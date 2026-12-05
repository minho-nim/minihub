// 녹음 알림 받기(이 기기). 내 코드(로그인)로만.
// GET: 공개 키·준비 여부·이 공간의 기기 수·예약 실행 마지막 시각 · POST: 이 기기 구독 저장 · DELETE: 이 기기 구독 지우기
import { json, ensureSchema, spaceFor, blocked, recordFailure, tooManyResponse, type Context } from '../_lib';
import { cleanSubscription, ensurePushSchema, vapidKeys, type PushEnv } from '../_push';

async function auth({ request, env }: Context) {
  if (!env.DB) return json({ error: '서버 동기화가 아직 설정되지 않았습니다.' }, 503);
  await ensureSchema(env.DB);
  if (await blocked(env.DB, request)) return tooManyResponse();
  const space = await spaceFor(request, env);
  if (!space) { await recordFailure(env.DB, request); return json({ error: '로그인(동기화)한 뒤에 켤 수 있어요.' }, 401); }
  await ensurePushSchema(env.DB);
  return space;
}
const readBody = async (request: Request) => { try { return await request.json(); } catch { return null; } };

export const onRequestGet = async (ctx: Context): Promise<Response> => {
  const space = await auth(ctx);
  if (space instanceof Response) return space;
  const keys = await vapidKeys(ctx.env as PushEnv, ctx.env.DB!);
  const n = await ctx.env.DB!.prepare('SELECT COUNT(*) AS n FROM record_push WHERE space = ?').bind(space).first<{ n: number }>();
  const cron = await ctx.env.DB!.prepare("SELECT at FROM record_meta WHERE name = 'cron'").first<{ at: number }>();
  return json({ public_key: keys?.pub ?? null, devices: n?.n ?? 0, cron_at: cron?.at ?? null });
};

export const onRequestPost = async (ctx: Context): Promise<Response> => {
  const space = await auth(ctx);
  if (space instanceof Response) return space;
  const db = ctx.env.DB!;
  if (!(await vapidKeys(ctx.env as PushEnv, db))) return json({ error: '아직 알림을 켤 수 없어요. 관리자가 예약 실행 토큰(RECORD_CRON_TOKEN)을 한 번 넣어야 해요.' }, 409);
  const body = await readBody(ctx.request) as { subscription?: unknown } | null;
  const sub = cleanSubscription(body?.subscription, ctx.env as PushEnv);
  if (!sub) return json({ error: '알림 구독 정보가 올바르지 않아요.' }, 400);
  const count = await db.prepare('SELECT COUNT(*) AS n FROM record_push WHERE space = ? AND endpoint != ?').bind(space, sub.endpoint).first<{ n: number }>();
  if ((count?.n ?? 0) >= 10) return json({ error: '녹음 알림은 기기 10대까지 켤 수 있어요. 안 쓰는 기기에서 먼저 꺼 주세요.' }, 409);
  await db.prepare('INSERT INTO record_push (endpoint, space, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(endpoint) DO UPDATE SET space = excluded.space, p256dh = excluded.p256dh, auth = excluded.auth')
    .bind(sub.endpoint, space, sub.p256dh, sub.auth, Date.now()).run();
  return json({ ok: true }, 201);
};

export const onRequestDelete = async (ctx: Context): Promise<Response> => {
  const space = await auth(ctx);
  if (space instanceof Response) return space;
  const body = await readBody(ctx.request) as { endpoint?: unknown } | null;
  const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : '';
  await ctx.env.DB!.prepare('DELETE FROM record_push WHERE space = ? AND endpoint = ?').bind(space, endpoint).run();
  return json({ ok: true });
};
