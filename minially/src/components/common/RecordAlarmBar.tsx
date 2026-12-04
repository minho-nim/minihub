import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Mic, X } from 'lucide-react';
import type { Schedule } from '../../types';
import { alarmAt, alarmIsFuture, alarmState, isAppleMobile, runAlarmShortcut, shortWhen, useRecordAlarms } from '../../utils/recordAlarm';

const HIDE = 'minially.recordAlarm.later';
const readHidden = () => { try { return new Set<string>(JSON.parse(sessionStorage.getItem(HIDE) || '[]')); } catch { return new Set<string>(); } };

/** 녹음 알람을 켠 일정이 하루 안으로 다가왔는데 아이폰 알람을 아직 안 맞췄거나(또는 시각이 바뀜), 끈·지운 일정의 알람이 남아 있으면 화면 위에 한 줄.
 *  누를 때만 단축어를 연다. '나중에'는 이번 사용 동안만 숨긴다 */
export function RecordAlarmBar({ schedules, hidden }: { schedules: Schedule[]; hidden?: boolean }) {
  const store = useRecordAlarms();
  const [later, setLater] = useState(readHidden);
  if (hidden || !isAppleMobile()) return null;
  const byId = new Map(schedules.map(s => [s.id, s]));
  type Item = { key: string; kind: 'set' | 'stale' | 'off'; at: string; title: string; run: () => void };
  const items: Item[] = [];
  for (const [id, entry] of Object.entries(store)) {
    const s = byId.get(id);
    if (s && entry.on) {
      const at = alarmAt(s.date, s.startTime), st = alarmState(at, entry);
      if (at && (st === 'ready' || st === 'stale')) items.push({ key: id + at, kind: st === 'ready' ? 'set' : 'stale', at, title: s.title, run: () => runAlarmShortcut('set', s) });
      else if (at && st === 'later' && entry.set && alarmIsFuture(entry.set)) items.push({ key: id + entry.set, kind: 'off', at: entry.set, title: entry.title || s.title, run: () => runAlarmShortcut('off', s, entry.set) });
    } else if (entry.set && alarmIsFuture(entry.set)) {
      items.push({ key: id + entry.set, kind: 'off', at: entry.set, title: entry.title || (s?.title ?? '지운 일정'), run: () => runAlarmShortcut('off', s ?? { id, title: entry.title || '', date: entry.set!.slice(0, 10), startTime: entry.set!.slice(11) }, entry.set) });
    }
  }
  const shown = items.filter(i => !later.has(i.key)).sort((a, b) => a.at.localeCompare(b.at));
  const item = shown[0];
  if (!item) return null;
  const hide = () => { const next = new Set(later); next.add(item.key); setLater(next); try { sessionStorage.setItem(HIDE, JSON.stringify([...next])); } catch { /* 이번만 */ } };
  const text = item.kind === 'set' ? '녹음 알람 맞추기' : item.kind === 'stale' ? '시간이 바뀌었어요 · 알람 다시 맞추기' : '필요 없는 녹음 알람 끄기';
  return createPortal(<div role="region" aria-label="녹음 알람" style={{ top: 'max(12px, env(safe-area-inset-top, 0px))' }} className="fixed left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-24px)] max-w-sm shadow-lg rounded-2xl border border-app-outline bg-white px-3 py-2 flex items-center gap-2">
    <span aria-hidden="true" className="w-8 h-8 shrink-0 rounded-full bg-app-soft text-app-accent-ink flex items-center justify-center"><Mic className="w-4 h-4" /></span>
    <p className="min-w-0 flex-1 text-xs leading-4"><span className="block text-app-muted">{shortWhen(item.at)}{shown.length > 1 ? ` · 외 ${shown.length - 1}개` : ''}</span><b className="block truncate text-app-ink">{item.title}</b></p>
    <button type="button" className="shrink-0 min-h-9 px-3 rounded-lg bg-app-accent-ink text-white text-xs font-semibold" onClick={item.run}>{text}</button>
    <button type="button" aria-label="녹음 알람 나중에" className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-app-muted" onClick={hide}><X className="w-4 h-4" /></button>
  </div>, document.body);
}
