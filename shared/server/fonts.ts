import type { D1Database } from './d1';
import type { UserName } from './auth';

// 글씨체 같이 쓰기(소유자 결정 2026-11-30): 미니로그에서 올린 글씨체는 미니허브에 등록되고 다른 계정도 쓴다.
// 파일은 미니로그 R2에만 있고(허브는 목록·같이 쓰기 설정만), 주인만 지우거나 '나만 쓰기'로 바꾼다.
export interface FontRow { id: string; name: string; size: number; created_at: number; owner: UserName; mine: boolean; shared: boolean }

/** 내가 쓸 수 있는 글씨체: 내 것 전부 + 다른 계정이 같이 쓰게 한 것 */
export async function listVisibleFonts(db: D1Database, user: UserName): Promise<FontRow[]> {
  const rows = (await db.prepare('SELECT id, name, size, created_at, user, COALESCE(shared, 1) AS shared FROM minilog_fonts WHERE user = ? OR COALESCE(shared, 1) = 1 ORDER BY user = ? DESC, created_at')
    .bind(user, user).all<{ id: string; name: string; size: number; created_at: number; user: UserName; shared: number }>()).results;
  return rows.map(r => ({ id: r.id, name: r.name, size: r.size, created_at: r.created_at, owner: r.user, mine: r.user === user, shared: r.shared === 1 }));
}

/** 미니허브: 두 사람의 글씨체 전부(내 것은 같이 쓰기 설정을 바꿀 수 있음, 남의 것은 같이 쓰는 것만) */
export const listHubFonts = listVisibleFonts;

export async function setFontShared(db: D1Database, user: UserName, id: string, shared: boolean) {
  const row = await db.prepare('SELECT id FROM minilog_fonts WHERE user = ? AND id = ?').bind(user, id).first<{ id: string }>();
  if (!row) return false;
  await db.prepare('UPDATE minilog_fonts SET shared = ? WHERE user = ? AND id = ?').bind(shared ? 1 : 0, user, id).run();
  return true;
}
