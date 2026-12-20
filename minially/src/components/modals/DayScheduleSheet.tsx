import { useDaySheetMotion } from '../../hooks/useDaySheetMotion';
import { RegistrationNotice, type RegistrationNoticeData } from '../common/RegistrationNotice';
import { CalendarDateMenu } from '../common/CalendarDateMenu';
import { CategoryGrid } from '../common/CategoryGrid';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Copy, GripVertical, Plus, RotateCcw, Star, X, MoreHorizontal, CalendarRange, Calendar, SlidersHorizontal, Repeat, ScanText, Mic, Users } from 'lucide-react';
import { AppSettings, CategoryItem, Preset, RecurrenceRule, Schedule, TitleBlock } from '../../types';
import { RepeatPicker } from '../common/RepeatPicker';
import { describeRepeat, NO_REPEAT, repeatError, repeatToRule, type RepeatSettings } from '../../utils/repeat';
import { formatKoreanDate } from '../../utils/dateHelpers';
import { compareSchedules, canReorderSchedules } from '../../utils/scheduleOrder';
import { getPresetBlocks } from '../../utils/phrases';
import { useScheduleDialog } from '../../hooks/useScheduleDialog';
import { useDragOrder } from '../../hooks/useDragOrder';
import { useDiscardGuard } from '../../hooks/useDiscardGuard';
import { DiscardPrompt } from '../common/DiscardPrompt';
import { TimeField, hourAfter } from '../common/TimeField';
import { SwipeToDelete } from '../common/SwipeToDelete';
import { NextWordBar } from '../common/NextWordBar';
import { isSharedId } from '../../sync/shared';
import { RecordField } from '../common/RecordField';
import { cleanRecord, type RecordPlace } from '../../utils/recordDue';
import { CategoryActions, CategoryManager } from './CategoryManager';
import { TitleBlockEditor } from '../common/TitleBlockEditor';
import { InlinePresetPicker } from '../common/InlinePresetPicker';
import { PhraseManager } from './PhraseManageModal';
import { historyHint } from '../../utils/scheduleSuggest';

/** picked: 사람이 카테고리를 직접 골랐는지(고르지 않았으면 예전 일정을 보고 추천한 카테고리를 쓴다) */
type QuickDraft = { title: string; blocks?: TitleBlock[]; isImportant: boolean; category: string; picked?: boolean; timed: boolean; startTime: string; endTime: string; memo: string; repeat?: RepeatSettings; record?: RecordPlace };
const emptyDraft = (): QuickDraft => ({ title: '', isImportant: false, category: '', timed: false, startTime: '09:00', endTime: '10:00', memo: '' });
const button = 'min-h-9 min-w-9 px-2 rounded-lg text-xs text-app-muted hover:bg-app-soft disabled:opacity-40';
/** 할 일 창 아이콘 줄(B: 마이크까지 한 줄에 들어가게 조금 좁게) */
const tool = 'min-h-9 min-w-8 px-1.5 rounded-lg text-xs text-app-muted hover:bg-app-soft disabled:opacity-40';
interface Props extends CategoryActions {
  registrationNotice?:RegistrationNoticeData|null;
  onDismissRegistration?:()=>void;
  onUndoRegistration?:()=>Promise<void>;
  /** 사진으로 일정 넣기(이 날짜가 기본) */
  onPhoto?: () => void;
  open: boolean;
  date: string;
  presets: Preset[];
  categorySchedules: Schedule[];
  extraCategories?: CategoryItem[];
  settings: AppSettings;
  onClose: () => void;
  onSelectDate: (date: string) => void;
  onSave: (schedule: Schedule, rule?: RecurrenceRule) => Promise<void>;
  onEdit: (schedule: Schedule) => void;
  onToggle: (id: string) => Promise<void>;
  onMove: (schedule: Schedule) => void;
  onCopyDate: () => void;
  onDetails: (draft: Partial<Schedule>, saved: () => void, batch?: boolean) => void;
  onReorder: (schedules: Schedule[]) => Promise<void>;
  onSettings: (settings: AppSettings) => Promise<void>;
  onSavePreset: (preset: Preset) => Promise<void>;
  onDeletePreset: (id: string) => Promise<void>;
  onReorderPresets: (ids: string[]) => Promise<void>;
  onUsePreset: (id: string) => Promise<void>;
  undoLabel?: string;
  onUndo?: () => Promise<void>;
  /** 밀어서 지우기. 바로 지웠으면 true(반복 일정은 앱이 범위를 묻는 창을 띄우고 false) */
  onDelete?: (schedule: Schedule) => Promise<boolean>;
}
const SWIPE_HINT = 'minially-swipe-hint-done';
const readFlag = (key: string) => { try { return localStorage.getItem(key) === '1'; } catch { return false; } };
const writeFlag = (key: string) => { try { localStorage.setItem(key, '1'); } catch { /* 저장 못 해도 괜찮음 */ } };

function ScheduleRows({ items, grouped, categories, onEdit, onMove, onToggle, onReorder, onError, onDelete }: {
  items: Schedule[]; grouped: boolean; categories: CategoryItem[];
  onEdit: Props['onEdit']; onMove: Props['onMove']; onToggle: Props['onToggle']; onReorder: Props['onReorder']; onError: (message: string) => void;
  onDelete?: (schedule: Schedule) => void;
}) {
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const run = async (action: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true; setBusy(true); onError('');
    try { await action(); } catch { onError('변경사항을 저장하지 못했습니다. 기존 순서를 유지합니다.'); }
    finally { pending.current = false; setBusy(false); }
  };
  const drag = useDragOrder(items.map(s => s.id), ids => {
    const next = ids.map(id => items.find(s => s.id === id)!);
    const moved = items.filter((s, i) => s.id !== next[i].id);
    if (!moved.length) return;
    if (moved.some(s => !canReorderSchedules(moved[0], s, grouped))) {
      onError('같은 시작 시간끼리 또는 시간 없는 일정끼리 이동할 수 있습니다. 시간 변경은 일정 수정에서 해주세요.'); return;
    }
    void run(() => onReorder(next.map((s, sortOrder) => ({ ...s, sortOrder }))));
  }, !busy, 300);
  return <div ref={drag.rootRef} aria-busy={busy}>
    {items.map(s => {
      const cat = categories.find(c => c.id === s.category);
      const shared = isSharedId(s.id);
      return <SwipeToDelete key={s.id} id={s.id} label={s.title} enabled={!!onDelete && !busy && !isSharedId(s.id)} onDelete={() => onDelete?.(s)}><div data-day-schedule={s.id} {...drag.itemProps(s.id)} className="flex items-center gap-1 border-b border-app-line py-1.5">
        {!shared&&<button type="button" data-no-swipe {...drag.handleProps(s.id)} disabled={busy} aria-label={s.title + ' 일정 순서 이동'} className={button + ' cursor-grab px-0 min-w-8'}><GripVertical className="w-4 h-4 mx-auto" /></button>}
        {shared ? <span aria-label={s.completed?'공유 일정 완료':'공유 일정 미완료'} className="min-w-8 text-center text-app-muted">{s.completed?<CheckCircle2 className="w-4 h-4 mx-auto"/>:<Users className="w-4 h-4 mx-auto"/>}</span> : <button type="button" disabled={busy} aria-label={s.completed ? '일정 완료 해제' : '일정 완료'} aria-pressed={s.completed} onClick={() => void run(() => onToggle(s.id))} className={button + ' px-0 min-w-8'}>{s.completed ? <CheckCircle2 className="w-4 h-4 mx-auto text-app-accent-ink" /> : <Circle className="w-4 h-4 mx-auto text-app-muted" />}</button>}
        <button type="button" onClick={() => onEdit(s)} className="min-h-9 flex-1 min-w-0 text-left py-1" aria-label={s.title + ' 수정'}>
          <span className="flex items-start gap-1.5"><span aria-label={cat?.name || '미분류'} className="w-2 h-2 rounded-full shrink-0 mt-1.5" style={{ background: cat?.color || '#A69BA1' }} />{shared && <Users aria-label="공유 받은 일정" className="w-3.5 h-3.5 shrink-0 mt-0.5 text-app-muted" />}{s.isImportant && <Star aria-label="중요 일정" className="w-3.5 h-3.5 shrink-0 mt-0.5 text-app-accent-ink fill-current" />}{s.recurrenceRuleId && <Repeat aria-label="반복 일정" className="w-3.5 h-3.5 shrink-0 mt-0.5 text-app-muted" />}<span data-schedule-title className={`text-sm break-words min-w-0 ${s.isImportant ? 'font-bold' : 'font-normal'} ${s.completed ? 'line-through text-app-muted' : ''}`}>{s.title}</span></span>
          <span className="block ml-3.5 text-xs text-app-muted mt-1">{s.startTime ? s.startTime + (s.endTime ? ' ~ ' + s.endTime : '') : '시간 없음'}{shared ? ' · 공유 · 보기 전용 · ' + (cat?.name || '미분류') : !grouped && ' · ' + (cat?.name || '미분류')}</span>
        </button>
        {!shared&&<button type="button" disabled={busy} aria-label={s.title + ' 이동/복사'} onClick={() => onMove(s)} className={button}><ArrowRight className="w-4 h-4" /></button>}
      </div></SwipeToDelete>;
    })}
  </div>;
}

export function DayScheduleSheet(props: Props) {
  const { open, date, schedules, categories, presets, settings, onClose } = props;
  // 목록 색상·묶음 표시용: 내 카테고리 + 공유 받은 사람(선택·관리 목록에는 넣지 않음)
  const displayCategories = props.extraCategories?.length ? [...categories, ...props.extraCategories] : categories;
  const root = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), memoInput = useRef<HTMLTextAreaElement>(null), dropArea = useRef<HTMLDivElement>(null);
  const daySurface = useRef<HTMLElement>(null), composerSurface = useRef<HTMLElement>(null);
  const [drafts, setDrafts] = useState<Record<string, QuickDraft>>({});
  const draft = drafts[date] || emptyDraft();
  // 빠른 입력 카테고리 추천: 직접 고르지 않았고 비어 있으면, 제목을 예전 일정과 비교해 고른 카테고리를 쓴다(이 기기 안에서만)
  const hint = useMemo(() => (!draft.picked && !draft.category && draft.title.trim().length >= 2 ? historyHint({ title: draft.title }, props.categorySchedules, categories) : null), [draft.picked, draft.category, draft.title, props.categorySchedules, categories]);
  const suggested = hint?.category ? hint : null;
  const category = suggested ? suggested.category : draft.category;
  const update = (patch: Partial<QuickDraft>) => setDrafts(all => ({ ...all, [date]: { ...(all[date] || emptyDraft()), ...patch } }));
  const [expanded, setExpanded] = useState(false);
  const [dateMenuOpen,setDateMenuOpen]=useState(false);
  const dateMenuAnchor=useRef<HTMLButtonElement>(null);
  const [panel, setPanel] = useState<'presets' | 'presetManage' | 'categories' | 'categoryManage' | 'options' | 'repeat' | null>(null);
  const categoryReturn = useRef<'options' | null>(null);
  const [panelDirty, setPanelDirty] = useState(false), [panelBusy, setPanelBusy] = useState(false);
  const [undoBusy, setUndoBusy] = useState(false);
  // 밀어서 지운 뒤 아래에 잠깐 '되돌리기'를 보여 준다(5초)
  const [removed, setRemoved] = useState<{ title: string; at: number } | null>(null);
  const [swipeHint, setSwipeHint] = useState(() => !readFlag(SWIPE_HINT));
  useEffect(() => { if (!removed) return; const t = window.setTimeout(() => setRemoved(null), 5000); return () => window.clearTimeout(t); }, [removed]);
  useEffect(() => { setRemoved(null); }, [date]);
  const removeSchedule = props.onDelete ? async (s: Schedule) => {
    setError(''); setSwipeHint(false); writeFlag(SWIPE_HINT);
    try { if (await props.onDelete!(s)) setRemoved({ title: s.title, at: Date.now() }); }
    catch { setError('일정을 지우지 못했어요. 잠시 뒤 다시 해 주세요.'); }
  } : undefined;
  const [error, setError] = useState(''), [saving, setSaving] = useState(false), [notice, setNotice] = useState('');
  const [presetApplyMode,setPresetApplyMode] = useState<'replace'|'append'>('append');
  const [oldTitle, setOldTitle] = useState<{ text: string; blocks?: TitleBlock[] } | null>(null), [dropOver, setDropOver] = useState(false);
  const savingRef = useRef(false), composing = useRef(false), draftId = useRef(crypto.randomUUID());
  const guard = useDiscardGuard(panelDirty, panelBusy || saving);
  const changePanel = (next: typeof panel) => { setPanel(next); setPanelDirty(false); setPanelBusy(false); setError(''); };
  const closeComposer = () => guard.request(() => { setExpanded(false); changePanel(null); });
  const back = () => {
    // 날짜 작업 메뉴를 Esc·뒤로가기로 닫으면 메뉴 버튼으로 포커스를 돌려준다(키보드 사용)
    if (dateMenuOpen) { setDateMenuOpen(false); requestAnimationFrame(() => dateMenuAnchor.current?.focus({ preventScroll: true })); return true; }
    if (guard.confirming) { guard.cancel(); return false; }
    return guard.request(() => {
      if (panel === 'categoryManage') { changePanel('categories'); return; }
      if (panel === 'presetManage') { changePanel('presets'); return; }
      if (panel) {
        changePanel(categoryReturn.current && panel === 'categories' ? categoryReturn.current : null);
      } else setExpanded(false);
    });
  };
  const close = () => { if (guard.confirming) { guard.cancel(); return false; } if (savingRef.current || panelBusy || undoBusy) return false; return guard.request(() => { onClose(); requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-calendar-date="' + date + '"]')?.focus({ preventScroll: true })); }); };
  useScheduleDialog(open, expanded || Boolean(panel)||dateMenuOpen, root, close, back, { smoothViewport: true });
  useDaySheetMotion(open, date, expanded, panel, root, daySurface, composerSurface);
  // 입력 시트가 열려 있는 동안 바깥을 끌어도 뒤 화면이 스크롤되지 않게 한다(아이폰은 키보드가 열리면 화면 전체가 끌림).
  // 입력 시트 안에서 실제로 스크롤되는 목록(프리셋 등)은 그대로 둔다.
  useEffect(() => {
    const el = root.current;
    if (!open || !expanded || !el) return;
    const block = (event: TouchEvent) => {
      const target = event.target as Element | null, surface = composerSurface.current;
      if (target && surface?.contains(target)) {
        for (let node: Element | null = target; node && node !== surface; node = node.parentElement) {
          if (node.scrollHeight > node.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(node).overflowY)) return;
        }
        if (target.closest('input, textarea, select')) return;
      }
      if (event.cancelable) event.preventDefault();
    };
    el.addEventListener('touchmove', block, { passive: false });
    return () => el.removeEventListener('touchmove', block);
  }, [open, expanded]);
  // 키보드가 열린 채 바깥을 누르면 키보드만 내린다(입력 시트·날짜 팝업은 닫지 않음)
  const keyboardTap = useRef(false);
  const backdropDown = (event: React.PointerEvent) => {
    const active = document.activeElement as HTMLElement | null;
    keyboardTap.current = !!active && composerSurface.current?.contains(active) === true && active.matches('input, textarea');
    if (keyboardTap.current) { event.preventDefault(); active!.blur(); }
  };
  const backdropClick = () => { if (keyboardTap.current) { keyboardTap.current = false; return; } closeComposer(); };
  useEffect(() => { if (!open) {setDateMenuOpen(false);changePanel(null);return;} if (open) { setDateMenuOpen(false);setPresetApplyMode('append'); setExpanded(false); changePanel(null); setNotice(''); setOldTitle(null); guard.cancel(); requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>('header button')?.focus({ preventScroll: true })); } }, [open, date]);
  const selectCategory = (category: string) => {
    flushSync(() => { update({ category, picked: true }); setExpanded(true); changePanel(categoryReturn.current); });
    if (!categoryReturn.current) input.current?.focus({ preventScroll: true });
  };
  const focusTitle = () => requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
  const apply = (preset: Preset) => {
    if (draft.title !== preset.text) setOldTitle({ text: draft.title, blocks: draft.blocks });
    const parts=getPresetBlocks(preset), current=draft.blocks?.map(b=>b.text).join(' ')===draft.title?draft.blocks:draft.title.trim()?[{id:crypto.randomUUID(),text:draft.title}]:[];
    const next=presetApplyMode==='append'?[...(current || []),...parts]:parts;
    const title = next.map(b=>b.text).join(' ');
    flushSync(() => { update({ title, blocks: next }); setExpanded(true); setPresetApplyMode('append'); setNotice(''); });
    input.current?.focus({preventScroll:true}); input.current?.setSelectionRange(title.length,title.length);
    void props.onUsePreset(preset.id).catch(() => setError('프리셋 사용 내역을 저장하지 못했습니다. 제목은 유지됩니다.'));
  };
  const touch = useRef<{ preset: Preset; x: number; y: number; since: number; moving: boolean } | null>(null);
  const presetDrag = (preset: Preset) => ({
    draggable: true,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onDragStart: (e: React.DragEvent) => { if (touch.current) { e.preventDefault(); return; } e.dataTransfer.setData('application/x-minially-preset', preset.id); e.dataTransfer.effectAllowed = 'copy'; },
    onDragEnd: () => setDropOver(false),
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => { if (e.pointerType === 'mouse') return; touch.current = { preset, x: e.clientX, y: e.clientY, since: Date.now(), moving: false }; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => { const start = touch.current; if (!start || Date.now() - start.since < 300) return; if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return; start.moving = true; const rect = dropArea.current?.getBoundingClientRect(); setDropOver(Boolean(rect && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom)); },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => { const start = touch.current; if (start?.moving && dropOver) { e.preventDefault(); apply(start.preset); } touch.current = null; setDropOver(false); if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); },
    onPointerCancel: () => { touch.current = null; setDropOver(false); },
  });
  const save = async () => {
    if (savingRef.current || composing.current || !draft.title.trim()) return;
    if ((draft.timed || draft.record) && draft.endTime <= draft.startTime) { setError('종료 시간을 시작 시간보다 늦게 선택하세요.'); return; }
    const repeat = draft.repeat && draft.repeat.frequency !== 'none' ? draft.repeat : undefined;
    const repeatProblem = repeat ? repeatError(repeat, date) : '';
    if (repeatProblem) { setError(repeatProblem); return; }
    savingRef.current = true; setSaving(true); setError('');
    try {
      const rule = repeat ? repeatToRule(repeat, { id: draftId.current + '-repeat', scheduleId: draftId.current, startDate: date }) ?? undefined : undefined;
      await props.onSave({ id: draftId.current, title: draft.title.trim(), date, category, startTime: draft.timed || draft.record ? draft.startTime : '', endTime: draft.timed || draft.record ? draft.endTime : '', memo: draft.memo, isImportant: draft.isImportant, completed: false, sortOrder: Date.now(), ...(draft.record ? { record: cleanRecord(draft.record) ?? {} } : {}), ...(draft.blocks && draft.blocks.map(b => b.text).join(' ') === draft.title ? { titleBlocks: draft.blocks } : {}) }, rule);
      update({ title: '', blocks: undefined, isImportant: false, memo: '', repeat: undefined }); draftId.current = crypto.randomUUID(); setOldTitle(null); setNotice('');
    } catch { setError('일정을 저장하지 못했습니다. 입력 내용은 유지됩니다. 다시 시도해 주세요.'); }
    finally { savingRef.current = false; setSaving(false); focusTitle(); }
  };
  if (!open) return null;
  const items = schedules.filter(s => s.date === date).sort(compareSchedules);
  const grouped = (settings.dayScheduleView || 'category') === 'category';
  const groups = [...displayCategories.map(c => ({ id: c.id, name: c.name, color: c.color, items: items.filter(s => s.category === c.id) })), { id: '', name: '미분류', color: '#A69BA1', items: items.filter(s => !displayCategories.some(c => c.id === s.category)) }].filter(g => g.items.length);
  const shiftDate = (delta: number) => { const day = new Date(date + 'T12:00:00'); day.setDate(day.getDate() + delta); props.onSelectDate(`${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,'0')}-${String(day.getDate()).padStart(2,'0')}`); };
  return <div ref={root} data-day-overlay role="dialog" aria-modal="true" aria-label="날짜별 일정" className="app-modal day-overlay fixed inset-x-0 top-0 h-[var(--modal-height,100dvh)] z-50 bg-[rgba(52,40,35,0.30)] flex items-center justify-center p-4" onClick={e => {
    if (e.target !== e.currentTarget || saving || panelBusy || undoBusy) return;
    e.preventDefault(); e.stopPropagation(); close();
  }}>
    <section ref={daySurface} className="day-sheet w-full max-w-xl bg-white rounded-2xl shadow-xl border border-app-line flex flex-col overflow-hidden" inert={expanded || Boolean(panel)}>
      <header className="px-4 pt-4 pb-2 flex items-center gap-1 shrink-0">
        <h2 className="text-sm font-bold flex-1 min-w-0">{formatKoreanDate(date)}</h2>
        <button ref={dateMenuAnchor} type="button" className={button} aria-label="날짜 작업" title="날짜 작업" aria-expanded={dateMenuOpen} disabled={saving||undoBusy} onClick={()=>setDateMenuOpen(value=>!value)}><MoreHorizontal className="w-5 h-5"/></button>
        <button type="button" className={button} aria-label="날짜 팝업 닫기" onClick={close}><X className="w-5 h-5"/></button>
      </header>
      {props.registrationNotice&&<RegistrationNotice key={props.registrationNotice.id} notice={props.registrationNotice} onDismiss={props.onDismissRegistration} onUndo={props.onUndoRegistration} container={root.current}/>}
      {dateMenuOpen&&<CalendarDateMenu anchor={dateMenuAnchor.current} container={root.current} onClose={()=>setDateMenuOpen(false)}>
        <button type="button" className={button+' w-full text-left'} onClick={()=>shiftDate(-1)}>이전 날짜</button>
        <button type="button" className={button+' w-full text-left'} onClick={()=>shiftDate(1)}>다음 날짜</button>
        <button type="button" className={button+' w-full flex items-center gap-2 text-left'} onClick={()=>{setDateMenuOpen(false);setExpanded(true);categoryReturn.current=null;changePanel(categories.length?'categories':null);if(!categories.length)focusTitle();}}><Plus className="w-4 h-4"/>간편 등록</button>
        <button type="button" className={button+' w-full flex items-center gap-2 text-left'} onClick={()=>{setDateMenuOpen(false);props.onCopyDate();}}><Copy className="w-4 h-4"/>일정 전체 복사</button>
        <button type="button" className={button+' w-full flex items-center gap-2 text-left'} onClick={()=>{setDateMenuOpen(false);props.onDetails({title:draft.title,date,category,isImportant:draft.isImportant,startTime:draft.timed?draft.startTime:'',endTime:draft.timed?draft.endTime:'',memo:draft.memo,titleBlocks:draft.blocks},()=>update({title:'',blocks:undefined,isImportant:false,memo:''}),true);}}><CalendarRange className="w-4 h-4"/>여러 날짜 등록</button>
      </CalendarDateMenu>}
      {!expanded && !panel && guard.confirming && <DiscardPrompt onContinue={guard.cancel} onDiscard={guard.discard} />}
      {!expanded && !panel && error && <p role="alert" className="px-4 py-1.5 text-xs text-[#C4476B] shrink-0">{error}</p>}
      {<div className="px-4 flex items-center gap-1 shrink-0 border-b border-app-line"><span className="text-xs text-app-muted flex-1">{items.length}개 일정</span>{(['category', 'list'] as const).map(view => <button key={view} type="button" aria-pressed={(settings.dayScheduleView || 'category') === view} onClick={() => void props.onSettings({ ...settings, dayScheduleView: view }).catch(() => setError('보기 방식을 저장하지 못했습니다.'))} className={button + ((settings.dayScheduleView || 'category') === view ? ' text-app-accent-ink bg-app-canvas font-semibold' : '')}>{view === 'category' ? '카테고리형' : '목록형'}</button>)}{props.undoLabel && <button type="button" disabled={undoBusy || saving} aria-label="실행 취소" title={props.undoLabel} className={button} onClick={async () => { if (undoBusy) return; setUndoBusy(true); try { await props.onUndo?.(); } finally { setUndoBusy(false); } }}><RotateCcw className="w-4 h-4" /></button>}</div>}
      <div data-day-scroll className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 pb-3">
        {!items.length ? <p className="text-center py-3 text-xs text-app-muted">등록된 일정이 없습니다.</p> : grouped ? groups.map(group => <section key={group.id} aria-label={group.name}><h3 className="flex gap-2 items-center text-xs font-semibold pt-4 pb-1 px-2"><span className="w-2.5 h-2.5 rounded-full" style={{ background: group.color }} />{group.name}</h3><ScheduleRows items={group.items} grouped categories={displayCategories} onEdit={props.onEdit} onMove={props.onMove} onToggle={props.onToggle} onReorder={props.onReorder} onError={setError} onDelete={removeSchedule} /></section>) : <ScheduleRows items={items} grouped={false} categories={displayCategories} onEdit={props.onEdit} onMove={props.onMove} onToggle={props.onToggle} onReorder={props.onReorder} onError={setError} onDelete={removeSchedule} />}
        {swipeHint && removeSchedule && items.length > 0 && <p data-swipe-hint className="pt-2 text-center text-[11px] text-app-muted">일정을 왼쪽으로 밀면 지울 수 있어요</p>}
      </div>
      {removed && <div role="status" data-swipe-undo className="shrink-0 mx-3 mt-2 flex items-center gap-2 rounded-xl bg-app-ink px-3 min-h-11 text-sm text-white shadow-lg">
        <span className="min-w-0 flex-1 truncate">‘{removed.title}’ 지웠어요</span>
        {props.onUndo && <button type="button" disabled={undoBusy} className="shrink-0 min-h-9 px-2 rounded-lg font-semibold text-[#FFD6E3] disabled:opacity-50" onClick={async () => { if (undoBusy) return; setUndoBusy(true); try { await props.onUndo?.(); setRemoved(null); } catch { setError('되돌리지 못했어요.'); } finally { setUndoBusy(false); } }}>되돌리기</button>}
      </div>}
      <div className="shrink-0 px-4 pt-2 pb-4"><button type="button" className="w-full min-h-11 px-4 bg-app-soft rounded-xl text-sm text-app-muted flex items-center justify-start gap-1" onClick={() => { setExpanded(true); categoryReturn.current = null; changePanel(categories.length ? 'categories' : null); if (!categories.length) focusTitle(); }}><Plus className="w-4 h-4"/>일정 등록하기</button></div>
    </section>
    {(expanded || panel) && <>
      <div data-composer-backdrop className="absolute inset-0 z-10 bg-black/10 touch-none" aria-hidden="true" onPointerDown={backdropDown} onClick={backdropClick}/>
      <section ref={composerSurface} data-quick-composer data-keyboard-dock data-composer-mode={panel || 'input'} aria-label={panel && panel !== 'presets' ? '간편 등록 설정' : '간편 일정 입력'} className="quick-dock absolute z-20 mx-auto max-w-xl max-h-[min(75dvh,var(--modal-height,100dvh))] flex flex-col overflow-hidden rounded-3xl border border-app-line bg-app-canvas shadow-xl">
        <div className="relative flex shrink-0 items-center px-4 pt-2"><span aria-hidden="true" className="absolute left-1/2 top-3 h-1 w-10 -translate-x-1/2 rounded-full bg-app-outline"/><button type="button" aria-label="간편 등록 닫기" className={button+' ml-auto'} onClick={closeComposer}><X className="h-4 w-4"/></button></div>
        {guard.confirming && <DiscardPrompt onContinue={guard.cancel} onDiscard={guard.discard}/>}
        {error && <p role="alert" className="px-4 py-1 text-xs text-[#C4476B]">{error}</p>}
        {panel && panel !== 'presets' ? <div data-schedule-panel={panel} className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4">
          <div className="flex items-center gap-2"><button type="button" aria-label="간편 입력으로" onClick={back} className={button}><ArrowLeft className="h-4 w-4"/></button><h3 className="text-sm font-semibold">{panel === 'categories' ? '카테고리 선택' : panel === 'categoryManage' ? '카테고리 관리' : panel === 'options' ? '빠른 등록 옵션' : panel === 'repeat' ? '반복' : '프리셋'}</h3></div>
        {panel === 'repeat' && <div className="pt-3 space-y-3"><RepeatPicker idPrefix="quick" value={draft.repeat || NO_REPEAT} onChange={repeat => update({ repeat })} date={date} /><button type="button" className="w-full min-h-10 rounded-xl bg-app-accent-ink text-white text-sm font-semibold" onClick={() => { const problem = draft.repeat ? repeatError(draft.repeat, date) : ''; if (problem) { setError(problem); return; } changePanel(null); focusTitle(); }}>반복 적용</button></div>}

        {panel === 'presetManage' && <div className="pt-3"><PhraseManager hideSearch presets={presets} presetGroups={settings.presetGroups || []} initialMode="manage" onSavePreset={props.onSavePreset} onDeletePreset={props.onDeletePreset} onReorderPresets={props.onReorderPresets} onDirtyChange={setPanelDirty} onBusyChange={setPanelBusy} /></div>}
        {panel === 'categoryManage' && <div className="pt-3"><CategoryManager categories={categories} schedules={props.categorySchedules} onSaveCategory={props.onSaveCategory} onDeleteCategory={async id => { await props.onDeleteCategory(id); if (draft.category === id) update({ category: '' }); }} onReorderCategories={props.onReorderCategories} onCreated={id => { update({ category: id }); changePanel(categoryReturn.current);if(!categoryReturn.current)focusTitle(); }} onDirtyChange={setPanelDirty} onBusyChange={setPanelBusy} /></div>}
        {panel === 'categories' && <div className="pt-3 pb-3 space-y-2"><div className="flex justify-between items-center"><p className="text-xs text-app-muted">일정의 카테고리를 선택하세요</p><button type="button" className={button} onClick={() => changePanel('categoryManage')}>편집</button></div><CategoryGrid categories={categories} value={draft.category} onChange={selectCategory}/><button type="button" aria-pressed={!draft.category} className={button+' w-full border border-app-line bg-white'} onClick={()=>selectCategory('')}>카테고리 없이 등록 (미분류)</button></div>}
        {panel === 'options' && <div className="pt-3 space-y-3"><p className="text-xs text-app-muted">{formatKoreanDate(date)} · 여러 날짜 등록은 상세 등록에서 설정하세요.</p><label className="flex items-center gap-2 text-sm min-h-9"><input type="checkbox" checked={draft.timed} onChange={e => update({ timed: e.target.checked })} />시간 지정</label>{draft.timed && <div className="flex items-center gap-2"><TimeField label="시작 시간" value={draft.startTime} onChange={startTime => update({ startTime, endTime: hourAfter(startTime) })} /><span>~</span><TimeField label="종료 시간" value={draft.endTime} onChange={endTime => update({ endTime })} /></div>}<button type="button" className={button + ' border border-app-line w-full text-left'} aria-label="카테고리 선택" onClick={() => {categoryReturn.current='options';changePanel('categories');}}>{categories.find(c => c.id === draft.category)?.name || '카테고리 선택하세요'}</button><NextWordBar field={memoInput} value={draft.memo} label="메모 다음 말 추천" onChange={memo => update({ memo })} /><textarea ref={memoInput} aria-label="빠른 등록 메모" placeholder="메모" className="w-full min-h-16 p-2 text-base border border-app-line rounded-xl" value={draft.memo} onChange={e => update({ memo: e.target.value })} /><button type="button" className={button} onClick={() => { props.onDetails({ title: draft.title, date, category: draft.category, isImportant: draft.isImportant, startTime: draft.timed || draft.record ? draft.startTime : '', endTime: draft.timed || draft.record ? draft.endTime : '', memo: draft.memo, titleBlocks: draft.blocks, ...(draft.record ? { record: draft.record } : {}) }, () => update({ title: '', blocks: undefined, isImportant: false, memo: '', record: undefined })); }}>상세 등록 열기</button></div>}
        </div> : <>
        {panel === 'presets' && <div data-composer-presets data-schedule-panel="presets" className="min-h-0 max-h-48 overflow-y-auto overscroll-contain px-4 pb-2" onPointerDownCapture={event=>{if(document.activeElement===input.current && (event.target as Element).closest('button, summary'))event.preventDefault();}}><InlinePresetPicker suggest={{ schedules: props.categorySchedules, date, time: draft.timed ? draft.startTime : undefined }} selectedBlocks={draft.blocks || []} options={<label className="text-xs flex items-center gap-2">적용 방식<select aria-label="프리셋 적용 방식" className="min-h-9 border rounded-lg bg-white px-2" value={presetApplyMode} onChange={e=>setPresetApplyMode(e.target.value as 'replace'|'append')}><option value="replace">제목 교체</option><option value="append">이어 붙이기</option></select></label>} presets={presets} presetGroups={settings.presetGroups || []} dragProps={presetDrag} onAdd={(_,preset)=>apply(preset)} onManage={()=>changePanel('presetManage')} onClose={()=>{changePanel(null);focusTitle();}}/></div>}
        <div ref={dropArea} data-preset-drop className={'shrink-0 px-4 pb-3 min-w-0 ' + (dropOver ? 'bg-app-soft' : '')} onDragOver={event => { if (event.dataTransfer.types.includes('application/x-minially-preset')) { event.preventDefault(); setDropOver(true); } }} onDragLeave={() => setDropOver(false)} onDrop={event => { const preset = presets.find(item => item.id === event.dataTransfer.getData('application/x-minially-preset')); if (preset) { event.preventDefault(); apply(preset); } setDropOver(false); }}>
          <form data-composer-input aria-label="빠른 일정 등록" className="min-w-0 space-y-2" onSubmit={event => { event.preventDefault(); void save(); }}>
            <NextWordBar field={input} value={draft.title} hidden={panel === 'presets'} label="제목 다음 말 추천" onChange={title => update({ title, blocks: undefined })} /><div className="flex items-center gap-1.5"><input data-quick-title ref={input} aria-label="빠른 일정 제목" placeholder="일정 제목을 적으세요" enterKeyHint="send" autoComplete="off" readOnly={saving} value={draft.title} onChange={event => update({title:event.target.value,blocks:undefined})} onCompositionStart={() => {composing.current=true;}} onCompositionEnd={() => {composing.current=false;}} onKeyDown={event => {if(event.key==='Enter'&&(event.nativeEvent.isComposing||event.keyCode===229||composing.current))event.preventDefault();}} className="w-full min-w-0 min-h-11 px-1 text-base bg-transparent text-app-ink placeholder:text-app-muted focus:outline-none"/>{props.onPhoto && <button type="button" data-photo-entry aria-label="글·사진으로 일정 넣기" title="글·사진으로 일정 넣기" disabled={saving} onClick={props.onPhoto} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-app-accent bg-app-soft text-[#7E4560]"><ScanText className="h-5 w-5" aria-hidden="true" /></button>}</div>
            {draft.blocks && <div className="max-h-24 overflow-y-auto overscroll-contain"><TitleBlockEditor compact editable hideWordInput blocks={draft.blocks} word="" onWordChange={()=>{}} onChange={blocks=>update({blocks,title:blocks.map(block=>block.text).join(' ')})}/></div>}
            <div className="flex flex-wrap items-center gap-0.5">
              <span className="inline-flex min-h-9 items-center gap-1 rounded-full bg-white px-1.5 text-xs text-app-accent-ink"><Calendar className="h-4 w-4"/>{date.slice(5).split('-').map(Number).join('/')}</span>
              <button type="button" aria-label="중요 일정" aria-pressed={draft.isImportant} className={tool} disabled={saving} onClick={()=>update({isImportant:!draft.isImportant})}><Star className={'h-4 w-4 text-app-accent-ink '+(draft.isImportant?'fill-current':'')}/></button>
              <button type="button" className={tool+' text-app-accent-ink'} disabled={saving} aria-expanded={panel==='presets'} onPointerDown={event=>{if(document.activeElement===input.current)event.preventDefault();}} onClick={()=>changePanel(panel==='presets'?null:'presets')}>프리셋</button>
              <button type="button" aria-label="빠른 등록 카테고리 선택" className={tool+' inline-flex items-center gap-1 rounded-full bg-white'} disabled={saving} onClick={()=>{categoryReturn.current=null;changePanel('categories');}}><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{background:categories.find(cat=>cat.id===category)?.color}}/><span className="max-w-[4.5rem] truncate">{categories.find(cat=>cat.id===category)?.name || '미분류'}</span>{suggested && <span className="text-xs text-app-muted" title={suggested.reason}>추천</span>}</button>
              <button type="button" aria-label={'반복 설정: ' + (draft.repeat ? describeRepeat(draft.repeat, date) : '반복 없음')} title="반복" className={tool + ' inline-flex items-center gap-1' + (draft.repeat && draft.repeat.frequency !== 'none' ? ' rounded-full bg-white text-app-accent-ink' : '')} disabled={saving} onClick={() => changePanel('repeat')}><Repeat className="h-4 w-4 text-app-accent-ink"/>{draft.repeat && draft.repeat.frequency !== 'none' && <span className="max-w-[9rem] truncate">{describeRepeat(draft.repeat, date)}</span>}</button>
              <button type="button" aria-label="녹음 알림" title="녹음 알림" aria-pressed={!!draft.record} className={tool+(draft.record?' bg-app-soft ring-1 ring-app-accent':'')} disabled={saving} onClick={()=>update(draft.record?{record:undefined}:{record:{}})}><Mic className="h-4 w-4 text-app-accent-ink"/></button>
              <button type="button" aria-label="상세 옵션" title="상세 옵션" className={tool} disabled={saving} onClick={()=>changePanel('options')}><SlidersHorizontal className="h-4 w-4 text-app-accent-ink"/></button>
              <button type="submit" disabled={saving||!draft.title.trim()} className="ml-auto min-h-9 rounded-full bg-app-accent-ink px-3 text-xs font-semibold text-white disabled:opacity-40">{saving?'저장 중':'등록'}</button>
            </div>
            {draft.record && <div data-quick-record className="rounded-xl border border-app-line bg-white px-3 py-2 space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-app-accent-ink"><Mic aria-hidden="true" className="h-3.5 w-3.5"/>녹음 알림 · 시작 시각에 알려 줘요</p>
              <div className="flex items-center gap-2"><TimeField label="시작 시간" value={draft.startTime} onChange={startTime => update({ startTime, endTime: hourAfter(startTime) })} /><span className="text-xs text-app-muted">~</span><TimeField label="종료 시간" value={draft.endTime} onChange={endTime => update({ endTime })} /></div>
              <RecordField bare value={draft.record} onChange={record => update({ record: record ?? undefined })} allDay={false} />
            </div>}
            {oldTitle !== null && <button type="button" className={button} aria-label="이전 제목 복구" onClick={()=>{update({title:oldTitle.text,blocks:oldTitle.blocks});setOldTitle(null);focusTitle();}}><RotateCcw className="h-4 w-4"/></button>}
          </form>
        </div></>}
      </section>
    </>}
  </div>;
}
