import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Mic, X } from 'lucide-react';
import type { Schedule } from '../../types';
import { isAppleMobile, isRecordTime } from '../../utils/recordAlarm';
import { cleanRecord } from '../../utils/recordDue';
import type { RecordOpen } from '../../utils/recordPush';

const HIDE = 'minially.recordAlarm.later';
const readHidden = () => { try { return new Set<string>(JSON.parse(sessionStorage.getItem(HIDE) || '[]')); } catch { return new Set<string>(); } };

/** 앱을 열어 둔 휴대폰에서: 녹음 알림을 켠 일정이 녹음할 때(시작 10분 전~끝)면 화면 위에 한 줄. 누르면 장소 확인·녹음 시작 창.
 *  (예전 '아이폰 미리 알림 넣기' 줄은 뺐다. 알림은 서버 웹 푸시가 보낸다) '나중에'는 이번 사용 동안만 숨긴다 */
export function RecordAlarmBar({ schedules, hidden, onOpen }: { schedules: Schedule[]; hidden?: boolean; onOpen: (info: RecordOpen) => void }) {
  const [later, setLater] = useState(readHidden);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 30000); return () => clearInterval(t); }, []);
  if (hidden || !isAppleMobile()) return null;
  const items = schedules
    .filter(s => !s.completed && !s.spanOf && s.record && isRecordTime(s.date, s.startTime, s.endTime) && !later.has(`${s.id}@${s.date} ${s.startTime}`))
    .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
  const s = items[0];
  if (!s) return null;
  const rec = cleanRecord(s.record) ?? {};
  const key = `${s.id}@${s.date} ${s.startTime}`;
  const hide = () => { const next = new Set(later); next.add(key); setLater(next); try { sessionStorage.setItem(HIDE, JSON.stringify([...next])); } catch { /* 이번만 */ } };
  const open = () => onOpen({ id: s.id, title: s.title, place: rec.place ?? '', ...(rec.lat !== undefined && rec.lng !== undefined ? { lat: rec.lat, lng: rec.lng } : {}) });
  return createPortal(<div role="region" aria-label="녹음 알림" style={{ top: 'max(12px, env(safe-area-inset-top, 0px))' }} className="fixed left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-24px)] max-w-sm shadow-lg rounded-2xl border border-app-outline bg-white px-3 py-2 flex items-center gap-2">
    <span aria-hidden="true" className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center bg-app-accent-ink text-white"><Mic className="w-4 h-4" /></span>
    <p className="min-w-0 flex-1 text-xs leading-4"><span className="block text-app-muted truncate">지금{rec.place ? ` · ${rec.place}` : ''}{items.length > 1 ? ` · 외 ${items.length - 1}개` : ''}</span><b className="block truncate text-app-ink">{s.title}</b></p>
    <button type="button" className="shrink-0 min-h-9 px-3 rounded-lg bg-app-accent-ink text-white text-xs font-semibold" onClick={open}>녹음하기</button>
    <button type="button" aria-label="녹음 알림 나중에" className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-app-muted" onClick={hide}><X className="w-4 h-4" /></button>
  </div>, document.body);
}
