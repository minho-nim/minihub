import { json, type HubContext } from '../../../shared/server/d1';
import { secretEquals, USERS } from '../../../shared/server/auth';
import { ensureHubSchema } from '../../../shared/server/schema';
import { monthStart, operationStats } from '../../../shared/server/usage';

// Minoffia 중앙 대시보드용 운영 통계(숫자만: AI 사용량·미노클로 횟수). Authorization: Bearer <STATS_API_TOKEN>
// ?since=2026-11-01 처럼 시작일을 줄 수 있다(없으면 이번 달).
export const onRequestGet = async ({ request, env }: HubContext) => {
  if (!env.DB || !env.STATS_API_TOKEN) return json({ error: '통계 API가 아직 설정되지 않았습니다.' }, 503);
  const given = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  // 길이·내용이 달라도 같은 시간이 걸리도록 해시끼리 한 글자씩 모두 비교한다.
  if (!given || !(await secretEquals(given, env.STATS_API_TOKEN))) return json({ error: '권한이 없습니다.' }, 401);
  const sinceParam = new URL(request.url).searchParams.get('since');
  const since = sinceParam ? Date.parse(sinceParam) : monthStart();
  if (!Number.isFinite(since)) return json({ error: 'since 날짜 형식이 올바르지 않습니다.' }, 400);
  await ensureHubSchema(env.DB);
  // 미노클로: 사람별 플레이·획득·스캔 횟수만(어떤 인형을 뽑았는지 같은 내용은 넘기지 않음)
  const claw = await env.DB.prepare(
    "SELECT user, COUNT(CASE WHEN kind = 'play' THEN 1 END) AS play, COUNT(CASE WHEN kind = 'win' THEN 1 END) AS win, " +
      "COUNT(CASE WHEN kind = 'scan' THEN 1 END) AS scan FROM minoclaw_activity WHERE created_at >= ? GROUP BY user",
  ).bind(since).all<{ user: string; play: number; win: number; scan: number }>();
  const minoclaw = USERS.map(user => {
    const row = claw.results.find(r => r.user === user);
    return { user, play: row?.play ?? 0, win: row?.win ?? 0, scan: row?.scan ?? 0 };
  });
  return json({ ...(await operationStats(env.DB, env, since)), minoclaw });
};
