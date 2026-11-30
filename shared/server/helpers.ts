import type { D1Database, HubEnv } from './d1';
import { parseUserHashes, USERS, type UserName } from './auth';

// 미니허브 '도우미 사용'(소유자 결정 2026-11-30, 시안 3A+3B): 새 도우미를 사람별로 몇 번 썼는지 숫자만.
// 글·댓글·일정 내용은 읽지 않고 개수만 센다.
export const HELPERS = [
  { key: 'reply_drafts', label: '답글 초안', app: '미니로그' },
  { key: 'newsletter', label: '이달의 소식', app: '미니로그' },
  { key: 'style_refine', label: '문체 다시 맞추기', app: '미니로그' },
  { key: 'period', label: '기간 일정', app: '미니어리' },
] as const;
export type HelperKey = typeof HELPERS[number]['key'];
export interface HelperMonth { month: string; rows: { key: HelperKey; label: string; app: string; counts: Record<UserName, number> }[] }

/** KST 기준 달의 시작·끝(밀리초)과 YYYY-MM */
function kstMonth(now: number, back: number) {
  const k = new Date(now + 9 * 3600000);
  const y = k.getUTCFullYear(), m = k.getUTCMonth() - back;
  const start = Date.UTC(y, m, 1) - 9 * 3600000, end = Date.UTC(y, m + 1, 1) - 9 * 3600000;
  const label = new Date(start + 9 * 3600000).toISOString().slice(0, 7);
  return { start, end, label };
}

export async function helperUsage(db: D1Database, env: HubEnv, now = Date.now()): Promise<HelperMonth[]> {
  // 미니어리 동기화 공간: 로그인 코드 해시 앞 16자리(미니어리 spaceFor와 같은 규칙)
  const spaces = new Map<UserName, string>();
  for (const [hash, user] of parseUserHashes(env.USER_CODE_HASHES)) if (!spaces.has(user)) spaces.set(user, hash.slice(0, 16));
  const out: HelperMonth[] = [];
  for (const back of [0, 1]) {
    const { start, end, label } = kstMonth(now, back);
    const counts = new Map<string, number>();
    const ai = await db.prepare("SELECT user, task, COUNT(*) AS n FROM ai_usage WHERE status = 'ok' AND task IN ('reply_drafts', 'newsletter', 'style_refine') AND created_at >= ? AND created_at < ? GROUP BY user, task")
      .bind(start, end).all<{ user: string; task: string; n: number }>().catch(() => ({ results: [] as { user: string; task: string; n: number }[] }));
    for (const r of ai.results) counts.set(`${r.task}:${r.user}`, r.n);
    for (const [user, space] of spaces) {
      // 그달에 시작하는 기간 일정(끝나는 날이 시작 날보다 뒤)
      const row = await db.prepare("SELECT COUNT(*) AS n FROM sync_records WHERE space = ? AND store = 'schedules' AND data IS NOT NULL AND json_extract(data, '$.endDate') > json_extract(data, '$.date') AND substr(json_extract(data, '$.date'), 1, 7) = ?")
        .bind(space, label).first<{ n: number }>().catch(() => null); // 미니어리를 아직 안 쓴 DB면 표가 없다
      counts.set(`period:${user}`, row?.n ?? 0);
    }
    out.push({ month: label, rows: HELPERS.map(h => ({ key: h.key, label: h.label, app: h.app, counts: Object.fromEntries(USERS.map(u => [u, counts.get(`${h.key}:${u}`) ?? 0])) as Record<UserName, number> })) });
  }
  return out;
}
