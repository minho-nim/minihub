// U7-A(2026-12-06 소유자): 계정의 미니로그 기록 모두 지우기. 두 번 확인한 뒤에만.
// minilog_로 시작하고 user 칸이 있는 표에서 본인 줄만 지운다(표 이름은 DB에서 읽은 것만 쓰고 사용자 입력은 넣지 않음).
// 사진·글씨체 파일(R2)도 지운다. 로그인 코드·미니허브·미니어리·AI 사용량 기록(hub_·ai_·sync_)은 건드리지 않는다.
import type { D1Database, R2Bucket } from '../../shared/server/d1';
import type { UserName } from '../../shared/server/auth';
import { origKey } from './_photos';

export const DELETE_CONFIRM = '모두 지우기';

export async function deleteMinilogData(db: D1Database, bucket: R2Bucket | undefined, user: UserName) {
  // 파일 먼저(정보를 지우면 어디 있는지 모른다)
  if (bucket) {
    const photos = (await db.prepare('SELECT r2_key FROM minilog_photos WHERE user = ?').bind(user).all<{ r2_key: string }>()).results ?? [];
    const fonts = (await db.prepare('SELECT r2_key FROM minilog_fonts WHERE user = ?').bind(user).all<{ r2_key: string }>()).results ?? [];
    const keys = [...photos.flatMap(p => [p.r2_key, origKey(p.r2_key)]), ...fonts.map(f => f.r2_key)].filter(Boolean);
    for (let i = 0; i < keys.length; i += 500) await bucket.delete(keys.slice(i, i + 500));
  }
  const tables = ((await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'minilog\\_%' ESCAPE '\\'").all<{ name: string }>()).results ?? [])
    .map(t => t.name).filter(n => /^minilog_[a-z_]+$/.test(n));
  let rows = 0;
  for (const name of tables) {
    const cols = (await db.prepare(`PRAGMA table_info(${name})`).all<{ name: string }>()).results ?? [];
    if (!cols.some(c => c.name === 'user')) continue; // 공용 캐시 표(사용자 칸 없음)는 건너뜀
    const r = await db.prepare(`DELETE FROM ${name} WHERE user = ?`).bind(user).run();
    rows += (r as { meta?: { changes?: number } }).meta?.changes ?? 0;
  }
  return { tables: tables.length, rows };
}
