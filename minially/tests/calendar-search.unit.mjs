import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarSearch} from '../src/utils/calendarSearch.ts';
const base={id:'s',title:'출장',date:'2026-12-10',endDate:'2026-12-14',category:'work',completed:false};
const categories=[{id:'work',name:'업무',color:'#CF8FA8'}];
test('기간의 중간 날짜·경계를 검색하고 범위 밖은 제외',()=>{
 const run=(from,to)=>calendarSearch([base],[],[],categories,'출장',from,to,'2026-12-12');
 assert.equal(run('2026-12-12','2026-12-12').length,1);assert.equal(run('2026-12-14','2026-12-14').length,1);assert.equal(run('2026-12-15','2026-12-20').length,0);
});
test('반복 회차의 기간 길이와 이동된 회차·카테고리·제목 검색을 유지',()=>{
 const rules=[{id:'r',scheduleId:'s',frequency:'weekly',weekdays:[4],startDate:'2026-12-10',endDate:'2026-12-31'}];
 const scheduled={...base,recurrenceRuleId:'r'};
 const rows=calendarSearch([scheduled],rules,[],categories,'출장','2026-12-19','2026-12-19','2026-12-12');assert.equal(rows.length,1);assert.equal(rows[0].date,'2026-12-17');assert.equal(rows[0].endDate,'2026-12-21');
 const exceptions=[{id:'ex',ruleId:'r',originalDate:'2026-12-17',action:'modified',modifiedSchedule:{title:'바뀐 회의',date:'2026-12-18'}}];
 const changed=calendarSearch([scheduled],rules,exceptions,categories,'바뀐','2026-12-18','2026-12-18','2026-12-12');assert.equal(changed.length,1);assert.equal(changed[0].endDate,'2026-12-22');assert.equal(calendarSearch([scheduled],rules,[{...exceptions[0],action:'cancelled'}],categories,'','2026-12-17','2026-12-20','2026-12-12').length,0);
});
test('일반·공유 일정의 카테고리 검색과 중복 없는 기간 결과',()=>{
 const rows=calendarSearch([base,{...base,id:'shared~owner~s',category:'sharedcat'}],[],[],[...categories,{id:'sharedcat',name:'친구 · 운동',color:'#8DB596'}],'친구','2026-12-12','2026-12-12','2026-12-12');assert.deepEqual(rows.map(s=>s.id),['shared~owner~s']);
});

 test('기간 밖에서 이동해 온 회차도 이동 후 날짜로 검색',()=>{
 const schedule={id:'r',title:'이동 회의',date:'2026-12-10',recurrenceRuleId:'rule',completed:false};
 const rule={id:'rule',scheduleId:'r',frequency:'weekly',weekdays:[4],startDate:'2026-12-10',endDate:'2026-12-31'};
 const exceptions=[{id:'ex',ruleId:'rule',originalDate:'2026-12-17',action:'modified',modifiedSchedule:{date:'2026-12-28',title:'옮긴 회의'}}];
 assert.equal(calendarSearch([schedule],[rule],exceptions,[],'옮긴','2026-12-28','2026-12-28','2026-12-14')[0]?.date,'2026-12-28');
 });

test('반복 회차에서 명시적으로 기간을 비우면 하루 일정으로 유지',()=>{
 const schedule={...base,recurrenceRuleId:'rule'};
 const rule={id:'rule',scheduleId:'s',frequency:'weekly',weekdays:[4],startDate:'2026-12-10',endDate:'2026-12-31'};
 const exceptions=[{id:'clear',ruleId:'rule',originalDate:'2026-12-17',action:'modified',modifiedSchedule:{endDate:undefined}}];
 const result=calendarSearch([schedule],[rule],exceptions,categories,'출장','2026-12-17','2026-12-17','2026-12-14');
 assert.equal(result.length,1);assert.equal(result[0].endDate,undefined);
 assert.equal(calendarSearch([schedule],[rule],exceptions,categories,'출장','2026-12-18','2026-12-18','2026-12-14').length,0);
});
