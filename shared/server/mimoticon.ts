import type { D1Database } from './d1';
import type { UserName } from './auth';

export async function mimoticonUsage(db: D1Database, since: number, user?: UserName) {
  const filters = user ? 'created_at >= ? AND user = ?' : 'created_at >= ?';
  const { results } = await db.prepare(
    "SELECT user, SUM(CASE WHEN kind = 'character' THEN count ELSE 0 END) AS characters, " +
    "SUM(CASE WHEN kind = 'export' THEN count ELSE 0 END) AS exported FROM mimoticon_activity " +
     `WHERE ${filters} GROUP BY user ORDER BY user`,
  ).bind(...(user ? [since, user] : [since])).all<{ user: UserName; characters: number; exported: number }>();
  return results.map(row => ({ ...row, app: 'mimoticon' as const }));
}
