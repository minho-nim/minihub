import type { D1Database } from './d1';
import type { UserName } from './auth';

// 출시 준비 O1·O2(소유자 결정 2026-12-01): 화면 오류 기록과 문의·의견을 한 표(app_reports)에 남긴다.
// 개인 글·키는 남기지 않는다: 글은 500자까지 자르고 키처럼 보이는 글자는 가린다. 읽기는 본인 것만(user = ?).
export type ReportKind = 'error' | 'feedback';
export const REPORT_APPS = ['minilog', 'hub', 'minially'] as const;
export type ReportApp = (typeof REPORT_APPS)[number];
export const REPORT_LIMITS = { text: 500, where: 120, version: 40, perDay: 60, list: 50 };
export interface ReportRow { id: string; app: ReportApp; kind: ReportKind; at: number; text: string; where: string; version: string }

/** 키·토큰처럼 보이는 긴 글자(AIza…, 32자 넘는 영문·숫자 덩어리)는 가린다 */
export function maskSecrets(s: string) {
  return s.replace(/AIza[0-9A-Za-z_-]{10,}/g, 'AIza…').replace(/[A-Za-z0-9_+/=-]{32,}/g, '…');
}
const clean = (v: unknown, max: number) => (typeof v === 'string' ? maskSecrets(v.replace(/[\u0000-\u0008\u000b-\u001f]/g, ' ')).trim().slice(0, max) : '');

export function readReport(body: unknown): { kind: ReportKind; text: string; where: string; version: string } | null {
  const o = (body ?? {}) as Record<string, unknown>;
  const kind = o.kind === 'feedback' ? 'feedback' : o.kind === 'error' ? 'error' : null;
  const text = clean(o.text, REPORT_LIMITS.text);
  if (!kind || !text) return null;
  return { kind, text, where: clean(o.where, REPORT_LIMITS.where), version: clean(o.version, REPORT_LIMITS.version) };
}

/** 하루 너무 많이 들어오면 받지 않는다(오류가 반복되며 표를 채우지 않게). 같은 오류는 10분 안에 한 번만 */
export async function addReport(db: D1Database, user: UserName, app: ReportApp, r: { kind: ReportKind; text: string; where: string; version: string }, now = Date.now()) {
  const day = await db.prepare('SELECT COUNT(*) AS n FROM app_reports WHERE user = ? AND kind = ? AND at >= ?').bind(user, r.kind, now - 86400000).first<{ n: number }>();
  if ((day?.n ?? 0) >= REPORT_LIMITS.perDay) return { saved: false, reason: 'limit' as const };
  if (r.kind === 'error') {
    const dup = await db.prepare('SELECT id FROM app_reports WHERE user = ? AND app = ? AND kind = ? AND text = ? AND at >= ? LIMIT 1').bind(user, app, 'error', r.text, now - 600000).first<{ id: string }>();
    if (dup) return { saved: false, reason: 'dup' as const };
  }
  const id = crypto.randomUUID();
  await db.prepare('INSERT INTO app_reports (id, user, app, kind, at, text, place, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, user, app, r.kind, now, r.text, r.where, r.version).run();
  return { saved: true, id };
}

export async function listReports(db: D1Database, user: UserName, kind?: ReportKind): Promise<ReportRow[]> {
  const q = kind
    ? db.prepare('SELECT id, app, kind, at, text, place, version FROM app_reports WHERE user = ? AND kind = ? ORDER BY at DESC LIMIT ?').bind(user, kind, REPORT_LIMITS.list)
    : db.prepare('SELECT id, app, kind, at, text, place, version FROM app_reports WHERE user = ? ORDER BY at DESC LIMIT ?').bind(user, REPORT_LIMITS.list);
  return (await q.all<{ id: string; app: ReportApp; kind: ReportKind; at: number; text: string; place: string; version: string }>()).results.map(r => ({ id: r.id, app: r.app, kind: r.kind, at: r.at, text: r.text, where: r.place, version: r.version }));
}
