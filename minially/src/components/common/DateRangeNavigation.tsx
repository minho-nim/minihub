import { shiftTaskDateRange } from '../../utils/taskDateRange';
import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DatePicker } from './DatePicker';
import { getTodayDateString } from '../../utils/dateHelpers';

const format = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/** scopes(N2B, 2026-12-04): 윗줄을 [오늘·이번 주·이번 달] 한 묶음 + 오른쪽 칸(extra, 예: ⋯)으로. '기간'은 부르는 쪽 ⋯ 안에 둔다 */
export function DateRangeNavigation({ start, end, onChange, label = '할 일 날짜 및 기간 선택', previousLabel = '이전 날짜 할 일', nextLabel = '다음 날짜 할 일', dateLabel = '조회 날짜', scopes = false, extra }: { start: string; end: string; onChange: (start: string, end: string) => void; label?: string; previousLabel?: string; nextLabel?: string; dateLabel?: string; scopes?: boolean; extra?: React.ReactNode }) {
  const [range, setRange] = useState(start !== end);
  const previous = useRef({start,end});
  useEffect(() => {
    if (start !== end) setRange(true);
    else if (previous.current.start !== previous.current.end) setRange(false);
    previous.current = {start,end};
  }, [start, end]);
  const today = getTodayDateString();
  const shift = (direction: number) => onChange(...shiftTaskDateRange(start, end, direction));
  const scopeRange = (kind: 'week' | 'month'): [string, string] => {
    const a = new Date(), b = new Date(a);
    if (kind === 'week') { a.setDate(a.getDate() - ((a.getDay() + 6) % 7)); b.setTime(a.getTime()); b.setDate(b.getDate() + 6); }
    else { a.setDate(1); b.setMonth(b.getMonth() + 1, 0); }
    return [format(a), format(b)];
  };
  const isScope = (kind: 'week' | 'month') => { const [a, b] = scopeRange(kind); return start === a && end === b; };
  const shortcut = (kind: 'week' | 'month') => {
    const a = new Date(), b = new Date(a);
    if (kind === 'week') { a.setDate(a.getDate() - ((a.getDay() + 6) % 7)); b.setTime(a.getTime()); b.setDate(b.getDate() + 6); }
    else { a.setDate(1); b.setMonth(b.getMonth() + 1, 0); }
    setRange(true);
    onChange(format(a), format(b));
  };
  const segBtn = (on: boolean) => 'relative after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[\'\'] md:after:hidden rounded-md px-2 sm:px-3 ' + (on ? 'bg-white font-semibold text-app-ink shadow-2xs' : 'text-app-muted');
  const nav = (inline: boolean) => (
      <div role="group" aria-label={label + ' 탐색'} className={"flex min-w-0 items-center gap-1" + (inline ? (range ? " order-last basis-full md:order-none md:basis-64 md:flex-1" : " flex-1 basis-28 gap-0.5 sm:gap-1") + " has-[[data-date-picker-open]]:order-last has-[[data-date-picker-open]]:basis-full has-[[data-date-picker-open]]:items-start" : "")}>
        <button type="button" aria-label={previousLabel} onClick={() => shift(-1)} className="relative after:absolute after:-inset-1.5 after:content-[''] md:after:hidden flex h-8 w-7 sm:w-8 shrink-0 items-center justify-center rounded-lg hover:bg-app-soft"><ChevronLeft aria-hidden="true" className="h-4 w-4"/></button>
        <div className={"grid min-w-0 flex-1 gap-1.5 " + (range ? "grid-cols-2" : "grid-cols-1")}>
          <DatePicker compact={range || inline} label={range ? '조회 시작일' : dateLabel} value={start} onChange={date => onChange(date, range && date <= end ? end : date)}/>
          {range && <DatePicker compact label="조회 종료일" value={end} onChange={date => onChange(date < start ? date : start, date)}/>}
        </div>
        <button type="button" aria-label={nextLabel} onClick={() => shift(1)} className="relative after:absolute after:-inset-1.5 after:content-[''] md:after:hidden flex h-8 w-7 sm:w-8 shrink-0 items-center justify-center rounded-lg hover:bg-app-soft"><ChevronRight aria-hidden="true" className="h-4 w-4"/></button>
        {!scopes && <button type="button" aria-pressed={start === today && end === today} onClick={() => { setRange(false); onChange(today, today); }} className="relative after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] md:after:hidden h-8 shrink-0 rounded-lg border border-app-line bg-white px-2.5 text-xs font-semibold text-app-accent-ink hover:bg-app-soft">오늘</button>}
      </div>
  );
  return <section aria-label={label} className="min-w-0 space-y-1.5">
    {scopes && <div className="flex flex-wrap items-center gap-x-1.5 sm:gap-x-2 gap-y-1.5">
      <div role="group" aria-label="보는 범위" className="inline-flex h-9 items-stretch rounded-lg bg-app-soft p-0.5 text-xs">
        <button type="button" aria-pressed={start === today && end === today} onClick={() => { setRange(false); onChange(today, today); }} className={segBtn(start === today && end === today)}>오늘</button>
        <button type="button" aria-pressed={isScope('week')} onClick={() => shortcut('week')} className={segBtn(isScope('week'))}>이번 주</button>
        <button type="button" aria-pressed={isScope('month')} onClick={() => shortcut('month')} className={segBtn(isScope('month'))}>이번 달</button>
      </div>
      {/* N3-B(2026-12-06 소유자): 날짜 넘기기를 보는 범위와 같은 줄에(좁으면 아래로 내려감) */}
      {nav(true)}
      {extra && <div className="ml-auto flex items-center gap-2">{extra}</div>}
    </div>}
    {!scopes && <div className="flex flex-wrap items-center gap-1">
      <div role="group" aria-label="조회 방식" className="inline-flex h-8 items-stretch rounded-lg bg-app-soft p-0.5 text-xs">
        {(['하루', '기간'] as const).map((label, index) => <button key={label} type="button" aria-pressed={range === Boolean(index)} onClick={() => { setRange(Boolean(index)); if (!index) onChange(start, start); }} className={'relative after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[\'\'] md:after:hidden rounded-md px-2.5 ' + (range === Boolean(index) ? 'bg-white font-semibold text-app-ink' : 'text-app-muted')}>{label}</button>)}
      </div>
      <button type="button" onClick={() => shortcut('week')} className="relative after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] md:after:hidden h-8 rounded-lg px-2 text-xs text-app-muted hover:bg-app-soft">이번 주</button>
      <button type="button" onClick={() => shortcut('month')} className="relative after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] md:after:hidden h-8 rounded-lg px-2 text-xs text-app-muted hover:bg-app-soft">이번 달</button>
    </div>}
    {!scopes && nav(false)}
  </section>;
}
