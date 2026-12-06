import { api } from '../../shared/client/api';
import type { Account } from './account';

type Activity = { id: string; kind: 'character' | 'export'; count: number };

function read(key: string): Activity[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

export async function sendActivity(user: Account, event?: Activity) {
  const key = 'mimoticon-activity-' + user;
  const pending = read(key);
  if (event) {
    pending.push(event);
    try { localStorage.setItem(key, JSON.stringify(pending)); }
    catch {
      await api('/api/activity', { body: { ...event, forUser: user } });
      return;
    }
  }
  // 같은 브라우저의 재전송이나 겹치는 요청은 서버에서 같은 활동으로 처리해요.
  for (const item of pending) {
    await api('/api/activity', { body: { ...item, forUser: user } });
    localStorage.setItem(key, JSON.stringify(read(key).filter(entry => entry.id !== item.id || entry.kind !== item.kind)));
  }
}
