import { SwipePager } from '../common/SwipePager';
import { calendarPageDays, shiftCalendarPage } from '../../utils/calendarPages';
import { CalendarDateMenu } from '../common/CalendarDateMenu';
import { MoreMenu } from '../common/MoreMenu';
import { compareSchedules } from '../../utils/scheduleOrder';
import { holidaysOn, longWeekends } from '../../utils/koreanHolidays';
import { buildRuns, layoutWeek, type SpanSlot } from '../../utils/scheduleSpans';
import { isSharedId } from '../../sync/shared';
import { isPeriodItem, weekBands } from '../../utils/periodSchedules';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Schedule,
  ScheduleCategory,
  CategoryItem,
  AppSettings,
} from '../../types';
import {
  formatShortDate,
  getTodayDateString,
} from '../../utils/dateHelpers';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Copy,
  MoreVertical,
  CalendarRange,
  Star,
  Repeat, Users,
  Tags, Palette, CalendarDays, Pencil, Check, MoveRight, Trash2,
} from 'lucide-react';
import { useContextMenu, type ContextItem } from '../common/ContextMenu';

interface CalendarViewProps {
  schedules: Schedule[];
  categories: CategoryItem[];
  settings: AppSettings;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onOpenDay: (date: string) => void;
  onOpenNewScheduleModal: (defaultDate?: string) => void;
  onEditSchedule: (schedule: Schedule) => void;
  onToggleSchedule: (scheduleId: string) => void;
  onMoveSchedule: (scheduleId: string, newDate: string) => void;
  onDeleteSchedule: (scheduleId: string) => void;
  onOpenDateCopyModal: (sourceDate: string) => void;
  onOpenBatchDateModal: (defaultDate: string) => void;
  onOpenMoveModal: (schedule: Schedule) => void;
  onOpenPresetModal: () => void;
  onOpenCategoryModal: () => void;
  /** 달 이동 줄 오른쪽에 놓는 추가 단추(같이 보기 전환 등) */
  headerExtra?: React.ReactNode;
}

type CalendarMode = 'month' | 'week';


/** 이어진 일정 모양: 이어지는 쪽은 둥근 모서리를 없애고 칸 끝까지 늘린다 */
const spanShape = (slot: SpanSlot) => [
  slot.joinsPrev ? 'calendar-span-prev rounded-l-none' : 'rounded-l-[4px]',
  slot.joinsNext ? 'calendar-span-next rounded-r-none' : 'rounded-r-[4px]',
].join(' ');

export const CalendarView: React.FC<CalendarViewProps> = ({
  schedules,
  categories,
  settings,
  selectedDate,
  onSelectDate, onOpenDay,
  onOpenNewScheduleModal,
  onEditSchedule,
  onToggleSchedule,
  onMoveSchedule,
  onDeleteSchedule,
  onOpenDateCopyModal,
  onOpenBatchDateModal,
  onOpenMoveModal,
  onOpenPresetModal,
  onOpenCategoryModal,
  headerExtra,
}) => {
  const todayStr = getTodayDateString();
  const [viewMode, setViewMode] = useState<CalendarMode>(settings.defaultView || 'month');
  const [activeDateMenu, setActiveDateMenu] = useState<string | null>(null);
  // 2026-12-21 소유자 '우클릭 동작으로 편의성 개선도': 날짜·일정을 오른쪽 클릭하면 자주 쓰는 일을 바로 고른다
  const context = useContextMenu();
  const dateMenu = (date: string): ContextItem[] => [
    { label: '일정 추가', icon: <Plus className="w-4 h-4" />, onSelect: () => onOpenNewScheduleModal(date) },
    { label: '이 날 일정 보기', icon: <CalendarDays className="w-4 h-4" />, onSelect: () => { onSelectDate(date); onOpenDay(date); } },
    { label: '일정 전체 복사', icon: <Copy className="w-4 h-4" />, onSelect: () => onOpenDateCopyModal(date) },
    { label: '여러 날짜 등록', icon: <CalendarRange className="w-4 h-4" />, onSelect: () => onOpenBatchDateModal(date) },
  ];
  const scheduleMenu = (s: Schedule): ContextItem[] => isSharedId(s.id) ? [
    { label: '열어 보기', icon: <Pencil className="w-4 h-4" />, onSelect: () => onEditSchedule(s) },
  ] : [
    { label: '고치기', icon: <Pencil className="w-4 h-4" />, onSelect: () => onEditSchedule(s) },
    { label: s.completed ? '완료 풀기' : '완료로 표시', icon: <Check className="w-4 h-4" />, onSelect: () => onToggleSchedule(s.id) },
    { label: '다른 날로 옮기기', icon: <MoveRight className="w-4 h-4" />, onSelect: () => onOpenMoveModal(s) },
    { label: '지우기', icon: <Trash2 className="w-4 h-4" />, danger: true, onSelect: () => onDeleteSchedule(s.id) },
  ];
  const onDateContext = (date: string, preview: boolean) => (event: React.MouseEvent) => { if (!preview) context.open(event, dateMenu(date), formatShortDate(date)); };
  const onScheduleContext = (s: Schedule) => (event: React.MouseEvent) => context.open(event, scheduleMenu(s), s.title);
  const dateMenuAnchor = useRef<HTMLButtonElement|null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [pressedDate, setPressedDate] = useState<string | null>(null);
  const pressStart = useRef<{x:number;y:number}|null>(null);
  const datePressProps = (date: string, preview: boolean) => ({
    'data-date-pressed': !preview && pressedDate === date,
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
      if (preview || (event.target as Element).closest('button')) return;
      pressStart.current = {x:event.clientX,y:event.clientY}; setPressedDate(date);
    },
    onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => { if (pressStart.current && Math.hypot(event.clientX-pressStart.current.x,event.clientY-pressStart.current.y)>10) { setPressedDate(null); pressStart.current=null; } },
    onPointerUp: () => {setPressedDate(null);pressStart.current=null;},
    onPointerCancel: () => {setPressedDate(null);pressStart.current=null;},
  });

  const viewDate = new Date((selectedDate || todayStr) + 'T12:00:00');
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const categoryMap = useMemo(() => {
    const map = new Map<string, CategoryItem>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  // Filtered schedules for calendar
  const visibleSchedules = useMemo(() => {
    return schedules.filter((s) => {
      if (!settings.showCompletedInCalendar && s.completed) return false;
      return true;
    });
  }, [schedules, settings.showCompletedInCalendar]);

  // Group by date
  const schedulesByDate = useMemo(() => {
    const map = new Map<string, Schedule[]>();
    for (const s of visibleSchedules) {
      const arr = map.get(s.date) || [];
      arr.push(s);
      map.set(s.date, arr);
    }
    for (const [, arr] of map.entries()) {
      arr.sort(compareSchedules);
    }
    return map;
  }, [visibleSchedules]);

  // 같은 일정이 며칠 이어지면 달력에서 한 줄로 이어 그린다
  const runOf = useMemo(() => buildRuns(visibleSchedules), [visibleSchedules]);
  // 휴대폰 폭(600px 미만)인지: 휴대폰용·PC용 일정 줄 중 하나만 그린다
  const [narrow, setNarrow] = useState(() => matchMedia('(max-width: 599px)').matches);
  useEffect(() => { const m = matchMedia('(max-width: 599px)'); const on = () => setNarrow(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);

  // 달력 한 장의 이름(달 보기는 'YYYY-MM', 주 보기는 그 주 첫날): 넘긴 뒤 같은 장은 새로 만들지 않고 옮겨 쓴다
  const pageId = (d: string) => viewMode + (viewMode === 'month' ? d.slice(0, 7) : calendarPageDays(d, 'week', settings.startDayOfWeek, todayStr)[0].dateStr);
  const handlePrev = () => { setActiveDateMenu(null); onSelectDate(shiftCalendarPage(selectedDate, viewMode, -1)); };
  const handleNext = () => { setActiveDateMenu(null); onSelectDate(shiftCalendarPage(selectedDate, viewMode, 1)); };

  const handleGoToday = () => {
    onSelectDate(todayStr);
  };

  const startDayOffset = settings.startDayOfWeek; // 0: Sun, 1: Mon

  const weekDays = useMemo(() => calendarPageDays(selectedDate, 'week', startDayOffset, todayStr), [selectedDate, startDayOffset, todayStr]);

  const weekdayLabels = useMemo(() => {
    if (startDayOffset === 1) {
      return ['월', '화', '수', '목', '금', '토', '일'];
    }
    return ['일', '월', '화', '수', '목', '금', '토'];
  }, [startDayOffset]);

  // Drag and Drop
  const handleDragStart = (e: React.DragEvent, scheduleId: string) => {
    e.dataTransfer.setData('text/plain', scheduleId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, dateStr: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverDate !== dateStr) setDragOverDate(dateStr);
  };

  const handleDragLeave = (e: React.DragEvent, dateStr: string) => {
    if (dragOverDate === dateStr) setDragOverDate(null);
  };

  const handleDrop = (e: React.DragEvent, targetDate: string) => {
    e.preventDefault();
    setDragOverDate(null);
    const scheduleId = e.dataTransfer.getData('text/plain');
    if (scheduleId && targetDate) {
      onMoveSchedule(scheduleId, targetDate);
    }
  };

  const renderPage = (pageDate: string, preview = false) => {
    const selectedDate = pageDate;
    const monthDays = calendarPageDays(pageDate, 'month', startDayOffset, todayStr);
    const weekDays = calendarPageDays(pageDate, 'week', startDayOffset, todayStr);
    const slotsByDate = new Map<string, (SpanSlot | null)[]>();
    for (let i = 0; i < monthDays.length; i += 7) {
      const days = monthDays.slice(i, i + 7).map(c => c.dateStr);
      layoutWeek(days, schedulesByDate, runOf).forEach((lanes, col) => slotsByDate.set(days[col], lanes));
    }
    const offRuns = longWeekends(monthDays[0].dateStr, monthDays[monthDays.length - 1].dateStr);
    const weekOffRuns = longWeekends(weekDays[0].dateStr, weekDays[weekDays.length - 1].dateStr);
    // 이름 줄이 있는 주는 그 주의 모든 칸에 같은 높이를 비워 둔다(이어진 일정 막대 높이를 맞추려고)
    const hasLabel = (c: { dateStr: string; isCurrentMonth: boolean }) => holidaysOn(c.dateStr).length > 0 || (offRuns.get(c.dateStr)?.start === c.dateStr && c.isCurrentMonth);
    const labelWeeks = new Set<number>();
    monthDays.forEach((c, i) => { if (hasLabel(c)) labelWeeks.add(Math.floor(i / 7)); });
    return <>        {/* Weekday Row */}
        <div className="grid grid-cols-7 text-center text-xs font-medium text-app-muted py-2">
          {weekdayLabels.map((day, idx) => {
            const isSun = startDayOffset === 0 ? idx === 0 : idx === 6;
            const isSat = startDayOffset === 0 ? idx === 6 : idx === 5;
            return (
              <div
                key={day}
                className={`py-0.5 ${
                  isSun ? 'text-app-accent-ink font-semibold' : isSat ? 'text-app-muted' : 'text-app-ink'
                }`}
              >
                {day}
              </div>
            );
          })}
        </div>

        {/* Unified Calendar Grid (Natural Grid without heavy per-day card borders) */}
        {viewMode === 'month' ? (
          <div className="calendar-month-grid min-h-0 flex-1 grid grid-cols-7" style={{'--calendar-rows':monthDays.length/7} as React.CSSProperties}>
            {monthDays.map((cell, cellIndex) => {
              const isSelected = cell.dateStr === selectedDate;
              const isDragTarget = dragOverDate === cell.dateStr;
              const daySchedules = schedulesByDate.get(cell.dateStr) || [];
              const isMenuOpen = !preview && activeDateMenu === cell.dateStr;
              const slots = (slotsByDate.get(cell.dateStr) || []).slice(0, 2);
              const hidden = daySchedules.length - slots.filter(Boolean).length;
              const holidays = holidaysOn(cell.dateStr);
              const offRun = offRuns.get(cell.dateStr);
              const weekday = new Date(cell.dateStr + 'T12:00:00').getDay();
              const isRedDay = holidays.length > 0 || weekday === 0;
              const isBlueDay = !isRedDay && weekday === 6; // 토요일은 파랑(사진처럼)

              return (
                <div
                  key={cell.dateStr}
                  {...datePressProps(cell.dateStr, preview)} data-calendar-date={preview ? undefined : cell.dateStr} onContextMenu={onDateContext(cell.dateStr, preview)} role="button" tabIndex={0} aria-label={cell.dateStr + ' 일정 보기'}
                  onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelectDate(cell.dateStr); onOpenDay(cell.dateStr); } }}
                  onClick={() => {
                    onSelectDate(cell.dateStr); onOpenDay(cell.dateStr);
                    setActiveDateMenu(null);
                  }}
                  onDragOver={(e) => handleDragOver(e, cell.dateStr)}
                  onDragLeave={(e) => handleDragLeave(e, cell.dateStr)}
                  onDrop={(e) => handleDrop(e, cell.dateStr)}
                  data-holiday={holidays.length ? holidays.map(h => h.name).join(', ') : undefined} data-long-weekend={offRun ? offRun.days : undefined}
                  className={`calendar-date-cell calendar-day-cell min-h-0 min-w-0 overflow-hidden p-0.5 sm:p-1.5 transition-colors cursor-pointer flex flex-col justify-between relative group ${
                    isDragTarget ? 'bg-app-soft/60' : offRun && cell.isCurrentMonth ? 'calendar-long-weekend' : 'bg-transparent'
                  }`}
                >
                  {/* Date Number Header */}
                  <div className="relative flex items-center justify-center leading-none mb-1">
                    <span data-date-number
                      className={`inline-flex items-center justify-center text-xs font-normal sm:font-semibold rounded-full w-6 h-6 transition-all ${
                        cell.isToday
                          ? 'bg-app-accent-ink text-white shadow-2xs'
                          : isSelected
                          ? 'bg-app-accent/20 text-app-ink font-bold'
                          : cell.isCurrentMonth
                          ? isRedDay ? 'text-[#AD3633]' : isBlueDay ? 'text-[#245CA8]' : 'text-app-ink'
                          : isRedDay ? 'text-[#9B5553]' : isBlueDay ? 'text-[#5B6F8C]' : 'text-app-muted'
                      }`}
                    >
                      {cell.dayNum}
                    </span>

                    {/* Subtle Menu Icon on hover/selected */}
                    <div className="absolute right-0 top-1/2 -translate-y-1/2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          dateMenuAnchor.current=e.currentTarget;
                          setActiveDateMenu(isMenuOpen ? null : cell.dateStr);
                        }}
                        className={`hidden sm:block min-w-8 min-h-8 p-1 text-app-muted hover:text-app-ink rounded transition-opacity ${
                          isSelected || isMenuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100'
                        }`}
                        aria-label={cell.dateStr+' 날짜 작업'} title="날짜 작업"
                      >
                        <MoreVertical className="w-3 h-3" />
                      </button>

                      {isMenuOpen && (
                        <CalendarDateMenu anchor={dateMenuAnchor.current} onClose={()=>setActiveDateMenu(null)}>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveDateMenu(null);
                              onOpenNewScheduleModal(cell.dateStr);
                            }}
                            className="w-full min-h-9 px-3 py-2 text-left text-app-ink hover:bg-app-soft flex items-center gap-1.5 cursor-pointer font-medium"
                          >
                            <Plus className="w-3 h-3 text-app-accent-ink" />
                            <span>일정 추가</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveDateMenu(null);
                              onOpenDateCopyModal(cell.dateStr);
                            }}
                            className="w-full min-h-9 px-3 py-2 text-left text-app-ink hover:bg-app-soft flex items-center gap-1.5 cursor-pointer font-medium"
                          >
                            <Copy className="w-3 h-3 text-app-accent-ink" />
                            <span>일정 전체 복사</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveDateMenu(null);
                              onOpenBatchDateModal(cell.dateStr);
                            }}
                            className="w-full min-h-9 px-3 py-2 text-left text-app-ink hover:bg-app-soft flex items-center gap-1.5 cursor-pointer font-medium"
                          >
                            <CalendarRange className="w-3 h-3 text-app-accent-ink" />
                            <span>여러 날짜 등록</span>
                          </button>
                        </CalendarDateMenu>
                      )}
                    </div>
                  </div>

                  {/* 공휴일·연휴 이름: 날짜 아래 줄에 */}
                  {(holidays.length > 0 || (offRun && offRun.start === cell.dateStr && cell.isCurrentMonth)) && (
                    <p data-holiday-name className={`block min-w-0 text-center overflow-hidden whitespace-nowrap text-clip -mx-0.5 px-0 sm:mx-0 sm:px-0.5 -mt-0.5 mb-0.5 text-[min(10px,2.6vw)] sm:text-[11px] tracking-[-0.05em] sm:tracking-normal font-semibold leading-tight ${cell.isCurrentMonth ? 'text-[#AD3633]' : 'text-[#AD3633]/50'}`} title={[...holidays.map(h => h.name), offRun && offRun.start === cell.dateStr ? `${offRun.days}일 연휴` : ''].filter(Boolean).join(' · ')}>
                      {holidays.length ? holidays[0].name.replace(/\(.*\)$/, '') : <><span className="sm:hidden">연휴</span><span className="hidden sm:inline">{offRun!.days}일 연휴</span></>}
                    </p>
                  )}
                  {!(holidays.length > 0 || (offRun && offRun.start === cell.dateStr && cell.isCurrentMonth)) && labelWeeks.has(Math.floor(cellIndex / 7)) && (
                    <p aria-hidden="true" className="block invisible -mt-0.5 mb-0.5 text-[10px] sm:text-[11px] leading-tight">·</p>
                  )}
                  {/* Schedule title previews on mobile and desktop */}
                  <div className="calendar-span-area flex-1">
                    {/* Mobile: readable title previews; tapping opens the day sheet. */}
                    {narrow && <div data-mobile-calendar-titles className="sm:hidden space-y-1 mt-0.5 min-w-0">
                      {slots.map((slot,lane)=>{
                        if(!slot)return <div key={'empty'+lane} data-calendar-lane-empty aria-hidden="true" className="h-[18px]"/>;
                        const schedule=slot.schedule;
                        const shared=isSharedId(schedule.id);
                        const color=categoryMap.get(schedule.category)?.color || '#DCA78F';
                        const label=slot.showTitle?schedule.title:'';
                        return (
                          <div key={schedule.id} data-calendar-title data-shared-schedule={shared || undefined} data-span={slot.length>1?slot.length:undefined}
                            title={schedule.title} aria-label={schedule.title}
                            className={'calendar-chip '+(shared?'calendar-shared-schedule ':'')+(slot.showTitle&&slot.titleColumns>1?'calendar-span-label-host ':'overflow-hidden ')+'whitespace-nowrap text-clip px-[3px] py-0.5 text-[10px] tracking-[-0.04em] leading-[18px] '+spanShape(slot)+' '+(schedule.completed?'text-app-muted':schedule.isImportant?'font-bold':'font-normal')}
                            style={{'--shared-color':color,borderLeft:slot.joinsPrev?undefined:`3px solid ${color}`,backgroundColor:shared?undefined:color+'2E',color:schedule.completed?undefined:`color-mix(in srgb, ${color} 45%, #4A3A40)`} as React.CSSProperties}>
                            {slot.showTitle ? (
                              <span data-span-caption className="calendar-span-caption" style={{'--span-title-columns':slot.titleColumns} as React.CSSProperties}>
                                {shared&&<Users aria-label="공유 받은 일정" className="inline w-2.5 h-2.5 mr-0.5 -mt-px"/>}
                                {schedule.isImportant&&<span aria-label="중요 일정" className="mr-0.5">★</span>}
                                {schedule.recurrenceRuleId&&<Repeat aria-label="반복 일정" className="inline w-2 h-2 mr-px -mt-px opacity-70"/>}
                                {preview?<span className="cal-pv" data-label={label}/>:label}
                              </span>
                            ) : '\u00a0'}
                          </div>
                        );
                      })}
                      {daySchedules.length>1&&<span className="calendar-compact-count hidden absolute top-2 right-1 text-[9px] text-app-muted">+{daySchedules.length-1}</span>}
                      {hidden>0&&<p className="calendar-extra-count text-[9px] leading-3 text-app-muted text-right">+{hidden}개</p>}
                    </div>}

                    {/* Desktop: Concise schedule bars(폭에 맞는 쪽만 그린다: 숨은 글자가 겹치지 않게) */}
                    {!narrow && <div className="hidden sm:block space-y-1 mt-0.5">
                      {slots.map((slot, lane) => {
                        if (!slot) return <div key={'empty' + lane} data-calendar-lane-empty aria-hidden="true" className="h-[22px]" />;
                        const s = slot.schedule;
                        const shared = isSharedId(s.id);
                        const cat = categoryMap.get(s.category);
                        return (
                          <div
                            key={s.id}
                            data-span={slot.length > 1 ? slot.length : undefined}
                            data-shared-schedule={shared || undefined}
                            draggable="true"
                            onDragStart={(e) => handleDragStart(e, s.id)}
                            onContextMenu={onScheduleContext(s)}
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditSchedule(s);
                            }}
                            className={`${shared ? 'calendar-shared-schedule' : ''} px-1.5 py-0.5 text-[11px] truncate leading-tight transition-all ${slot.showTitle&&slot.titleColumns>1 ? 'calendar-span-label-host' : ''} ${spanShape(slot)} ${
                              s.completed
                                ? 'text-app-muted bg-stone-100'
                                : 'text-app-ink hover:shadow-2xs'
                            }`}
                            style={{
                              '--shared-color': cat?.color || '#DCA78F',
                              backgroundColor: shared || s.completed ? undefined : `${cat?.color || '#DCA78F'}${slot.length > 1 ? '30' : '18'}`,
                              borderLeft: slot.joinsPrev ? undefined : `3px solid ${cat?.color || '#DCA78F'}`,
                            } as React.CSSProperties}
                            title={`${s.startTime ? `[${s.startTime}] ` : ''}${s.title}${slot.length > 1 ? ` (${slot.length}일)` : ''}`}
                          >
                            {slot.showTitle ? <span data-span-caption className={`calendar-span-caption ${s.isImportant ? 'font-bold' : 'font-medium'}`} style={{'--span-title-columns':slot.titleColumns} as React.CSSProperties}>
                              {s.startTime && <span className="mr-1 font-semibold text-[10px] text-app-muted">{s.startTime}</span>}
                              <span>{shared && <Users aria-label="공유 받은 일정" className="inline w-2.5 h-2.5 mr-0.5" />}{s.isImportant && <Star aria-label="중요 일정" className="inline w-2.5 h-2.5 mr-0.5 fill-current" />}{s.recurrenceRuleId && <Repeat aria-label="반복 일정" className="inline w-2.5 h-2.5 mr-0.5 opacity-70" />}{preview ? <span className="cal-pv" data-label={s.title} /> : s.title}</span>
                            </span> : <span aria-hidden="true">{'\u00a0'}</span>}
                          </div>
                        );
                      })}
                      {hidden > 0 && (
                        <div className="text-[10px] text-app-muted font-semibold text-right pr-0.5">
                          +{hidden}
                        </div>
                      )}
                    </div>}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Week View: 맨 위 기간 일정 띠(시안 4A) + 7 columns */
          <div className="flex min-h-0 flex-1 flex-col">
          {(() => { const bands = weekBands(visibleSchedules, weekDays.map(c => c.dateStr)); if (!bands.length) return null; const rows = Math.max(...bands.map(b => b.lane)) + 1; return (
            <div data-week-bands={preview ? undefined : 'true'} role="group" aria-label="기간 일정" className="relative shrink-0 mx-1 mb-1 border-b border-app-line" style={{ height: rows * 22 + 4 }}>
              {bands.map(b => { const cat = categoryMap.get(b.schedule.category); const shared = isSharedId(b.schedule.id); return (
                <button key={b.schedule.id} type="button" data-shared-schedule={shared || undefined} data-week-band={preview ? undefined : b.schedule.id} title={b.schedule.title} aria-label={`${b.schedule.title} ${b.days}일 일정`}
                  onContextMenu={onScheduleContext(b.schedule)} onClick={e => { e.stopPropagation(); onEditSchedule(b.schedule); }}
                  className={`absolute h-[18px] !min-h-0 px-1.5 text-[10px] sm:text-[11px] font-bold ${shared ? 'calendar-shared-schedule text-app-ink' : 'text-white'} text-center truncate cursor-pointer ${b.cutLeft ? 'rounded-l-none' : 'rounded-l-md'} ${b.cutRight ? 'rounded-r-none' : 'rounded-r-md'} ${b.schedule.completed ? 'ring-1 ring-stone-300' : ''}`}
                  style={{ top: b.lane * 22 + 2, left: `calc(${(b.start / 7) * 100}% + 2px)`, width: `calc(${((b.end - b.start + 1) / 7) * 100}% - 4px)`, backgroundColor: shared ? undefined : cat?.color || '#9E5873', '--shared-color': cat?.color || '#9E5873' } as React.CSSProperties}>
                  {shared && <Users aria-label="공유 받은 일정" className="inline w-2.5 h-2.5 mr-0.5" />}{b.cutLeft ? '‹ ' : ''}{b.schedule.title} ({b.days}일){b.cutRight ? ' ›' : ''}
                </button>
              ); })}
            </div>
          ); })()}
          <div className="grid min-h-0 flex-1 grid-cols-7 overflow-hidden">
            {weekDays.map((cell) => {
              const isSelected = cell.dateStr === selectedDate;
              const isDragTarget = dragOverDate === cell.dateStr;
              const daySchedules = schedulesByDate.get(cell.dateStr) || [];
              // 공휴일·연휴: 월간과 같은 색(일요일·공휴일 빨강, 토요일 파랑)과 이름 줄
              const holidays = holidaysOn(cell.dateStr);
              const offRun = weekOffRuns.get(cell.dateStr);
              const weekday = new Date(cell.dateStr + 'T12:00:00').getDay();
              const isRedDay = holidays.length > 0 || weekday === 0;
              const isBlueDay = !isRedDay && weekday === 6;

              return (
                <div
                  key={cell.dateStr}
                  {...datePressProps(cell.dateStr, preview)} data-calendar-date={preview ? undefined : cell.dateStr} onContextMenu={onDateContext(cell.dateStr, preview)} role="button" tabIndex={0} aria-label={cell.dateStr + ' 일정 보기'}
                  data-holiday={holidays.length ? holidays.map(h => h.name).join(', ') : undefined} data-long-weekend={offRun ? offRun.days : undefined}
                  onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelectDate(cell.dateStr); onOpenDay(cell.dateStr); } }}
                  onClick={() => { onSelectDate(cell.dateStr); onOpenDay(cell.dateStr); }}
                  onDragOver={(e) => handleDragOver(e, cell.dateStr)}
                  onDragLeave={(e) => handleDragLeave(e, cell.dateStr)}
                  onDrop={(e) => handleDrop(e, cell.dateStr)}
                  className={`calendar-date-cell min-w-0 min-h-0 overflow-hidden p-1 sm:p-2 transition-colors cursor-pointer flex flex-col justify-start ${
                    isDragTarget ? 'bg-app-soft/60' : 'bg-transparent'
                  }`}
                >
                  <div className="shrink-0 text-center pb-2 mb-2">
                    <span className={`text-[11px] font-semibold block ${isRedDay ? 'text-[#AD3633]' : isBlueDay ? 'text-[#245CA8]' : 'text-app-muted'}`}>
                      {cell.dayName}
                    </span>
                    <span data-date-number
                      className={`inline-flex items-center justify-center text-xs font-bold rounded-full w-6 h-6 mt-0.5 ${
                        cell.isToday
                          ? 'bg-app-accent-ink text-white shadow-2xs'
                          : isSelected
                          ? 'bg-app-accent/20 text-app-ink'
                          : isRedDay ? 'text-[#AD3633]' : isBlueDay ? 'text-[#245CA8]' : 'text-app-ink'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {(holidays.length > 0 || (offRun && offRun.start === cell.dateStr)) && (
                      <p data-holiday-name className="mt-0.5 min-w-0 overflow-hidden whitespace-nowrap text-clip text-[min(10px,2.6vw)] sm:text-[11px] tracking-[-0.05em] sm:tracking-normal font-semibold leading-tight text-[#AD3633]" title={holidays.map(h => h.name).join(', ') || `${offRun!.days}일 연휴`}>
                        {holidays.length ? holidays[0].name.replace(/\(.*\)$/, '') : <><span className="sm:hidden">연휴</span><span className="hidden sm:inline">{offRun!.days}일 연휴</span></>}
                      </p>
                    )}
                  </div>

                  <div data-week-schedules={preview ? undefined : cell.dateStr} style={{touchAction: 'pan-y pinch-zoom'}} className="space-y-1 overflow-y-auto overscroll-contain flex-1 min-h-0">
                    {daySchedules.filter(s => !isPeriodItem(s)).map((s) => {
                      const cat = categoryMap.get(s.category);
                      const shared = isSharedId(s.id);
                      return (
                        <div
                          key={s.id}
                          data-week-schedule={preview ? undefined : s.id}
                          data-shared-schedule={shared || undefined}
                          title={s.title}
                          draggable="true"
                          onDragStart={(e) => handleDragStart(e, s.id)}
                          onContextMenu={onScheduleContext(s)}
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditSchedule(s);
                          }}
                          data-week-color={cat?.color || '#DCA78F'}
                          className={`calendar-week-chip ${shared ? 'calendar-shared-schedule' : ''} p-1.5 rounded-lg text-center text-xs transition-all ${
                            s.completed
                              ? 'bg-stone-50 text-app-muted'
                              : 'text-app-ink hover:shadow-2xs'
                          }`}
                          style={{ '--shared-color': cat?.color || '#DCA78F', backgroundColor: shared || s.completed ? undefined : `${cat?.color || '#DCA78F'}22`, borderLeft: `3px solid ${cat?.color || '#DCA78F'}` } as React.CSSProperties}
                        >
                          {s.startTime && (
                            <span className="text-[10px] font-semibold block mb-0.5" style={{ color: 'var(--color-app-ink)' }}>
                              {s.startTime}
                            </span>
                          )}
                          <p className={'calendar-week-title truncate '+(s.isImportant ? 'font-bold' : 'font-medium')}>{shared && <Users aria-label="공유 받은 일정" className="inline w-3 h-3 mr-0.5 -mt-0.5" />}{s.isImportant && '★ '}{s.recurrenceRuleId && <Repeat aria-label="반복 일정" className="inline w-3 h-3 mr-0.5 -mt-0.5 opacity-70" />}{preview ? <span className="cal-pv" data-label={s.title} /> : s.title}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          </div>
        )}
</>;
  };

  return (
    <div className="calendar-view max-w-4xl mx-auto flex h-full min-h-0 w-full flex-col gap-1 sm:gap-1.5">
      {context.element}
      {/* N4B(2026-12-04 소유자): 달력 위 두 줄(보기·등록 / 월 이동)을 한 줄로: ‹ 월 › 오늘 · 월간/주간 · ⋯ · + 일정 등록 */}
      <div role="group" aria-label="일정 만들기" className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-1 sm:px-0">
        <div className="flex items-center gap-2 mr-auto">
          <div className="flex items-center">
            <button
              type="button"
              onClick={handlePrev} data-shortcut="prev"
              className="relative after:absolute after:-inset-1.5 after:content-[''] md:after:hidden p-1.5 text-app-muted hover:text-app-ink hover:bg-app-soft rounded-lg transition-colors cursor-pointer"
              title="이전"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="text-base sm:text-lg font-bold text-app-ink px-1 select-none min-w-[120px] text-center">
              {viewMode === 'month'
                ? `${year}년 ${month + 1}월`
                : `${formatShortDate(weekDays[0]?.dateStr || selectedDate)} ~ ${formatShortDate(weekDays[6]?.dateStr || selectedDate)}`}
            </h2>
            <button
              type="button"
              onClick={handleNext} data-shortcut="next"
              className="relative after:absolute after:-inset-1.5 after:content-[''] md:after:hidden p-1.5 text-app-muted hover:text-app-ink hover:bg-app-soft rounded-lg transition-colors cursor-pointer"
              title="다음"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleGoToday} data-shortcut="today"
            className="relative after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] md:after:hidden min-h-8 md:min-h-0 px-2.5 md:py-1 text-xs font-semibold text-app-accent-ink bg-white border border-app-line hover:bg-app-soft rounded-lg transition-colors cursor-pointer"
          >
            오늘
          </button>
        </div>
        <div className="flex items-center gap-1.5">
        {/* View Mode Toggle */}
        <div className="shrink-0 flex h-9 items-stretch p-0.5 bg-app-soft rounded-lg border border-app-line text-xs">
          <button
            type="button"
            onClick={() => setViewMode('month')} data-shortcut="month"
            className={`relative after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] md:after:hidden flex items-center px-3 md:px-2.5 rounded-md transition-all cursor-pointer font-medium ${
              viewMode === 'month'
                ? 'bg-white text-app-ink shadow-2xs font-semibold'
                : 'text-app-muted hover:text-app-ink'
            }`}
          >
            월간
          </button>
          <button
            type="button"
            onClick={() => setViewMode('week')} data-shortcut="week"
            className={`relative after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] md:after:hidden flex items-center px-3 md:px-2.5 rounded-md transition-all cursor-pointer font-medium ${
              viewMode === 'week'
                ? 'bg-white text-app-ink shadow-2xs font-semibold'
                : 'text-app-muted hover:text-app-ink'
            }`}
          >
            주간
          </button>
        </div>
        {/* 프리셋·카테고리 관리는 자주 쓰지 않아 ⋯ 메뉴 안으로(시안 2, 2026-12-04 소유자 "2345ㄱ") */}
        {/* 2026-12-18 소유자 "달력 위 프리셋 버튼": 프리셋은 찾기 어려워 ⋯ 메뉴 밖에도 꺼내 둔다(메뉴 항목은 그대로) */}
        <button type="button" aria-label="프리셋 관리 열기" title="프리셋 · 자주 쓰는 단어 관리" onClick={() => onOpenPresetModal()} className="shrink-0 inline-flex items-center gap-1 h-9 px-2.5 rounded-lg border border-app-line bg-white text-xs font-semibold text-app-accent-ink hover:bg-app-soft transition-colors cursor-pointer"><Tags className="w-3.5 h-3.5" aria-hidden="true" />프리셋</button>
        <MoreMenu compact label="달력 더보기" title="프리셋·카테고리 관리" sheet="달력 관리" className="border border-app-line rounded-lg bg-white" items={[{ label: '프리셋', hint: '자주 쓰는 단어 관리', icon: Tags, onClick: () => onOpenPresetModal() }, { label: '카테고리', hint: '일정 색·분류 관리', icon: Palette, onClick: onOpenCategoryModal }]} />
        <button type="button" onClick={() => onOpenNewScheduleModal(selectedDate)} className="hidden md:inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-app-accent-ink text-white text-xs font-semibold"><Plus className="w-3.5 h-3.5" aria-hidden="true" />일정 등록</button>
        {/* 휴대폰: 엄지가 닿는 오른쪽 아래에 떠 있는 + 버튼(아래 탭 바로 위) */}
        <button type="button" aria-label="일정 등록" onClick={() => onOpenNewScheduleModal(selectedDate)} className="calendar-fab md:hidden fixed right-4 z-30 w-14 h-14 rounded-full bg-app-accent-ink text-white flex items-center justify-center shadow-lg active:scale-95 transition-transform"><Plus className="w-7 h-7" aria-hidden="true" /></button>
        </div>
      </div>
      {headerExtra && <div className="flex justify-end px-1 sm:px-2">{headerExtra}</div>}

      {!visibleSchedules.length&&<p className="px-2 text-xs text-app-muted">날짜를 누르거나 + 버튼으로 첫 일정을 등록하세요.</p>}
      {/* Main Container: Unified Calendar Surface */}
      <SwipePager preload gap={24} touchAction="pinch-zoom" pageKey={viewMode + selectedDate} previousKey={pageId(shiftCalendarPage(selectedDate, viewMode, -1))} currentKey={pageId(selectedDate)} nextKey={pageId(shiftCalendarPage(selectedDate, viewMode, 1))} previous={renderPage(shiftCalendarPage(selectedDate, viewMode, -1), true)} next={renderPage(shiftCalendarPage(selectedDate, viewMode, 1), true)} onPrevious={handlePrev} onNext={handleNext} data-calendar-swipe className="calendar-surface flex min-h-0 flex-1 flex-col overflow-hidden">
        {renderPage(selectedDate)}
      </SwipePager>

    </div>
  );
};
