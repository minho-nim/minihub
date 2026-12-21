const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{EventEmitter}=require('node:events');
const {bounds,contains,createEdgeNote}=require('../edge-note.cjs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
test('보조 모니터와 작은 작업 영역에서도 탭·펼친 창은 작업 영역 안에 배치한다',()=>{for(const area of [{x:-1920,y:-200,width:1920,height:1080},{x:400,y:100,width:300,height:200}])for(const side of ['left','right'])for(const expanded of [true,false]){const b=bounds(area,side,expanded);assert.ok(b.x>=area.x&&b.y>=area.y&&b.x+b.width<=area.x+area.width&&b.y+b.height<=area.y+area.height);assert.equal(contains(b,{x:b.x,y:b.y}),true);assert.equal(contains(b,{x:b.x+b.width,y:b.y}),false);}});
test('자동 숨김·마우스 펼침·고정·저장 실패 보호·재실행 복원·붙이기 해제',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'minially-edge-unit-'));let cursor={x:0,y:0},allow=true,created,canQuit=false;
 const screen=Object.assign(new EventEmitter(),{getAllDisplays:()=>[{id:3,workArea:{x:0,y:0,width:1280,height:900}}],getPrimaryDisplay:()=>({workArea:{x:0,y:0,width:1280,height:900}}),getDisplayNearestPoint:()=>({id:3}),getCursorScreenPoint:()=>cursor});
 const makeWindow=b=>{const win=Object.assign(new EventEmitter(),{destroyed:false,bounds:b,isDestroyed(){return this.destroyed;},setAlwaysOnTop(){},setBounds(value){this.bounds=value;},getBounds(){return this.bounds;},show(){},focus(){},destroy(){this.destroyed=true;this.emit('closed');}});created=win;return win;};
 const options={root,screen,makeWindow,guard:async()=>allow,onChange:()=>{},canQuit:()=>canQuit};let edge=await createEdgeNote(options);
 try{
 await assert.rejects(()=>edge.attach('', 'right'));await edge.attach('note-1');await delay(1150);assert.equal(edge.state().expanded,false);assert.equal(created.getBounds().width,32);
 cursor={x:1270,y:70};await delay(350);assert.equal(edge.state().expanded,true);assert.equal(created.getBounds().width,420);
 await edge.update({pinned:true,side:'left'});cursor={x:800,y:800};await delay(1100);assert.equal(edge.state().expanded,true);assert.equal(created.getBounds().x,0);
 await edge.update({pinned:false});allow=false;await delay(1100);assert.equal(edge.state().expanded,true);await assert.rejects(()=>edge.detach());assert.equal(created.destroyed,false);
 await assert.rejects(()=>edge.update({side:'top'}));await assert.rejects(()=>edge.update({pinned:'yes'}));await assert.rejects(()=>edge.update({execute:true}));
 edge.dispose();edge=await createEdgeNote(options);edge.restore();assert.equal(edge.state().noteId,'note-1');assert.equal(edge.state().side,'left');assert.equal(edge.state().expanded,true);
 screen.getAllDisplays=()=>[];screen.emit('display-removed');assert.equal(created.getBounds().x,0);
 canQuit=true;let prevented=false;created.emit('close',{preventDefault(){prevented=true;}});assert.equal(prevented,false);
 allow=true;await edge.detach();assert.equal(edge.state(),null);assert.equal(created.destroyed,true);assert.equal(JSON.parse(await fs.readFile(path.join(root,'edge-note.json'),'utf8')),null);
 }finally{edge.dispose();await fs.rm(root,{recursive:true,force:true});}
});

test('Windows 최소 폭 32px 탭은 오른쪽 작업 영역 끝을 넘지 않는다',()=>{const area={x:1920,y:0,width:1280,height:900};const b=bounds(area,'right',false);assert.equal(b.width,32);assert.equal(b.x+b.width,area.x+area.width);});

test('가장자리 메모 여러 개: 접힌 탭을 위아래로 쌓고, 창마다 자기 메모만 다루고, 다시 켜도 모두 복원한다',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'minially-edge-multi-'));const cursor={x:600,y:600},wins=[];
 const screen=Object.assign(new EventEmitter(),{getAllDisplays:()=>[{id:3,workArea:{x:0,y:0,width:1280,height:900}}],getPrimaryDisplay:()=>({workArea:{x:0,y:0,width:1280,height:900}}),getDisplayNearestPoint:()=>({id:3}),getCursorScreenPoint:()=>cursor});
 const makeWindow=b=>{const win=Object.assign(new EventEmitter(),{destroyed:false,bounds:b,isDestroyed(){return this.destroyed;},setAlwaysOnTop(){},setBounds(value){this.bounds=value;},getBounds(){return this.bounds;},show(){},focus(){},destroy(){this.destroyed=true;this.emit('closed');}});wins.push(win);return win;};
 const options={root,screen,makeWindow,guard:async()=>true,onChange:()=>{}};let edge=await createEdgeNote(options);
 try{
  await edge.attach('a');await edge.attach('b');await edge.attach('a');assert.equal(wins.length,2,'같은 메모는 한 번만 붙는다');
  await delay(1150);const [a,b]=wins;assert.equal(a.getBounds().width,32);assert.equal(b.getBounds().width,32);assert.ok(b.getBounds().y>=a.getBounds().y+a.getBounds().height,'탭이 겹치지 않는다');
  assert.equal(edge.state(b).noteId,'b');assert.equal(edge.state(a).noteId,'a');assert.equal(edge.state().count,2);
  await edge.update({pinned:true},a);assert.equal(edge.state(a).pinned,true);assert.equal(edge.state(b).pinned,false);
  edge.dispose();edge=await createEdgeNote(options);edge.restore();assert.equal(edge.list().length,2);
  const [,,a2,b2]=wins;await edge.detach(a2);assert.equal(a2.destroyed,true);assert.equal(b2.destroyed,false);assert.equal(edge.state().noteId,'b');
  await delay(300);assert.equal(b2.getBounds().y,48,'남은 탭이 위로 올라간다');
  for(let i=0;i<5;i++)await edge.attach('n'+i);await assert.rejects(()=>edge.attach('too-many'));
 }finally{edge.dispose();for(const w of wins)if(!w.destroyed)w.destroy();await fs.rm(root,{recursive:true,force:true});}
});
