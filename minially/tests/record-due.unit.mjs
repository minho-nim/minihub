import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanRecord, distanceM, distanceText, isDue, kstDate, kstStartMs, notifyText } from '../src/utils/recordDue.ts';

test('한국 시각으로 시작 시각을 잡는다', () => {
  assert.equal(kstStartMs('2026-12-08', '10:00'), Date.UTC(2026, 11, 8, 1, 0));
  assert.equal(kstStartMs('2026-12-08', '0:05'), Date.UTC(2026, 11, 7, 15, 5));
  assert.equal(kstStartMs('2026-12-08', undefined), null);
  assert.equal(kstStartMs('2026-12-08', '24:00'), null);
  assert.equal(kstStartMs('2026-13-08', '10:00'), null);
  assert.equal(kstStartMs('2026-02-30', '10:00'), null);
  assert.equal(kstDate(Date.UTC(2026, 11, 7, 15, 5)), '2026-12-08');
});

test('보낼 때: 시작 1분 전부터 4분 뒤까지', () => {
  const s = Date.UTC(2026, 11, 8, 1, 0);
  assert.equal(isDue(s, s - 61000), false);
  assert.equal(isDue(s, s - 60000), true);
  assert.equal(isDue(s, s + 240000), true);
  assert.equal(isDue(s, s + 241000), false);
});

test('녹음 장소는 칸마다 검사한다', () => {
  assert.equal(cleanRecord(null), null);
  assert.equal(cleanRecord('x'), null);
  assert.deepEqual(cleanRecord({}), {});
  assert.deepEqual(cleanRecord({ place: '  <b>회의실</b>\u0007 ', lat: 37.12345678, lng: 126.9 }), { place: 'b 회의실 /b', lat: 37.123457, lng: 126.9 });
  assert.deepEqual(cleanRecord({ place: 'x'.repeat(80) }).place.length, 60);
  assert.deepEqual(cleanRecord({ lat: 91, lng: 10 }), {});
  assert.deepEqual(cleanRecord({ lat: 37 }), {});
});

test('거리 계산과 표시', () => {
  const a = { lat: 37.5665, lng: 126.978 };
  assert.equal(Math.round(distanceM(a, a)), 0);
  const m = distanceM(a, { lat: 37.5755, lng: 126.978 }); // 위도 0.009도 ≈ 1km
  assert.ok(m > 990 && m < 1010, String(m));
  assert.equal(distanceText(3), '10m');
  assert.equal(distanceText(254), '250m');
  assert.equal(distanceText(1530), '1.5km');
  assert.match(notifyText('주간 회의', '3층 회의실').title, /^주간 회의 · 녹음 시작$/);
});
