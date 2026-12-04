import test from 'node:test';
import assert from 'node:assert/strict';
import { alarmAt, alarmState, isRecordTime, reminderTitle, shortcutUrl, shortWhen, recordUrl } from '../src/utils/recordAlarm.ts';

const q = url => new URL(url.replace('shortcuts://', 'https://x/')).searchParams;

test('알림 시각은 일정 시작 시각, 시간 없는 일정은 없음', () => {
  assert.equal(alarmAt('2026-12-08', '10:00'), '2026-12-08 10:00');
  assert.equal(alarmAt('2026-12-08', '9:05'), '2026-12-08 09:05');
  assert.equal(alarmAt('2026-12-08', undefined), null);
  assert.equal(alarmAt('2026-12-08', '25:00'), null);
});

test('날짜가 멀어도 바로 넣을 수 있고, 시각이 바뀌면 다시 넣기', () => {
  const now = new Date(2026, 11, 8, 10, 0).getTime();
  assert.equal(alarmState('2026-12-08 13:00', undefined, now), 'ready');
  assert.equal(alarmState('2026-12-30 13:00', undefined, now), 'ready');
  assert.equal(alarmState('2026-12-08 13:00', { on: true, set: '2026-12-08 13:00' }, now), 'set');
  assert.equal(alarmState('2026-12-08 15:00', { on: true, set: '2026-12-08 13:00' }, now), 'stale');
  assert.equal(alarmState('2026-12-08 09:00', undefined, now), 'past');
  assert.equal(alarmState(null, undefined, now), 'none');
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

test('단축어 주소: 이름과 "날짜 시각|녹음 시작: 일정 · 장소"를 넘기고, 나누는 글자는 지운다', () => {
  const s = q(shortcutUrl('2026-12-08 13:00', '주간 회의', '3층 회의실'));
  assert.equal(s.get('name'), '미니어리 녹음 알림');
  assert.equal(s.get('input'), 'text');
  assert.equal(s.get('text'), '2026-12-08 13:00|녹음 시작: 주간 회의 · 3층 회의실');
  assert.equal(reminderTitle('a|b\nc', ''), '녹음 시작: a b c');
  assert.equal(reminderTitle('가'.repeat(50)), '녹음 시작: ' + '가'.repeat(30));
  assert.equal(q(recordUrl()).get('name'), '미니어리 녹음 시작');
  assert.equal(shortWhen('2026-12-09 13:00', new Date(2026, 11, 8, 10)), '내일 13:00');
});
