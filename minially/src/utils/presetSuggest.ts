import { Preset, Schedule, TitleBlock } from '../types';

// 프리셋 추천(2026-12-04 소유자 "프리셋 추천 고도화 — 점수 S1, ①자동완성 ②자주 적은 말 ④리듬, 기기에서 계산, 기존 화면을 해치지 않게").
// 모두 이 기기에 내려온 일정(계정 동기화된 일정)만 보고 계산한다(AI·서버 없음). 추천은 눌러야만 들어간다.
// 점수 S1: 일정 한 번의 점수에 날짜 무게를 곱한다. 무게 = 0.5^(지난 날/30), 아무리 오래돼도 0.05는 남긴다(예전 습관도 조금).

export interface PresetSuggestion { now: Preset[]; nowLabel: string; next: Preset[]; nextOf?: string }

const DAY = 86400000;
export const HALF_LIFE_DAYS = 30;
const MIN_WEIGHT = 0.05;
/** 추천에 올리는 문턱: 최근(약 2주 안) 같은 요일·비슷한 시간 한 번, 또는 요일·시간 중 하나만 맞은 일정 두 번쯤 */
const NOW_MIN = 3.5;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const toMinutes = (t?: string) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const dayOf = (d: string) => { const t = Date.parse(d + 'T00:00:00'); return Number.isFinite(t) ? t : null; };
const ymd = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const addDays = (t: number, n: number) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };

/** S1 날짜 무게: 오늘(또는 앞날) 1, 30일 전 0.5, 60일 전 0.25 … 바닥 0.05 */
export function recencyWeight(daysAgo: number) {
  if (!(daysAgo > 0)) return 1;
  return Math.max(MIN_WEIGHT, Math.pow(0.5, daysAgo / HALF_LIFE_DAYS));
}
const daysBetween = (from: number, to: number) => Math.round((to - from) / DAY);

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
/** 반복 일정이 화면에서 여러 칸으로 펼쳐져 와도 한 번만 센다 */
function unique(schedules: Schedule[]) {
  const seen = new Set<string>(), out: Schedule[] = [];
  for (const s of schedules) { const key = s.recurrenceRuleId || s.spanOf || s.id; if (seen.has(key)) continue; seen.add(key); out.push(s); }
  return out;
}
/** 시간이 가까울수록 더: ±30분 3점, ±90분 1.5점, 둘 다 하루 종일 1점 */
function timeScore(a: number | null, b: number | null) {
  if (a === null || b === null) return a === null && b === null ? 1 : 0;
  const d = Math.abs(a - b);
  return d <= 30 ? 3 : d <= 90 ? 1.5 : 0;
}

export function suggestPresets(presets: Preset[], schedules: Schedule[], at: { date: string; time?: string; picked?: TitleBlock[] }, limit = 3): PresetSuggestion {
  const titles = new Map(presets.filter(p => (p.type || 'title') === 'title').map(p => [p.id, p]));
  const pickedIds = (at.picked || []).map(b => b.presetId).filter((id): id is string => !!id && titles.has(id));
  const picked = new Set(pickedIds);
  const base = dayOf(at.date), weekday = base === null ? -1 : new Date(base).getDay(), minute = toMinutes(at.time);
  const last = pickedIds[pickedIds.length - 1];
  const nowScore = new Map<string, number>(), follow = new Map<string, number>();
  for (const s of unique(schedules)) {
    const ids = usedIds(s).filter(id => titles.has(id));
    if (!ids.length) continue;
    const t = dayOf(s.date);
    const w = t === null || base === null ? MIN_WEIGHT : recencyWeight(daysBetween(t, base));
    let score = 0;
    if (t !== null && new Date(t).getDay() === weekday) score += 2;
    score += timeScore(minute, toMinutes(s.startTime));
    if (score) for (const id of new Set(ids)) nowScore.set(id, (nowScore.get(id) ?? 0) + score * w);
    // 이어 붙일 단어: 지금 고른 단어들과 한 제목에 같이 쓴 단어(고른 단어 하나마다 +1, 날짜 무게)
    const hits = ids.filter(id => picked.has(id)).length;
    if (hits) for (const id of new Set(ids)) if (!picked.has(id)) follow.set(id, (follow.get(id) ?? 0) + hits * w);
  }
  const rank = (m: Map<string, number>, min: number) => [...m]
    .filter(([id, v]) => v >= min && !picked.has(id))
    .sort((a, b) => b[1] - a[1] || (titles.get(b[0])!.lastUsedAt ?? 0) - (titles.get(a[0])!.lastUsedAt ?? 0))
    .slice(0, limit).map(([id]) => titles.get(id)!);
  const next = picked.size ? rank(follow, 0.5) : [];
  const now = rank(nowScore, NOW_MIN).filter(p => !next.some(n => n.id === p.id));
  const band = timeBand(at.time);
  return { now, nowLabel: `${weekday >= 0 ? WEEKDAYS[weekday] + '요일' : ''}${band ? ' ' + band : ''}에 자주 쓴 단어`.trim(), next, nextOf: last ? titles.get(last)?.text : undefined };
}

// ---------- ① 자동완성 ----------

/** 같은 말로 묶기: 앞뒤 빈칸·겹친 빈칸, 끝의 숫자('회의 2')는 뺀다 */
export const normalizeTitle = (text: string) => text.replace(/\s+/g, ' ').trim().replace(/\s+\d{1,3}$/, '');

/** 직접 친(프리셋이 아닌) 말: 프리셋 없이 쓴 제목은 제목 전체, 프리셋과 섞어 쓴 제목은 프리셋이 아닌 블록 */
function typedParts(s: Schedule, presetIds: Set<string>): string[] {
  const blocks = s.titleBlocks || [];
  const ids = usedIds(s).filter(id => presetIds.has(id));
  if (!ids.length) return s.title?.trim() ? [normalizeTitle(s.title)] : [];
  return blocks.filter(b => !b.presetId && b.text.trim()).map(b => normalizeTitle(b.text));
}

export type Completion = { kind: 'preset'; preset: Preset; text: string; hint: string } | { kind: 'typed'; text: string; hint: string };

/** 제목 칸에 친 글자로 맞는 프리셋·전에 직접 적은 제목을 점수 순으로(앞이 맞으면 +4, 중간이면 +2, 쓴 횟수는 날짜 무게로) */
export function titleCompletions(query: string, presets: Preset[], schedules: Schedule[], at: { date: string }, limit = 4): Completion[] {
  const q = normalizeTitle(query).toLocaleLowerCase();
  if (!q) return [];
  const base = dayOf(at.date) ?? Date.now();
  const titlePresets = presets.filter(p => (p.type || 'title') === 'title' && p.text.trim());
  const presetIds = new Set(titlePresets.map(p => p.id));
  const used = new Map<string, number>(), typed = new Map<string, { text: string; score: number; count: number }>();
  for (const s of unique(schedules)) {
    const t = dayOf(s.date); const w = t === null ? MIN_WEIGHT : recencyWeight(daysBetween(t, base));
    for (const id of new Set(usedIds(s))) if (presetIds.has(id)) used.set(id, (used.get(id) ?? 0) + w);
    const whole = normalizeTitle(s.title || '');
    if (whole && !usedIds(s).some(id => presetIds.has(id))) {
      const k = whole.toLocaleLowerCase(); const cur = typed.get(k) ?? { text: whole, score: 0, count: 0 };
      cur.score += w; cur.count += 1; typed.set(k, cur);
    }
  }
  const match = (text: string) => { const l = text.toLocaleLowerCase(); return l.startsWith(q) ? 4 : l.includes(q) ? 2 : 0; };
  const out: { c: Completion; score: number }[] = [];
  const presetTexts = new Set<string>();
  for (const p of titlePresets) {
    const m = match(p.text); presetTexts.add(normalizeTitle(p.text).toLocaleLowerCase());
    if (!m) continue;
    out.push({ c: { kind: 'preset', preset: p, text: p.text, hint: p.isFavorite ? '프리셋 · 즐겨찾기' : '프리셋' }, score: m + (used.get(p.id) ?? 0) + (p.isFavorite ? 0.5 : 0) });
  }
  for (const [k, v] of typed) {
    if (presetTexts.has(k)) continue;
    const m = match(v.text);
    if (!m) continue;
    out.push({ c: { kind: 'typed', text: v.text, hint: `직접 적은 말 · ${v.count}번` }, score: m + v.score });
  }
  return out.filter(o => o.c.text.toLocaleLowerCase() !== q).sort((a, b) => b.score - a.score || a.c.text.length - b.c.text.length).slice(0, limit).map(o => o.c);
}

export interface UsualFill { startTime?: string; endTime?: string; category: string; allDay: boolean; count: number; of: number }

/** 이 제목으로 만든 일정의 흔한 시간·길이·카테고리(최근 날짜일수록 무게 큼). 2번 넘게 같은 모양일 때만 */
export function usualFill(title: string, schedules: Schedule[], at: { date: string }): UsualFill | null {
  const key = normalizeTitle(title).toLocaleLowerCase();
  if (!key) return null;
  const base = dayOf(at.date) ?? Date.now();
  const same = unique(schedules).filter(s => normalizeTitle(s.title || '').toLocaleLowerCase() === key);
  if (same.length < 2) return null;
  const votes = new Map<string, { w: number; n: number; s: Schedule }>();
  for (const s of same) {
    const t = dayOf(s.date); const w = t === null ? MIN_WEIGHT : recencyWeight(daysBetween(t, base));
    const k = `${s.startTime || ''}|${s.endTime || ''}|${s.category || ''}`;
    const cur = votes.get(k) ?? { w: 0, n: 0, s }; cur.w += w; cur.n += 1; votes.set(k, cur);
  }
  const best = [...votes.values()].sort((a, b) => b.w - a.w)[0];
  if (!best || best.n < 2) return null;
  return { startTime: best.s.startTime || undefined, endTime: best.s.endTime || undefined, category: best.s.category || '', allDay: !best.s.startTime, count: best.n, of: same.length };
}

// ---------- ② 자주 적은 말 ----------

export interface FrequentWord { text: string; count: number; last: string }

/** 프리셋 없이 직접 친 말 중 자주 쓴 것: 최근 30일 3번 넘게, 또는 전체 5번 넘게. 이미 프리셋이거나 그만 묻기 한 말은 뺀다 */
export function frequentTyped(presets: Preset[], schedules: Schedule[], today: string, dismissed: string[] = [], limit = 8): FrequentWord[] {
  const titlePresets = presets.filter(p => (p.type || 'title') === 'title');
  const presetIds = new Set(titlePresets.map(p => p.id));
  const skip = new Set([...titlePresets.map(p => normalizeTitle(p.text).toLocaleLowerCase()), ...dismissed.map(d => normalizeTitle(d).toLocaleLowerCase())]);
  const base = dayOf(today) ?? Date.now();
  const words = new Map<string, { text: string; count: number; recent: number; last: string }>();
  for (const s of unique(schedules)) {
    const t = dayOf(s.date);
    for (const text of new Set(typedParts(s, presetIds))) {
      const k = text.toLocaleLowerCase();
      if (!text || text.length > 40 || skip.has(k)) continue;
      const cur = words.get(k) ?? { text, count: 0, recent: 0, last: '' };
      cur.count += 1;
      if (t !== null && daysBetween(t, base) <= 30) cur.recent += 1;
      if (s.date > cur.last) cur.last = s.date;
      words.set(k, cur);
    }
  }
  return [...words.values()].filter(w => w.recent >= 3 || w.count >= 5)
    .sort((a, b) => b.recent - a.recent || b.count - a.count || b.last.localeCompare(a.last))
    .slice(0, limit).map(({ text, count, last }) => ({ text, count, last }));
}

// ---------- ④ 리듬 찾기 ----------

export interface Rhythm { title: string; blocks: TitleBlock[]; startTime?: string; endTime?: string; category: string; label: string; evidence: string }

const NTH = ['첫째', '둘째', '셋째', '넷째', '다섯째'];
const monthsBack = (t: number, n: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth() - n, 1).getTime(); };

/** 그날 넣을 만한 되풀이 일정 하나(반복 설정 없이 되풀이한 것). 매주 > 격주 > 매달 같은 날 > 매달 몇째 주 요일 순 */
export function findRhythm(schedules: Schedule[], date: string): Rhythm | null {
  const base = dayOf(date);
  if (base === null) return null;
  const ruled = new Set(schedules.filter(s => s.recurrenceRuleId).map(s => normalizeTitle(s.title || '').toLocaleLowerCase()));
  const groups = new Map<string, Schedule[]>();
  for (const s of unique(schedules)) {
    if (s.recurrenceRuleId || s.isRecurringInstance || s.endDate) continue;
    const k = normalizeTitle(s.title || '').toLocaleLowerCase();
    if (!k || ruled.has(k)) continue;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(s);
  }
  const weekday = new Date(base).getDay(), dom = new Date(base).getDate(), nth = Math.floor((dom - 1) / 7);
  const found: { r: Rhythm; rank: number; lastAt: string }[] = [];
  for (const list of groups.values()) {
    const dates = new Set(list.map(s => s.date));
    if (dates.has(date)) continue; // 그날 이미 넣음
    const hit = (t: number) => dates.has(ymd(t));
    const weekHits = [7, 14, 21, 28].filter(n => hit(addDays(base, -n))).length;
    const biHits = [14, 28, 42, 56].filter(n => hit(addDays(base, -n))).length;
    const monthDay = [1, 2, 3].every(n => { const m = new Date(monthsBack(base, n)); return [-1, 0, 1].some(o => hit(new Date(m.getFullYear(), m.getMonth(), dom + o).getTime())); });
    const monthNth = [1, 2, 3].every(n => { const m = new Date(monthsBack(base, n)); const first = new Date(m.getFullYear(), m.getMonth(), 1); const day = 1 + ((weekday - first.getDay() + 7) % 7) + nth * 7; const t = new Date(m.getFullYear(), m.getMonth(), day); return t.getMonth() === m.getMonth() && hit(t.getTime()); });
    let rank = 0, label = '', evidence = '';
    if (weekHits >= 3) { rank = 4; label = `매주 ${WEEKDAYS[weekday]}`; evidence = `최근 4주 중 ${weekHits}번`; }
    else if (biHits >= 3 && !hit(addDays(base, -7))) { rank = 3; label = `격주 ${WEEKDAYS[weekday]}`; evidence = `최근 8주 중 ${biHits}번`; }
    else if (monthDay) { rank = 2; label = `매달 ${dom}일`; evidence = '3달 연속'; }
    else if (monthNth) { rank = 1; label = `매달 ${NTH[nth]} 주 ${WEEKDAYS[weekday]}`; evidence = '3달 연속'; }
    if (!rank) continue;
    // 시간·카테고리는 지난 일정에서 가장 최근 모양
    const recent = [...list].filter(s => s.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!recent) continue;
    const blocks = Array.isArray(recent.titleBlocks) && recent.titleBlocks.map(b => b.text).join(' ') === recent.title ? recent.titleBlocks : [{ id: 'r', text: recent.title }];
    found.push({ rank, lastAt: recent.date, r: { title: recent.title, blocks: blocks.map(b => ({ ...b, id: crypto.randomUUID() })), startTime: recent.startTime || undefined, endTime: recent.endTime || undefined, category: recent.category || '', label: `${label}${recent.startTime ? ' ' + recent.startTime : ''}`, evidence } });
  }
  found.sort((a, b) => b.rank - a.rank || b.lastAt.localeCompare(a.lastAt));
  return found[0]?.r ?? null;
}
