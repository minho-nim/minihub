import test from 'node:test';
import assert from 'node:assert/strict';
import { alarmAt, alarmState, shortcutUrl, shortWhen } from '../src/utils/recordAlarm.ts';

test('알람 시각은 시작 1분 전, 시간 없는 일정은 없음', () => {
  assert.equal(alarmAt('2026-12-08', '10:00'), '2026-12-08 09:59');
  assert.equal(alarmAt('2026-12-08', '00:00'), '2026-12-07 23:59');
  assert.equal(alarmAt('2026-12-08', undefined), null);
});

test('하루 안으로 들어와야 맞출 수 있고, 시각이 바뀌면 다시 맞추기', () => {
  const now = new Date(2026, 11, 8, 10, 0).getTime();
  assert.equal(alarmState('2026-12-08 12:59', undefined, now), 'ready');
  assert.equal(alarmState('2026-12-10 12:59', undefined, now), 'later');
  assert.equal(alarmState('2026-12-08 12:59', { on: true, set: '2026-12-08 12:59' }, now), 'set');
  assert.equal(alarmState('2026-12-08 14:59', { on: true, set: '2026-12-08 12:59' }, now), 'stale');
  assert.equal(alarmState('2026-12-08 09:00', undefined, now), 'past');
  assert.equal(alarmState(null, undefined, now), 'none');
});

test('단축어 주소: 이름과 "시각|일정 이름"(30자까지)을 넘긴다', () => {
  const url = shortcutUrl('set', '2026-12-08 09:59', '주간 회의');
  assert.ok(url.startsWith('shortcuts://run-shortcut?name='));
  assert.equal(new URL(url.replace('shortcuts://', 'https://x/')).searchParams.get('text'), '09:59|주간 회의');
  assert.equal(new URL(url.replace('shortcuts://', 'https://x/')).searchParams.get('name'), '미니어리 녹음 알람');
  const long = new URL(shortcutUrl('off', '2026-12-08 09:59', '가'.repeat(50)).replace('shortcuts://', 'https://x/'));
  assert.equal(long.searchParams.get('name'), '미니어리 녹음 알람 끄기');
  assert.equal(long.searchParams.get('text'), '09:59|' + '가'.repeat(30));
  assert.equal(shortWhen('2026-12-09 09:59', new Date(2026, 11, 8, 10)), '내일 09:59');
});
