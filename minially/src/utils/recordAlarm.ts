// 녹음 알림의 기기 쪽 도움 함수. 알림 자체는 서버 웹 푸시가 보낸다(recordDue.ts·recordPush.ts).
// 미니어리는 마이크를 켜지 않는다. 녹음은 아이폰 단축어 '미니어리 녹음 시작'(음성 메모 → 녹음 동작 하나)이 한다.
// (2026-12-05 소유자 "필요없는 거 지워도 돼": 예전 '아이폰 미리 알림' 방식 코드는 지웠다)

export const SHORTCUT_RECORD = '미니어리 녹음 시작';
/** 시작 10분 전부터 끝(없으면 시작 1시간 뒤)까지 앱 위에 '녹음하기' 줄을 띄운다 */
const BEFORE_MS = 10 * 60000, AFTER_MS = 60 * 60000;

export const isAppleMobile = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

const p2 = (n: number) => String(n).padStart(2, '0');
/** 일정 시작 시각 'YYYY-MM-DD HH:mm'. 시간 없는 일정은 null */
export function alarmAt(date: string, startTime?: string): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(startTime || '');
  if (!m || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${date} ${p2(Number(m[1]))}:${m[2]}`;
}
const atMs = (at: string) => { const [d, hm] = at.split(' '); const [y, mo, day] = d.split('-').map(Number); const [h, mi] = hm.split(':').map(Number); return new Date(y, mo - 1, day, h, mi).getTime(); };

/** 지금 녹음할 때인가(시작 10분 전 ~ 끝, 끝이 없으면 시작 1시간 뒤) */
export function isRecordTime(date: string, startTime?: string, endTime?: string, now = Date.now()) {
  const at = alarmAt(date, startTime);
  if (!at) return false;
  const start = atMs(at), endAt = alarmAt(date, endTime), end = endAt && atMs(endAt) > start ? atMs(endAt) : start + AFTER_MS;
  return now >= start - BEFORE_MS && now <= end;
}

/** 녹음 단축어를 여는 주소 */
export const recordUrl = () => `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_RECORD)}`;
/** 지금 녹음 시작(음성 메모). 누를 때만 연다 */
export function runRecordShortcut() { window.location.href = recordUrl(); }
