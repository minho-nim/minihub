import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { passkeyApi } from '../../shared/server/passkey';

// 얼굴·지문 로그인(패스키). 2026-12-06 소유자 "미니로그 방식 로그인을 미모티콘에도". 내용은 shared/server/passkey.ts
export const { registerOptions, register, loginOptions, login, list } = passkeyApi({
  app: 'mimoticon', rpName: '미모티콘',
  lib: { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse },
});
