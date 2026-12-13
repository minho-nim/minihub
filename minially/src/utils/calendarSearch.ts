import type { Schedule, RecurrenceRule, RecurrenceException, CategoryItem } from '../types';
import { expandRecurringSchedules } from './recurrenceEngine';
import { addDaysStr, daysBetween, periodDays } from './periodSchedules';
export function calendarSearch(schedules: Schedule[], rules: RecurrenceRule[], exceptions: RecurrenceException[], categories: CategoryItem[], query: string, from: string, to: string, today: string) {
  const q = query.trim().toLocaleLowerCase();
  if ((!q && !from && !to) || (from && to && from > to)) return [];
  const year = +today.slice(0, 4), start = from || (to ? addDaysStr(to, -366) : `${year-1}-01-01`), end = to || (from ? addDaysStr(from, 366) : `${year+1}-12-31`);
  const names = new Map(categories.map(c => [c.id, c.name.toLocaleLowerCase()]));
  const match = (s: Partial<Schedule>) => !q || [s.title, s.memo, s.category ? names.get(s.category) : ''].some(value => value?.toLocaleLowerCase().includes(q));
  const extra = new Set(exceptions.filter(ex => ex.modifiedSchedule && match(ex.modifiedSchedule)).map(ex => ex.ruleId));
  const ruleIds = new Map(rules.map(rule => [rule.scheduleId, rule.id]));
  const bases = schedules.filter(s => match(s) || extra.has(s.recurrenceRuleId || ruleIds.get(s.id) || ''));
  // 이동한 회차는 원래 날짜가 검색 기간 밖이어도 포함한다.
  const durations = new Map<string, number>();
  for (const schedule of bases) {
    const ruleId = schedule.recurrenceRuleId || ruleIds.get(schedule.id);
    if (ruleId) durations.set(ruleId, Math.max(durations.get(ruleId) || 1, periodDays(schedule)));
  }
  const moved = exceptions.filter(ex => {
    const modified = ex.modifiedSchedule, duration = durations.get(ex.ruleId);
    if (ex.action === 'cancelled' || !modified?.date || !duration) return false;
    const lastDate = modified.endDate || addDaysStr(modified.date, duration - 1);
    return (!to || modified.date <= to) && (!from || lastDate >= from);
  });
  const sourceStart = moved.reduce((min, ex) => ex.originalDate < min ? ex.originalDate : min, start);
  const sourceEnd = moved.reduce((max, ex) => ex.originalDate > max ? ex.originalDate : max, end);
  // 기간 일정의 첫날이 검색 시작 전이어도 겹친 회차를 찾는다.
  const padding = bases.reduce((max, schedule) => Math.max(max, periodDays(schedule)-1), 0);
  return expandRecurringSchedules(bases, rules, exceptions, addDaysStr(sourceStart, -padding), sourceEnd)
    .filter(s => (!from || addDaysStr(s.date, periodDays(s)-1) >= from) && (!to || s.date <= to) && match(s))
    .sort((a,b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}
export const searchRangeTooLarge = (from: string, to: string) => !!(from && to && daysBetween(from, to) > 3660);
