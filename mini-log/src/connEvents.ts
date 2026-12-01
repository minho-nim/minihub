import { useEffect } from 'react';

// 시안 2A(소유자 결정 2026-12-01): 어디서 키·메일을 연결하거나 끊어도 설정 상태 줄과 '오늘' 연결 계정 카드가 바로 바뀌게.
// 같은 탭 안에서만 알린다(서버 값은 각 화면이 다시 읽는다).
const EVENT = 'minilog:connections';
export function announceConnections() { try { window.dispatchEvent(new Event(EVENT)); } catch { /* 알림만 못 보냄 */ } }
export function useConnectionsChanged(cb: () => void) {
  useEffect(() => { window.addEventListener(EVENT, cb); return () => window.removeEventListener(EVENT, cb); }, [cb]);
}
/** 기능 화면에서 저장했을 때 덧붙이는 말 */
export const SYNCED_NOTE = ' 설정에도 반영됐어요.';
