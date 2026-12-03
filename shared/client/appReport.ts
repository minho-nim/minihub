// 출시 준비 O1: 화면 오류를 우리 서버에 짧게 남긴다(로그인한 사람만, 내용은 오류 문장·화면 위치·빌드만).
// 한 번 열린 화면에서 같은 오류는 한 번, 모두 10번까지만 보낸다(오류가 반복돼도 서버를 두드리지 않게).
const sent = new Set<string>();
let count = 0;

export function reportError(error: unknown, where: string, version: string) {
  try {
    const text = (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, 400);
    const key = `${where}|${text}`;
    if (!text || sent.has(key) || count >= 10) return;
    sent.add(key); count += 1;
    void fetch('/api/reports', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'error', text, where: where.slice(0, 120), version }) }).catch(() => {});
  } catch { /* 기록만 못 함 */ }
}

/** 처리되지 않은 오류·약속 거절을 기록한다(앱 시작 때 한 번) */
export function watchErrors(version: string) {
  try {
    window.addEventListener('error', e => { if (e.error || e.message) reportError(e.error ?? e.message, `${location.hash || '/'} 전역`, version); });
    window.addEventListener('unhandledrejection', e => {
      const r = e.reason;
      if (r && typeof r === 'object' && (r as { name?: string }).name === 'AbortError') return; // 로그아웃·화면 이동으로 멈춘 요청
      if (r && typeof r === 'object' && typeof (r as { status?: number }).status === 'number') return; // 서버가 돌려준 안내(화면이 이미 보여 줌)
      reportError(r, `${location.hash || '/'} 약속`, version);
    });
  } catch { /* 없음 */ }
}
