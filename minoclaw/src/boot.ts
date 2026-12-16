import {progress} from './progress';
import {segment} from './segment';
import { api, ApiError } from '../../shared/client/api';
import { passkeyRegister, passkeySupported, deviceName } from './passkey';

const channel = new BroadcastChannel('minoclaw-session');
function leave() {
  document.body.replaceChildren();
  location.replace('/signin');
}
channel.onmessage = leave;
async function logout() {
  await api('/api/logout', { body: {} });
  channel.postMessage('logout');
  leave();
}
function account(panel: HTMLElement, status:HTMLElement) {
  const message = document.createElement('p');
  function add(label: string, action: () => Promise<void>) {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = async () => {
      button.disabled = true;
      try { await action(); }
      catch (e) { message.textContent = e instanceof Error ? e.message : '다시 시도해 주세요.'; }
      finally { button.disabled = false; }
    };
    panel.append(button);
  }
  if (passkeySupported()) add('패스키 등록', async () => {
    if (await passkeyRegister(deviceName())) message.textContent = '이 기기에 등록했어요.';
  });
  panel.append(message);
  panel.append(status);
}

async function boot() {
  const { user } = await api<{user: string}>('/api/me');
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) return;
    try {
      const current = await api<{user: string}>('/api/me');
      if (current.user !== user) leave();
    } catch (e) {
      if (e instanceof ApiError && [401, 403].includes(e.status)) leave();
    }
  });
  async function record(kind: string) {
    const body = { id: crypto.randomUUID(), kind, forUser: user };
    for (let attempt = 0; attempt < 2; attempt++) {
      try { await api('/api/activity', { body, keepalive: true }); return; }
      catch (e) {
        if (e instanceof ApiError && [401, 403].includes(e.status)) return leave();
      }
    }
    console.warn('미니허브에 이번 기록을 보내지 못했어요.');
  }
  const sync=await progress(user,leave);
  Object.assign(window, { claw: { user, record, account:(panel:HTMLElement)=>account(panel,sync.status), segment, progress:sync } });
  const signOut = document.createElement('button');
  signOut.id = 'logout';
  signOut.type = 'button';
  signOut.textContent = '로그아웃';
  signOut.onclick = async () => {
    if (signOut.disabled || !confirm('미노클로에서 로그아웃할까요?')) return;
    signOut.disabled = true;
    try { await logout(); }
    catch {
      signOut.disabled = false;
      alert('로그아웃하지 못했어요. 연결을 확인하고 다시 시도해 주세요.');
    }
  };
  document.querySelector('header')?.append(signOut);
  const script = document.createElement('script');
  script.src = '/game.js';
  script.onerror = leave;
  document.body.append(script);
  document.body.hidden = false;
}
window.onpageshow = e => { if (e.persisted) location.reload(); };
boot().catch(leave);
