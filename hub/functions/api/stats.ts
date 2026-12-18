import { json, type HubContext } from '../../../shared/server/d1';
import { secretEquals } from '../../../shared/server/auth';
import { appActivity } from '../../../shared/server/appActivity';
import { ensureHubSchema } from '../../../shared/server/schema';
import { monthStart, operationStats } from '../../../shared/server/usage';

// Minoffia 중앙 대시보드용 운영 통계(숫자만: AI 사용량·미노클로·미모티콘 횟수). Authorization: Bearer <STATS_API_TOKEN>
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
  // 미노클로·미모티콘: 사람별 횟수만(어떤 인형·캐릭터인지 같은 내용은 넘기지 않음)
  const apps = await appActivity(env.DB, since);
  const minoclaw = apps.map(a => ({ user: a.user, play: a.claw_play, win: a.claw_win, scan: a.claw_scan }));
  const mimoticon = apps.map(a => ({ user: a.user, made: a.moticon_made, exports: a.moticon_exports }));
  return json({ ...(await operationStats(env.DB, env, since)), minoclaw, mimoticon });
};
