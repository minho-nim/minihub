import React from 'react';
import { Mic } from 'lucide-react';
import { alarmAt, alarmIsFuture, alarmState, runAlarmShortcut, shortWhen, useRecordAlarms } from '../../utils/recordAlarm';

/** 일정 창의 '녹음 알람'(아이폰에서만, 시간 있는 일정만). 켜고 저장하면 일정 하루 전부터 '아이폰 알람 맞추기'를 누를 수 있다 */
export function RecordAlarmField({ id, title, date, startTime, allDay, on, onChange }: { id: string; title: string; date: string; startTime: string; allDay: boolean; on: boolean; onChange: (on: boolean) => void }) {
  const store = useRecordAlarms();
  if (allDay) return null;
  const entry = store[id], at = alarmAt(date, startTime), state = alarmState(at, entry);
  const btn = 'min-h-9 px-3 rounded-lg text-xs font-semibold';
  return <div data-record-alarm className="rounded-xl border border-app-line bg-app-canvas px-3 py-2 space-y-2">
    <label className="flex items-start gap-2 min-h-9 cursor-pointer">
      <input type="checkbox" className="mt-1" checked={on} onChange={e => onChange(e.target.checked)} />
      <span className="min-w-0 flex-1"><span className="flex items-center gap-1 text-xs font-semibold text-app-ink"><Mic aria-hidden="true" className="w-3.5 h-3.5" />녹음 알람</span>
        <span className="block text-xs text-app-muted">시작 1분 전 아이폰 알람이 울려요. ‘중단’을 누르면 음성 메모가 녹음해요(녹음은 아이폰에만).</span></span>
    </label>
    {on && at && <div className="flex flex-wrap items-center gap-2">
      {state === 'ready' && <button type="button" className={btn + ' bg-app-accent-ink text-white'} onClick={() => runAlarmShortcut('set', { id, title, date, startTime })}>아이폰 알람 맞추기 · {shortWhen(at)}</button>}
      {state === 'stale' && <button type="button" className={btn + ' bg-app-accent-ink text-white'} onClick={() => runAlarmShortcut('set', { id, title, date, startTime })}>알람 다시 맞추기 · {shortWhen(at)}</button>}
      {state === 'set' && <p role="status" className="text-xs text-app-muted">맞춘 알람 · {shortWhen(at)}</p>}
      {state === 'later' && <p className="text-xs text-app-muted">아이폰 알람은 날짜를 정할 수 없어 일정 하루 전부터 맞출 수 있어요. 그때 화면 위에 알려 드려요.</p>}
      {state === 'past' && <p className="text-xs text-app-muted">이미 지난 시각이에요.</p>}
    </div>}
    {!on && entry?.set && alarmIsFuture(entry.set) && <button type="button" className={btn + ' bg-app-soft text-app-accent-ink'} onClick={() => runAlarmShortcut('off', { id, title, date, startTime }, entry.set)}>맞춰 둔 아이폰 알람 끄기 · {shortWhen(entry.set)}</button>}
  </div>;
}
