import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser';

// 아이디·얼굴·지문 로그인(2026-12-06 소유자 "미니로그 방식 로그인을 미니어리에도").
// 서버가 이 기기 토큰을 주면, 코드 자리에 넣어 지금처럼 동기화한다(functions/api/login-token.ts·_passkey.ts).
const BASE = import.meta.env.BASE_URL;

/** 얼굴·지문은 웹 주소에서만(PC 앱 주소 minially://는 기기가 알아보지 못함) */
export const passkeySupported = () =>
  typeof window !== 'undefined' && window.location.protocol !== 'minially:' && window.isSecureContext && browserSupportsWebAuthn();

async function call<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown, code?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers: { ...(method === 'POST' ? { 'content-type': 'application/json' } : {}), ...(code ? { authorization: `Bearer ${code}` } : {}) },
      body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
      cache: 'no-store',
    });
  } catch { throw new Error('인터넷에 연결되어 있지 않습니다.'); }
  const data = await response.json().catch(() => null) as (T & { error?: string }) | null;
  if (!response.ok || !data) throw new Error(data?.error ?? '서버에 연결하지 못했어요.');
  return data;
}
const post = <T>(path: string, body: unknown, code?: string) => call<T>('POST', path, body, code);

/** 아이디·비밀번호 → 이 기기 토큰 */
export async function loginWithId(id: string, password: string) {
  return (await post<{ token: string }>('api/login-token', { id, password })).token;
}

/** 로그아웃할 때 이 기기 토큰을 서버에서 지운다(실패해도 로그아웃은 된다) */
export async function forgetToken(token: string) {
  try { await post('api/login-token', { logout: true }, token); } catch { /* 서버에 못 알려도 이 기기의 토큰은 지운다 */ }
}

const cancelled = (e: unknown) => e instanceof Error && (e.name === 'NotAllowedError' || e.name === 'AbortError');

/** 얼굴·지문 → 이 기기 토큰. 취소하면 null */
export async function passkeyLogin(): Promise<string | null> {
  const { options, challengeId } = await post<{ options: Parameters<typeof startAuthentication>[0]['optionsJSON']; challengeId: string }>('api/passkey/login-options', {});
  let response;
  try { response = await startAuthentication({ optionsJSON: options }); }
  catch (e) { if (cancelled(e)) return null; throw new Error('이 기기에서 얼굴·지문 로그인을 하지 못했어요.'); }
  return (await post<{ token: string }>('api/passkey/login', { challengeId, response })).token;
}

/** 이 기기 등록(로그인한 코드·토큰으로 본인 확인). 취소하면 false */
export async function passkeyRegister(code: string, name: string): Promise<boolean> {
  const { options, challengeId } = await post<{ options: Parameters<typeof startRegistration>[0]['optionsJSON']; challengeId: string }>('api/passkey/register-options', {}, code);
  let response;
  try { response = await startRegistration({ optionsJSON: options }); }
  catch (e) {
    if (cancelled(e)) return false;
    if (e instanceof Error && e.name === 'InvalidStateError') throw new Error('이 기기는 이미 등록돼 있어요.');
    throw new Error('이 기기를 등록하지 못했어요.');
  }
  await post('api/passkey/register', { challengeId, response, name }, code);
  return true;
}

export type PasskeyItem = { id: string; name: string; created_at: number; last_used_at: number | null; tag: string };
export async function listPasskeys(code: string) {
  return (await call<{ keys: PasskeyItem[] }>('GET', 'api/passkeys', undefined, code)).keys;
}
export async function removePasskey(code: string, id: string) {
  return (await call<{ keys: PasskeyItem[] }>('DELETE', `api/passkeys?id=${encodeURIComponent(id)}`, undefined, code)).keys;
}

export function deviceName() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return '아이폰';
  if (/iPad/.test(ua)) return '아이패드';
  if (/Android/.test(ua)) return '안드로이드 휴대폰';
  if (/Mac OS X/.test(ua)) return '맥';
  if (/Windows/.test(ua)) return '윈도우 PC';
  return '이 기기';
}
