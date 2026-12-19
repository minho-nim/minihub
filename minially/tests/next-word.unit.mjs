import test from 'node:test';import assert from 'node:assert/strict';
import {buildNextWordModel,suggestNextWords,applyNextWord} from '../src/utils/nextWord.ts';
const model=buildNextWordModel(['팀 회의 자료 준비','팀 회의 자료 정리','팀 회의 일정','치과 정기 검진','치과 정기 검진\n점심 약속 강남역','점심 약속 강남역','점심 약속 홍대']);
test('두 번 넘게 이어 쓴 다음 낱말만, 많이 쓴 순서로 띄운다',()=>{
 assert.deepEqual(suggestNextWords(model,'팀 ').words,['회의']);
 assert.deepEqual(suggestNextWords(model,'팀 회의 ').words,['자료']);
 assert.deepEqual(suggestNextWords(model,'점심 약속 ').words,['강남역']);
 assert.deepEqual(suggestNextWords(model,'모르는 ').words,[]);
 assert.deepEqual(suggestNextWords(model,'').words,[]);
});
test('쓰는 중인 낱말은 앞이 같은 말로 채운다',()=>{
 const s=suggestNextWords(model,'치과 정');assert.deepEqual(s.words,['정기']);assert.equal(s.partial,'정');
 assert.deepEqual(applyNextWord('치과 정',4,'정','정기'),{value:'치과 정기 ',caret:6});
});
test('줄을 넘어 이어 붙이지 않고, 버튼은 3개까지',()=>{
 assert.deepEqual(suggestNextWords(model,'검진 ').words,[]);
 const many=buildNextWordModel(Array.from({length:2},()=>['나 가','나 나','나 다','나 라']).flat());
 assert.equal(suggestNextWords(many,'나 ').words.length,3);
});
