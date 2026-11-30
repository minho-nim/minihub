import type { Schedule } from '../types';

// 기간 일정(소유자 결정 2026-11-30, 시안 5A): 일정 하나에 끝나는 날(endDate)을 두고, 화면에서만 날마다 한 칸씩 펼친다.
// 펼친 칸은 '같은 일정이 며칠 이어지면 한 줄로' 그리는 기존 막대(scheduleSpans)로 달력에 띠처럼 보인다.
// 저장은 일정 하나뿐이고, 펼친 칸을 고치거나 옮기면 원래 일정(spanOf)을 바꾼다. 알림은 첫날만.
export const MAX_PERIOD_DAYS = 92;
const SPAN = /_span_(\d{4}-\d{2}-\d{2})$/;

const toUtc = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
export const addDaysStr = (d: string, n: number) => new Date(toUtc(d) + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / 86400000);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** 끝나는 날이 올바른 기간 일정이면 날 수(2 이상), 아니면 1 */
export function periodDays(s: Pick<Schedule, 'date' | 'endDate'>): number {
  if (!isDay(s.endDate) || !isDay(s.date) || s.endDate <= s.date) return 1;
  return Math.min(daysBetween(s.date, s.endDate) + 1, MAX_PERIOD_DAYS);
}

/** 화면용: 기간 일정을 날마다 펼친다. 첫날은 원래 일정 그대로, 둘째 날부터 id `${id}_span_날짜`, spanOf에 원래 id */
export function expandPeriods(list: Schedule[]): Schedule[] {
  const out: Schedule[] = [];
  for (const s of list) {
    out.push(s);
    const n = periodDays(s);
    for (let i = 1; i < n; i++) {
      const day = addDaysStr(s.date, i);
      out.push({ ...s, id: `${s.id}_span_${day}`, date: day, spanOf: s.id });
    }
  }
  return out;
}

/** 펼친 칸 id → 원래 일정 id */
export const unspanId = (id: string) => id.replace(SPAN, '');
export const isSpanCopy = (id: string) => SPAN.test(id);

/** 기간 일정을 옮길 때: 시작일을 옮긴 만큼 끝나는 날도 같이 옮긴다 */
export function shiftPeriod(s: Schedule, newDate: string): Schedule {
  if (periodDays(s) < 2) return { ...s, date: newDate };
  return { ...s, date: newDate, endDate: addDaysStr(s.endDate!, daysBetween(s.date, newDate)) };
}

/** 기간 일정 날짜 표시: '12월 3일 ~ 12월 6일 (4일)' */
export function periodLabel(s: Pick<Schedule, 'date' | 'endDate'>) {
  const n = periodDays(s);
  if (n < 2) return '';
  const md = (d: string) => `${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일`;
  return `${md(s.date)} ~ ${md(s.endDate!)} (${n}일)`;
}

export interface WeekBand { schedule: Schedule; start: number; end: number; lane: number; days: number; cutLeft: boolean; cutRight: boolean }
/** 주간 화면 맨 위 줄(시안 4A): 이 주(7일)에 걸친 기간 일정을 띠로. 겹치면 아래 줄로. 펼친 칸(spanOf)은 원래 일정 하나로 센다 */
export function weekBands(list: Schedule[], weekDays: string[]): WeekBand[] {
  const first = weekDays[0], last = weekDays[weekDays.length - 1];
  const bases = new Map<string, Schedule>();
  for (const s of list) { const base = s.spanOf ? null : s; if (base && periodDays(base) > 1) bases.set(base.id, base); }
  const items = [...bases.values()].map(s => ({ s, endDay: addDaysStr(s.date, periodDays(s) - 1) }))
    .filter(x => x.s.date <= last && x.endDay >= first)
    .sort((a, b) => a.s.date.localeCompare(b.s.date) || b.endDay.localeCompare(a.endDay));
  const lanes: number[] = []; // 줄마다 마지막으로 찬 칸
  return items.map(({ s, endDay }) => {
    const start = Math.max(0, daysBetween(first, s.date)), end = Math.min(weekDays.length - 1, daysBetween(first, endDay));
    let lane = lanes.findIndex(e => e < start);
    if (lane < 0) { lane = lanes.length; lanes.push(end); } else lanes[lane] = end;
    return { schedule: s, start, end, lane, days: periodDays(s), cutLeft: s.date < first, cutRight: endDay > last };
  });
}
/** 기간 일정(원래 일정·펼친 칸)인지 */
export const isPeriodItem = (s: Schedule) => !!s.spanOf || periodDays(s) > 1;
