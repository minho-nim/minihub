import React, { useState } from 'react';
import { Bell } from 'lucide-react';
import type { AppSettings } from '../../types';
import { notificationSupported } from '../../hooks/useScheduleReminders';

// 공통 일정 알림(설정 창). 소유자 결정(2026-11-30, 시안 1A): 한 줄 스위치 + 붙은 시간 버튼으로 컴팩트하게.
const LEADS = [0, 5, 10, 30, 60];
const leadLabel = (m: number) => (m === 0 ? '시작' : m === 60 ? '1시간' : `${m}분`);

export const ReminderSetting: React.FC<{ settings: AppSettings; onChange: (next: AppSettings) => void }> = ({ settings, onChange }) => {
  const reminder = settings.reminder ?? { enabled: false, minutesBefore: 10 };
  const [note, setNote] = useState('');
  const supported = notificationSupported();
  const permission = supported ? Notification.permission : 'denied';

  const toggle = async () => {
    if (!supported) return;
    if (!reminder.enabled) {
      const result = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (result !== 'granted') { setNote('알림이 차단되어 있어요. 브라우저 주소창 왼쪽의 사이트 설정에서 알림을 허용해 주세요.'); return; }
    }
    setNote('');
    onChange({ ...settings, reminder: { ...reminder, enabled: !reminder.enabled } });
  };
  const state = !supported ? '이 브라우저는 알림을 지원하지 않아요' : !reminder.enabled ? '꺼짐' : permission === 'granted' ? '켜짐 · 이 기기 허용됨' : '켜짐 · 이 기기에서 알림이 막혀 있어요';

  return (
    <div className="px-3 py-2 bg-app-canvas border border-app-line rounded-xl space-y-1.5" title="시간이 있는 오늘 일정을 시작 전에 알려 줘요. 미니어리가 열려 있을 때만 알려요(PC 앱은 창을 내려 둬도 돼요).">
      <div className="flex items-center gap-2 min-w-0">
        <p className="shrink-0 text-xs font-bold text-app-ink inline-flex items-center gap-1"><Bell className="w-3.5 h-3.5" aria-hidden="true" />일정 알림</p>
        <p className={`flex-1 min-w-0 truncate text-xs ${reminder.enabled && permission !== 'granted' ? 'text-red-600' : 'text-app-muted'}`}>{state}</p>
        <button type="button" role="switch" aria-checked={reminder.enabled} aria-label="일정 알림" disabled={!supported} onClick={() => void toggle()}
          className={`shrink-0 inline-flex items-center w-9 h-5 !min-h-0 p-0.5 rounded-full transition-colors cursor-pointer disabled:opacity-50 ${reminder.enabled ? 'bg-app-accent-ink' : 'bg-app-line'}`}>
          <span aria-hidden="true" className={`block w-4 h-4 rounded-full bg-white shadow transition-transform ${reminder.enabled ? 'translate-x-4' : 'translate-x-0'}`} />
        </button>
      </div>
      {reminder.enabled && (
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 text-xs text-app-muted">언제</span>
          <div role="radiogroup" aria-label="공통 알림 시간" className="flex min-w-0 overflow-x-auto rounded-lg border border-app-line bg-white [scrollbar-width:none]">
            {LEADS.map((m, i) => {
              const on = reminder.minutesBefore === m;
              return (
                <button key={m} type="button" role="radio" aria-checked={on} aria-label={m === 0 ? '시작할 때' : m === 60 ? '1시간 전' : `${m}분 전`} onClick={() => onChange({ ...settings, reminder: { ...reminder, minutesBefore: m } })}
                  className={`shrink-0 px-2 min-h-7 text-xs whitespace-nowrap cursor-pointer ${i ? 'border-l border-app-line' : ''} ${on ? 'bg-app-accent-ink text-white font-bold' : 'text-app-muted hover:text-app-ink'}`}>{leadLabel(m)}</button>
              );
            })}
          </div>
        </div>
      )}
      <p className="text-xs text-app-muted leading-5">미니어리가 실행 중일 때 이 기기에서 알려요. PC 앱은 창을 내려 둬도 돼요. 녹음 알림의 서버 알림은 별도로 설정해요.</p>
      {!supported && <p className="text-xs text-app-muted">아이폰은 홈 화면에 추가한 앱에서만 알림을 쓸 수 있어요.</p>}
      {note && <p role="status" className="text-xs text-red-600">{note}</p>}
    </div>
  );
};
