import { rooms } from './rooms';
import {progress,readProgress} from './progress';
import { api, ApiError } from '../../shared/client/api';
import { passkeyRegister, passkeySupported, deviceName } from './passkey';

let channel: BroadcastChannel | undefined;
try { channel = new BroadcastChannel('minoclaw-session'); }
catch { /* 탭 간 알림이 막혀 있어도 다시 화면을 열 때 세션을 확인한다. */ }
function leave() {
  document.body.replaceChildren();
  location.replace('/signin');
}
if (channel) channel.onmessage = leave;
function bootError(error: unknown) {
  if (error instanceof ApiError && [401, 403].includes(error.status)) return leave();
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = '게임을 불러오지 못했어요. 다시 시도';
  retry.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:max-content;max-width:90vw;padding:16px;border-radius:12px;background:#ffca5a;color:#231b0f;font:bold 16px system-ui';
  retry.onclick = () => location.reload();
  document.body.replaceChildren(retry);
  document.body.hidden = false;
}
async function logout() {
  await api('/api/logout', { body: {} });
  channel?.postMessage('logout');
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
  if (passkeySupported()) add('이 기기 얼굴·지문 등록', async () => {
    if (await passkeyRegister(deviceName())) message.textContent = '이 기기를 등록했어요. 다음부터 로그인 화면에서 "Face ID · 지문으로 로그인"를 누르세요.';
  });
  panel.append(message);
  panel.append(status);
}

// Camera segmentation is needed only after the owner opens the scanner.
async function segment(...args: Parameters<typeof import('./segment').segment>) {
  const scanner = await import('./segment');
  return scanner.segment(...args);
}
async function boot() {
  const [{ user }, cloud] = await Promise.all([api<{user: string}>('/api/me'), readProgress()]);
  const sync=progress(user,cloud,leave);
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
  const status = document.getElementById('gameStatus');
  if (status) status.textContent = '인형을 준비하고 있어요…';
  Object.assign(window, { claw: { rooms, user, record, account:(panel:HTMLElement)=>account(panel,sync.status), segment, progress:sync } });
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
  script.onerror = bootError;
  document.body.append(script);
  document.body.hidden = false;
}
window.onpageshow = e => { if (e.persisted) location.reload(); };
boot().catch(bootError);
