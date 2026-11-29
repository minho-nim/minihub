import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { api } from '../../shared/client/api';

// 얼굴·지문 로그인(패스키) 화면 쪽: 서버(functions/_passkey.ts)가 낸 일회 문제를 기기가 서명한다.
export const passkeySupported = () => typeof window !== 'undefined' && window.isSecureContext && browserSupportsWebAuthn();

/** 사람이 취소했거나 기기가 거절한 경우(오류로 보이지 않게) */
const cancelled = (e: unknown) => e instanceof Error && (e.name === 'NotAllowedError' || e.name === 'AbortError');

/** 얼굴·지문으로 로그인. 취소하면 false */
export async function passkeyLogin(): Promise<boolean> {
  const { options, challengeId } = await api<{ options: Parameters<typeof startAuthentication>[0]['optionsJSON']; challengeId: string }>('/api/passkey/login-options', { body: {} });
  let response;
  try { response = await startAuthentication({ optionsJSON: options }); }
  catch (e) { if (cancelled(e)) return false; throw new Error('이 기기에서 얼굴·지문 로그인을 하지 못했어요.'); }
  await api('/api/passkey/login', { body: { challengeId, response } });
  return true;
}

/** 이 기기 등록(로그인한 상태). 취소하면 false */
export async function passkeyRegister(name: string): Promise<boolean> {
  const { options, challengeId } = await api<{ options: Parameters<typeof startRegistration>[0]['optionsJSON']; challengeId: string }>('/api/passkey/register-options', { body: {} });
  let response;
  try { response = await startRegistration({ optionsJSON: options }); }
  catch (e) {
    if (cancelled(e)) return false;
    if (e instanceof Error && e.name === 'InvalidStateError') throw new Error('이 기기는 이미 등록돼 있어요.');
    throw new Error('이 기기를 등록하지 못했어요.');
  }
  await api('/api/passkey/register', { body: { challengeId, response, name } });
  return true;
}

/** 등록 이름 기본값: 기기 종류 */
export function deviceName() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return '아이폰';
  if (/iPad/.test(ua)) return '아이패드';
  if (/Android/.test(ua)) return '안드로이드 휴대폰';
  if (/Mac OS X/.test(ua)) return '맥';
  if (/Windows/.test(ua)) return '윈도우 PC';
  return '이 기기';
}
