import { test, expect } from '@playwright/test';
import { CODE_RECORD, CRON_TOKEN } from '../playwright.sync.config';

// 녹음 알림 서버 흐름: 구독 → 일정 동기화 → 1분 예약 실행(cron-job.org 흉내) → 빈 푸시 → 서비스 워커가 읽을 내용
const MOCK = 'http://127.0.0.1:8897';
const auth = { authorization: 'Bearer ' + CODE_RECORD };
const kst = (ms: number) => { const d = new Date(ms + 9 * 3600000); return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) }; };
const sub = (id: string) => ({ endpoint: `${MOCK}/push/${id}`, keys: { p256dh: 'BPtestKey_' + 'A'.repeat(70), auth: 'authKey_123456' } });

test('녹음 알림: 시작 시각에 한 번만 푸시하고, 서비스 워커는 내용을 읽는다', async ({ request }) => {
  // 로그인 안 하면 구독·장소 찾기 못 함, 토큰 틀리면 예약 실행 못 함
  expect((await request.get('/api/record-push')).status()).toBe(401);
  expect((await request.get('/api/geocode?q=회의실')).status()).toBe(401);
  expect((await request.post('/api/record-cron', { headers: { 'x-cron-token': 'wrong-token-1234567890' } })).status()).toBe(401);
  expect((await request.post('/api/record-cron')).status()).toBe(401);

  // 장소 찾기(오픈스트리트맵 흉내)
  const geo = await (await request.get('/api/geocode?q=' + encodeURIComponent('시험 회의실'), { headers: auth })).json();
  expect(geo.items[0]).toMatchObject({ name: '시험 회의실', lat: 37.5665, lng: 126.978 });
  expect((await (await request.get('/api/geocode?q=' + encodeURIComponent('없는곳 찾기'), { headers: auth })).json()).items).toEqual([]);

  // 구독: 키를 받고, 브라우저 회사가 아닌 주소는 거절
  const key = await (await request.get('/api/record-push', { headers: auth })).json();
  expect(typeof key.public_key).toBe('string');
  expect((await request.post('/api/record-push', { headers: auth, data: { subscription: { ...sub('x'), endpoint: 'https://evil.example/push' } } })).status()).toBe(400);
  expect((await request.post('/api/record-push', { headers: auth, data: { subscription: sub('rec-a') } })).ok()).toBe(true);
  expect((await request.post('/api/record-push', { headers: auth, data: { subscription: sub('gone-rec') } })).ok()).toBe(true);
  expect((await (await request.get('/api/record-push', { headers: auth })).json()).devices).toBe(2);

  // 지금 시작하는 일정(녹음 알림 켬)과 녹음 알림 없는 일정, 끝난 일정
  const now = kst(Date.now());
  const base = { date: now.date, startTime: now.time, endTime: '23:59', isAllDay: false, categoryId: '', createdAt: 1, updatedAt: 1 };
  const changes = [
    { store: 'schedules', id: 'rec-1', baseSeq: 0, data: { ...base, id: 'rec-1', title: '주간 회의', record: { place: '시험 회의실', lat: 37.5665, lng: 126.978 } } },
    { store: 'schedules', id: 'rec-2', baseSeq: 0, data: { ...base, id: 'rec-2', title: '그냥 일정' } },
    { store: 'schedules', id: 'rec-3', baseSeq: 0, data: { ...base, id: 'rec-3', title: '끝난 일', completed: true, record: {} } },
  ];
  expect((await request.post('/api/sync', { headers: auth, data: { since: 0, changes } })).ok()).toBe(true);

  const before = (await (await request.get(MOCK + '/push-log')).json()).length;
  const cron = await (await request.post('/api/record-cron', { headers: { 'x-cron-token': CRON_TOKEN } })).json();
  expect(cron).toMatchObject({ due: 1, sent: 1, gone: 1, failed: 0 });
  const log = (await (await request.get(MOCK + '/push-log')).json()).slice(before);
  expect(log.map((l: { id: string }) => l.id).sort()).toEqual(['gone-rec', 'rec-a']);
  expect(log[0].authorization).toMatch(/^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/);
  expect(log[0].length).toBe(0); // 푸시에는 내용을 싣지 않음
  // 끝난 구독은 지워짐
  expect((await (await request.get('/api/record-push', { headers: auth })).json()).devices).toBe(1);

  // 같은 일정은 다시 보내지 않음
  expect(await (await request.post('/api/record-cron', { headers: { 'x-cron-token': CRON_TOKEN } })).json()).toMatchObject({ due: 0, sent: 0 });

  // 서비스 워커가 자기 구독 주소로 읽는 내용(모르는 주소는 빈 목록)
  const due = await (await request.post('/api/record-due', { data: { endpoint: sub('rec-a').endpoint } })).json();
  expect(due.items).toHaveLength(1);
  expect(due.items[0]).toMatchObject({ id: 'rec-1', title: '주간 회의', place: '시험 회의실', lat: 37.5665, lng: 126.978 });
  expect((await (await request.post('/api/record-due', { data: { endpoint: `${MOCK}/push/nobody` } })).json()).items ?? []).toEqual([]);

  // 시험 알림: 내 기기만, 1분에 한 번
  expect((await request.post('/api/record-test', { headers: auth, data: { endpoint: sub('rec-a').endpoint } })).ok()).toBe(true);
  expect((await request.post('/api/record-test', { headers: auth, data: { endpoint: sub('rec-a').endpoint } })).status()).toBe(429);

  // 이 기기에서 끄기
  expect((await request.delete('/api/record-push', { headers: auth, data: { endpoint: sub('rec-a').endpoint } })).ok()).toBe(true);
  expect((await (await request.get('/api/record-push', { headers: auth })).json()).devices).toBe(0);
});
