import type { D1Database, HubEnv } from './d1';
import { parseUserHashes, sha256Hex, type UserName } from './auth';

// Claude 연결(시안 4A+4B, 소유자 결정 2026-11-30)
// - 사람마다 연결 주소 하나. 주소 속 토큰은 한 번만 보여 주고 DB에는 SHA-256 해시만 둔다.
// - 읽기 먼저: 고른 앱만(미니어리 일정·할 일 / 미니로그 원고·협찬 마감). 쓰기는 따로 켜야 하고 처음엔 꺼져 있다.
// - 지우는 도구는 없다. 메일·계약 금액·메모(협찬)·연락처는 내보내지 않는다.
// - AI가 바꾼 것은 모두 'AI가 한 일'(ai_actions)에 남기고, 사람이 한 번에 되돌릴 수 있다.

export interface AiScopes { minially: boolean; minilog: boolean; write: boolean }
export const DEFAULT_SCOPES: AiScopes = { minially: true, minilog: true, write: false };
export const readScopes = (v: unknown): AiScopes | null => {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (![o.minially, o.minilog, o.write].every(x => typeof x === 'boolean')) return null;
  return { minially: o.minially as boolean, minilog: o.minilog as boolean, write: o.write as boolean };
};

export interface AiLinkRow { user: UserName; scopes: AiScopes; created_at: number; last_used_at: number | null }
export interface AiAction { id: string; at: number; app: 'minially' | 'minilog'; kind: string; summary: string; undone_at: number | null; undoable: boolean }

const TOKEN_RE = /^[A-Za-z0-9_-]{32,64}$/;
function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function getLink(db: D1Database, user: UserName): Promise<AiLinkRow | null> {
  const row = await db.prepare('SELECT user, scopes, created_at, last_used_at FROM ai_links WHERE user = ?').bind(user).first<{ user: UserName; scopes: string; created_at: number; last_used_at: number | null }>();
  if (!row) return null;
  let scopes = DEFAULT_SCOPES;
  try { scopes = readScopes(JSON.parse(row.scopes)) ?? DEFAULT_SCOPES; } catch { /* 기본값 */ }
  return { user: row.user, scopes, created_at: row.created_at, last_used_at: row.last_used_at };
}
/** 새 연결 주소(예전 주소는 바로 못 쓰게 됨). 토큰 원문은 이때 한 번만 돌려준다. */
export async function createLink(db: D1Database, user: UserName, scopes: AiScopes) {
  const token = newToken();
  await db.prepare('INSERT INTO ai_links (user, token_hash, scopes, created_at, last_used_at) VALUES (?, ?, ?, ?, NULL) ON CONFLICT(user) DO UPDATE SET token_hash = excluded.token_hash, scopes = excluded.scopes, created_at = excluded.created_at, last_used_at = NULL')
    .bind(user, await sha256Hex(token), JSON.stringify(scopes), Date.now()).run();
  return token;
}
export const saveScopes = (db: D1Database, user: UserName, scopes: AiScopes) => db.prepare('UPDATE ai_links SET scopes = ? WHERE user = ?').bind(JSON.stringify(scopes), user).run();
export const removeLink = (db: D1Database, user: UserName) => db.prepare('DELETE FROM ai_links WHERE user = ?').bind(user).run();

export async function linkForToken(db: D1Database, token: string): Promise<AiLinkRow | null> {
  if (!TOKEN_RE.test(token)) return null;
  const row = await db.prepare('SELECT user FROM ai_links WHERE token_hash = ?').bind(await sha256Hex(token)).first<{ user: UserName }>();
  if (!row) return null;
  await db.prepare('UPDATE ai_links SET last_used_at = ? WHERE user = ?').bind(Date.now(), row.user).run();
  return getLink(db, row.user);
}

// ── 미니어리(동기화 공간에 직접 읽고 쓴다: 앱이 다음 동기화 때 받아 감) ──
export function minialySpace(env: HubEnv, user: UserName) {
  for (const [hash, u] of parseUserHashes(env.USER_CODE_HASHES)) if (u === user) return hash.slice(0, 16);
  return null;
}
async function minialyRows(db: D1Database, space: string, store: 'schedules' | 'tasks') {
  const rows = await db.prepare('SELECT id, data FROM sync_records WHERE space = ? AND store = ? AND data IS NOT NULL').bind(space, store).all<{ id: string; data: string }>().catch(() => ({ results: [] as { id: string; data: string }[] }));
  return rows.results.flatMap(r => { try { return [JSON.parse(r.data) as Record<string, unknown>]; } catch { return []; } });
}
async function minialyPut(db: D1Database, space: string, store: string, id: string, data: string | null) {
  await db.batch([
    db.prepare('INSERT INTO sync_meta (space, seq) VALUES (?, 1) ON CONFLICT(space) DO UPDATE SET seq = seq + 1').bind(space),
    db.prepare('INSERT INTO sync_records (space, store, id, data, seq, updated_at) VALUES (?, ?, ?, ?, (SELECT seq FROM sync_meta WHERE space = ?), ?) ON CONFLICT(space, store, id) DO UPDATE SET data = excluded.data, seq = excluded.seq, updated_at = excluded.updated_at')
      .bind(space, store, id, data, space, Date.now()),
  ]);
}

const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const str = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';
const validDate = (v: unknown) => typeof v === 'string' && DATE.test(v) && !Number.isNaN(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
const kstToday = (now = Date.now()) => new Date(now + 9 * 3600000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);

export class ToolError extends Error {}

// ── 도구 목록(이름·설명은 Claude가 읽는다) ──
interface Tool { name: string; title: string; description: string; inputSchema: Record<string, unknown>; app: 'minially' | 'minilog'; write: boolean }
const TOOLS: Tool[] = [
  { name: 'minially_list_schedules', title: '미니어리 일정 보기', app: 'minially', write: false, description: '미니어리 일정을 기간으로 본다(최대 62일). 날짜는 한국 시간 YYYY-MM-DD.', inputSchema: { type: 'object', properties: { from: { type: 'string', description: '시작 날짜 YYYY-MM-DD(없으면 오늘)' }, to: { type: 'string', description: '끝 날짜 YYYY-MM-DD(없으면 시작+13일)' } } } },
  { name: 'minially_list_tasks', title: '미니어리 할 일 보기', app: 'minially', write: false, description: '미니어리 할 일 목록. status로 todo·doing·done을 고를 수 있다(없으면 끝나지 않은 것).', inputSchema: { type: 'object', properties: { status: { type: 'string', enum: ['todo', 'doing', 'done'] } } } },
  { name: 'minilog_list_drafts', title: '미니로그 원고 목록', app: 'minilog', write: false, description: '미니로그 원고 목록(제목·상태·게시 예정일). 본문은 minilog_get_draft로.', inputSchema: { type: 'object', properties: { limit: { type: 'number', description: '1~50, 기본 20' } } } },
  { name: 'minilog_get_draft', title: '미니로그 원고 읽기', app: 'minilog', write: false, description: '미니로그 원고 하나의 제목·본문·해시태그.', inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'minilog_list_deadlines', title: '미니로그 협찬 마감', app: 'minilog', write: false, description: '진행 중인 협찬·체험단의 업체·제목·마감일·상태(금액·연락처는 없음).', inputSchema: { type: 'object', properties: {} } },
  { name: 'minially_add_schedule', title: '미니어리 일정 넣기', app: 'minially', write: true, description: "미니어리에 일정을 하나 넣는다. 넣은 것은 'AI가 한 일'에 남고 사람이 되돌릴 수 있다.", inputSchema: { type: 'object', properties: { title: { type: 'string' }, date: { type: 'string', description: 'YYYY-MM-DD' }, endDate: { type: 'string', description: '기간 일정의 끝나는 날(선택)' }, startTime: { type: 'string', description: 'HH:mm(선택)' }, endTime: { type: 'string', description: 'HH:mm(선택)' }, memo: { type: 'string' } }, required: ['title', 'date'] } },
  { name: 'minially_add_task', title: '미니어리 할 일 넣기', app: 'minially', write: true, description: "미니어리에 할 일을 하나 넣는다. 'AI가 한 일'에 남는다.", inputSchema: { type: 'object', properties: { title: { type: 'string' }, dueDate: { type: 'string', description: 'YYYY-MM-DD(선택)' }, priority: { type: 'string', enum: ['low', 'medium', 'high'] } }, required: ['title'] } },
  { name: 'minilog_rename_draft', title: '미니로그 원고 제목 바꾸기', app: 'minilog', write: true, description: "미니로그 원고 제목만 바꾼다(본문은 안 바꿈). 'AI가 한 일'에 남고 되돌릴 수 있다.", inputSchema: { type: 'object', properties: { id: { type: 'string' }, title: { type: 'string' } }, required: ['id', 'title'] } },
];
export function toolsFor(scopes: AiScopes) {
  return TOOLS.filter(t => scopes[t.app] && (!t.write || scopes.write)).map(({ name, title, description, inputSchema, write }) => ({
    name, title, description, inputSchema, annotations: { readOnlyHint: !write, destructiveHint: false, idempotentHint: !write, openWorldHint: false },
  }));
}

async function logAction(db: D1Database, user: UserName, app: 'minially' | 'minilog', kind: string, summary: string, undo: unknown) {
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO ai_actions (id, user, at, app, kind, summary, undo, undone_at) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)')
    .bind(id, user, Date.now(), app, kind, summary.slice(0, 200), JSON.stringify(undo)).run();
  return id;
}

export async function callTool(db: D1Database, env: HubEnv, link: AiLinkRow, name: string, args: Record<string, unknown>): Promise<unknown> {
  const tool = TOOLS.find(t => t.name === name);
  if (!tool || !link.scopes[tool.app]) throw new ToolError('연결 설정에서 고르지 않은 앱이에요.');
  if (tool.write && !link.scopes.write) throw new ToolError('쓰기 허용이 꺼져 있어요. 미니허브 > AI 연결에서 켤 수 있어요.');
  const user = link.user;
  if (tool.app === 'minially') {
    const space = minialySpace(env, user);
    if (!space) throw new ToolError('미니어리 동기화가 아직 설정되지 않았어요.');
    if (name === 'minially_list_schedules') {
      const from = validDate(args.from) ? args.from as string : kstToday();
      const to = validDate(args.to) ? args.to as string : addDays(from, 13);
      if (to < from || Date.parse(to) - Date.parse(from) > 62 * 86400000) throw new ToolError('기간은 62일까지 볼 수 있어요.');
      const rows = (await minialyRows(db, space, 'schedules')).filter(s => typeof s.date === 'string' && (s.date as string) <= to && ((typeof s.endDate === 'string' ? s.endDate : s.date) as string) >= from);
      return { from, to, schedules: rows.sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.startTime ?? '').localeCompare(String(b.startTime ?? ''))).slice(0, 200)
        .map(s => ({ title: str(s.title, 200), date: s.date, endDate: s.endDate, startTime: s.startTime, endTime: s.endTime, completed: !!s.completed, memo: str(s.memo, 300) || undefined })) };
    }
    if (name === 'minially_list_tasks') {
      const status = ['todo', 'doing', 'done'].includes(args.status as string) ? args.status : null;
      const rows = (await minialyRows(db, space, 'tasks')).filter(t => status ? t.status === status : t.status !== 'done');
      return { tasks: rows.slice(0, 200).map(t => ({ title: str(t.title, 200), status: t.status, priority: t.priority, dueDate: t.dueDate, startDate: t.startDate })) };
    }
    if (name === 'minially_add_schedule') {
      const title = str(args.title, 200);
      if (!title || !validDate(args.date)) throw new ToolError('제목과 날짜(YYYY-MM-DD)가 필요해요.');
      const date = args.date as string;
      const endDate = validDate(args.endDate) && (args.endDate as string) > date ? args.endDate as string : undefined;
      const startTime = typeof args.startTime === 'string' && TIME.test(args.startTime) ? args.startTime : undefined;
      const endTime = startTime && typeof args.endTime === 'string' && TIME.test(args.endTime) && args.endTime > startTime ? args.endTime : undefined;
      const id = crypto.randomUUID();
      const data = { id, title, date, ...(endDate ? { endDate } : {}), ...(startTime ? { startTime } : {}), ...(endTime ? { endTime } : {}), category: 'personal', completed: false, ...(str(args.memo, 1000) ? { memo: str(args.memo, 1000) } : {}) };
      const json = JSON.stringify(data);
      await minialyPut(db, space, 'schedules', id, json);
      const when = endDate ? `${date}~${endDate}` : `${date}${startTime ? ' ' + startTime : ''}`;
      const action = await logAction(db, user, 'minially', 'add_schedule', `일정 넣음 · ${when} ${title}`, { store: 'schedules', id, data: json });
      return { ok: true, id, action, message: `미니어리에 일정을 넣었어요(${when} ${title}).` };
    }
    if (name === 'minially_add_task') {
      const title = str(args.title, 200);
      if (!title) throw new ToolError('할 일 제목이 필요해요.');
      const dueDate = validDate(args.dueDate) ? args.dueDate as string : undefined;
      const priority = ['low', 'medium', 'high'].includes(args.priority as string) ? args.priority as string : 'medium';
      const id = crypto.randomUUID();
      const json = JSON.stringify({ id, title, status: 'todo', priority, ...(dueDate ? { dueDate } : {}) });
      await minialyPut(db, space, 'tasks', id, json);
      const action = await logAction(db, user, 'minially', 'add_task', `할 일 넣음 · ${title}${dueDate ? ` (${dueDate}까지)` : ''}`, { store: 'tasks', id, data: json });
      return { ok: true, id, action, message: `미니어리에 할 일을 넣었어요(${title}).` };
    }
  } else {
    if (name === 'minilog_list_drafts') {
      const limit = Math.min(50, Math.max(1, Math.floor(Number(args.limit) || 20)));
      const rows = await db.prepare('SELECT id, title, status, planned_on, updated_at FROM minilog_drafts WHERE user = ? ORDER BY updated_at DESC LIMIT ?').bind(user, limit).all<{ id: string; title: string; status: string; planned_on: string | null; updated_at: number }>();
      return { drafts: rows.results.map(d => ({ id: d.id, title: d.title || '(제목 없음)', status: d.status, planned_on: d.planned_on, updated: new Date(d.updated_at + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ') })) };
    }
    if (name === 'minilog_get_draft') {
      const d = await db.prepare('SELECT id, title, body, hashtags, status FROM minilog_drafts WHERE user = ? AND id = ?').bind(user, str(args.id, 100)).first<{ id: string; title: string; body: string; hashtags: string; status: string }>();
      if (!d) throw new ToolError('그 원고를 찾지 못했어요.');
      return { id: d.id, title: d.title, status: d.status, body: d.body.slice(0, 20000), hashtags: d.hashtags };
    }
    if (name === 'minilog_list_deadlines') {
      const rows = await db.prepare("SELECT brand, title, deadline, status, kind FROM minilog_campaigns WHERE user = ? AND status NOT IN ('posted', 'paid', 'cancelled') ORDER BY deadline IS NULL, deadline LIMIT 100").bind(user).all<{ brand: string; title: string; deadline: string | null; status: string; kind: string }>();
      return { today: kstToday(), campaigns: rows.results };
    }
    if (name === 'minilog_rename_draft') {
      const id = str(args.id, 100), title = str(args.title, 200);
      if (!title) throw new ToolError('새 제목이 필요해요.');
      const d = await db.prepare('SELECT title FROM minilog_drafts WHERE user = ? AND id = ?').bind(user, id).first<{ title: string }>();
      if (!d) throw new ToolError('그 원고를 찾지 못했어요.');
      await db.prepare('UPDATE minilog_drafts SET title = ?, updated_at = ? WHERE user = ? AND id = ?').bind(title, Date.now(), user, id).run();
      const action = await logAction(db, user, 'minilog', 'rename_draft', `원고 제목 바꿈 · '${d.title || '제목 없음'}' → '${title}'`, { id, before: d.title, after: title });
      return { ok: true, action, message: `원고 제목을 '${title}'(으)로 바꿨어요.` };
    }
  }
  throw new ToolError('모르는 도구예요.');
}

// ── 'AI가 한 일' 목록·되돌리기(사람이 미니허브에서) ──
export async function listActions(db: D1Database, user: UserName): Promise<AiAction[]> {
  const rows = await db.prepare('SELECT id, at, app, kind, summary, undone_at FROM ai_actions WHERE user = ? ORDER BY at DESC LIMIT 50').bind(user).all<{ id: string; at: number; app: 'minially' | 'minilog'; kind: string; summary: string; undone_at: number | null }>();
  return rows.results.map(r => ({ ...r, undoable: r.undone_at === null }));
}

export async function undoAction(db: D1Database, env: HubEnv, user: UserName, id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const row = await db.prepare('SELECT app, kind, undo, undone_at FROM ai_actions WHERE user = ? AND id = ?').bind(user, id).first<{ app: string; kind: string; undo: string; undone_at: number | null }>();
  if (!row) return { ok: false, error: '그 기록을 찾지 못했어요.' };
  if (row.undone_at) return { ok: false, error: '이미 되돌렸어요.' };
  let undo: Record<string, unknown>;
  try { undo = JSON.parse(row.undo); } catch { return { ok: false, error: '되돌릴 정보가 없어요.' }; }
  if (row.app === 'minially') {
    const space = minialySpace(env, user);
    if (!space || (undo.store !== 'schedules' && undo.store !== 'tasks') || typeof undo.id !== 'string') return { ok: false, error: '되돌릴 정보가 없어요.' };
    const cur = await db.prepare('SELECT data FROM sync_records WHERE space = ? AND store = ? AND id = ?').bind(space, undo.store, undo.id).first<{ data: string | null }>();
    if (cur?.data && cur.data !== undo.data) return { ok: false, error: '그 뒤에 사람이 고쳐서 되돌리지 않았어요. 미니어리에서 직접 확인해 주세요.' };
    if (cur?.data) await minialyPut(db, space, undo.store, undo.id, null);
  } else if (row.kind === 'rename_draft') {
    const d = await db.prepare('SELECT title FROM minilog_drafts WHERE user = ? AND id = ?').bind(user, String(undo.id)).first<{ title: string }>();
    if (d && d.title !== undo.after) return { ok: false, error: '그 뒤에 제목이 또 바뀌어서 되돌리지 않았어요.' };
    if (d) await db.prepare('UPDATE minilog_drafts SET title = ?, updated_at = ? WHERE user = ? AND id = ?').bind(String(undo.before ?? ''), Date.now(), user, String(undo.id)).run();
  } else return { ok: false, error: '되돌릴 수 없는 기록이에요.' };
  await db.prepare('UPDATE ai_actions SET undone_at = ? WHERE user = ? AND id = ?').bind(Date.now(), user, id).run();
  return { ok: true };
}
