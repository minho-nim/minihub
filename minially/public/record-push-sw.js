// 녹음 알림(서비스 워커): 서버가 보낸 빈 푸시를 받으면 자기 구독 주소로 방금 보낸 알림 내용을 읽어 띄운다.
// 알림을 누르면 앱을 '?record=…'로 열어 그 장소 근처인지 확인하고 녹음 시작 버튼을 보여 준다. 마이크는 앱이 켜지 않는다.
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    const scope = self.registration.scope;
    const icon = scope + 'pwa-192x192.png';
    let items = [];
    try {
      const sub = await self.registration.pushManager.getSubscription();
      if (sub) {
        const res = await fetch(scope + 'api/record-due', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }), cache: 'no-store' });
        if (res.ok) items = ((await res.json()).items || []).slice(0, 3);
      }
    } catch { /* 내용을 못 읽어도 알림은 띄운다 */ }
    if (!items.length) return self.registration.showNotification('미니어리 녹음 알림', { body: '녹음할 일정이 있어요. 눌러서 확인하세요.', tag: 'record', icon, badge: icon, data: { url: scope } });
    for (const it of items) {
      const title = String(it.title || '일정').slice(0, 40), place = String(it.place || '').slice(0, 60);
      const q = new URLSearchParams({ record: String(it.id), t: title });
      if (place) q.set('p', place);
      if (typeof it.lat === 'number' && typeof it.lng === 'number') { q.set('lat', String(it.lat)); q.set('lng', String(it.lng)); }
      await self.registration.showNotification(`녹음 시작 · ${title}`, {
        body: place ? `${place}에 있으면 눌러서 녹음하세요` : '그 자리에 있으면 눌러서 녹음하세요',
        tag: `record-${it.id}-${it.at}`, renotify: true, icon, badge: icon, data: { url: `${scope}?${q.toString()}` },
      });
    }
  })());
});

self.addEventListener('notificationclick', event => {
  const url = event.notification?.data?.url;
  if (typeof url !== 'string' || !url.startsWith(self.registration.scope)) return;
  event.notification.close();
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of wins) {
      if ('navigate' in c) { try { await c.navigate(url); return c.focus(); } catch { /* 다른 창 */ } }
    }
    return self.clients.openWindow(url);
  })());
});
