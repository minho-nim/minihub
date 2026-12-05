// 녹음 알림(2026-12-05 소유자 "알림만, 장소는 매번 바뀌어 · 미노피아처럼 알림 · 1분마다(cron-job.org)").
// 일정에 녹음 알림을 켜면(record) 서버가 1분마다 깨어나 시작 시각에 이 기기로 웹 푸시를 보낸다.
// 아이폰은 닫힌 웹앱에 위치를 주지 않으므로, 위치는 알림을 눌러 앱이 열린 뒤 확인한다(그 장소 근처인지 거리로 보여 줌).
// 서버·기기 양쪽이 같은 계산을 쓰도록 여기 둔다. 시각은 한국 시간 기준.

export interface RecordPlace { place?: string; lat?: number; lng?: number }

const KST = 9 * 3600000;
/** 시작 1분 전부터 4분 뒤까지 보낸다(1분마다 깨어나도 한 번은 걸림, 같은 일정은 한 번만) */
export const SEND_BEFORE_MS = 60000, SEND_AFTER_MS = 4 * 60000;
/** 이 거리 안이면 '그 장소 근처' */
export const NEAR_M = 300;

const p2 = (n: number) => String(n).padStart(2, '0');
/** 한국 시간 날짜 'YYYY-MM-DD' */
export function kstDate(ms: number) {
  const d = new Date(ms + KST);
  return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
}
/** 한국 시간 일정 시작 시각(ms). 형식이 틀리면 null */
export function kstStartMs(date: unknown, startTime: unknown): number | null {
  if (typeof date !== 'string' || typeof startTime !== 'string') return null;
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date), t = /^(\d{1,2}):(\d{2})$/.exec(startTime);
  if (!d || !t || Number(t[1]) > 23 || Number(t[2]) > 59) return null;
  const ms = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]));
  if (new Date(ms).toISOString().slice(0, 10) !== date) return null; // 13월·2월 30일 같은 날짜
  return ms - KST;
}
export const isDue = (start: number, now: number) => now >= start - SEND_BEFORE_MS && now <= start + SEND_AFTER_MS;

const text = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';
const num = (v: unknown, lim: number) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= lim ? Math.round(v * 1e6) / 1e6 : undefined;
/** 일정의 record 칸 검사(서버·기기 공통). 켜져 있지 않으면 null */
export function cleanRecord(v: unknown): RecordPlace | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const r = v as Record<string, unknown>;
  const out: RecordPlace = {};
  const place = text(r.place, 60);
  if (place) out.place = place;
  const lat = num(r.lat, 90), lng = num(r.lng, 180);
  if (lat !== undefined && lng !== undefined) { out.lat = lat; out.lng = lng; }
  return out;
}

/** 두 좌표 사이 거리(m) */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000, rad = (x: number) => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const distanceText = (m: number) => m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)}m` : `${(m / 1000).toFixed(1)}km`;

/** 알림 제목·본문: 일정명을 맨 앞에(2026-12-05 소유자 '알림에 일정명이 보이게', 긴 제목은 뒤가 잘림) */
export function notifyText(title: string, place?: string) {
  return { title: `${text(title, 40) || '일정'} · 녹음 시작`, body: place ? `${place}에 있으면 눌러서 녹음하세요` : '그 자리에 있으면 눌러서 녹음하세요' };
}
