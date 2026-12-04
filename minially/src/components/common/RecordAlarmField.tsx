import React from 'react';
import { Bell, Mic } from 'lucide-react';
import { alarmAt, alarmState, runAlarmShortcut, shortWhen, useRecordAlarms } from '../../utils/recordAlarm';

/** 일정 창의 '녹음 알림'(아이폰에서만, 시간 있는 일정만). 켜면 일정 시작 시각에 아이폰 미리 알림 '녹음 시작'을 넣을 수 있다 */
export function RecordAlarmField({ id, title, date, startTime, allDay, on, onChange, place, onPlace }: { id: string; title: string; date: string; startTime: string; allDay: boolean; on: boolean; onChange: (on: boolean) => void; place: string; onPlace: (v: string) => void }) {
  const store = useRecordAlarms();
  if (allDay) return null;
  const entry = store[id], at = alarmAt(date, startTime), state = alarmState(at, entry);
  const btn = 'min-h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5';
  const run = () => runAlarmShortcut({ id, title, date, startTime }, place.trim());
  return <div data-record-alarm className="rounded-xl border border-app-line bg-app-canvas px-3 py-2 space-y-2">
    <label className="flex items-start gap-2 min-h-9 cursor-pointer">
      <input type="checkbox" className="mt-1" checked={on} onChange={e => onChange(e.target.checked)} />
      <span className="min-w-0 flex-1"><span className="flex items-center gap-1 text-xs font-semibold text-app-ink"><Mic aria-hidden="true" className="w-3.5 h-3.5" />녹음 알림</span>
        <span className="block text-xs text-app-muted">시작 시각에 아이폰 알림 ‘녹음 시작’이 와요. 알림 속 링크를 누르면 음성 메모가 녹음해요(녹음은 아이폰에만).</span></span>
    </label>
    {on && <>
      <label className="block text-xs text-app-muted">녹음할 장소(알림에 같이 보여요)
        <input value={place} onChange={e => onPlace(e.target.value.slice(0, 30))} maxLength={30} placeholder="예: 3층 회의실" className="mt-1 w-full min-h-9 px-2 rounded-lg border border-app-line bg-white text-app-ink text-sm" />
      </label>
      {at && <div className="flex flex-wrap items-center gap-2">
        {state === 'ready' && <button type="button" className={btn + ' bg-app-accent-ink text-white'} onClick={run}><Bell aria-hidden="true" className="w-3.5 h-3.5" />아이폰 알림 넣기 · {shortWhen(at)}</button>}
        {state === 'stale' && <><button type="button" className={btn + ' bg-app-accent-ink text-white'} onClick={run}><Bell aria-hidden="true" className="w-3.5 h-3.5" />알림 다시 넣기 · {shortWhen(at)}</button>
          <p className="text-xs text-app-muted w-full">시간이 바뀌었어요. 예전 알림({shortWhen(entry!.set!)})은 미리 알림 앱에서 지워 주세요.</p></>}
        {state === 'set' && <p role="status" className="text-xs text-app-muted">넣은 알림 · {shortWhen(at)} <button type="button" className="underline underline-offset-2 ml-1" onClick={run}>다시 넣기</button></p>}
        {state === 'past' && <p className="text-xs text-app-muted">이미 지난 시각이에요.</p>}
      </div>}
      <p className="text-xs text-app-muted">처음 한 번은 설정 › 달력 › 녹음 알림에서 단축어 2개를 만들어 주세요.</p>
    </>}
  </div>;
}
