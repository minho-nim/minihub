import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { passkeyApi } from '../../shared/server/passkey';

export const { registerOptions, register, loginOptions, login, list } = passkeyApi({
  app: 'minoclaw', rpName: '미노클로',
  lib: { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse },
});
