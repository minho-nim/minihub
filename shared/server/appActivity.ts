import type { D1Database } from './d1';
import { USERS } from './auth';

// 허브에 붙은 다른 앱의 사람별 횟수(숫자만): 미노클로 플레이·획득·스캔, 미모티콘 만든 캐릭터·내보내기.
// 어떤 인형·어떤 캐릭터인지 같은 내용은 읽지 않는다. 표는 ensureHubSchema가 만든다.
export interface AppCounts { user: string; claw_play: number; claw_win: number; claw_scan: number; moticon_made: number; moticon_exports: number }

const empty = (user: string): AppCounts => ({ user, claw_play: 0, claw_win: 0, claw_scan: 0, moticon_made: 0, moticon_exports: 0 });

/** from 이상 to 미만(밀리초) 기간의 사람별 횟수. users를 주면 그 사람만(기본은 C·D 모두). */
export async function appActivity(db: D1Database, from: number, to = Number.MAX_SAFE_INTEGER, users: readonly string[] = USERS): Promise<AppCounts[]> {
  const [claw, moticon] = await Promise.all([
    db.prepare(
      "SELECT user, COUNT(CASE WHEN kind = 'play' THEN 1 END) AS play, COUNT(CASE WHEN kind = 'win' THEN 1 END) AS win, " +
        "COUNT(CASE WHEN kind = 'scan' THEN 1 END) AS scan FROM minoclaw_activity WHERE created_at >= ? AND created_at < ? GROUP BY user",
    ).bind(from, to).all<{ user: string; play: number; win: number; scan: number }>(),
    db.prepare(
      "SELECT user, COUNT(CASE WHEN kind = 'character' THEN 1 END) AS made, COUNT(CASE WHEN kind = 'export' THEN 1 END) AS exports " +
        'FROM mimoticon_activity WHERE created_at >= ? AND created_at < ? GROUP BY user',
    ).bind(from, to).all<{ user: string; made: number; exports: number }>(),
  ]);
  return users.map(user => {
    const c = claw.results.find(r => r.user === user);
    const m = moticon.results.find(r => r.user === user);
    return { ...empty(user), claw_play: c?.play ?? 0, claw_win: c?.win ?? 0, claw_scan: c?.scan ?? 0, moticon_made: m?.made ?? 0, moticon_exports: m?.exports ?? 0 };
  });
}
