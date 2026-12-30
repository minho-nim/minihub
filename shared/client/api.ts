// 브라우저 쪽 공통 도구(hub·minilog). 외부 패키지 없이 fetch만 쓴다.
// 세션은 HttpOnly 쿠키라 자바스크립트에서 읽지 않는다(키·토큰을 브라우저 저장소에 두지 않음).

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string, public data?: unknown) { super(message); }
}

// 진행 중인 요청: 로그아웃할 때 한꺼번에 멈춘다(로그아웃 뒤에 돌아온 401이 오류로 남지 않게)
const inflight = new Set<AbortController>();
export function abortAll() { for (const c of inflight) c.abort(); inflight.clear(); }
// 로그아웃 중에는 새 요청도 막는다(2026-12-12): 로그아웃 응답을 기다리는 사이 화면이 다시 그려지며 연 요청(연결·알림·키워드·공고)이
// 세션이 지워진 뒤 도착해 401 오류로 남았다(CI 로그인 시험이 가끔 실패한 원인). 로그인 요청이 오면 다시 연다.
let closing = false;
const OPEN_WHILE_CLOSING = new Set(['/api/logout', '/api/me']);
export function beginLogout() { closing = true; abortAll(); }

/** 요청 결과 알림(막혔을 때 안내 팝업이 듣는다). 주소·결과만 보내고 보낸 내용(body)은 싣지 않는다 */
export interface ApiOutcome { path: string; method: string; ok: boolean; status: number; message: string; code?: string }
function announce(o: ApiOutcome) { try { window.dispatchEvent(new CustomEvent<ApiOutcome>('app:api', { detail: o })); } catch { /* 알림만 못 보냄 */ } }

export async function api<T>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal; keepalive?: boolean } = {}): Promise<T> {
  if (closing) {
    if (path === '/api/hub-session' || path === '/api/login' || path.startsWith('/api/passkey/login')) closing = false;
    else if (!OPEN_WHILE_CLOSING.has(path)) throw new DOMException('로그아웃 중이라 요청을 보내지 않았어요.', 'AbortError');
  }
  let response: Response;
  const own = new AbortController();
  if (init.signal) { if (init.signal.aborted) own.abort(); else init.signal.addEventListener('abort', () => own.abort(), { once: true }); }
  if (!init.keepalive) inflight.add(own);
  try {
    response = await fetch(path, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      headers: init.body === undefined ? undefined : { 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: 'same-origin',
      signal: init.keepalive ? init.signal : own.signal,
      keepalive: init.keepalive,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    announce({ path, method: init.method ?? (init.body === undefined ? 'GET' : 'POST'), ok: false, status: 0, message: '인터넷 연결을 확인해 주세요.' });
    throw new ApiError('인터넷 연결을 확인해 주세요.', 0);
  } finally { inflight.delete(own); }
  const data = await response.json().catch(() => ({}));
  const method = init.method ?? (init.body === undefined ? 'GET' : 'POST');
  if (!response.ok) {
    const message = (data as { error?: string }).error ?? `요청이 실패했어요(${response.status}).`;
    const code = (data as { code?: string }).code;
    announce({ path, method, ok: false, status: response.status, message, code });
    throw new ApiError(message, response.status, code, data);
  }
  announce({ path, method, ok: true, status: response.status, message: '' });
  return data as T;
}

/** 각 앱 주소. 미니어리 운영 주소는 Windows 앱 동기화 때문에 바꾸지 않는다. */
export const APP_LINKS = {
  hub: 'https://minihub.pages.dev',
  minially: 'https://minially.pages.dev',
  minilog: 'https://mini-log.pages.dev', // minilog.pages.dev는 이미 다른 사람이 써서 mini-log로 만듦
  mimoticon: 'https://mimoticon.pages.dev',
  minoclaw: 'https://minoclaw.pages.dev/',
} as const;

export interface UsageRow { app: string; calls: number; errors: number; input_tokens: number; output_tokens: number }

export const APP_LABELS: Record<string, string> = { hub: '미니허브', minially: '미니어리', minilog: '미니로그', mimoticon: '미모티콘', minoclaw: '미노클로' };

export const formatNumber = (n: number) => new Intl.NumberFormat('ko-KR').format(n);
