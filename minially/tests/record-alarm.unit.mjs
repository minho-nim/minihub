import test from 'node:test';
import assert from 'node:assert/strict';
import { alarmAt, isRecordTime, recordUrl } from '../src/utils/recordAlarm.ts';

test('일정 시작 시각, 시간 없는 일정은 없음', () => {
  assert.equal(alarmAt('2026-12-08', '10:00'), '2026-12-08 10:00');
  assert.equal(alarmAt('2026-12-08', '9:05'), '2026-12-08 09:05');
  assert.equal(alarmAt('2026-12-08', undefined), null);
  assert.equal(alarmAt('2026-12-08', '25:00'), null);
});

test('녹음할 때: 시작 10분 전부터 끝까지(끝 없으면 1시간)', () => {
  const at = (h, m) => new Date(2026, 11, 8, h, m).getTime();
  assert.equal(isRecordTime('2026-12-08', '13:00', '14:00', at(12, 49)), false);
  assert.equal(isRecordTime('2026-12-08', '13:00', '14:00', at(12, 50)), true);
  assert.equal(isRecordTime('2026-12-08', '13:00', '14:00', at(14, 0)), true);
  assert.equal(isRecordTime('2026-12-08', '13:00', '14:00', at(14, 1)), false);
  assert.equal(isRecordTime('2026-12-08', '13:00', undefined, at(13, 59)), true);
  assert.equal(isRecordTime('2026-12-08', '13:00', undefined, at(14, 1)), false);
});

test('녹음 단축어 주소', () => {
  assert.equal(new URL(recordUrl().replace('shortcuts://', 'https://x/')).searchParams.get('name'), '미니어리 녹음 시작');
});
