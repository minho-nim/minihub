// 체험 예시 날짜 옮기기(시험에서도 쓰게 따로 둔다)
export const DAY = 86400000;

/** 예시를 만든 날 → 오늘로 날짜를 옮긴다(YYYY-MM-DD 글자와 밀리초 시각) */
export function shiftDates<T>(value: T, days: number): T {
  if (!days) return value;
  const walk = (v: unknown, key = ''): unknown => {
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) {
      const d = new Date(`${v.slice(0, 10)}T00:00:00Z`);
      if (Number.isNaN(d.getTime())) return v;
      return new Date(d.getTime() + days * DAY).toISOString().slice(0, 10) + v.slice(10);
    }
    if (typeof v === 'number' && v > 1.6e12 && v < 2.2e12 && /(_at|At|^at|_on|^ts|time)$/.test(key)) return v + days * DAY;
    if (Array.isArray(v)) return v.map(x => walk(x, key));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
    return v;
  };
  return walk(value) as T;
}
