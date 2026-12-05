import test from 'node:test';
import assert from 'node:assert/strict';
import { recencyWeight, suggestPresets, titleCompletions, usualFill, frequentTyped, findRhythm, normalizeTitle } from '../src/utils/presetSuggest.ts';

const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const BASE = new Date(2026, 11, 8); // 2026-12-08 화요일
const ago = n => ymd(new Date(BASE.getFullYear(), BASE.getMonth(), BASE.getDate() - n));
const TODAY = ymd(BASE);
const preset = (id, text, extra = {}) => ({ id, text, type: 'title', isFavorite: false, usageCount: 0, createdAt: 1, updatedAt: 1, sortOrder: 0, ...extra });
const block = (presetId, text) => ({ id: crypto.randomUUID(), text, presetId });
let n = 0;
const sched = (date, title, extra = {}) => ({ id: 's' + (n++), title, date, startTime: '19:00', endTime: '20:00', category: '', completed: false, ...extra });

test('S1 날짜 무게: 30일마다 반, 바닥 0.05, 앞날은 1', () => {
  assert.equal(recencyWeight(0), 1);
  assert.equal(recencyWeight(-5), 1);
  assert.ok(Math.abs(recencyWeight(30) - 0.5) < 1e-9);
  assert.ok(Math.abs(recencyWeight(60) - 0.25) < 1e-9);
  assert.equal(recencyWeight(400), 0.05);
});

test('최근 습관이 오래된 습관보다 먼저, 오래된 것은 문턱 아래로', () => {
  const presets = [preset('pil', '필라테스'), preset('yoga', '요가')];
  const schedules = [
    sched(ago(7), '필라테스', { titleBlocks: [block('pil', '필라테스')] }),
    sched(ago(14), '필라테스', { titleBlocks: [block('pil', '필라테스')] }),
    sched(ago(119), '요가', { titleBlocks: [block('yoga', '요가')] }),
    sched(ago(126), '요가', { titleBlocks: [block('yoga', '요가')] }),
    sched(ago(133), '요가', { titleBlocks: [block('yoga', '요가')] }),
  ];
  const tip = suggestPresets(presets, schedules, { date: TODAY, time: '19:00' });
  assert.deepEqual(tip.now.map(p => p.text), ['필라테스']);
  assert.equal(tip.nowLabel, '화요일 저녁에 자주 쓴 단어');
});

test('우연히 한 번 시간만 겹친 단어는 추천하지 않는다', () => {
  const tip = suggestPresets([preset('m', '회의')], [sched(ago(3), '회의', { titleBlocks: [block('m', '회의')] })], { date: TODAY, time: '19:00' });
  assert.equal(tip.now.length, 0);
});

test('이어 붙일 단어는 고른 단어 전체와 같이 쓴 말', () => {
  const presets = [preset('a', '운동'), preset('b', '필라테스'), preset('c', '스트레칭'), preset('d', '장보기')];
  const schedules = [
    sched(ago(2), '운동 필라테스 스트레칭', { titleBlocks: [block('a', '운동'), block('b', '필라테스'), block('c', '스트레칭')] }),
    sched(ago(5), '운동 장보기', { titleBlocks: [block('a', '운동'), block('d', '장보기')], startTime: '10:00' }),
  ];
  const tip = suggestPresets(presets, schedules, { date: TODAY, time: '08:00', picked: [block('a', '운동'), block('b', '필라테스')] });
  assert.equal(tip.next[0].text, '스트레칭');
  assert.equal(tip.nextOf, '필라테스');
});

test('자동완성: 앞이 맞는 말 먼저, 프리셋과 직접 적은 말을 함께', () => {
  const presets = [preset('pil', '필라테스'), preset('fd', '운동 필드')];
  const schedules = [sched(ago(3), '필라테스 개인레슨'), sched(ago(10), '필라테스 개인레슨'), sched(ago(1), '필라테스', { titleBlocks: [block('pil', '필라테스')] }), sched(ago(2), '필라테스', { titleBlocks: [block('pil', '필라테스')] }), sched(ago(4), '필라테스', { titleBlocks: [block('pil', '필라테스')] })];
  const list = titleCompletions('필', presets, schedules, { date: TODAY });
  assert.equal(list[0].kind, 'preset');
  assert.equal(list[0].text, '필라테스');
  assert.ok(list.some(c => c.kind === 'typed' && c.text === '필라테스 개인레슨' && c.hint === '직접 적은 말 · 2번'));
  assert.equal(list.at(-1).text, '운동 필드'); // 중간이 맞는 말은 뒤
  assert.deepEqual(titleCompletions('  ', presets, schedules, { date: TODAY }), []);
});

test('평소처럼 채우기: 같은 모양이 2번 넘을 때만, 최근 것이 이김', () => {
  const s = [sched(ago(7), '필라테스', { category: 'c-run' }), sched(ago(14), '필라테스', { category: 'c-run' }), sched(ago(200), '필라테스', { startTime: '07:00', endTime: '08:00' }), sched(ago(210), '필라테스', { startTime: '07:00', endTime: '08:00' }), sched(ago(220), '필라테스', { startTime: '07:00', endTime: '08:00' })];
  const fill = usualFill('필라테스', s, { date: TODAY });
  assert.equal(fill.startTime, '19:00');
  assert.equal(fill.category, 'c-run');
  assert.equal(fill.count, 2);
  assert.equal(usualFill('처음 보는 일', s, { date: TODAY }), null);
});

test('자주 적은 말: 최근 30일 3번 또는 전체 5번, 프리셋·그만 묻기 제외, 끝 숫자 묶기', () => {
  assert.equal(normalizeTitle(' 회의  2 '), '회의');
  const presets = [preset('pil', '필라테스')];
  const s = [
    ...[3, 10, 20].map(d => sched(ago(d), '치과 정기검진')),
    ...[40, 50, 60, 70, 80].map(d => sched(ago(d), '분리수거')),
    ...[1, 2, 3].map(d => sched(ago(d), '필라테스 개인레슨', { titleBlocks: [block('pil', '필라테스'), { id: 'x' + d, text: '개인레슨' }] })),
    ...[1, 2].map(d => sched(ago(d), '엄마 통화')),
    ...[1, 2, 3].map(d => sched(ago(d), '필라테스')),
    ...[1, 2, 3].map(d => sched(ago(d), `회의 ${d}`)),
  ];
  const words = frequentTyped(presets, s, TODAY, ['회의']).map(w => w.text);
  assert.deepEqual(words.sort(), ['개인레슨', '분리수거', '치과 정기검진'].sort());
});

test('리듬: 매주·매달 같은 날을 찾고, 그날 이미 있거나 반복 일정이면 빼기', () => {
  const weekly = [7, 14, 21].map(d => sched(ago(d), '필라테스', { category: 'c-run' }));
  const r = findRhythm(weekly, TODAY);
  assert.equal(r.title, '필라테스');
  assert.equal(r.label, '매주 화 19:00');
  assert.equal(r.evidence, '최근 4주 중 3번');
  assert.equal(r.category, 'c-run');
  assert.equal(findRhythm([...weekly, sched(TODAY, '필라테스')], TODAY), null);
  assert.equal(findRhythm([...weekly, sched(ago(28), '필라테스', { recurrenceRuleId: 'r1' })], TODAY), null);
  const monthly = ['2026-11-08', '2026-10-08', '2026-09-09'].map(d => sched(d, '카드값 확인', { startTime: undefined, endTime: undefined }));
  assert.equal(findRhythm(monthly, TODAY).label, '매달 8일');
  assert.equal(findRhythm([sched(ago(7), '한 번')], TODAY), null);
});
