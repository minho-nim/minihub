import { Preset, Schedule, TitleBlock } from '../types';

// 프리셋 추천(시안 A, 2026-12-04 소유자 "프리셋 추천은 하고"): 지금까지 넣은 일정만 보고 이 기기 안에서 고른다(AI·서버 없음).
// ① 지금 쓸 단어: 같은 요일·비슷한 시간에 자주 쓴 단어 ② 이어 붙일 단어: 방금 고른 단어 다음에 자주 붙인 단어.
// 오래(2주 넘게) 안 쓴 단어는 점수를 줄여 뒤로 보낸다.

export interface PresetSuggestion { now: Preset[]; nowLabel: string; next: Preset[]; nextOf?: string }

const DAY = 86400000;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const toMinutes = (t?: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const dayOf = (d: string) => { const t = Date.parse(d + 'T00:00:00'); return Number.isFinite(t) ? t : null; };
export const timeBand = (t?: string) => {
  const m = toMinutes(t);
  if (m === null) return '';
  const h = m / 60;
  return h < 5 ? '밤' : h < 11 ? '아침' : h < 14 ? '점심' : h < 18 ? '오후' : h < 22 ? '저녁' : '밤';
};
/** 일정 제목에 쓴 프리셋 id(순서대로). 예전 일정은 presetId 하나만 있을 수 있다 */
const usedIds = (s: Schedule): string[] => {
  const ids = (s.titleBlocks || []).map(b => b.presetId).filter((id): id is string => !!id);
  return ids.length ? ids : s.presetId ? [s.presetId] : [];
};

export function suggestPresets(presets: Preset[], schedules: Schedule[], at: { date: string; time?: string; picked?: TitleBlock[] }, limit = 3): PresetSuggestion {
  const titles = new Map(presets.filter(p => (p.type || 'title') === 'title').map(p => [p.id, p]));
  const picked = new Set((at.picked || []).map(b => b.presetId).filter(Boolean));
  const base = dayOf(at.date), weekday = base === null ? -1 : new Date(base).getDay(), minute = toMinutes(at.time);
  const last = [...(at.picked || [])].reverse().find(b => b.presetId && titles.has(b.presetId))?.presetId;
  const nowScore = new Map<string, number>(), lastUsed = new Map<string, number>(), follow = new Map<string, number>();
  const seen = new Set<string>();
  for (const s of schedules) {
    // 반복 일정이 화면에서 여러 칸으로 펼쳐져 와도 한 번만 센다
    const key = s.recurrenceRuleId || s.spanOf || s.id;
    if (seen.has(key)) continue;
    seen.add(key);
    const ids = usedIds(s).filter(id => titles.has(id));
    if (!ids.length) continue;
    const t = dayOf(s.date);
    if (t !== null) for (const id of ids) lastUsed.set(id, Math.max(lastUsed.get(id) ?? 0, t));
    let w = 0;
    if (t !== null && new Date(t).getDay() === weekday) w += 2;
    const sm = toMinutes(s.startTime);
    if (minute !== null && sm !== null && Math.abs(sm - minute) <= 90) w += 2;
    else if (minute === null && sm === null) w += 1; // 둘 다 하루 종일
    if (w) for (const id of new Set(ids)) nowScore.set(id, (nowScore.get(id) ?? 0) + w);
    if (last) ids.forEach((id, i) => { if (id === last && ids[i + 1] && ids[i + 1] !== last) follow.set(ids[i + 1], (follow.get(ids[i + 1]) ?? 0) + 1); });
  }
  const stale = (id: string) => base !== null && base - (lastUsed.get(id) ?? 0) > 14 * DAY ? 0.5 : 1;
  const rank = (m: Map<string, number>, min: number) => [...m]
    .filter(([id, v]) => v >= min && !picked.has(id))
    .map(([id, v]) => [id, v * stale(id)] as const)
    .sort((a, b) => b[1] - a[1] || (titles.get(b[0])!.lastUsedAt ?? 0) - (titles.get(a[0])!.lastUsedAt ?? 0))
    .slice(0, limit).map(([id]) => titles.get(id)!);
  const next = last ? rank(follow, 1) : [];
  // 우연히 한 번 겹친 것은 빼려고, 요일·시간이 둘 다 맞은 일정 한 번(4점) 또는 하나만 맞은 일정 두 번은 있어야 추천한다
  const now = rank(nowScore, 4).filter(p => !next.some(n => n.id === p.id));
  const band = timeBand(at.time);
  return { now, nowLabel: `${weekday >= 0 ? WEEKDAYS[weekday] + '요일' : ''}${band ? ' ' + band : ''}에 자주 쓴 단어`.trim(), next, nextOf: last ? titles.get(last)?.text : undefined };
}
