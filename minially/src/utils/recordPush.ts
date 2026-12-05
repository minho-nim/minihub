import { syncEngine } from '../sync/syncEngine';

// 녹음 알림 받기(이 기기): 서비스 워커 푸시 구독을 만들어 서버(/api/record-push)에 맡긴다. 내용은 푸시에 싣지 않는다.
const API = `${import.meta.env.BASE_URL}api/`;

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
/** 홈 화면 앱으로 열었나(아이폰은 이때만 웹 푸시가 됨) */
export const isStandalone = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

const keyBytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4)), c => c.charCodeAt(0));
async function call(method: string, path: string, body?: unknown) {
  const code = syncEngine.code;
  if (!code) throw new Error('로그인(동기화)한 뒤에 켤 수 있어요.');
  let res: Response;
  try { res = await fetch(API + path, { method, cache: 'no-store', headers: { authorization: `Bearer ${code}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error('인터넷에 연결되어 있지 않아요.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '잠시 뒤 다시 해 주세요.');
  return data;
}
async function registration() {
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise<null>(r => setTimeout(() => r(null), 8000))]);
  if (!reg) throw new Error('앱을 한 번 닫았다 다시 열어 주세요(알림 준비가 아직 안 됐어요).');
  return reg;
}
export async function currentSubscription() {
  if (!pushSupported()) return null;
  try { const reg = await navigator.serviceWorker.getRegistration(); return (await reg?.pushManager.getSubscription()) ?? null; } catch { return null; }
}
/** 누를 때만: 알림 허용을 묻고 구독을 만들어 서버에 맡긴다 */
export async function enableRecordPush() {
  if (!pushSupported()) throw new Error('이 브라우저에서는 알림을 받을 수 없어요. 아이폰은 홈 화면에 추가한 앱에서 켜 주세요.');
  const info = await call('GET', 'record-push');
  if (!info.public_key) throw new Error('아직 알림을 켤 수 없어요. 관리자가 예약 실행 토큰(RECORD_CRON_TOKEN)을 한 번 넣어야 해요.');
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('알림이 허용되지 않았어요. 아이폰 설정 → 알림 → 미니어리에서 허용해 주세요.');
  const reg = await registration();
  let sub = await reg.pushManager.getSubscription();
  const want = keyBytes(info.public_key);
  const have = sub?.options?.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
  if (sub && have && (have.length !== want.length || have.some((b, i) => b !== want[i]))) { await sub.unsubscribe().catch(() => {}); sub = null; }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want });
  await call('POST', 'record-push', { subscription: sub.toJSON() });
  return sub;
}
export async function disableRecordPush() {
  const sub = await currentSubscription();
  if (!sub) return;
  await call('DELETE', 'record-push', { endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}
/** 서버 예약(1분마다 깨우기)이 마지막으로 돈 시각. 멈춰 있으면 앱을 닫았을 때 알림이 안 온다 */
export async function recordCronAt(): Promise<number | null> {
  const info = await call('GET', 'record-push');
  return typeof info.cron_at === 'number' ? info.cron_at : null;
}
export async function testRecordPush() {
  const sub = await currentSubscription();
  if (!sub) throw new Error('이 기기의 녹음 알림이 꺼져 있어요. 먼저 켜 주세요.');
  await call('POST', 'record-test', { endpoint: sub.endpoint });
}

/** 알림을 눌러 열린 주소(?record=…)에서 녹음할 일정 정보 읽기 */
export interface RecordOpen { id: string; title: string; place: string; lat?: number; lng?: number; /** 알림을 눌러 열렸으면 단축어를 바로 실행 */ auto?: boolean }
export function readRecordParams(search: string): RecordOpen | null {
  const q = new URLSearchParams(search);
  const id = q.get('record');
  if (!id) return null;
  const lat = Number(q.get('lat')), lng = Number(q.get('lng'));
  const ok = q.get('lat') !== null && q.get('lng') !== null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  return { id: id.slice(0, 200), title: (q.get('t') ?? '').slice(0, 60), place: (q.get('p') ?? '').slice(0, 60), ...(ok ? { lat, lng } : {}) };
}
