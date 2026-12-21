import { useEffect } from 'react';

// PC에서 키보드만으로 쓰기 위한 단축키. 입력 중이거나 팝업이 열려 있으면 동작하지 않는다.
export interface ShortcutActions {
  newSchedule: () => void;
  search: () => void;
  settings: () => void;
  today: () => void;
  calendarTab: () => void;
  tasksTab: () => void;
  notesTab: () => void;
  isNotes: boolean;
  todaySchedules: () => void;
  help: () => void;
  isCalendar: boolean;
}

export const SHORTCUTS: [string, string][] = [
  ['N', '새 일정 / 메모에서는 새 메모'],
  ['Ctrl + F  ·  Ctrl + K  ·  /', '일정 검색 / 메모에서는 메모 검색(Ctrl + K는 미니로그·미니허브의 빠른 찾기와 같은 키)'],
  ['← / →', '이전 / 다음 달(주)'],
  ['T', '오늘로 이동'],
  ['M / W', '월간 / 주간 보기'],
  ['1 / 2 / 3', '캘린더 / 할 일 / 메모'],
  ['D', '오늘 일정 보기'],
  ['Ctrl + ,', '설정'],
  ['?', '단축키 도움말'],
  ['Esc', '입력 칸에서 나와 단축키 다시 쓰기'],
];

function typing(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}

const modalOpen = () => !!document.querySelector('[role="dialog"][aria-modal="true"], [role="dialog"][aria-label="날짜별 일정"]');
// 2026-12-21 소유자 '단축키도 잘 안돼': 한글 입력 상태에서는 e.key가 'Process'나 자모로 와서 놓쳤다 → 자판 위치(e.code)로 읽는다
const CODE_KEYS: Record<string, string> = { KeyN: 'n', KeyD: 'd', KeyT: 't', KeyM: 'm', KeyW: 'w', KeyF: 'f', KeyK: 'k', Digit1: '1', Digit2: '2', Digit3: '3', Numpad1: '1', Numpad2: '2', Numpad3: '3', Comma: ',' };
const JAMO: Record<string, string> = { 'ㅜ': 'n', 'ㅇ': 'd', 'ㅅ': 't', 'ㅡ': 'm', 'ㅈ': 'w', 'ㄹ': 'f', 'ㅏ': 'k' };
export function shortcutKey(e: Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey'>): string {
  if (e.code === 'Slash') return e.shiftKey ? '?' : '/';
  if (CODE_KEYS[e.code]) return CODE_KEYS[e.code];
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  return JAMO[key] ?? key;
}
const click = (name: string) => document.querySelector<HTMLButtonElement>(`[data-shortcut="${name}"]`)?.click();

export function useKeyboardShortcuts(actions: ShortcutActions) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const ctrl = e.ctrlKey || e.metaKey, key = shortcutKey(e);
      if (actions.isNotes && ctrl && !e.altKey && ['f', 'k'].includes(key) && !modalOpen()) { e.preventDefault(); click('notes-search'); return; }
      if (typing(e.target)) {
        // 입력 칸에서 Esc를 누르면 칸에서 나와 단축키를 다시 쓸 수 있게 한다(글자 조합 중·팝업 안에서는 그대로)
        if (e.key === 'Escape' && !e.isComposing && !modalOpen() && !ctrl && !e.altKey) (e.target as HTMLElement).blur();
        return;
      }
      if (ctrl && !e.altKey && ['f', 'k'].includes(key)) { if (modalOpen()) return; e.preventDefault(); actions.search(); return; }
      if (ctrl && key === ',') { e.preventDefault(); actions.settings(); return; }
      if (ctrl || e.altKey || modalOpen()) return;
      if (e.shiftKey && key !== '?') return;
      const run = (fn: () => void) => { e.preventDefault(); fn(); };
      switch (key) {
        case 'n': return run(actions.isNotes ? () => click('notes-new') : actions.newSchedule);
        case '/': return run(actions.isNotes ? () => click('notes-search') : actions.search);
        case '?': return run(actions.help);
        case '1': return run(actions.calendarTab);
        case '2': return run(actions.tasksTab);
        case '3': return run(actions.notesTab);
        case 'd': return run(actions.todaySchedules);
        case 't': return run(actions.today);
        case 'm': if (actions.isCalendar) run(() => click('month')); return;
        case 'w': if (actions.isCalendar) run(() => click('week')); return;
        case 'ArrowLeft': if (actions.isCalendar) run(() => click('prev')); return;
        case 'ArrowRight': if (actions.isCalendar) run(() => click('next')); return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [actions]);
}
