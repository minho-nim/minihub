import test from 'node:test';import assert from 'node:assert/strict';
import {isNewerVersion,releaseNoteItems} from '../src/utils/appVersion.ts';
test('버전 비교: 숫자로 비교하고 형식이 틀리면 새 버전으로 보지 않는다',()=>{
 assert.equal(isNewerVersion('0.1.20','0.1.19'),true);assert.equal(isNewerVersion('0.1.10','0.1.9'),true);assert.equal(isNewerVersion('1.0.0','0.9.99'),true);
 assert.equal(isNewerVersion('0.1.19','0.1.19'),false);assert.equal(isNewerVersion('0.1.18','0.1.19'),false);
 for(const bad of ['','dev','0.1','0.1.x','<b>1.0.0</b>'])assert.equal(isNewerVersion(bad,'0.1.0'),false,bad);
});
test('바뀐 점: 구형 릴리스 노트도 최대 3개만 안내',()=>{
 assert.deepEqual(releaseNoteItems('미니어리 V.1\n\n- 하나\n- 둘\n설명 줄\n'),['하나','둘']);
 assert.equal(releaseNoteItems(Array.from({length:12},(_,i)=>`- ${i}`).join('\n')).length,3);
});

test('핵심 변경만 보여 주고 개발 기록·설치 설명은 제외한다',()=>{
 const notes='- 이전 형식의 긴 설명\r\n\r\n## 핵심 변경\r\n- 짧은 안내\r\n- 짧은 안내\r\n- 두 번째 안내\r\n- 세 번째 안내\r\n- 네 번째 안내\r\n## 개발 기록\r\n- RELEASE-NOTES 내부 처리와 기술 설명';
 assert.deepEqual(releaseNoteItems(notes),['짧은 안내','두 번째 안내','세 번째 안내']);
});
test('핵심 변경이 비어 있으면 개발 기록으로 대신 채우지 않는다',()=>{
 assert.deepEqual(releaseNoteItems('## 핵심 변경\n\n## 개발 기록\n- 기술 설명'),[]);
 assert.deepEqual(releaseNoteItems(''),[]);
});
