import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, Mic, X } from 'lucide-react';
import type { Schedule } from '../../types';
import { alarmAt, alarmState, isAppleMobile, isRecordTime, runAlarmShortcut, runRecordShortcut, shortWhen, useRecordAlarms } from '../../utils/recordAlarm';

const HIDE = 'minially.recordAlarm.later';
const readHidden = () => { try { return new Set<string>(JSON.parse(sessionStorage.getItem(HIDE) || '[]')); } catch { return new Set<string>(); } };

/** 녹음 알림을 켠 일정: 녹음할 때(시작 10분 전~끝)면 '지금 녹음 시작', 아직 아이폰 알림을 안 넣었거나 시각이 바뀌었으면 '아이폰 알림 넣기'를 화면 위에 한 줄.
 *  누를 때만 단축어를 연다(마이크를 앱이 켜지 않음). '나중에'는 이번 사용 동안만 숨긴다 */
export function RecordAlarmBar({ schedules, hidden }: { schedules: Schedule[]; hidden?: boolean }) {
  const store = useRecordAlarms();
  const [later, setLater] = useState(readHidden);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 30000); return () => clearInterval(t); }, []);
  if (hidden || !isAppleMobile()) return null;
  const byId = new Map(schedules.map(s => [s.id, s]));
  type Item = { key: string; kind: 'record' | 'set' | 'stale'; at: string; title: string; place?: string; run: () => void };
  const items: Item[] = [];
  for (const [id, entry] of Object.entries(store)) {
    const s = byId.get(id);
    if (!s || !entry.on) continue;
    const at = alarmAt(s.date, s.startTime);
    if (!at) continue;
    if (isRecordTime(s.date, s.startTime, s.endTime)) { items.push({ key: 'rec' + id + at, kind: 'record', at, title: s.title, place: entry.place, run: runRecordShortcut }); continue; }
    const st = alarmState(at, entry);
    if (st === 'ready' || st === 'stale') items.push({ key: id + at, kind: st === 'ready' ? 'set' : 'stale', at, title: s.title, place: entry.place, run: () => runAlarmShortcut(s) });
  }
  const shown = items.filter(i => !later.has(i.key)).sort((a, b) => (a.kind === 'record' ? 0 : 1) - (b.kind === 'record' ? 0 : 1) || a.at.localeCompare(b.at));
  const item = shown[0];
  if (!item) return null;
  const hide = () => { const next = new Set(later); next.add(item.key); setLater(next); try { sessionStorage.setItem(HIDE, JSON.stringify([...next])); } catch { /* 이번만 */ } };
  const text = item.kind === 'record' ? '지금 녹음 시작' : item.kind === 'stale' ? '시간 바뀜 · 알림 다시 넣기' : '아이폰 알림 넣기';
  const Icon = item.kind === 'record' ? Mic : Bell;
  return createPortal(<div role="region" aria-label="녹음 알림" style={{ top: 'max(12px, env(safe-area-inset-top, 0px))' }} className="fixed left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-24px)] max-w-sm shadow-lg rounded-2xl border border-app-outline bg-white px-3 py-2 flex items-center gap-2">
    <span aria-hidden="true" className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center ${item.kind === 'record' ? 'bg-app-accent-ink text-white' : 'bg-app-soft text-app-accent-ink'}`}><Icon className="w-4 h-4" /></span>
    <p className="min-w-0 flex-1 text-xs leading-4"><span className="block text-app-muted truncate">{item.kind === 'record' ? '지금' : shortWhen(item.at)}{item.place ? ` · ${item.place}` : ''}{shown.length > 1 ? ` · 외 ${shown.length - 1}개` : ''}</span><b className="block truncate text-app-ink">{item.title}</b></p>
    <button type="button" className="shrink-0 min-h-9 px-3 rounded-lg bg-app-accent-ink text-white text-xs font-semibold" onClick={item.run}>{text}</button>
    <button type="button" aria-label="녹음 알림 나중에" className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-app-muted" onClick={hide}><X className="w-4 h-4" /></button>
  </div>, document.body);
}
