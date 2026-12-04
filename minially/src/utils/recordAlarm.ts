import { useEffect, useState } from 'react';
import type { Schedule } from '../types';

// 녹음 알림(2026-12-04 소유자 "알람이 아니고 알림이야. 그 날 그 시간 그 위치에 있으면 녹음해야 하는데 까먹거나 귀찮아서 못 켠다").
// 미니어리는 마이크를 켜지 않는다. 소유자가 누를 때 단축어 '미니어리 녹음 알림'이 아이폰 미리 알림 앱에
// '녹음 시작: 일정 · 장소'를 일정 시작 시각으로 넣는다(아이폰이 그 시각에 알림을 띄움, 앱을 닫아도 됨).
// 알림을 열어 링크를 누르거나 미니어리 위 '지금 녹음 시작'을 누르면 단축어 '미니어리 녹음 시작'이 음성 메모 녹음을 시작한다.
// 켠 일정·넣은 시각·장소는 이 기기에만 기억한다(미리 알림은 그 아이폰에만 있으므로 동기화하지 않음).
// shortcut: 위치를 자동으로 확인하지는 않는다(알림에 장소를 적어 사람이 판단). 필요해지면 미리 알림 '도착할 때'로 늘린다.

export const SHORTCUT_SET = '미니어리 녹음 알림';
export const SHORTCUT_RECORD = '미니어리 녹음 시작';
const KEY = 'minially.recordAlarm';
const EVENT = 'minially-record-alarm';
/** 시작 10분 전부터 끝(없으면 시작 1시간 뒤)까지 앱 위에 '지금 녹음 시작'을 띄운다 */
const BEFORE_MS = 10 * 60000, AFTER_MS = 60 * 60000;

export interface RecordAlarmEntry { on: boolean; set?: string /* 미리 알림에 넣은 시각 'YYYY-MM-DD HH:mm' */; title?: string; place?: string }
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

const p2 = (n: number) => String(n).padStart(2, '0');
/** 알림 시각: 일정 시작 시각 'YYYY-MM-DD HH:mm'. 시간 없는 일정은 null */
export function alarmAt(date: string, startTime?: string): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(startTime || '');
  if (!m || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${date} ${p2(Number(m[1]))}:${m[2]}`;
}
const atMs = (at: string) => { const [d, hm] = at.split(' '); const [y, mo, day] = d.split('-').map(Number); const [h, mi] = hm.split(':').map(Number); return new Date(y, mo - 1, day, h, mi).getTime(); };

export type AlarmState = 'none' | 'ready' | 'set' | 'stale' | 'past';
/** none: 시간 없음 · ready: 미리 알림에 넣을 수 있음 · set: 넣음 · stale: 일정 시각이 바뀌어 다시 넣어야 함 · past: 지남 */
export function alarmState(at: string | null, entry: RecordAlarmEntry | undefined, now = Date.now()): AlarmState {
  if (!at) return 'none';
  if (atMs(at) <= now) return 'past';
  if (entry?.set === at) return 'set';
  return entry?.set ? 'stale' : 'ready';
}
/** 지금 녹음할 때인가(시작 10분 전 ~ 끝, 끝이 없으면 시작 1시간 뒤) */
export function isRecordTime(date: string, startTime?: string, endTime?: string, now = Date.now()) {
  const at = alarmAt(date, startTime);
  if (!at) return false;
  const start = atMs(at), endAt = alarmAt(date, endTime), end = endAt && atMs(endAt) > start ? atMs(endAt) : start + AFTER_MS;
  return now >= start - BEFORE_MS && now <= end;
}

const clean = (s: string, max: number) => s.replace(/[|\r\n]+/g, ' ').trim().slice(0, max);
/** 미리 알림 제목: '녹음 시작: 일정 · 장소' */
export const reminderTitle = (title: string, place?: string) => `녹음 시작: ${clean(title, 30) || '일정'}${place && clean(place, 30) ? ` · ${clean(place, 30)}` : ''}`;
/** 녹음 단축어를 여는 주소(미리 알림의 URL 칸에 넣는다) */
export const recordUrl = () => `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_RECORD)}`;
/** 미리 알림 단축어 주소. 넘기는 글: 'YYYY-MM-DD HH:mm|녹음 시작: 일정 · 장소' (단축어가 '|'로 나눠 시각·제목으로 쓴다) */
export function shortcutUrl(at: string, title: string, place?: string) {
  return `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_SET)}&input=text&text=${encodeURIComponent(`${at}|${reminderTitle(title, place)}`)}`;
}
/** 소유자가 누를 때만 단축어를 연다(앱이 몰래 넣지 않음). 넣었다고 기억한다 */
export function runAlarmShortcut(schedule: Pick<Schedule, 'id' | 'title' | 'date' | 'startTime'>, place?: string) {
  const at = alarmAt(schedule.date, schedule.startTime);
  if (!at) return;
  const keep = place ?? getRecordAlarm(schedule.id)?.place;
  setRecordAlarm(schedule.id, { on: true, set: at, title: schedule.title, ...(keep ? { place: keep } : {}) });
  window.location.href = shortcutUrl(at, schedule.title, keep);
}
/** 지금 녹음 시작(음성 메모) */
export function runRecordShortcut() { window.location.href = recordUrl(); }
/** 설정의 시험: 2분 뒤 시험 알림 */
export function testReminderUrl(now = new Date()) {
  const t = new Date(now.getTime() + 2 * 60000);
  const at = `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())} ${p2(t.getHours())}:${p2(t.getMinutes())}`;
  return shortcutUrl(at, '미니어리 시험');
}
export const shortWhen = (at: string, now = new Date()) => {
  const [d, hm] = at.split(' ');
  const today = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`;
  const tm = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrow = `${tm.getFullYear()}-${p2(tm.getMonth() + 1)}-${p2(tm.getDate())}`;
  return `${d === today ? '오늘' : d === tomorrow ? '내일' : `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`} ${hm}`;
};

/** 저장할 때: 켬은 기억(넣은 시각은 그대로), 끔이면 지운다(이미 넣은 미리 알림은 소유자가 미리 알림 앱에서 지움) */
export function saveRecordChoice(id: string, title: string, on: boolean, place?: string) {
  const prev = getRecordAlarm(id);
  const pl = clean(place ?? prev?.place ?? '', 30);
  if (on) setRecordAlarm(id, { on: true, set: prev?.set, title, ...(pl ? { place: pl } : {}) });
  else if (prev) setRecordAlarm(id, null);
}
export const alarmIsFuture = (at?: string) => !!at && atMs(at) > Date.now();
