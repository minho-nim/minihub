import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { passkeyApi } from '../../shared/server/passkey';

// 얼굴·지문 로그인(패스키, WebAuthn). 내용은 shared/server/passkey.ts(미니허브·미니어리와 같이 씀).
const api = passkeyApi({
  app: 'minilog', rpName: '미니로그',
  lib: { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse },
});
export const { registerOptions, register, loginOptions, login, list } = api;
