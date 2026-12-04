import { useEffect, useState } from 'react';
import type { Schedule } from '../types';

// 녹음 알람(2026-12-04 소유자 "선택한 일정에 녹음 하라고 내 손으로 아이폰의 알람 버튼만 딱 누르면", 시안대로).
// 미니어리는 마이크를 켜지 않는다. 일정 시작 1분 전 아이폰 시계 알람을 단축어로 맞춰 주고, 소유자가 알람 '중단'을 누르면
// 소유자가 만든 단축어 자동화가 음성 메모 녹음을 시작한다. 녹음 파일은 아이폰에만 있다.
// 켜 둔 일정·맞춘 시각은 이 기기에만 기억한다(알람은 그 아이폰에만 있으므로 동기화하지 않음).
// 아이폰 시계 알람은 날짜를 정할 수 없어(다음 그 시각에 울림) 일정 24시간 전부터만 맞춘다.

export const SHORTCUT_SET = '미니어리 녹음 알람';
export const SHORTCUT_OFF = '미니어리 녹음 알람 끄기';
export const SHORTCUT_RECORD = '미니어리 녹음 시작';
const KEY = 'minially.recordAlarm';
const EVENT = 'minially-record-alarm';
const WINDOW_MS = 24 * 3600000;

export interface RecordAlarmEntry { on: boolean; set?: string /* 맞춘 알람 'YYYY-MM-DD HH:mm' */; title?: string }
type Store = Record<string, RecordAlarmEntry>;

export const isAppleMobile = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

function read(): Store {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
}
function write(store: Store) {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* 기억만 못 함 */ }
  window.dispatchEvent(new Event(EVENT));
}
export function getRecordAlarm(id: string): RecordAlarmEntry | undefined { return read()[id]; }
export function setRecordAlarm(id: string, entry: RecordAlarmEntry | null) {
  const store = read();
  if (entry) store[id] = entry; else delete store[id];
  write(store);
}
/** 켜 둔 일정 목록이 바뀌면 다시 그린다 */
export function useRecordAlarms(): Store {
  const [store, setStore] = useState<Store>(read);
  useEffect(() => {
    const on = () => setStore(read());
    window.addEventListener(EVENT, on); window.addEventListener('storage', on);
    return () => { window.removeEventListener(EVENT, on); window.removeEventListener('storage', on); };
  }, []);
  return store;
}

/** 알람 시각: 일정 시작 1분 전 'YYYY-MM-DD HH:mm'. 시간 없는 일정은 null */
export function alarmAt(date: string, startTime?: string): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(startTime || '');
  if (!m || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [y, mo, d] = date.split('-').map(Number);
  const t = new Date(y, mo - 1, d, Number(m[1]), Number(m[2]) - 1);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}`;
}
const atMs = (at: string) => { const [d, hm] = at.split(' '); const [y, mo, day] = d.split('-').map(Number); const [h, mi] = hm.split(':').map(Number); return new Date(y, mo - 1, day, h, mi).getTime(); };

export type AlarmState = 'none' | 'later' | 'ready' | 'set' | 'stale' | 'past';
/** none: 시간 없음 · later: 아직 하루 넘게 남음 · ready: 지금 맞출 수 있음 · set: 맞춤 · stale: 일정 시각이 바뀌어 다시 맞춰야 함 · past: 지남 */
export function alarmState(at: string | null, entry: RecordAlarmEntry | undefined, now = Date.now()): AlarmState {
  if (!at) return 'none';
  const t = atMs(at);
  if (t <= now) return 'past';
  if (entry?.set === at) return 'set';
  if (t - now > WINDOW_MS) return entry?.set ? 'stale' : 'later';
  return entry?.set ? 'stale' : 'ready';
}

const label = (title: string) => (title.trim() || '일정').slice(0, 30);
/** 단축어로 넘기는 글: 'HH:mm|일정 이름' (단축어가 '|'로 나눠 알람 시각·이름으로 쓴다) */
export function shortcutUrl(kind: 'set' | 'off', at: string, title: string) {
  const name = kind === 'set' ? SHORTCUT_SET : SHORTCUT_OFF;
  const text = `${at.slice(11)}|${label(title)}`;
  return `shortcuts://run-shortcut?name=${encodeURIComponent(name)}&input=text&text=${encodeURIComponent(text)}`;
}
/** 소유자가 누를 때만 단축어를 연다(앱이 몰래 맞추지 않음). 맞췄다고 기억한다 */
export function runAlarmShortcut(kind: 'set' | 'off', schedule: Pick<Schedule, 'id' | 'title' | 'date' | 'startTime'>, offAt?: string) {
  const at = kind === 'off' && offAt ? offAt : alarmAt(schedule.date, schedule.startTime);
  if (!at) return;
  if (kind === 'set') setRecordAlarm(schedule.id, { on: true, set: at, title: schedule.title });
  else setRecordAlarm(schedule.id, null);
  window.location.href = shortcutUrl(kind, at, schedule.title);
}
export const shortWhen = (at: string, now = new Date()) => {
  const [d, hm] = at.split(' ');
  const p = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
  const tm = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrow = `${tm.getFullYear()}-${p(tm.getMonth() + 1)}-${p(tm.getDate())}`;
  return `${d === today ? '오늘' : d === tomorrow ? '내일' : `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`} ${hm}`;
};

/** 저장할 때: 켬은 기억(맞춘 시각은 그대로), 끔인데 이미 맞춘 알람이 남아 있으면 '끄기'를 보여 주려고 남긴다 */
export function saveRecordChoice(id: string, title: string, on: boolean) {
  const prev = getRecordAlarm(id);
  if (on) setRecordAlarm(id, { on: true, set: prev?.set, title });
  else if (prev?.set && atMs(prev.set) > Date.now()) setRecordAlarm(id, { on: false, set: prev.set, title: prev.title || title });
  else if (prev) setRecordAlarm(id, null);
}
export const alarmIsFuture = (at?: string) => !!at && atMs(at) > Date.now();
