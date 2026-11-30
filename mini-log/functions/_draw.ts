// AI로 다시 그리기 설정(소유자 결정 2026-11-30, 시안 2A+2B): 화풍·분위기·시간을 버튼으로 고르고, '내 그림 설정'으로 저장(글 종류별 기본).
// 값은 정해 둔 목록 안에서만 받는다(AI 지시에 사용자 글을 섞지 않음).
import type { D1Database } from '../../shared/server/d1';
import type { UserName } from '../../shared/server/auth';

export const DRAW = {
  style: { illust: '부드러운 색의 블로그용 일러스트', watercolor: '맑은 수채화', photo: '자연스러운 사진처럼 보이지만 새로 그린 장면', pencil: '색연필 그림' },
  mood: { warm: '따뜻한 색감', clean: '밝고 깔끔한 느낌', vintage: '빈티지한 필름 느낌' },
  time: { morning: '아침 햇살', day: '한낮', sunset: '노을 지는 저녁', night: '밤 조명' },
} as const;
export type DrawPick = { style: keyof typeof DRAW.style; mood?: keyof typeof DRAW.mood; time?: keyof typeof DRAW.time };
export interface DrawPreset extends DrawPick { name: string; post_type?: string }
export const DRAW_LIMITS = { presets: 12, name: 20 };

export function readPick(v: unknown): DrawPick {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const pick = <T extends Record<string, string>>(table: T, x: unknown) => (typeof x === 'string' && x in table ? x as keyof T : undefined);
  return { style: pick(DRAW.style, o.style) ?? 'illust', mood: pick(DRAW.mood, o.mood), time: pick(DRAW.time, o.time) };
}
export const pickText = (p: DrawPick) => [DRAW.style[p.style], p.mood && DRAW.mood[p.mood], p.time && DRAW.time[p.time]].filter(Boolean).join(', ');

export function readPresets(v: unknown): DrawPreset[] | null {
  if (!Array.isArray(v) || v.length > DRAW_LIMITS.presets) return null;
  const out: DrawPreset[] = [];
  for (const x of v) {
    if (!x || typeof x !== 'object') return null;
    const o = x as Record<string, unknown>;
    const name = typeof o.name === 'string' ? o.name.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, DRAW_LIMITS.name) : '';
    if (!name) return null;
    for (const k of ['style', 'mood', 'time'] as const) if (o[k] != null && !(typeof o[k] === 'string' && (o[k] as string) in DRAW[k])) return null; // 모르는 값은 거절
    const post_type = typeof o.post_type === 'string' && /^[a-z0-9_-]{1,40}$/.test(o.post_type) ? o.post_type : undefined;
    out.push({ name, ...readPick(o), ...(post_type ? { post_type } : {}) });
  }
  return out;
}

export async function getPresets(db: D1Database, user: UserName): Promise<DrawPreset[]> {
  const row = await db.prepare('SELECT draw_presets FROM minilog_prefs WHERE user = ?').bind(user).first<{ draw_presets: string | null }>();
  try { return readPresets(JSON.parse(row?.draw_presets ?? '[]')) ?? []; } catch { return []; }
}
export async function savePresets(db: D1Database, user: UserName, presets: DrawPreset[]) {
  await db.prepare("INSERT INTO minilog_prefs (user, structure, draw_presets, updated_at) VALUES (?, 'basic', ?, ?) ON CONFLICT(user) DO UPDATE SET draw_presets = excluded.draw_presets, updated_at = excluded.updated_at")
    .bind(user, JSON.stringify(presets), Date.now()).run();
}
