import { api } from '../../shared/client/api';
import { passkeyLogin, passkeySupported } from './passkey';

const form = document.querySelector('form')!;
const [credentials, code] = form.querySelectorAll('fieldset');
const toggle = document.querySelector('#toggle')!;
const key = document.querySelector<HTMLButtonElement>('#key')!;
const message = document.querySelector('output')!;
key.hidden = !passkeySupported();
toggle.addEventListener('click', () => {
  credentials.hidden = credentials.disabled = code.hidden;
  code.hidden = code.disabled = !credentials.hidden;
  toggle.textContent = code.hidden ? '긴 코드로 로그인' : '아이디로 로그인';
  message.value = '';
  form.querySelector<HTMLInputElement>('fieldset:not([hidden]) input')!.focus();
});
async function login(passkey: boolean) {
  const buttons = document.querySelectorAll('button');
  buttons.forEach(b => b.disabled = true);
  message.value = '확인 중…';
  try {
    if (passkey) {
      if (!await passkeyLogin()) { message.value = ''; return; }
    } else await api('/api/login', { body: Object.fromEntries(new FormData(form)) });
    // 다른 탭에 남은 이전 계정의 게임 화면을 닫는다.
    try {
      const channel = new BroadcastChannel('minoclaw-session');
      channel.postMessage('login');
      channel.close();
    } catch { /* 탭 간 알림이 제한된 브라우저에서도 로그인은 완료한다. */ }
    location.replace(new URLSearchParams(location.search).get('view') === 'preview' ? '/preview' : '/');
  } catch (e) {
    message.value = e instanceof Error ? e.message : '로그인하지 못했어요.';
  } finally { buttons.forEach(b => b.disabled = false); }
}
form.onsubmit = e => { e.preventDefault(); void login(false); };
key.addEventListener('click', () => login(true));
