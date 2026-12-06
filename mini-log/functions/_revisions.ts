// F3(2026-12-06 소유자): 업체 수정 요청. 협찬 기록 한 곳(minilog_campaigns.revisions)에만 두고,
// 원고 옆 체크 목록과 협찬 카드의 회차별 기록이 같은 것을 읽는다. 모든 쿼리에 user 조건.
import type { D1Database } from '../../shared/server/d1';
import type { UserName } from '../../shared/server/auth';

export interface Revision { id: string; round: number; text: string; done: boolean; from: 'manual' | 'mail'; at: number }
export const REVISION_MAX = 60;
export const REVISION_TEXT_MAX = 300;

export function cleanRevisions(v: unknown): Revision[] {
  if (!Array.isArray(v)) return [];
  const out: Revision[] = [];
  for (const x of v.slice(0, REVISION_MAX)) {
    const r = (x ?? {}) as Record<string, unknown>;
    if (typeof r.id !== 'string' || typeof r.text !== 'string' || !r.text.trim()) continue;
    out.push({
      id: r.id.slice(0, 40), round: Math.min(99, Math.max(1, Math.round(Number(r.round) || 1))), text: r.text.trim().slice(0, REVISION_TEXT_MAX),
      done: r.done === true, from: r.from === 'mail' ? 'mail' : 'manual', at: Number(r.at) || 0,
    });
  }
  return out;
}

const parse = (raw: string | null) => { try { return raw ? cleanRevisions(JSON.parse(raw)) : []; } catch { return []; } };

export async function getRevisions(db: D1Database, user: UserName, campaignId: string) {
  const row = await db.prepare('SELECT revisions FROM minilog_campaigns WHERE user = ? AND id = ?').bind(user, campaignId).first<{ revisions: string | null }>();
  return row ? parse(row.revisions) : null;
}

async function save(db: D1Database, user: UserName, campaignId: string, list: Revision[]) {
  await db.prepare('UPDATE minilog_campaigns SET revisions = ?, updated_at = ? WHERE user = ? AND id = ?').bind(JSON.stringify(list.slice(-REVISION_MAX)), Date.now(), user, campaignId).run();
}

/** 수정 요청 담기. 한 번에 여러 줄을 주면 줄마다 하나. new_round면 다음 회차로 */
export async function addRevisions(db: D1Database, user: UserName, campaignId: string, lines: string[], from: Revision['from'], newRound: boolean) {
  const list = await getRevisions(db, user, campaignId);
  if (!list) return null;
  const last = list.reduce((m, r) => Math.max(m, r.round), 0);
  const round = newRound || !last ? last + 1 : last;
  const now = Date.now();
  const add = lines.map(t => t.replace(/\s+/g, ' ').trim().slice(0, REVISION_TEXT_MAX)).filter(Boolean).slice(0, 20)
    .map((text, i) => ({ id: `${now.toString(36)}${i}${Math.random().toString(36).slice(2, 6)}`, round, text, done: false, from, at: now }));
  if (!add.length) return list;
  if (list.length + add.length > REVISION_MAX) return 'full' as const;
  const next = [...list, ...add];
  await save(db, user, campaignId, next);
  return next;
}

export async function setRevisionDone(db: D1Database, user: UserName, campaignId: string, id: string, done: boolean) {
  const list = await getRevisions(db, user, campaignId);
  if (!list) return null;
  const next = list.map(r => (r.id === id ? { ...r, done } : r));
  await save(db, user, campaignId, next);
  return next;
}

export async function removeRevision(db: D1Database, user: UserName, campaignId: string, id: string) {
  const list = await getRevisions(db, user, campaignId);
  if (!list) return null;
  const next = list.filter(r => r.id !== id);
  await save(db, user, campaignId, next);
  return next;
}

/** 내 협찬 중 수정 요청이 있는 것(협찬 목록·원고 화면용). draft를 주면 그 원고에 연결된 협찬만 */
export async function listRevisions(db: D1Database, user: UserName, draftId?: string) {
  const sql = draftId
    ? "SELECT id, brand, draft_id, revisions FROM minilog_campaigns WHERE user = ? AND draft_id = ? AND revisions IS NOT NULL AND revisions != '[]'"
    : "SELECT id, brand, draft_id, revisions FROM minilog_campaigns WHERE user = ? AND revisions IS NOT NULL AND revisions != '[]'";
  const q = db.prepare(sql);
  const { results } = await (draftId ? q.bind(user, draftId) : q.bind(user)).all<{ id: string; brand: string; draft_id: string | null; revisions: string | null }>();
  return (results ?? []).map(r => ({ campaign_id: r.id, brand: r.brand, draft_id: r.draft_id, revisions: parse(r.revisions) })).filter(r => r.revisions.length);
}
