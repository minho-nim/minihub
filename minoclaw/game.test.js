import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,search,series} from './catalog.js'
import release from './version.json' with {type:'json'}
import pkg from './package.json' with {type:'json'}
test('버전과 도감 통계',()=>{
 assert.equal(pkg.version,release.version)
 assert.ok(release.changes.some(note=>note.trial))
 assert.ok(release.changes.every(note=>note.title&&note.detail))
 assert.ok(release.simulation.wins<=release.simulation.attempts)
 assert.equal(series.length,release.series)
 assert.equal(new Set(catalog.map(r=>r.name)).size,release.characters)
 assert.equal(catalog.length,release.characters)
})
test('작품별 이름과 별칭 검색',()=>{
 for(const row of catalog)assert(search(row.name,row.series).includes(row))
 assert.equal(search('동숲').length,13)
 assert.deepEqual(search('찰보리','미피').map(t=>t.name),['멜라니 · 찰보리스빵','미피 · 찰보리마니아'])
 assert.equal(search('키티')[0].name,'헬로키티')
 assert.equal(search('#0025')[0].name,'피카츄')
 assert.equal(search('딸기토끼').length,0)
})

import {slipRate,separate} from './dynamics.js'
test('봉제 경품 우선 검색, 제외 이름 확인',()=>{
 assert.equal(search('라부부').length,0)
 assert.equal(search('','짱구는 못말려')[0].name,'흰둥이')
 assert.ok(search('').slice(0,6).some(t=>t.series==='디지몬'))
})
test('무게와 흔들림이 커지면 치우쳐 잡은 인형이 미끄러진다',()=>{
 assert.equal(slipRate(2,1,0,0),0)
 assert.ok(slipRate(1.5,1.2,2,3)>slipRate(1.5,.9,0,.05))
})
test('충돌한 인형은 질량에 따라 속도가 달라지며 운동량을 보존한다',()=>{
 const a={x:0,y:0,z:0,mass:1,size:1,vx:1,vz:0,spin:0}
 const b={...a,x:1,mass:2,vx:0}
 separate(a,b)
 assert.ok(a.vx<b.vx&&b.vx>0&&b.x-a.x>1)
 assert.ok(Math.abs(a.vx+2*b.vx-1)<1e-8)
})

import {contact,gripFor,gravity,metre} from './dynamics.js'
test('같은 세 발이 아래에서 감싸야 지지력이 커지고 한 발로는 들어 올리지 못한다',()=>{
 const t={x:0,z:0,y:0,roll:0,size:.93}
 const p={x:0,y:1.12,z:0}
 const hits=[0,1,2].map(i=>contact(i,.13,p,1,[t]))
 assert.ok(hits.every(h=>h?.t===t))
 assert.ok(gripFor(t,hits,0,0)>1.5)
 assert.equal(gripFor(t,[hits[0]],0,0),0)
 assert.ok(gripFor(t,hits,.4,0)<gripFor(t,hits,0,0))
 assert.equal(contact(0,0,{...p,x:2},1,[t]),null)
 assert.ok(Math.abs(gravity*metre-9.81)<1e-8)
})
test('위에서 떨어진 인형은 아래 인형에 충격을 전달한다',()=>{
 const a={x:0,y:1,z:0,mass:1,size:1,vx:0,vy:-2,vz:0,spin:0}
 const b={...a,y:0,vy:0}
 separate(a,b)
 assert.ok(a.y>1&&b.vy<0&&a.vy>b.vy)
 assert.ok(Math.abs(a.vy+b.vy+2)<1e-8)
})

import {drive,powerRatio,normalForce,peakN,jaw,cloth,referenceKg} from './dynamics.js'
test('파고들기 0.5초, 상승 1초 뒤부터 10ms마다 한 단계씩 유지력으로 전환한다',()=>{
 assert.equal(drive.dig,.5)
 assert.equal(powerRatio(1),1)
 assert.equal(powerRatio(1.01),69/70)
 assert.equal(powerRatio(1.10),60/70)
 assert.equal(powerRatio(1.2),50/70)
 assert.equal(powerRatio(4),50/70)
})
test('세 발로 옆면을 누르는 기준 하중과 정지·운동 마찰을 구별한다',()=>{
 const t={x:0,z:0,roll:0,size:1}
 const hits=[0,1,2].map(i=>({t,depth:.1,nx:Math.sin(i*2*Math.PI/3),ny:0,nz:Math.cos(i*2*Math.PI/3)}))
 assert.equal(normalForce(0),0)
 assert.equal(normalForce(.2),peakN)
 assert.equal(normalForce(.2,.5),peakN*.25)
 const hold=gripFor(t,hits,0,0),moving=gripFor(t,hits,0,0,true)
 assert.ok(Math.abs(hold-referenceKg*9.81)<1e-8)
 assert.ok(Math.abs(moving/hold-jaw.kinetic/jaw.static)<1e-8)
 assert.ok(slipRate(hold*powerRatio(1.2),1,0,0)>0)
 assert.ok(slipRate(2,1,0,0,true)<0)
})
test('인형끼리는 접선 방향으로만 마찰 충격을 전달한다',()=>{
 for(const speed of [.4,2]){
  const a={x:0,y:0,z:0,mass:1,size:1,vx:1,vy:0,vz:speed,spin:0}
  const b={...a,x:1,vx:0,vz:0}
  separate(a,b)
  assert.ok(Math.abs(a.vz+b.vz-speed)<1e-8)
  assert.ok(Math.abs((a.vz-b.vz)-Math.max(0,speed-1.08*cloth.kinetic))<1e-8)
 }
})

import {Group} from 'three'
import {rigToy,press,pressJaw,flex,scanParts} from './soft-body.js'
import {hole,lipX,lipZ,travel} from './cabinet.js'
test('기계 확장 후에도 배출구 폭과 대기 위치를 유지한다',()=>{
 assert.ok(Math.abs(lipX-hole.x-.82)<1e-8&&Math.abs(hole.z-lipZ-.79)<1e-8)
 for(const scale of [.8,1,1.27]){
  const b=travel(scale)
  assert.ok(b.x>=Math.abs(hole.x)&&b.z>=hole.z)
 }
})
function plush(id,roll){
 const obj=new Group();obj.rotation.z=roll
 const t={x:0,y:0,z:0,size:.93,id,roll,mass:1,obj,rig:null}
 rigToy(t)
 return t
}
test('자세에 따라 집게 끝이 귀와 리본, 팔다리 아래에 걸린다',()=>{
 for(const [kind,id,roll,i,j,a] of [['ear',0,1.15,-3,7,.05],['bow',1,1.15,-4,7,.05],['arm',1,0,5,1,.18],['foot',1,-1.15,-6,3,.18]]){
  const t=plush(id,roll)
  const origin={x:i*.07,y:1.14-.22*(i*i+j*j)*.0049/.93,z:j*.07}
  const hits=[0,1,2].map(k=>contact(k,a,origin,1,[t]))
  assert.ok(hits.some(h=>h?.hook&&h.p.kind===kind),kind)
 }
})
test('팔을 누른 뒤 힘을 풀면 원래 모양으로 돌아온다',()=>{
 const t=plush(1,0),p=t.rig.parts.find(k=>k.kind==='arm')
 press({t,p,nx:1,ny:0,nz:0},1.3);flex(t,.01,false)
 assert.ok(p.delta.x>0)
 for(let j=0;j<200;j++)flex(t,.01,false)
 assert.ok(p.delta.length()<.001)
})
test('가늘게 스캔한 윤곽과 돌출 장식도 접점을 만든다',()=>{
 const mask=new Uint8Array(4096)
 mask.fill(1,0,60)
 const parts=scanParts(mask,mask,mask,64,1,.12)
 assert.ok(parts.some(p=>p.kind==='core')&&parts.some(p=>p.kind==='trim'))
 assert.ok(parts.length<=24)
})
test('가나디 이름 검색',()=>assert.equal(search('듀 가나디')[0].name,'가나디'))

import {patternFor} from './soft-body.js'
test('사진에서 추가한 늘어진 귀와 둥근 귀의 집게 접점을 구분한다',()=>{
 const ears=id=>patternFor(id).filter(p=>p.kind==='ear')
 assert.equal(ears(7).length,4)
 assert.ok(ears(7).some(p=>p.rest.y<.3))
 assert.equal(ears(8).length,2)
 assert.ok(ears(8).every(p=>p.rest.y<.7))
})

import {pack} from './stock/pack.js'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import sharp from 'sharp'
test('기본 인형 묶음은 로컬 투명 PNG만 읽고 중복과 외부 경로를 거부한다',async t=>{
 const root=await mkdtemp(join(tmpdir(),'claw-stock-'))
 t.after(()=>rm(root,{recursive:true,force:true}))
 const item={provider:'pokeapi',id:99999,name:'시험용 원단',file:'pokeapi-99999.png'}
 const manifest=rows=>writeFile(join(root,'approved.json'),JSON.stringify(rows))
 await manifest([])
 assert.deepEqual(await pack(root),[])
 await manifest([{...item,file:'../file.png'}])
 await assert.rejects(pack(root),/정보 오류/)
 await manifest([item])
 const shape=sharp({create:{width:256,height:256,channels:4,background:'#ff5353'}})
 await shape.clone().png().toFile(join(root,item.file))
 await assert.rejects(pack(root),/여백/)
 await shape.extend({top:25,left:25,bottom:25,right:25,background:'#00000000'}).png().toFile(join(root,item.file))
 const [result]=await pack(root)
 assert.match(result.src,/^data:image\/png;base64,/)
 assert.equal(result.reward,10)
 await manifest([item,item])
 await assert.rejects(pack(root),/정보 오류/)
})

import {returnJaw,limitJaw,separateJaw,openJaw,compressionLimit} from './dynamics.js'
import metadata from './stock/candidates.json' with {type:'json'}
test('집게가 닫힐 때 끝의 걸림과 별개로 가장 깊게 닿은 부위에서 멈춘다',()=>{
 const t=plush(0,0),o={x:0,y:1.14,z:0}
 for(const i of [0,1,2]){
  const depth=a=>contact(i,a,o,1,[t],true)?.depth??0
  assert.ok(depth(.185)>compressionLimit*t.size)
  const angle=limitJaw(i,.185,o,1,[t])
  assert.ok(angle>=openJaw&&angle<.185)
  assert.ok(depth(angle)<=compressionLimit*t.size+1e-6)
 }
})
test('놓친 인형의 옆면은 바닥 아래로 밀리지 않고 집게에서 벗어난다',()=>{
 const t={size:1,x:0,y:1,z:0,rest:1,vx:-1,vy:0,vz:0}
 separateJaw({t,depth:compressionLimit+.03,nx:.8,ny:-.6,nz:0})
 assert.ok(t.x>0&&t.y===1&&t.vx> -1)
})
test('API 정보 41종은 도감 한글·영문 검색과 연결된다',()=>{
 assert.equal(search('','saved').length,41)
 for(const m of metadata){
  assert.ok(search(m.sourceName,'saved').some(row=>row.name===m.name))
  assert.ok(m.endpoint.endsWith('/'+m.id))
  assert.ok(m.types.length>0)
  assert.ok(m.provider==='pokeapi'?m.heightM>0&&m.weightKg>0:m.levels.length&&m.attributes.length)
 }
})

import {supported,tug,rim,layout,validLayout} from './pile.js'
import {fingerPoint} from './dynamics.js'
const cushion=(y,x=0)=>({y,x,z:0,rest:2.95,size:1,mass:1,vx:0,vy:0,vz:0,spin:0})
test('압축된 받침 위에서는 두 층이 유지되고 무게중심이 벗어나면 굴러간다',()=>{
 const a=cushion(2.95),b=cushion(4.16,.1),c=cushion(5.4,.2)
 for(let i=0;i<400;i++){
  for(const t of [b,c]){t.vy-=.67;t.y+=t.vy*.01}
  separate(a,b);separate(b,c)
 }
 assert.ok(b.y>4.1&&c.y>5.3&&a.squeeze>0)
 b.rig={com:{x:.4,z:0}}
 assert.equal(supported(a,b,-.1,a.y-b.y,0),false)
})
test('걸린 집게 끝만 닫히는 방향으로 당기고 무거울수록 덜 움직인다',()=>{
 function speed(mass,travel,x){
  const t={...cushion(3),mass}
  tug({t,x,y:2.7,z:0,depth:.08,ny:.3,hook:true},{x:0,z:0},travel,.01)
  return t.vx
 }
 assert.ok(speed(1,.01,1)<speed(2,.01,1))
 assert.ok(speed(1,.01,-1)>0)
 assert.equal(speed(1,0,1),0)
})
test('배출구 벽 아래에서 밀면 막히고 턱 위에서는 걸쳤다가 안쪽으로 떨어진다',()=>{
 const t={...cushion(3,lipX-.05),z:lipZ+.5}
 rim(t);assert.ok(t.x>lipX&&!t.chute)
 t.x=lipX-.05;t.y=3.56;rim(t)
 assert.equal(t.y,3.58);assert.ok(!t.chute)
 t.x-=.25;t.y-=.01;rim(t);assert.ok(t.chute)
})
test('배치 저장은 낙하 중인 인형을 제외하고 잘못된 좌표와 없는 인형을 거른다',()=>{
 const t={...cushion(3),id:0,index:1,obj:{rotation:{x:.2,y:.1,z:.6}}}
 const rows=layout([t,{...t,chute:true}])
 assert.equal(rows.length,1);assert.equal(rows[0].roll,.6)
 assert.ok(validLayout(rows,1,1));assert.ok(!validLayout(rows,1,0))
 rows[0].y=Infinity;assert.ok(!validLayout(rows,1,1))
})
test('와이어가 비틀리면 집게 도달 반경은 유지되고 접점이 회전한다',()=>{
 const [x,y,z]=fingerPoint(1,-.1,5),[a,b,c]=fingerPoint(1,-.1,5,.4)
 assert.equal(y,b);assert.ok(Math.abs(x-a)>.01)
 assert.ok(Math.abs(Math.hypot(x,z)-Math.hypot(a,c))<1e-8)
})

import {pileLoads,ride,lossLabel} from './pile.js'
test('집게에 걸린 받침은 위 두 층의 질량과 치우친 무게중심을 전달받는다',()=>{
 const a=cushion(3),b=cushion(4.24,.1),c=cushion(5.48,.2)
 pileLoads([c,a,b],a)
 assert.equal(a.burden,2);assert.equal(b.burden,1)
 assert.ok(Math.abs(a.balanceX-.1)<1e-8)
 assert.equal(slipRate(2,a.mass,0,0),0)
 assert.ok(slipRate(2,a.mass+a.burden,0,0)>0)
 c.chute=true;pileLoads([a,b,c],a)
 assert.equal(a.burden,1)
})
test('맞닿은 두 받침은 무게를 중복하지 않고 벗어난 인형은 한 번만 기운다',()=>{
 const a=cushion(3),b=cushion(3,-.24),top=cushion(4.24,.1)
 pileLoads([a,b,top],a)
 assert.equal(a.burden+b.burden,1)
 top.x=.6;pileLoads([a,b,top],a)
 assert.equal(a.burden+b.burden,0)
 const speed=top.spin;assert.ok(speed<0)
 pileLoads([a,b,top],a);assert.equal(top.spin,speed)
})
test('받침을 끌면 윗인형은 마찰만큼 따라가고 떨어지면 당겨지지 않는다',()=>{
 const a=cushion(3),b=cushion(4.24)
 pileLoads([a,b],a)
 a.vx=2;a.vy=1
 assert.ok(ride(b,a,.01,gravity));assert.equal(b.vy,1)
 assert.ok(b.vx>0&&b.vx<2)
 a.vy=-1;assert.equal(ride(b,a,.01,gravity),false)
 assert.equal(b.vy,1)
})
test('처음 미끄러짐과 상승·운반 중 이탈을 구별하고 정상 투하는 제외한다',()=>{
 assert.equal(lossLabel('raise',.05,1),'집게가 미끄러짐')
 assert.equal(lossLabel('raise',.4,1),'상승 중 놓침')
 assert.equal(lossLabel('carry',1,1),'이동 중 놓침')
 assert.equal(lossLabel('release',1,1),'')
})

import {braced} from './dynamics.js'
import {fabricContact} from './soft-body.js'
test('두 받침 사이에서는 하중의 합이 보존되고 무게중심 쪽이 더 눌린다',()=>{
 const a=cushion(3,-.65),b=cushion(3,.65),top=cushion(4.09)
 top.rig={com:{x:.13,z:0}}
 pileLoads([top,a,b],null)
 assert.ok(Math.abs(a.burden-.4)<1e-8&&Math.abs(b.burden-.6)<1e-8)
 assert.ok(supported(top,a,.65,1.09,0))
 assert.ok(supported(top,b,-.65,1.09,0))
 pileLoads([a,top],null)
 assert.equal(a.burden,0);assert.equal(top.second,null)
})
test('두 인형이 서로 받치면 한 발도 지지하고 떨어져 나가면 풀린다',()=>{
 const a=cushion(3,-.6),b=cushion(3,.6)
 const hits=[{t:a,nx:.8,ny:.6,nz:0,depth:.05},{t:b,nx:-.8,ny:.6,nz:0,depth:.05}]
 assert.ok(braced(a,b,hits));assert.ok(gripFor(a,hits,0,0,false,1,b)>0)
 b.x=1.6
 assert.equal(gripFor(a,hits,0,0,false,1,b),0)
})
test('머리 충돌은 양쪽 솜을 변형시키며 수평 운동량을 보존한다',()=>{
 const a=Object.assign(plush(0,0),{vx:2,vy:0,vz:0,spin:0})
 const b=Object.assign(plush(1,0),{x:1.08,vx:0,vy:0,vz:0,spin:0})
 assert.deepEqual(fabricContact(a,b,.01),['head','head'])
 assert.ok(a.rig.awake&&b.rig.awake&&b.vx>0)
 assert.ok(Math.abs(a.vx+b.vx-2)<1e-8)
})
test('기존 배치와 앞줄 소형 인형은 복원하고 크기가 맞지 않는 기계에서는 거른다',()=>{
 const row={x:0,y:3,z:1,roll:0,pitch:0,yaw:0,id:1,index:18,size:.62}
 assert.ok(validLayout([row,{...row,size:.93}],.93,6))
 assert.equal(validLayout([row],1.18,6),false)
})

import {arcadePower,arcadeSupport,cableRebound} from './dynamics.js'
test('오락실 설정은 상승 거리와 이동 시간에 따라 힘이 줄고 최고점 반동은 사라진다',()=>{
 assert.equal(arcadePower(0),.9)
 assert.equal(arcadePower(.5),.75)
 assert.ok(Math.abs(arcadePower(1)-.6)<1e-8)
 assert.equal(arcadePower(1,4),.54)
 assert.equal(cableRebound(-1),0)
 assert.equal(cableRebound(.06),1.8)
 assert.equal(cableRebound(.12),0)
})
test('같은 집게 하중도 운반 중에는 미끄러지고 양쪽이 받치면 버틴다',()=>{
 const support=(current,braced=false)=>slipRate(4*arcadeSupport(current,0,braced),1,0,0)
 assert.equal(support(arcadePower(0)),0)
 assert.ok(support(arcadePower(1,1))>0)
 assert.equal(support(arcadePower(1,1),true),0)
 assert.ok(arcadeSupport(.6,.2,false)<arcadeSupport(.6,0,false))
})

import {clearChuteWall} from './pile.js'
import {separateCores} from './soft-body.js'
test('배출구 옆에서는 인형 중심보다 먼저 원단이 벽에 닿고 위에서는 통과한다',()=>{
 const t=Object.assign(plush(3,0),{x:lipX+.2,z:lipZ+.7,y:2.9,vx:-1,vz:0})
 clearChuteWall(t)
 assert.ok(t.x>lipX+.5&&t.vx===0)
 t.x=lipX+.2;t.y=4
 clearChuteWall(t)
 assert.equal(t.x,lipX+.2)
 t.y=2.9;t.x=lipX-.7;t.z=lipZ-.15;t.vz=1
 clearChuteWall(t)
 assert.ok(t.z<lipZ-.5&&t.vz===0)
})
test('서로 기댄 인형의 머리는 정지 상태에서도 분리된다',()=>{
 const a=Object.assign(plush(0,-1),{rest:0}),b=Object.assign(plush(1,1),{rest:0,x:1.22})
 for(let i=0;i<8;i++)separateCores(a,b)
 assert.ok(b.x-a.x>1.45)
 assert.equal(a.y+b.y,0)
})

import {pickupSupport} from './dynamics.js'
test('초기 움켜쥠은 상승 초반 하중을 받치고 운반 전 기존 유지력으로 돌아간다',()=>{
 const support=rise=>pickupSupport(arcadePower(rise),0,false,rise)
 assert.equal(slipRate(1.6*support(.2),1,1.4,0),0)
 assert.ok(slipRate(1.6*support(.8),1,0,0)>0)
 for(let step=1;step<=100;step++){
  assert.ok(support(step/100)<=support((step-1)/100)+1e-8)
 }
 for(const pair of [true,false]){
  assert.equal(pickupSupport(.54,.1,pair,1),arcadeSupport(.54,.1,pair))
 }
 assert.ok(slipRate(0*support(.1),1,0,0)>0)
})

test('스캔 외곽이 겹치면 원단이 눌리고 질량 중심을 유지하며 조금씩 벌어진다',()=>{
 const a=plush(0,0),b=plush(0,0)
 b.x=1.65
 const p=a.rig.parts[2]
 p.kind='edge';p.r=.24;p.world.set(1.1,.3,0)
 a.rig.panels.push(p)
 separateCores(a,b)
 assert.ok(a.x<0&&a.x>-.05&&p.load.length()>0)
 assert.ok(Math.abs(a.x+b.x-1.65)<1e-8)
})

import {brakeForDrop,swingStep,swingContact} from './dynamics.js'
test('하강 직전 이동 방향이 반대면 흔들리는 경로도 거울처럼 반대다',()=>{
 const path=vx=>{
  const g={phase:'lower',x:0,z:0,y:6.03,sx:0,sz:0,vx,vz:0,wx:0,wz:0}
  brakeForDrop(g)
  assert.equal(g.vx,0)
  const result=[]
  for(let i=0;i<90;i++){
   swingStep(g,.01,1,travel(1));g.y-=.0265
   result.push(g.sx)
  }
  return result
 }
 const right=path(1.75),left=path(-1.75)
 assert.ok(right[22]>.1&&right[80]<0)
 assert.ok(right.every((x,i)=>x===-left[i])&&path(0).every(x=>x===0))
})
test('벽을 넘지 않고 집게에 닿은 인형만 진행 방향으로 밀린다',()=>{
 const b=travel(1),g={phase:'lower',x:b.x,z:0,y:5,sx:0,sz:0,wx:1,wz:0}
 swingStep(g,.01,1,b)
 assert.ok(g.x+g.sx<=b.x&&g.wx<0)
 const t={mass:1,vx:0,vz:0},hit={t,nx:1,nz:0}
 swingContact(g,hit,1,.01,1)
 assert.equal(t.vx,0)
 g.wx=1
 swingContact(g,hit,1,.01,1)
 assert.ok(t.vx>0&&g.wx<1&&t.vz===0)
 assert.ok(Math.abs(g.wx*2.4+t.vx-2.4)<1e-9)
})

import {headPose,steerCable,letGo} from './dynamics.js'
import {glass,pressRim} from './pile.js'
import {Vector3,Euler} from 'three'
test('원을 그린 다음 내려도 두 축 진동과 회전 방향을 유지하고 렌더링과 접점이 일치한다',()=>{
 function circle(sign){
  const g={x:0,y:6.03,z:0,sx:0,sz:0,wx:0,wz:0,vx:0,vz:0,turn:0,twist:0,phase:'aim'}
  for(let i=0;i<=96;i++){
   const {vx,vz}=g
   g.vx=Math.cos(i*Math.PI/48);g.vz=sign*Math.sin(i*Math.PI/48)
   steerCable(g,vx,vz);swingStep(g,.01,1,travel(1))
  }
  brakeForDrop(g);g.phase='lower'
  for(let i=0;i<15;i++){g.y-=.0265;swingStep(g,.01,1,travel(1))}
  return g
 }
 const g=circle(1),other=circle(-1)
 assert.ok(g.twist*other.twist<0&&Math.abs(g.sx*g.wz-g.sz*g.wx)>.01)
 g.turn=.35
 const h=headPose(g,1)
 const point=new Vector3(...fingerPoint(2,-.3,5)).applyEuler(new Euler(h.pitch,h.turn,h.bank,'XZY'))
 assert.ok(point.distanceTo(new Vector3(...fingerPoint(2,-.3,5,h.turn,h)))<1e-8)
})
test('미끄러져 놓치면 잡은 위치와 진행 속도에 따라 옆으로 회전한다',()=>{
 function drop(x,z){
  const t=plush(0,0)
  Object.assign(t,{vx:1,vy:-3,vz:0})
  Object.assign(t.rig,{pivot:t.rig.com.clone().add(new Vector3(x,0,z)),omega:0,tilt:0})
  letGo(t,{speed:3})
  return t
 }
 const straight=drop(0,0),left=drop(.4,.2),right=drop(-.4,-.2)
 assert.equal(straight.vx,1);assert.equal(straight.vy,-3)
 assert.ok(left.vx<1&&right.vx>1&&left.spin*right.spin<0&&left.pitchSpeed*right.pitchSpeed<0)
 assert.ok(Math.abs(Math.hypot(left.vx-1,left.vy,left.vz)-3)<1e-8)
})
test('유리벽에 부딪히면 눌리며 튕기고 턱 바깥을 눌러도 안쪽으로 끌리지 않는다',()=>{
 const a={...cushion(3,3),vx:2,vz:1}
 glass(a,'x',2.8)
 assert.ok(a.vx<0&&a.squeeze>0&&a.vz>0&&a.vz<1)
 const t={...cushion(3.58,lipX-.1),z:lipZ+.5}
 pressRim(t,{ny:-1,x:lipX+.2,depth:.08},.01)
 assert.equal(t.vx,0)
 pressRim(t,{ny:-1,x:lipX-.3,depth:.08},.01)
 assert.ok(t.vx<0&&t.spin>0&&!t.chute)
})
test('받침을 앞쪽으로 벗어난 윗인형은 앞으로 넘어지고 하중은 한 발 당기기를 줄인다',()=>{
 const a=cushion(3),b=cushion(4.24)
 pileLoads([a,b],null)
 const pull=t=>tug({t,x:1,y:3.2,z:0,depth:.08,ny:.3,hook:true},{x:0,z:0},.01,.01)
 pull(a);const c=cushion(3);pull(c)
 assert.ok(Math.abs(c.vx)>Math.abs(a.vx))
 b.z=.65;pileLoads([a,b],null)
 assert.ok(b.pitchSpeed>0&&!b.bearing)
})

import {turnHeld,hangingJoint} from './dynamics.js'
test('팔 안쪽, 목 아래와 발목에 깊이 걸린 끝이 지지점이 된다',()=>{
 for(const [kind,roll,i,j,angle] of [['arm',0,-2,6,.05],['neck',1.15,-5,0,.18],['foot',1.15,9,-4,-.12]]){
  const t=plush(1,roll)
  const o={x:i*.07,y:1.14-.22*(i*i+j*j)*.0049/.93,z:j*.07}
  const hits=[0,1,2].map(k=>contact(k,angle,o,1,[t])).filter(Boolean)
  const h=hangingJoint(hits)
  assert.equal(h?.joint,kind)
  assert.ok(gripFor(t,hits,o.x,o.z)>1.2)
  assert.equal(hangingJoint([{...h,seat:.1}]),null)
 }
})
test('발목이 계속 받쳐지면 무게중심이 발 아래로 돌아가고 몸통 고정은 유지된다',()=>{
 const swing=hinge=>{
  const t=plush(1,0),r=t.rig
  Object.assign(r,{omega:0,tilt:0,angle:0,pitch:0})
  const foot=r.parts.find(p=>p.kind==='foot')
  const lever=r.center.clone().sub(foot.rest).multiplyScalar(t.size)
  for(let i=0;i<140;i++)turnHeld(t,lever.clone().applyQuaternion(t.obj.quaternion),1,false,hinge,{y:5,sx:0,sz:0},1,.01)
  return lever.applyQuaternion(t.obj.quaternion).y
 }
 assert.ok(swing('foot')<-.5)
 assert.ok(swing(null)>-.5)
})

import {restoreShelves,putPrize,shelfOrder} from './gallery.js'
test('진열장은 수집한 종류를 채우고 기존 배치와 보관한 빈자리를 유지한다',()=>{
 const prizes=new Map([['A',2],['B',1],['C',1],['D',1],['E',1],['F',1]])
 const slots=restoreShelves(prizes,null,['B','A','A','A','품절',null])
 assert.deepEqual(slots.slice(0,6),['B','A','A','C','D','E'])
 assert.equal(slots[6],'F')
 slots[1]=null
 assert.deepEqual(restoreShelves(prizes,shelfOrder(prizes,slots),null),slots)
 putPrize(slots,'G')
 assert.equal(slots[1],'G')
 const newSlots=restoreShelves(prizes,null,null)
 putPrize(newSlots,'G')
 assert.equal(newSlots.length,20)
 assert.equal(newSlots[6],'G')
 for(let i=7;i<21;i++)putPrize(newSlots,String(i))
 assert.equal(newSlots.length,40);assert.equal(newSlots[20],'20')
})

test('새 인형의 재단선에 따라 귀, 꼬리, 등껍질과 장식 접점이 달라진다',()=>{
 for(let id=6;id<=14;id++){
  const parts=patternFor(id)
  assert.equal(parts.some(p=>p.kind==='tail'),[6,8,9,10].includes(id))
  assert.equal(parts.some(p=>p.kind==='shell'),id===10)
  assert.equal(parts.some(p=>p.kind==='ear'),id!==9&&id!==10)
  assert.equal(parts.some(p=>p.kind==='bow'),[11,12,14].includes(id))
  assert.ok(!parts.some(p=>p.kind==='collar'))
  assert.ok(parts.every(p=>Number.isFinite(p.rest.length())&&p.r>0))
 }
 assert.ok(patternFor(7).some(p=>p.kind==='earTip'&&p.rest.z>.7))
})
test('늘어진 귀와 꼬리 아래의 걸림은 압축 한계에서 멈추고 지렛점이 된다',()=>{
 for(const [id,i,j,arm,kind] of [[7,-13,8,0,'ear'],[9,9,-12,2,'tail'],[10,9,-3,2,'tail']]){
  const t=plush(id,0)
  const o={x:i*.08,y:Math.max(.82,1.14-.22*(i*i+j*j)*.0064/t.size),z:j*.08}
  const a=limitJaw(arm,.185,o,1,[t],openJaw)
  const hit=contact(arm,a,o,1,[t])
  assert.equal(hangingJoint([hit])?.joint,kind)
  assert.ok(contact(arm,a,o,1,[t],true).excess<=1e-6)
  assert.equal(contact(arm,a,{...o,y:4},1,[t]),null)
 }
})
test('세 받침에 나뉜 하중은 무게중심을 따르고 받침을 빼면 사라진다',()=>{
 const base=(x,z)=>({x,z,y:0,vx:0,vy:0,vz:0,spin:0,mass:1,size:1})
 const a=base(-.7,-.4),b=base(.7,-.4),c=base(0,.8)
 const top={...base(0,0),y:.98,mass:3,rig:{com:{x:.14,z:0}}}
 pileLoads([a,top,b,c],null)
 assert.equal(top.third,c)
 assert.ok(Math.abs(a.burden+b.burden+c.burden-3)<1e-8)
 assert.ok(Math.abs((b.burden-a.burden)*.7-.14*3)<1e-8)
 assert.ok(supported(top,c,0,.98,-.8))
 pileLoads([a,b,top],null)
 assert.equal(top.third,null)
 assert.equal(top.bearing,null)
 assert.equal(a.burden+b.burden,0)
})

import {jawDrive,motors,windCable} from './dynamics.js'
import {keepsakes} from './keepsakes.js'
test('기본 인형의 소품 위치와 질량이 접촉 모형에 반영된다',()=>{
 for(const [k,[,x,y,z,r,m]] of keepsakes.entries()){
  const parts=patternFor(k+6)
  assert.ok(parts.some(p=>p.kind==='trim'&&p.rest.distanceTo(new Vector3(x,y,z))<1e-6&&p.r===r&&p.m===m))
 }
})
test('세 발은 각각 압력을 쌓고 접촉이 끊기면 다른 인형에 힘을 넘기지 않는다',()=>{
 const t=plush(6,0)
 const hit=()=>({t,p:t.rig.parts[0],depth:.082,ny:.8,segment:5})
 const a=hit(),b=hit(),c=hit(),other=hit()
 jawDrive(motors[0],null,a,.01,1)
 jawDrive(motors[0],a,b,.01,1)
 jawDrive(motors[0],{...b,t:plush(6,0)},other,.01,1)
 jawDrive(motors[2],null,c,.01,1)
 assert.ok(b.squeezeN>a.squeezeN&&a.squeezeN>c.squeezeN)
 assert.equal(other.squeezeN,a.squeezeN)
 assert.ok(b.squeezeN<=b.limitN)
})
test('무거운 짐을 들면 와이어가 느리게 풀리고 양방향 모두 감쇠한다',()=>{
 const g={turn:.5,twist:0,y:4},loaded={...g},left={...g,turn:-.5}
 for(let i=0;i<30;i++){
  windCable(g,motors[0],0,.01)
  windCable(left,motors[0],0,.01)
  windCable(loaded,motors[0],2,.01)
 }
 assert.ok(loaded.turn>g.turn)
 assert.ok(Math.abs(left.turn+g.turn)<1e-8)
 for(let i=0;i<900;i++)windCable(loaded,motors[0],2,.01)
 assert.ok(Math.abs(loaded.turn)<.01)
})

test('전체 시안의 신규 인형 14종은 모두 내용이 있는 개별 확대 이미지다',async()=>{
 const {default:sharp}=await import('sharp')
 for(let i=0;i<14;i++){
  const image=sharp('src/samples/'+i+'.webp')
  const {width,height,hasAlpha}=await image.metadata()
  assert.deepEqual([width,height,hasAlpha],[640,640,true])
  const {channels}=await image.stats()
  assert.ok(channels[3].mean>24&&channels[3].mean<230,'시안 '+i)
 }
})

test('기본 인형 27종이 순환하고 기존 배치에서 스캔 인형만 이동한다',async()=>{
 const {firstLoad,restoreIds,additions,renewed}=await import('./lineup.js')
 const {styles}=await import('./plush-styles.js')
 const total=styles.length+additions.length
 assert.equal(total,27)
 assert.deepEqual([...firstLoad].sort((a,b)=>a-b),Array.from({length:total},(_,i)=>i))
 assert.deepEqual(restoreIds([{id:6},{id:14},{id:15},{id:19}],15,total),[{id:6},{id:14},{id:27},{id:31}])
 assert.deepEqual(restoreIds([{id:5},{id:6}],6,total),[{id:5},{id:27}])
 const names=[...styles.map(s=>s[0]),...additions]
 assert.equal(new Set(names).size,total)
 assert.ok(names.every(n=>!/피카츄|잠만보|먹고자|튜브 가나디|안경 가나디/.test(n)))
 const {default:sharp}=await import('sharp')
 for(const id of [...renewed,...additions.map((_,i)=>styles.length+i)]){
  const png=sharp('stock/portraits/'+id+'.webp')
  const {width,height,hasAlpha}=await png.metadata()
  assert.deepEqual([width,height,hasAlpha],[512,512,true])
  const alpha=await png.extractChannel('alpha').raw().toBuffer()
  assert.ok(alpha.filter(x=>x>65).length>30000)
  assert.ok(!alpha.some((x,i)=>x>65&&(i%512<8||i%512>=504||i<4096||i>=512*504)))
 }
})

import {haulSupport,easeBlock,landingRoll} from './dynamics.js'
import {cushionLanding} from './pile.js'
import {rotation,pileOrder,trialIds,additions,firstLoad} from './lineup.js'
test('체험판 기존 11종 뒤에 멜라니와 미피를 추가한다',()=>{
 assert.deepEqual(trialIds.slice(9),[35,38,48,49])
 assert.deepEqual(trialIds.slice(0,6),[0,1,2,3,4,5])
 assert.deepEqual(trialIds.slice(6,9).map(i=>additions[i-15]),['가나디','딸기 가나디','빨간 후드 가나디'])
})
test('상승 내내 힘을 유지하고 이동 중 감쇠한다. 장거리 복귀의 유지력이 더 크다',()=>{
 const support=(d,r,t)=>haulSupport(d,r,1,t,0,false)
 assert.equal(support(3,3,-1),support(3,3,0))
 assert.ok(support(3,3,0)>support(3,2,.7))
 assert.ok(support(6,0,3)>support(2,0,1))
 assert.ok(slipRate(1.6*support(3,3,-1),1,1.6,0)===0)
 assert.ok(slipRate(1.6*support(3,1,1),1,0,0)>0)
 assert.ok(slipRate(0*support(6,6,-1),1,0,0)>0)
})
test('한 발에 걸린 인형은 옆으로 밀리고 위에 하중이 있으면 덜 밀린다',()=>{
 const push=burden=>{
  const t={vx:0,vz:0,mass:1,spin:0,size:1,burden}
  easeBlock({t,nx:.4,nz:0,depth:.12},.01)
  return t.vx
 }
 assert.ok(push(0)>push(1)&&push(1)>0)
})
test('중앙에 떨어지면 받치고, 빗나간 착지는 굴러간다',()=>{
 const base={mass:1,size:1,x:0,z:0,y:3,vx:0,vy:0,vz:0,spin:0}
 const top={...base,x:.09,y:4.22,previousY:4.32,vy:-10,vx:1.9,falling:true}
 assert.equal(cushionLanding({...top,x:.55},base),false)
 assert.equal(cushionLanding({...top,vx:7},base),false)
 pileLoads([base,top],null)
 assert.equal(top.bearing,base)
 assert.equal(top.vy,base.vy)
 assert.ok(Math.abs(top.vx+base.vx-1.9)<1e-8)
 const loose={...base,vx:1.8,vz:-1.2}
 landingRoll(loose,.4,-.4,9)
 assert.ok(loose.vx>0&&loose.vx<1.8&&loose.spin<0&&loose.pitchSpeed<0)
})

test('기본 27종의 입체 패턴과 체험판 고유 번호로 만든 충돌 부위가 일치한다',()=>{
 for(const id of firstLoad){
  const parts=patternFor(id,true)
  assert.deepEqual(parts.slice(0,2).map(p=>p.kind),['head','body'])
  assert.ok(parts.every(p=>p.r>0&&p.rest.toArray().every(Number.isFinite)))
  assert.ok(parts.some(p=>p.rest.z>0))
  if([7,8,9].includes(id))assert.ok(!parts.some(p=>p.kind==='trim'))
  if(id>=15){
   assert.ok(parts.some(p=>p.kind==='ear'))
   assert.ok(parts.some(p=>p.kind==='tail'&&p.rest.z<0))
   assert.ok(parts.filter(p=>p.kind==='foot').length>=2)
  }
 }
 for(const [id,patternId] of trialIds.entries()){
  const t={obj:new Group(),id,size:.93,mass:1}
  t.obj.userData.patternId=patternId
  rigToy(t)
  assert.deepEqual(t.rig.parts.map(p=>p.rest),patternFor(patternId).map(p=>p.rest))
 }
})

import {balance,hasCut,sections,station,pattern as sewnCut} from './sewn-patterns.js'
import {pose} from './soft-body.js'
test('무게중심이 꼬리와 모자 위치를 반영하고 회전과 크기를 따라간다',()=>{
 for(const id of firstLoad.filter(hasCut)){
  const {center,inertia,volume}=balance(id)
  assert.ok(center.every(Number.isFinite)&&inertia>0&&volume>0)
  const obj=new Group()
  obj.userData.patternId=id
  const t={obj,id,mass:1,size:.75}
  rigToy(t)
  assert.ok(t.rig.center.distanceTo(new Vector3(...center))<1e-8)
  obj.rotation.set(.21,Math.PI/2,-.7)
  pose(t)
  assert.ok(t.rig.com.distanceTo(new Vector3(...center).applyQuaternion(obj.quaternion).multiplyScalar(t.size))<1e-8)
 }
 assert.ok(Math.abs(balance(23).center[0])<.015&&balance(23).center[2]<0)
 for(const id of [9,15])assert.ok(balance(id).center[2]<0)
 assert.ok(balance(25).center[1]>balance(24).center[1])
 assert.ok(balance(19).volume>balance(16).volume)
})

import {probeDescent} from './dynamics.js'
import {guideChute,containPads} from './pile.js'
import {wallX,wallZ} from './cabinet.js'
test('한 집게발의 양쪽 원단이 함께 밀리고, 틈이 넓어지면 다시 하강한다',()=>{
 const [x,y,z]=fingerPoint(0,openJaw,5)
 const pair=[-1,1].map(sign=>({
  ...cushion(4+y-.11,x),z:z+.15*sign,
  rig:{parts:[{kind:'head',r:.27,world:{x:0,y:0,z:0}}]}
 }))
 const lower=()=>probeDescent({x:0,y:4,z:0,turn:0},1,[openJaw],pair,.01)
 assert.ok(lower())
 assert.ok(pair[0].vz<0&&pair[1].vz>0)
 pair[0].z-=.3;pair[1].z+=.3
 assert.equal(lower(),false)
})
test('중심이 턱보다 높아도 아래로 늘어진 귀와 발은 아크릴과 외벽을 넘지 않는다',()=>{
 const pad={r:.11,world:{x:-.32,y:-.85,z:.25}}
 const t={...cushion(3.69,lipX+.21),previousY:3.72,z:lipZ+.3,vx:-1,rig:{parts:[pad]}}
 clearChuteWall(t)
 assert.ok(t.x+pad.world.x>=lipX+.11&&t.vx===0)
 t.x=wallX-.02;t.z=wallZ-.02
 pad.world.x=.81;pad.world.z=.69
 containPads(t)
 assert.ok(t.x+pad.world.x+.105<=wallX&&t.z+pad.world.z+.105<=wallZ)
})
test('받침이 대각선으로 빠지면 위층이 양축으로 넘어지고 반동은 한 번만 전달된다',()=>{
 const a=cushion(3),b=cushion(4.24),c=cushion(5.48)
 pileLoads([a,b,c],null)
 assert.equal(a.burden,2)
 a.x=a.z=-.4
 pileLoads([a,b,c],null)
 assert.ok(b.falling&&b.pitchSpeed>0&&b.spin<0&&b.vx>0&&b.vz>0)
 assert.ok(Math.abs(2*b.vx+a.vx)<1e-8)
 const speed=b.vx
 pileLoads([a,b,c],null)
 assert.equal(b.vx,speed)
 b.x=b.z=.41
 pileLoads([a,b,c],null)
 assert.ok(c.falling&&c.vx<0&&c.vz<0)
})
test('배출구 안은 턱 아래로 들어간 부위만 안쪽 벽에 막히고 넓은 인형은 눌린다',()=>{
 const pad={r:.18,world:{x:.6,y:-.05,z:0}}
 const t={...cushion(3.6,hole.x+.3),z:hole.z,vx:1,rig:{parts:[pad]}}
 guideChute(t)
 assert.equal(t.x,hole.x+.3)
 t.y=2.8
 guideChute(t)
 assert.ok(t.x+.6+.18<=lipX&&t.vx===0)
 pad.world.x=.74
 t.rig.parts.push({r:.18,world:{x:-.74,y:-.05,z:0}})
 guideChute(t)
 assert.ok(t.squeeze>0&&Math.abs(t.x-hole.x)<.001)
})

test('봉제 단면은 양끝이 닫히고 어깨, 손목, 소매와 앞다리의 폭이 다르다',()=>{
 for(const cut of Object.keys(sections)){
  for(const n of [7,12,20,36]){
   let previous=Infinity
   for(let i=0;i<=n;i++){
    const [y,w,d]=station(cut,i/n)
    assert.ok(y<previous)
    assert.ok(i===0||i===n?w===0&&d===0:w>0&&d>0)
    previous=y
   }
  }
 }
 const arm=id=>sewnCut(id).pieces.find(p=>p.kind==='arm').shape
 const width=(id,t)=>station(arm(id),t)[1]
 assert.ok(width(8,.32)>width(8,.68))
 assert.ok(width(16,.32)>width(16,.68))
 assert.ok(width(15,.82)>width(15,.58))
 assert.ok(width(22,.86)>width(22,.57))
 assert.equal(new Set([7,8,9,15,22].map(i=>sewnCut(i).torsoCut)).size,5)
})

test('이브이는 가슴이 골반보다 앞에 있고 앞발과 뒷발로 앉은 자세를 지탱한다',()=>{
 const cut=sewnCut(15)
 const parts=patternFor(15,true)
 assert.equal(parts[0].rest.z,cut.headZ)
 const offset=t=>station(cut.torsoCut,t)[4]*cut.body[2]
 assert.ok(offset(.22)-offset(.78)>.14)
 assert.ok(cut.headZ>offset(.22))
 for(const side of [-1,1]){
  const leg=cut.pieces.find(p=>p.shape==='foreleg'&&p.x*side>0)
  const haunch=cut.pieces.find(p=>p.shape==='haunch'&&p.x*side>0)
  const paw=cut.pieces.find(p=>p.shape==='instep'&&p.x*side>0)
  assert.ok(leg.z>paw.z&&paw.z>haunch.z)
  assert.ok(Math.abs((leg.y-leg.h)-(paw.y-paw.h))<.04)
  assert.ok(parts.some(p=>p.kind==='foot'&&p.rest.z===paw.z&&p.rest.x===paw.x))
 }
 assert.equal(cut.pieces.filter(p=>p.kind==='tail').length,1)
})

test('디지몬의 발등과 귀 끝은 각자 맞는 충돌 위치를 갖는다',()=>{
 const {pieces,pads}=sewnCut(8)
 assert.equal(pieces.filter(p=>p.shape==='claw').length,4)
 for(const foot of pieces.filter(p=>p.shape==='instep')){
  const knee=pieces.find(p=>p.shape==='drumstick'&&p.x*foot.x>0)
  assert.ok(foot.z>knee.z&&knee.y>foot.y&&knee.y-knee.h<foot.y+foot.h)
  assert.ok(pads.some(([kind,x,y,z])=>kind==='foot'&&x===foot.x&&y===foot.y&&z===foot.z))
 }
 for(const id of [7,26]){
  const {pieces}=sewnCut(id)
  assert.equal(pieces.filter(p=>p.kind==='foot'&&p.shape==='sock').length,2)
  assert.equal(pieces.filter(p=>p.kind==='earTip'&&p.shape==='earEnd').length,2)
 }
})

import {tipTorque,resolveJaws,trackSupport} from './dynamics.js'
test('집게를 닫을 때 한 발의 양쪽 인형을 같은 단계에서 분리하고 배출 중인 인형은 건드리지 않는다',()=>{
 const [x,y,z]=fingerPoint(0,openJaw,5)
 const pair=[-1,1].map(sign=>({
  ...cushion(4+y-.11,x),z:z+.15*sign,
  rig:{parts:[{kind:'head',r:.27,world:{x:0,y:0,z:0}}]}
 }))
 const gone={...pair[0],chute:true}
 const origin={x:0,y:4,z:0,turn:0}
 resolveJaws(origin,1,[openJaw],[...pair,gone])
 assert.ok(pair[0].z<z-.15&&pair[1].z>z+.15)
 assert.equal(gone.z,z-.15)
 const once=pair.map(t=>t.z)
 resolveJaws(origin,1,[openJaw],pair)
 assert.ok(pair.every((t,i)=>Math.abs(t.z-once[i])<1e-8))
})
test('무게중심을 벗어난 누름은 앞뒤와 좌우로 기울고 반대편 힘과 상쇄된다',()=>{
 const t={...cushion(3),rig:{com:new Vector3(.1,.2,.25)}}
 const hit={t,x:.1,y:4,z:.25,nx:0,ny:-1,nz:0}
 tipTorque(hit,1)
 assert.equal(t.spin,0)
 assert.equal(t.pitchSpeed,0)
 tipTorque({...hit,x:.3,z:.5},1)
 assert.ok(t.spin<0&&t.pitchSpeed>0)
 tipTorque({...hit,x:-.1,z:0},1)
 assert.ok(Math.abs(t.spin)+Math.abs(t.pitchSpeed)<1e-8)
 tipTorque({...hit,x:1,z:-1},100)
 assert.equal(t.pitchSpeed,-3)
 assert.equal(t.spin,-3)
})
test('한 발이 미끄러지면 회전한 인형의 위치를 유지하면서 지지점이 남은 압력 쪽으로 움직인다',()=>{
 const obj=new Group()
 obj.rotation.set(.46,.9,-.33)
 const rig={q:obj.quaternion,com:new Vector3(),start:new Vector3(.2,.3,.1),pivot:new Vector3(0,.2,0)}
 const t={...cushion(3),rig}
 const pivot=()=>rig.pivot.clone().applyQuaternion(rig.q)
 const offset=()=>rig.start.clone().sub(pivot())
 const before=offset(),old=pivot().x
 trackSupport(t,[],.01)
 assert.equal(pivot().x,old)
 trackSupport(t,[{x:.5,y:3,z:0,squeezeN:3},{x:-.5,y:3,z:0,squeezeN:1}],.01)
 assert.ok(pivot().x>old&&pivot().x<.25)
 assert.ok(offset().distanceTo(before)<1e-8)
})

import {jawPush} from './dynamics.js'
import {stackHeight} from './pile.js'
test('집게발과 인형의 수평 운동량은 보존되고 반대쪽을 밀면 와이어가 반대로 꼬인다',()=>{
 const reaction=z=>{
  const g={wx:0,wz:0,twist:0},t={...cushion(3),mass:1.2}
  jawPush(g,{x:0,z:0},{t,x:0,z},.3,.12,1,motors[0])
  assert.ok(Math.abs(t.vx*t.mass+g.wx*2.4)<1e-9)
  assert.ok(Math.abs(t.vz*t.mass+g.wz*2.4)<1e-9)
  return g.twist
 }
 assert.ok(reaction(.5)<0)
 assert.equal(reaction(.5),-reaction(-.5))
 assert.equal(reaction(0),0)
})
test('집게가 빈 때보다 무거운 인형을 매달면 천천히 흔들리고 한쪽 하중에 기운다',()=>{
 const swing=(mass,x=0,burden=0)=>{
  const g={phase:'carry',y:5,sx:0,sz:0,wx:0,wz:0}
  const t={mass,burden,balanceX:x,balanceZ:0}
  const held=mass?new Map([[t,{x:0,y:-1.8,z:0,slip:0}]]):null
  const rate=swingStep(g,.01,1,travel(1),held)
  return {rate,v:g.wx}
 }
 assert.ok(swing(1).rate<swing(0).rate)
 assert.ok(swing(1,.2).v<0)
 assert.equal(swing(1,.2).v,-swing(1,-.2).v)
 assert.ok(swing(1,.2,2).v<swing(1,.2).v)
 assert.equal(swing(2).v,0)
})
test('쌓인 인형의 발과 몸통이 받침의 머리 위에 닿고, 눕히면 받치는 높이도 달라진다',()=>{
 const base={...cushion(3),...plush(0,0),y:3}
 const top={...cushion(5),...plush(1,0)}
 const height=stackHeight(top,base)
 assert.ok(height>1.27*base.size)
 top.y=base.y+height-.01
 pileLoads([top,base],null)
 assert.equal(top.bearing,base)
 assert.ok(supported(top,base,0,top.y-base.y,0))
 assert.ok(top.y-base.y>=height-.065*top.size)
 top.obj.rotation.z=Math.PI/2
 pose(top)
 assert.ok(stackHeight(top,base)<height)
 pileLoads([top,base],null)
 assert.equal(base.burden,0)
})

import {scatter,deckHeight} from './pile.js'
test('다시 채운 앞줄은 누운 자세가 섞이고, 같은 순서로 채우면 배치가 재현된다',()=>{
 const fill=cycle=>Array.from({length:12},(_,i)=>{
  const t=plush(i,0)
  scatter(t,i,cycle,i>=6,true)
  pose(t)
  const height=deckHeight(t)
  assert.ok(t.rig.supports.every(p=>p.world.y+height>=p.r*t.size*.96-1e-8))
  return [t.x,t.z,t.roll,t.obj.rotation.x,height]
 })
 const row=fill(0)
 assert.deepEqual(row,fill(0))
 assert.notDeepEqual(row,fill(13))
 assert.ok(row.some(r=>r[2]<-1)&&row.some(r=>r[2]>1))
 assert.ok(row.some(r=>r[3]<-1.2)&&row.some(r=>r[3]>-.6))
})

import {startStick,direction} from './joystick.js'
import {distanceAssist,guardJaws} from './dynamics.js'
import {slideStack,delivered} from './pile.js'
import {lightAt,weatherAt} from './sky.js'
import {referenceIds} from './prize-patterns.js'

test('삼면도로 바꾼 다섯 자리와 새 세 자리, 기존 수집과 스캔 번호 이전',async()=>{
 const {rotation,stockAdditions,restoreIds,prizeName}=await import('./lineup.js')
 const {styles}=await import('./plush-styles.js')
 const all=styles.map(s=>s[0]).concat(stockAdditions)
 assert.equal(new Set(all.slice(0,30)).size,30)
 assert.equal(new Set(all).size,50)
 assert.deepEqual([...rotation.slice(0,30)].sort((a,b)=>a-b),Array.from({length:30},(_,i)=>i))
 assert.deepEqual([...rotation].sort((a,b)=>a-b),Array.from({length:50},(_,i)=>i))
 assert.deepEqual(referenceIds.map(i=>all[i]),['치이카와','하치와레','우사기','마이멜로디','쿠로미','헬로키티 · 분홍 멜빵','잠만보','피카츄'])
 assert.deepEqual(restoreIds([{id:26},{id:27}],27,30),[{id:26},{id:30}])
 assert.deepEqual(restoreIds([{id:29},{id:30},{id:31}],30,48),[{id:29},{id:48},{id:49}])
 assert.deepEqual(restoreIds([{id:47},{id:48},{id:49}],48,50),[{id:47},{id:50},{id:51}])
 assert.deepEqual(all.slice(48),['멜라니 · 찰보리스빵','미피 · 찰보리마니아'])
 assert.equal(prizeName('우사기 · 꽃목걸이'),all[2])
 assert.equal(prizeName(all[4]),all[4])
 for(const id of referenceIds){
  const pic=sharp('stock/portraits/'+id+'.webp')
  const {width,height,hasAlpha}=await pic.metadata()
  assert.deepEqual([width,height,hasAlpha],[512,512,true])
  assert.ok(patternFor(id,true).length>=6)
 }
})
test('레버에 엄지가 닿은 곳을 중립으로 삼고 네 방향에 미세한 축 흔들림을 더하지 않는다',()=>{
 const box={left:20,top:200,width:120,height:120}
 const pad=startStick(box,81,242,true)
 assert.deepEqual(direction(pad,81,242),[0,0])
 assert.deepEqual(direction(pad,122,244),[1,0])
 assert.deepEqual(direction(pad,40,240),[-1,0])
 assert.deepEqual(direction(pad,83,282),[0,1])
 assert.deepEqual(direction(pad,78,202),[0,-1])
 assert.deepEqual(direction(startStick(box,80,210,true),80,210),[0,-1])
})
test('세 받침이 움직이면 위 인형이 미끄러지며 수평 운동량은 보존된다',()=>{
 const base=[1,2,3].map(mass=>({mass,vx:4,vz:-3}))
 const top={mass:.7,vx:0,vz:0,burden:0,bearing:base[0],second:base[1],third:base[2],share:.3,thirdShare:.2}
 slideStack(top,new Set(),.01)
 assert.ok(top.vx>0&&top.vx<4&&top.vz<0&&base.every(b=>b.vx<4))
 for(const key of ['vx','vz'])assert.ok(Math.abs([top,...base].reduce((p,t)=>p+t.mass*t[key],0)-(key==='vx'?24:-18))<1e-8)
})
test('집게가 기울어져도 유리 밖으로 가지 않고 배출구 모서리에서 하강을 멈춘다',()=>{
 const g={x:wallX-.3,z:wallZ-.3,wx:1,wz:1,sx:0,sz:0,y:5,turn:.35,tipPitch:.05,tipBank:-.08}
 const jaws=[openJaw,openJaw,openJaw]
 guardJaws(g,1,jaws)
 const h=headPose(g,1)
 for(let i=0;i<3;i++)for(let j=0;j<6;j++){
  const [x,,z]=fingerPoint(i,openJaw,j,g.turn,h)
  assert.ok(Math.abs(x+h.x)<wallX-.07&&Math.abs(z+h.z)<wallZ-.07)
 }
 Object.assign(g,{x:lipX,z:lipZ,y:3.4,turn:0,sx:0,sz:0})
 assert.equal(guardJaws(g,1,jaws),true)
 assert.ok(g.y>3.4)
})
test('집게의 기울기는 충격 후 제자리로 돌아온다',()=>{
 const g={x:0,y:5,z:0,sx:0,sz:0,wx:0,wz:0,pitchRate:2,bankRate:-2,phase:'aim'}
 swingStep(g,.01,1,travel(1))
 assert.ok(g.tipPitch>0&&g.tipBank<0)
 for(let i=0;i<180;i++)swingStep(g,.01,1,travel(1))
 assert.ok(Math.max(Math.abs(g.tipPitch),Math.abs(g.tipBank))<.001)
})
test('먼 인형의 운반 보정과 배출구 바닥까지 낙하한 뒤 획득',()=>{
 assert.equal(distanceAssist(hole.x,hole.z),0)
 assert.ok(distanceAssist(lipX+3,lipZ)>0&&distanceAssist(lipX+3,lipZ)<1)
 assert.equal(distanceAssist(lipX+5,lipZ),1)
 const t={chute:true,size:1,y:1,rig:{parts:[{r:.4,world:{y:1}}]}}
 assert.equal(delivered(t,3),false)
 t.y=-.51
 assert.equal(delivered(t,3),true)
 t.rig.parts[0].world.y=3.2
 assert.equal(delivered(t,3),false)
})
test('서울의 계절별 일출과 시간별 예보, 날씨가 오래되면 시간만 적용',()=>{
 const kst=(month,hour)=>Date.parse('2026-'+month+'-16T'+hour+':00:00+09:00')
 assert.ok(lightAt(kst('06','06')).day>lightAt(kst('12','06')).day)
 assert.equal(lightAt(kst('12','23')).day,0)
 assert.equal(lightAt(kst('12','12')).day,1)
 const forecast=[[0,65,90,5],[3600,73,85,1],[7200,45,99,0]]
 assert.equal(weatherAt(forecast,0).fall,'rain')
 assert.equal(weatherAt(forecast,3600000).fall,'snow')
 assert.equal(weatherAt(forecast,7200000).fog,true)
 assert.equal(weatherAt(forecast,10800000).cloud,0)
})

import {seatClaw} from './dynamics.js'
test('집게 한 발 또는 두 발이 받쳐지면 열린 채 기울고 빈 쪽 끝이 더 내려간다',()=>{
 for(const count of [1,2,3]){
  const g={x:0,y:4.8,z:0,sx:0,sz:0,turn:.17,wx:0,wz:0,blocked:0,t:.5}
  const jaws=Array(3).fill(openJaw)
  function tip(i){
   const [x,y,z]=fingerPoint(i,openJaw,5,g.turn,headPose(g,1))
   return {x,y:g.y+y,z}
  }
  const before=tip(2)
  const pads=jaws.slice(0,count).map((_,i)=>{
   const {x,y,z}=tip(i)
   return {...cushion(y-.12,x),z,rig:{parts:[{kind:'head',r:.27,world:{x:0,y:0,z:0}}]}}
  })
  const close=seatClaw(g,1,jaws,pads,2.05,2.4,.01)
  assert.equal(close,count===3)
  if(count<3){
   assert.ok(tip(2).y<before.y-.004)
   assert.ok(Math.abs(tip(0).y-before.y)<.002)
   assert.ok(Math.abs(g.leanZ)+Math.abs(g.leanX)>.01)
  }
 }
})
test('아크릴에 걸린 집게는 빈 쪽으로 더 내려가며 단단한 경계를 통과하지 않는다',()=>{
 const g={x:lipX-.05,y:4.9,z:lipZ-.5,turn:.2,sx:0,sz:0,wx:0,wz:0,blocked:0,t:0}
 const jaws=Array(3).fill(openJaw)
 let closed=false,lean=0
 for(let i=0;i<280&&!closed;i++){
  g.t+=.01
  closed=seatClaw(g,1,jaws,[],2.05,2.43,.01)
  lean=Math.max(lean,Math.hypot(g.leanX||0,g.leanZ||0))
  const verify={...g}
  guardJaws(verify,1,jaws,null,2.05)
  assert.ok(verify.y<g.y+.001)
 }
 assert.ok(closed&&lean>.04&&lean<=.341)
})
test('수정한 여덟 인형의 목·팔다리 연결과 외형 비율을 유지한다',async()=>{
 const {prizeCut}=await import('./prize-patterns.js')
 for(const id of referenceIds){
  const {body,head,pieces}=prizeCut(id)
  assert.ok(body[3]+body[1]-(head[3]-head[1])>.1)
  const arms=pieces.filter(p=>p.kind==='arm')
  assert.equal(arms.length,2)
  assert.ok(arms.every(p=>['mitten','embrace','forepaw','sleevedPaw'].includes(p.shape)))
  assert.equal(pieces.filter(p=>p.kind==='foot').length,2)
  if(id<2)assert.ok(body[0]/head[0]<.65)
  if(id===28)assert.ok(body[2]>head[2]*1.5)
  if(id===29)assert.ok(body[2]>head[2])
 }
})

test('시안의 현행 49종과 수정 전 8종은 세 방향으로 보이고 퇴역한 기본형은 빠진다',async()=>{
 const {available,ganadiKey}=await import('./lineup.js')
 const {existsSync}=await import('node:fs')
 assert.equal(existsSync('stock/turns/8.webp'),false)
 assert.equal(existsSync('stock/portraits/8.webp'),false)
 const sheets=available.map(id=>ganadiKey(id)?'ganadi-'+ganadiKey(id):id)
 assert.equal(new Set(sheets).size,49)
 const ids=[...sheets,...[0,1,2,12,14,27,28,29].map(id=>'prev-'+id)]
 for(const id of ids){
  const pic=sharp('stock/turns/'+id+'.webp')
  const {width,height,hasAlpha}=await pic.metadata()
  assert.equal(width,height*3)
  assert.ok(hasAlpha)
  for(let i=0;i<3;i++){
   const part=pic.clone().extract({left:i*height,top:0,width:height,height})
   const alpha=await part.extractChannel('alpha').raw().toBuffer()
   assert.ok(alpha.includes(0)&&alpha.includes(255),id+' / '+i)
  }
 }
})

test('참고 윤곽은 여덟 인형의 삼면도와 캔버스 크기가 일치한다',async()=>{
 for(const id of referenceIds){
  const {width,height}=await sharp('stock/turns/ref-'+id+'.svg').metadata()
  assert.deepEqual([width,height],[1344,448])
 }
})

import {settleStack} from './pile.js'
test('두 받침이 반대로 밀리면 위 인형은 제자리에서 회전하고 양쪽에 반작용이 생긴다',()=>{
 for(const direction of [1,-1]){
  const a=cushion(3,-.65),b=cushion(3,.65),t=cushion(4.09)
  a.vz=direction;b.vz=-direction
  settleStack(pileLoads([a,t,b],null),new Set(),.01)
  assert.ok(t.yawSpeed*direction>0)
  assert.ok(Math.abs(t.vz)<1e-8&&Math.abs(a.vz)<1&&Math.abs(a.vz+b.vz)<1e-8)
 }
})
test('양쪽 받침 중 어느 쪽을 빼도 남은 쪽을 축으로 한 번만 기운다',()=>{
 for(const sign of [1,-1]){
  const a=cushion(3,-.65),b=cushion(3,.65),t=cushion(4.09)
  pileLoads([a,b,t],null)
  const pivot=sign>0?a:b
  pileLoads([t,pivot],null)
  assert.ok(t.falling&&t.vx*sign>0&&t.spin*sign<0)
  assert.ok(Math.abs(t.vx+pivot.vx)<1e-9)
  const spin=t.spin
  pileLoads([t,pivot],null)
  assert.equal(t.spin,spin)
 }
})
test('밑에서 민 힘은 그 틱에 세 층까지 전해지고 거친 받침이 더 잘 끌고 간다',()=>{
 function run(friction){
  const a=cushion(3),b=cushion(4.24),c=cushion(5.48)
  a.vx=4;a.friction=friction
  settleStack(pileLoads([c,a,b],null),new Set(),.01)
  assert.ok(c.vx>0&&b.vx>=c.vx)
  assert.ok(Math.abs(a.vx+b.vx+c.vx-4)<1e-8)
  return b.vx+c.vx
 }
 assert.ok(run(1.4)>run(.6))
})
test('회전하는 받침과 깊게 겹친 인형은 천이 움직이는 쪽으로 밀리며 조금씩 분리된다',()=>{
 const a=cushion(3),t=cushion(3.9)
 a.spin=2
 settleStack(pileLoads([a,t],null),new Set(),.01)
 assert.ok(t.vx<0&&a.vx>0)
 assert.ok(supported(t,a,0,.9,0))
 assert.ok(t.y>3.9&&t.y<=3.946)
})

import {compress,relax,radiusAlong} from './stuffing.js'
import {placePlush,capturePose,applyPose,impact,armContact} from './soft-body.js'
test('옆으로 누운 인형도 하중 방향으로 낮아지고 어깨가 넓어지며 밑층이 더 눌린다',()=>{
 const light=plush(1,Math.PI/2),base=plush(1,Math.PI/2)
 const height=deckHeight(base)
 base.burden=base.mass*1.5
 for(const t of [light,base]){
  t.rest=t.y
  for(let i=0;i<50;i++)relax(t,.01,false)
  pose(t)
  assert.ok(t.fill.y<1&&t.fill.x>1&&t.fill.z>1)
 }
 assert.ok(base.fill.y<light.fill.y&&deckHeight(base)<height*.93)
 assert.ok(stackHeight(light,base)<stackHeight(light,light))
 assert.ok(radiusAlong(base,1,0,0)>radiusAlong(base,0,1,0))
})
test('고무와 인형의 접촉을 여러 번 풀어도 같은 압력은 한 번만 적용되고 놓으면 서서히 복원된다',()=>{
 const a=plush(0,0),b=plush(0,0)
 for(let i=0;i<15;i++){
  for(let pass=0;pass<3;pass++)compress(a,1,0,0,.14)
  compress(b,-1,0,0,.14)
  relax(a,.01,true);relax(b,.01,true)
 }
 assert.deepEqual(a.fill,b.fill)
 const low=a.fill.x
 assert.ok(low<.9&&a.fill.y>1)
 relax(a,.01,true)
 assert.ok(a.fill.x>low&&a.fill.x<.94)
 for(let i=0;i<200;i++)relax(a,.01,true)
 assert.ok(Math.abs(a.fill.x-1)<.0002&&Math.abs(a.fill.y-1)<.0002)
})
test('같은 충격에서 성긴 솜이 더 눌리며 강한 착지일수록 더 많이 변형된다',()=>{
 function drop(speed,density){
  const t=plush(0,0)
  t.rig.density=density
  impact(t,speed)
  relax(t,.01,false)
  return t.fill.y
 }
 assert.ok(drop(7,.75)<drop(7,1.3))
 assert.ok(drop(7,1)<drop(3,1))
 assert.equal(drop(1,1),1)
})
test('뒤집힌 인형의 봉제 위치와 충돌 부위가 눌림 후에도 맞고 중심이 이동하지 않는다',()=>{
 const t=plush(9,2.3)
 Object.assign(t,{x:-1,y:3,z:.8})
 t.obj.rotation.set(-1.12,.3,2.3,'YXZ')
 Object.assign(t.fill,{x:1.034,y:.86,z:1.042})
 pose(t);placePlush(t)
 const pos=new Vector3(t.x,t.y,t.z)
 for(const p of t.rig.parts){
  const point=p.rest.clone().add(p.delta).applyMatrix4(t.obj.matrix)
  assert.ok(point.distanceTo(p.world.clone().add(pos))<1e-12)
 }
})
test('다시보기에서 옆으로 돌아간 각도와 눌린 귀를 그린 뒤 원래 모양으로 돌아온다',()=>{
 const t=plush(7,.3),p=t.rig.parts[2],original=capturePose(t,true)
 t.obj.rotation.y=-1.26;t.fill.x=.91;t.fill.y=1.02
 t.rig.awake=true;p.delta.set(.012,.023,-.041)
 const frame=capturePose(t)
 applyPose(original)
 assert.equal(t.fill.x,1);assert.equal(p.delta.length(),0)
 applyPose(frame)
 assert.equal(t.obj.rotation.y,-1.26);assert.equal(t.fill.x,.91)
 assert.ok(Math.abs(p.delta.z+.041)<1e-7)
 applyPose(original)
 assert.deepEqual(capturePose(t,true),original)
})
test('고무 끝은 금속보다 먼저 닿고 눌린 뒤에는 금속 안쪽까지 들어가지 않는다',()=>{
 const t=plush(0,0),p=t.rig.parts[0]
 t.rig.parts=[p]
 const x=p.world.x,y=p.world.y,z=p.world.z
 const touch=gap=>{
  const path=Array.from({length:6},(_,i)=>[x+(5-i)*.3+p.r*t.size+gap,y,z])
  return armContact(t,path,1,true)
 }
 assert.equal(touch(.07),null)
 const edge=touch(.05)
 assert.ok(edge.rubber&&edge.depth>0&&edge.excess<0)
 assert.ok(touch(-.07).excess>0)
})
test('같은 누름에서 고무 끝은 금속보다 마찰이 크고, 미끄러지면 지지력이 줄어든다',()=>{
 const t=plush(0,0)
 const pair=rubber=>[-1,1].map(nx=>({t,nx,ny:0,nz:0,rubber,squeezeN:1}))
 const force=(material,slip)=>gripFor(t,pair(material),0,0,slip)
 assert.ok(force(true,false)>force(true,true)&&force(true,true)>force(false,false))
 assert.equal(gripFor(t,pair(true).slice(0,1),0,0),0)
})
test('무게가 같은 인형을 한쪽으로 치우쳐 매달면 와이어가 천천히 풀린다',()=>{
 const cable=offset=>{
  const g={y:5.4,turn:.45,twist:0}
  windCable(g,motors[0],1,.01,offset)
  return g.turn
 }
 assert.ok(cable(.65)>cable(0)&&cable(.65)<.45)
})
test('이전 배치와 눌린 배치를 모두 읽고, 저장한 솜의 변형 범위를 검사한다',()=>{
 const t={...plush(0,.6),index:1,y:3}
 Object.assign(t.fill,{x:1.03,y:.89,z:1.04})
 const rows=layout([t])
 assert.deepEqual(rows[0].bulk,[1.03,.89,1.04])
 assert.ok(validLayout(rows,.93,1))
 for(const value of [[1,-2,1],[1,1,1.3],[1,1,null],{},null,[1,1]]){
  assert.equal(validLayout([{...rows[0],bulk:value}],.93,1),false)
 }
 delete rows[0].bulk
 assert.ok(validLayout(rows,.93,1))
})
test('위층 인형은 좁은 머리 위에 똑바로 서지 않고 옆구리나 등으로 기댄다',()=>{
 for(let i=0;i<20;i++){
  const t=plush(0,0)
  scatter(t,i*3,i,true,false)
  assert.ok(Math.abs(t.obj.rotation.x)>.59)
 }
})

import {attemptRuns,winCaption} from './attempts.js'
test('같은 기계에서 실제 하강만 세고, 한 판의 두 번째 인형은 횟수를 늘리지 않는다',()=>{
 const local=new Map()
 const store={getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v)}
 const before=attemptRuns(4,store,'a')
 before.drop(0);before.drop(1);before.drop(0)
 const next=attemptRuns(4,store,'a')
 next.drop(0)
 assert.equal(winCaption(next.win(0)),'3회 만에 뽑았어요!')
 assert.equal(winCaption(next.win(0)),'')
 assert.equal(next.win(1),1)
 next.drop(0)
 assert.equal(next.win(0),1)
 assert.equal(attemptRuns(4,store,'b').win(0),0)
})
test('체험판 초기화, 잘못된 저장값, 실패에는 이전 성공 횟수 문구가 남지 않는다',()=>{
 const guest=attemptRuns(1)
 guest.drop(0)
 assert.equal(attemptRuns(1).win(0),0)
 const run=attemptRuns(1,{getItem:()=>'[-4]',setItem:()=>{throw Error('quota')}})
 run.drop(0)
 assert.equal(run.win(0),1)
 for(const n of [-1,NaN,0,1.7,undefined])assert.equal(winCaption(n),'')
})
import {brushEars} from './soft-body.js'
test('옆 인형에 부딪힌 쪽의 긴 귀가 휘고, 옆 인형을 치우면 뿌리로 돌아온다',()=>{
 const t=plush(2,0)
 Object.assign(t,{vx:0,vy:0,vz:0})
 const tip=t.rig.ears[1],other=t.rig.ears[3]
 const neighbour={size:.93,x:tip.world.x-.14,y:tip.world.y,z:tip.world.z,vx:.6,vy:0,vz:0,
  rig:{panels:[{world:new Vector3(),r:.17}]}}
 for(let i=0;i<18;i++){brushEars(t,neighbour);flex(t,.01,false);pose(t)}
 assert.ok(tip.delta.x>.02&&tip.delta.x>other.delta.x+.01)
 const peak=tip.delta.length()
 flex(t,.01,false)
 assert.ok(tip.delta.length()>peak*.5)
 for(let i=0;i<180;i++)flex(t,.01,false)
 assert.ok(tip.delta.length()<peak*.05)
})
import {carryPreload,jawHeight} from './dynamics.js'
test('먼 인형은 들어 올릴 때와 출발할 때 더 단단하게 잡고 빈 집게에는 힘이 생기지 않는다',()=>{
 const t=plush(0,0)
 for(const phase of [-1,0]){
  const boost=carryPreload(1,phase,0,.93)
  assert.ok(boost>carryPreload(0,phase,0,.93))
  assert.equal(boost*gripFor(t,[],0,0),0)
 }
 assert.ok(carryPreload(1,0,0,.93)>carryPreload(1,.7,1.6,.93))
 assert.equal(carryPreload(1,1,2.5,.93),1.44)
})
test('아크릴 위에서 고무가 눕거나 서면 각각 두께와 끝단 길이만큼 여유를 둔다',()=>{
 const p={turn:0,bank:0,pitch:0},a=[0,0,0]
 assert.equal(jawHeight(a,[0,0,1],0,p,true),.055)
 assert.equal(jawHeight(a,[0,1,0],0,p,true),.025)
})

import {clawStep,guardStep,rimAngle} from './dynamics.js'
test('아크릴 옆면에 걸린 한 발만 멈추고, 위로 빼면 다시 닫힌다',()=>{
 const g={x:lipX-.05,y:3.67,z:lipZ-.5,sx:0,sz:0,turn:0}
 const p=headPose(g,1)
 const start=-.26,want=-.16
 const stopped=rimAngle(2,start,want,p,1)
 assert.ok(stopped>=start&&stopped<want)
 assert.equal(rimAngle(0,start,want,p,1),want)
 assert.equal(rimAngle(2,stopped,want,{...p,y:5},1),want)
})

test('모서리 옆에서 내리고 닫을 때 턱 위로 튀지 않고, 다시 들어 올릴 수 있다',()=>{
 // One side of the chute, both sides of the corner, and the front rail.
 for(const [machine,x,z,turn] of [[0,-.05,-.5,.2],[0,.5,.7,0],[0,.3,.7,0],[1,0,.2,0],[2,-.8,.4,0],[2,.3,.5,0],[3,.2,.8,.16]]){
  const s=[.93,.69,1.18,.55][machine]/.93,b=travel(s)
  const g={x:Math.max(-b.x,lipX+x),z:Math.min(b.z,lipZ+z),y:6.03,turn,twist:0,phase:'lower',
   t:0,sx:0,sz:0,wx:0,wz:0,leanX:0,leanZ:0,blocked:0}
  const open=machine?-.21:openJaw,jaws=Array(3).fill(open)
  for(let k=0;k<400&&g.phase!=='done';k++){
   const y=g.y,from=clawStep(g,s,jaws)
   g.t+=.01
   windCable(g,motors[machine],0,.01)
   if(g.phase!=='lower'){
    const unwind=Math.exp(g.phase==='close'?-.02:-.06)
    g.leanX*=unwind;g.leanZ*=unwind
   }
   swingStep(g,.01,s,b)
   guardStep(g,s,jaws,from,2.05)
   if(g.phase==='lower'){
    if(seatClaw(g,s,jaws,[],2.05,2.05+.38*s,.01)){
     assert.ok(g.t<2)
     g.phase='close';g.t=0
    }
    assert.ok(g.y<=y+.00001)
   }else{
    const start=clawStep(g,s,jaws),p=headPose(g,s)
    for(let i=0;i<3;i++){
     const next=g.phase==='close'?Math.min(.185,jaws[i]+.0112):Math.max(open,jaws[i]-.02)
     jaws[i]=rimAngle(i,jaws[i],next,p,s)
    }
    if(g.phase==='raise')g.y+=.02
    guardStep(g,s,jaws,start,2.05)
    if(g.phase==='close'&&g.t>=.5)g.phase='raise'
    if(g.y>=6)g.phase='done'
   }
   assert.ok(Math.abs(g.y-y)<.05)
   const check={...g}
   guardJaws(check,s,jaws,null,2.05)
   assert.ok(check.y-g.y<.001)
  }
  assert.equal(g.phase,'done')
  assert.deepEqual(jaws,[open,open,open])
 }
})

import {checkPivot} from './dynamics.js'
test('먼저 받친 고무 끝은 제자리에 남고 반대 두 발은 옆구리로 내려간다',()=>{
 for(const arm of [0,1,2]){
  const g={phase:'lower',x:0,y:4.8,z:0,sx:0,sz:0,turn:.17,twist:0,wx:0,wz:0,t:0,pivot:null}
  const jaws=Array(3).fill(openJaw)
  const tip=i=>{
   const p=headPose(g,1)
   const [x,y,z]=fingerPoint(i,jaws[i],5,p.turn,p)
   return [p.x+x,p.y+y,p.z+z]
  }
  const [x,y,z]=tip(arm)
  const support={...cushion(y-.21,x),z,rig:{parts:[{kind:'head',r:.27,world:{x:0,y:0,z:0}}]}}
  let closed=false
  for(let k=0;k<75&&!closed;k++){
   g.t+=.01
   const from=clawStep(g,1,jaws)
   swingStep(g,.01,1,travel(1))
   guardStep(g,1,jaws,from,2.05)
   closed=seatClaw(g,1,jaws,[support],2.05,2.4,.01)
   const [a,b,c]=tip(arm)
   assert.ok(Math.hypot(a-x,b-y,c-z)<.001)
  }
  assert.ok(closed)
  for(const i of [1,2])assert.ok(tip((arm+i)%3)[1]<y-.28)
  g.phase='close';g.t=.06
  checkPivot(g,1,jaws,2.05)
  assert.equal(g.pivot?.arm,arm)
  const delayed={...g,t:.13}
  checkPivot(delayed,1,jaws,2.05)
  assert.equal(delayed.pivot,null)
  support.x+=1
  checkPivot(g,1,jaws,2.05)
  assert.equal(g.pivot,null)
 }
})

test('아크릴 모서리에 고무 중간이 닿으면 그 지점을 축으로 기울고 턱에서 벗어나면 풀린다',()=>{
 const s=.69/.93,jaws=Array(3).fill(-.21)
 const g={phase:'lower',x:lipX-.143,y:6.03,z:lipZ-.624,sx:0,sz:0,turn:0,twist:0,wx:0,wz:0,t:0,pivot:null}
 let closed=false,anchor=null,freeY=0
 for(let k=0;k<180&&!closed;k++){
  g.t+=.01
  closed=seatClaw(g,s,jaws,[],2.05,2.4,.01)
  if(!g.pivot)continue
  const {arm,segment,along}=g.pivot,p=headPose(g,s)
  assert.equal(arm,2)
  assert.equal(segment,5)
  assert.ok(along>0&&along<1)
  const a=fingerPoint(arm,jaws[arm],4,g.turn,p)
  const b=fingerPoint(arm,jaws[arm],5,g.turn,p)
  const edgeZ=p.z+s*(a[2]+(b[2]-a[2])*along)
  const y=p.y+s*fingerPoint(0,jaws[0],5,g.turn,p)[1]
  if(anchor===null){anchor=edgeZ;freeY=y}
  assert.ok(Math.abs(edgeZ-anchor)<.002)
 }
 assert.ok(closed&&g.pivot)
 assert.ok(g.y+s*fingerPoint(0,jaws[0],5,g.turn,headPose(g,s))[1]<freeY-.20)
 g.phase='close';g.t=.05
 checkPivot(g,s,jaws,2.05)
 assert.equal(g.pivot?.arm,2)
 g.z-=.5
 checkPivot(g,s,jaws,2.05)
 assert.equal(g.pivot,null)
})

import {pickupBases,pickupFloor} from './pile.js'
import {topGrip,pickupForce,finishStroke} from './dynamics.js'
import {holdPower,secureGrip,gripPower} from './attempts.js'
test('더미에서 실제로 감싼 윗인형을 우선하고 받침이 밀려나면 원래 높이에 떠 있지 않는다',()=>{
 const top=plush(6,0),base=plush(1,0)
 top.rest=2.8;top.y=4.2;base.y=3.07;top.bearing=base
 const hold={start:top.y,bases:pickupBases(top,[base,top])}
 assert.deepEqual(hold.bases,[base])
 assert.ok(pickupFloor(top,hold)>top.rest+.65)
 const p={x:0,y:top.y+1.14,z:0,turn:0}
 const hits=topGrip([top],[{t:base},null,{t:base}],[.13,.13,.13],p,1,motors[0],.01)
 assert.ok(hits&&hits.filter(h=>h?.t===top).length>=2)
 assert.ok(hits.every(h=>!h||h.t!==base))
 assert.equal(topGrip([top],[],[.13,.13,.13],{...p,y:p.y+1.8},1,motors[0],.01),null)
 base.x=4
 assert.equal(pickupFloor(top,hold),top.rest)
})
test('상승 초반에 닿은 고무가 감싸는 만큼만 받치고 빈 집게는 끌어당기지 않는다',()=>{
 const t=plush(0,0)
 const h={t,ny:.64,segment:5,rubber:true,depth:.04,squeezeN:.51,limitN:1}
 const hold=pickupForce(t,[h],1,1,1)
 assert.ok(hold>1&&hold<=1+(1-.51)*.64)
 assert.equal(pickupForce(t,[h],0,1,1),0)
 assert.equal(pickupForce(t,[h],1,1,0),1)
 assert.equal(pickupForce(t,[{...h,ny:-.18}],1,1,1),1)
 assert.equal(pickupForce(t,[{...h,squeezeN:1}],1,1,1),1)
})
test('한 기계에서 네 번 실패하면 다섯 번째부터 성공할 때까지 보정하며 성공 GIF와 횟수를 공유한다',()=>{
 const a=attemptRuns(4)
 for(let i=1;i<=4;i++)assert.equal(holdPower(a.drop(2),0,-1),1)
 assert.equal(holdPower(a.drop(1),0,-1),1)
 for(const n of [5,6]){
  assert.equal(a.drop(2),n)
  assert.ok(holdPower(n,0,-1)>1)
  assert.ok(holdPower(n,1,.5)>holdPower(1,1,.5))
  assert.equal(holdPower(n,0,-1)*gripFor(plush(1,0),[],0,0),0)
 }
 assert.equal(winCaption(a.win(2)),'6회 만에 뽑았어요!')
 assert.equal(a.drop(2),1)
 assert.equal(a.drop(1),2)
})

import {rollPrize} from './pile.js'
test('더미의 인형을 같은 방향으로 밀어도 무게중심의 위와 아래에서 회전 방향이 달라진다',()=>{
 function turn(y,travel=.012){
  const t=plush(6,0)
  Object.assign(t,cushion(3),{bearing:cushion(1.8),pitchSpeed:0})
  rollPrize({t,x:.46,y:t.y+t.rig.com.y+y,z:0,nx:-1,ny:0,nz:0,segment:5,depth:.07},{x:0,z:0},travel,.01,false)
  return t.spin
 }
 assert.ok(turn(.32)>0&&turn(-.32)<0)
 assert.equal(turn(.32,0),0)
 assert.equal(turn(.32,-.01),0)
})
test('아크릴 걸치기는 집게 발과 인형이 함께 턱에 닿아야 하고 무게중심이 안 넘어가면 지급하지 않는다',()=>{
 function lever(lip,gap){
  const t={...cushion(3.35+gap,lipX+.06),z:lipZ+.7,pitchSpeed:0,
   rig:{parts:[{world:{x:0,y:0,z:0},r:.45}],com:{x:0,y:0,z:0},inertia:.3}}
  const h={t,x:t.x+.5,y:t.y+.18,z:t.z,nx:-1,ny:0,nz:0,segment:5,depth:.07}
  rollPrize(h,{x:lipX-.45,z:t.z},.012,.01,lip)
  return t
 }
 const braced=lever(true,0)
 assert.ok(braced.spin>0&&braced.vx<0)
 assert.ok(!braced.chute)
 assert.equal(lever(false,0).spin,0)
 assert.equal(lever(true,.3).spin,0)
})

import {replayInfo} from './attempts.js'
test('실패한 판도 도전 횟수와 함께 저장하고 성공 횟수와 파일명을 구별한다',()=>{
 const run=attemptRuns(1)
 const miss=replayInfo(run.drop(0),false)
 assert.equal(miss.caption,'1회차 · 아쉽게 실패')
 assert.equal(miss.name,'MinoClaw-miss-1.gif')
 run.drop(0)
 const win=replayInfo(run.win(0),true)
 assert.equal(win.caption,'2회 만에 뽑았어요!')
 assert.equal(win.name,'MinoClaw-2-tries.gif')
 assert.equal(replayInfo(0,false).caption,'')
 assert.equal(run.drop(0),1)
})

test('움직임이 멈춘 더미에서도 닿은 쪽 솜만 눌리고 위 인형을 빼면 천천히 펴진다',()=>{
 const low=plush(0,0),high=plush(0,Math.PI)
 Object.assign(low,cushion(3),{size:.93})
 Object.assign(high,cushion(4,.12),{size:.93})
 high.y=low.y+stackHeight(high,low)-.02
 const [head,body]=low.rig.parts
 for(let i=0;i<65;i++){
  high.y=low.y+stackHeight(high,low)-.02
  const levels=pileLoads([high,low],null)
  settleStack(levels,new Map(),.01)
  for(const t of levels){flex(t,.01,false);pose(t)}
 }
 assert.ok(head.delta.y<-.01&&head.delta.y<body.delta.y)
 assert.ok(head.delta.x<0)
 assert.ok(high.rig.parts[0].world.y>-.214*.93)
 const peak=head.delta.length()
 pileLoads([low],null)
 flex(low,.01,false)
 assert.ok(head.delta.length()>peak*.75)
 for(let i=0;i<180;i++)flex(low,.01,false)
 assert.ok(head.delta.length()<peak*.02)
})

import {feelJaw} from './dynamics.js'
import {nest,deform,unbind} from './soft-body.js'
import {Mesh,BufferGeometry,Float32BufferAttribute} from 'three'

test('줄이 느슨해지면 빈 발만 안으로 더 내려가고 닿은 발은 기다린다',()=>{
 for(const open of [openJaw,-.21]){
  for(let free=0;free<3;free++){
   const g={seated:7^(1<<free),blocked:.03}
   const jaws=Array(3).fill(open)
   for(let j=0;j<20;j++)for(let arm=0;arm<3;arm++)
    jaws[arm]=feelJaw(g,arm,open,jaws[arm],null,.01)
   for(let i=0;i<3;i++)if(i!==free)assert.equal(jaws[i],open)
   const tip=angle=>fingerPoint(free,angle,5)[1]
   assert.ok(tip(jaws[free])<tip(open)-.025)
   assert.ok(jaws[free]<=open+.105)
   assert.equal(feelJaw(g,free,open,open,{ny:-.5},.01),open)
   assert.equal(feelJaw({...g,blocked:.01},free,open,open,null,.01),open)
   g.seated=0
   for(let j=0;j<16;j++)jaws[free]=feelJaw(g,free,open,jaws[free],null,.01)
   assert.equal(jaws[free],open)
  }
 }
})

test('받침이 비면 힘이 사라지고, 성긴 솜과 맞닿은 면은 더 깊이 눌린다',()=>{
 function pressure(mass,density,offset){
  const low=plush(0,0),top=plush(1,Math.PI)
  low.rig.density=density
  top.y=stackHeight(top,low)-.022+offset
  for(let i=0;i<48;i++){
   nest(top,low,mass)
   flex(low,.01,false)
  }
  return -low.rig.parts[0].delta.y
 }
 assert.ok(pressure(1,.7,0)>pressure(1,1.2,0))
 assert.ok(pressure(.25,1,0)<pressure(.75,1,0))
 assert.equal(Math.abs(pressure(1,1,1)),0)
 assert.equal(Math.abs(pressure(0,1,0)),0)
})

test('눌린 면은 반대쪽보다 깊게 들어가며 정지·다시보기·복원 때 메시를 보존한다',()=>{
 const geometry=new BufferGeometry()
 geometry.setAttribute('position',new Float32BufferAttribute([0,.5,0,0,-.5,0],3))
 const obj=new Mesh(geometry)
 const t={id:0,size:1,mass:1,obj}
 rigToy(t)
 const head=t.rig.parts[0]
 head.rest.set(0,0,0)
 t.rig.parts=[head]
 head.delta.y=-.036
 t.rig.awake=true
 const first=capturePose(t,true)
 deform(t)
 const attr=obj.geometry.attributes.position
 assert.ok(attr.getY(0)<.5-.036&&attr.getY(1)>-.5-.036)
 const version=attr.version
 deform(t)
 assert.equal(attr.version,version)
 head.delta.y=-.012
 deform(t)
 assert.ok(attr.version>version)
 applyPose(first)
 deform(t)
 assert.ok(attr.getY(0)<.5-.036)
 unbind(t)
 assert.equal(obj.geometry,geometry)
 assert.equal(geometry.attributes.position.getY(0),.5)
})

test('높이가 다른 두 발을 짚고 마지막 발이 닫기 전에 낮은 인형에 닿는다',()=>{
 const g={phase:'lower',x:0,y:4.8,z:0,turn:.17,sx:0,sz:0,wx:0,wz:0,tipBank:.06,t:0}
 const jaws=Array(3).fill(openJaw)
 function toe(i){
  const p=headPose(g,1),[x,y,z]=fingerPoint(i,jaws[i],5,g.turn,p)
  return [p.x+x,p.y+y,p.z+z]
 }
 const start=[toe(0),toe(1),toe(2)]
 const rest=([x,y,z],depth)=>({...cushion(y-depth,x),z,rig:{ceiling:.3,parts:[{kind:'head',r:.27,world:{x:0,y:0,z:0}}]}})
 const toys=[rest(start[0],.21),rest(start[1],.21)]
 let reached=false,closed=false,lastY,third
 for(let k=0;k<80&&!closed;k++){
  g.t+=.01
  closed=seatClaw(g,1,jaws,toys,2.05,2.4,.01)
  const p=headPose(g,1)
  if(!third&&g.blocked>=.02){
   const face=toe(2)
   lastY=face[1]
   // Put the cushion below the inward arc, clear of the fully open pad.
   const [x,,z]=fingerPoint(2,openJaw+.105,5,g.turn,p)
   third=rest([p.x+x,face[1],p.z+z],.349)
   toys.push(third)
   assert.equal(contact(2,jaws[2],p,1,[third]),null)
  }
  const prior=contact(2,jaws[2],p,1,toys)
  if(!closed){
   const wanted=feelJaw(g,2,openJaw,jaws[2],prior,.01)
   jaws[2]=rimAngle(2,jaws[2],limitJaw(2,wanted,p,1,toys,jaws[2]),p,1)
   if(third&&contact(2,jaws[2],p,1,[third]))reached=true
  }
 }
 assert.ok(closed&&reached)
 assert.ok(toe(2)[1]<lastY-.009)
 assert.ok(Math.abs(start[0][1]-start[1][1])>.04)
 for(let i=0;i<2;i++)assert.ok(Math.abs(toe(i)[1]-start[i][1])<.01)
})

test('봉제인형과 대형 집게는 더미를 벗어날 때까지 들어 올리는 힘을 유지한다',()=>{
 for(const [i,motor] of motors.entries()){
  const power=(n,rise,carry)=>holdPower(n,rise,carry,motor.loss)
  for(const n of [1,5]){
   assert.equal(power(n,.38,-1),holdPower(n,0,-1))
   const late=power(n,1,.1)
   assert.ok(power(n,.62,-1)>late)
   assert.ok(late>0)
   assert.equal(late<holdPower(n,1,.1),i===0||i===2)
  }
  assert.ok(power(5,1,.1)>power(4,1,.1))
 }
})

import {fingerFriction,catchSeam,bendPad} from './dynamics.js'
import {pullAlong} from './soft-body.js'
import {rockStack} from './pile.js'

test('같은 인형의 두 발이 따로 미끄러지고 다른 부위로 옮긴 발은 다시 붙는다',()=>{
 const t=plush(1,0),hold={speed:0}
 t.friction=1
 t.balanceX=t.balanceZ=t.rig.omega=t.rig.tilt=0
 const point=(x,force,p=t.rig.parts[0])=>({t,p,x,z:0,ny:0,nx:-Math.sign(x),nz:0,rubber:true,squeezeN:force})
 const pair=[point(-.4,.35),point(.4,1.1),null]
 fingerFriction(t,pair,hold,1)
 assert.deepEqual(pair.slice(0,2).map(h=>h.sliding),[true,false])
 assert.ok(gripFor(t,pair,0,0)>gripFor(t,pair.map(h=>h&&{...h,sliding:true}),0,0))
 const next=[point(-.4,.6),point(.4,1.1),null]
 fingerFriction(t,next,hold,1)
 assert.ok(next[0].sliding)
 const moved=[point(-.4,.6,t.rig.parts[1]),null,null]
 // Keep the load on this pad at 0.5 N when the second pad leaves.
 fingerFriction(t,moved,hold,.5)
 assert.ok(!moved[0].sliding&&!hold.pads[1])
 assert.equal(gripFor(t,moved,0,0),0)
 fingerFriction(t,moved,hold,1)
 assert.ok(moved[0].sliding)
})
test('올라오던 팔과 발이 다시 걸려도 위치는 이어지고 닿아 있는 동안만 미끄럼을 줄인다',()=>{
 for(const joint of ['arm','foot']){
  const t=plush(1,0),p=t.rig.parts.find(q=>q.kind===joint)
  const h={t,p,hook:true,joint,seat:.8,ny:.7,squeezeN:.7,limitN:1,x:.3,y:-.36,z:.1}
  t.rig.pivot=new Vector3();t.rig.start=new Vector3()
  const hold={speed:1,y:-1,slip:.09,caught:new Set()}
  catchSeam(t,[{...h,hook:false}],hold,.01)
  assert.equal(hold.snag,undefined)
  const y=hold.y-hold.slip
  catchSeam(t,[h],hold,.01)
  assert.equal(hold.y-hold.slip,y)
  assert.equal(hold.joint,joint)
  assert.equal(hold.speed,1)
  hold.slip=.04
  catchSeam(t,[h],hold,.01)
  assert.ok(hold.speed>0&&hold.speed<1)
  const speed=hold.speed
  catchSeam(t,[],hold,.01)
  catchSeam(t,[h],hold,.01)
  assert.equal(hold.speed,speed)
  assert.equal(hold.slip,.04)
 }
})
test('닫는 도중 받침이 밀려도 상단의 실제 접촉을 유지하고 스친 윗인형은 제외한다',()=>{
 const top=plush(6,0),base=plush(1,0)
 top.y=4.22;base.y=3.1;top.bearing=base
 const layer=new Set([top])
 const p={x:0,y:top.y+1.14,z:0,turn:0}
 const a=[.13,.13,.13],lower=a.map(()=>({t:base,depth:.2}))
 const first=topGrip(layer,lower,a,p,1,motors[0],.01)
 top.bearing=null;base.x+=.85
 const second=topGrip(layer,lower,a,p,1,motors[0],.01,first)
 assert.ok(second.every(h=>!h||h.t===top))
 assert.ok(second.some((h,i)=>h&&h.squeezeN>first[i].squeezeN))
 const brush=second.map(h=>h&&{...h,depth:.001,hook:false})
 assert.equal(topGrip(layer,brush,a,p,1,motors[0],.01,second),null)
 top.x=3
 assert.equal(topGrip(layer,lower,a,p,1,motors[0],.01,second),null)
})
test('고무의 끝이 뿌리보다 많이 휘고 힘을 풀거나 금속이 닿으면 휨이 없다',()=>{
 const head={turn:.1,bank:.12,pitch:.03}
 const tip={rubber:true,along:1,nx:0,ny:1,nz:0}
 const bend=h=>bendPad(h,1,.12,head,.8)
 assert.ok(bend(tip)<bend({...tip,along:.15}))
 assert.ok(bend({...tip,ny:-1})>0)
 assert.equal(bend({...tip,rubber:false}),0)
 assert.equal(bendPad(tip,1,.12,head,0),0)
})
test('옆구리에 낀 인형이 함께 들리면 그만큼 집게에 무게가 실리고 떨어지면 풀린다',()=>{
 const a=Object.assign(plush(0,0),cushion(3),{vy:1.4,friction:1,burden:0})
 const b=Object.assign(plush(1,0),cushion(3,1.04),{friction:1,burden:0})
 const reaction=pullAlong(a,b,.01,gravity)
 assert.ok(b.vy>0&&b.vy<=a.vy)
 assert.ok(Math.abs(reaction*gravity*.01-b.mass*b.vy)<1e-8)
 assert.ok(a.rig.awake&&b.rig.awake)
 b.vy=0;a.vx=-2
 assert.equal(pullAlong(a,b,.01,gravity),0)
 a.vx=0;b.x=2.5
 assert.equal(pullAlong(a,b,.01,gravity),0)
 assert.equal(b.vy,0)
})
test('여러 받침 중 하나가 사라지면 빈 곳으로 기울고 위층으로 힘이 이어진다',()=>{
 const left=cushion(3,-.26),right=cushion(3,.9)
 const mid={...cushion(4.2),lastBearing:left,lastSecond:right,lastShare:.25,bearing:left}
 const top={...cushion(5.4),bearing:mid}
 rockStack(mid)
 assert.ok(mid.spin<0)
 const speed=mid.spin
 mid.lastSecond=null
 rockStack(mid)
 assert.equal(mid.spin,speed)
 slideStack(top,new Map(),.01)
 assert.ok(top.vx>0)
})
test('아크릴 모서리에서 무게중심이 양쪽 턱을 넘어야 들어가고 밀면 턱을 축으로 기운다',()=>{
 const t=Object.assign(cushion(3.57,lipX-.23),{z:lipZ+.27,previousY:3.6,vy:-.2,friction:1,
  rig:{com:{x:0,y:.01,z:-.21},inertia:.3}})
 rim(t,.01)
 assert.ok(!t.chute&&t.y===3.58)
 t.y-=.01;t.vz=.35
 rim(t,.01)
 assert.ok(!t.chute&&t.pitchSpeed>0)
 t.z+=.12;t.y-=.01
 rim(t,.01)
 assert.equal(t.chute,true)
})

import {guardCloth} from './dynamics.js'
test('매달린 인형이 돌아가며 금속 팔에 끼면 허용 압축까지만 눌리고 잡은 위치가 이어진다',()=>{
 const g={x:0,y:5,z:0,sx:0,sz:0,wx:0,wz:0,turn:0}
 const t=Object.assign(plush(1,-1),cushion(3.86,.14),{size:.93,z:.1})
 const jaws=[.18,.12,.15]
 const held={x:t.x,y:t.y-g.y,z:t.z,bases:[],start:t.y}
 const grips=new Map([[t,held]])
 const overlap=()=>Math.max(0,...jaws.map((a,i)=>contact(i,a,headPose(g,1),1,[t],true)?.excess??0))
 assert.ok(overlap()>.16)
 guardCloth(g,1,jaws,[t],grips,-.35,2.05)
 assert.ok(overlap()<.001)
 assert.ok(Math.abs(t.x-held.x-g.sx)<1e-8&&Math.abs(t.z-held.z-g.sz)<1e-8)
 assert.ok(Math.abs(t.y-held.y-g.y)<1e-8)
 assert.ok(Math.hypot(g.sx,g.sz)<=.05)
 assert.equal(g.y,5)
 assert.equal(Math.hypot(t.vx,t.vy,t.vz),0)
})
test('여유가 있는 집게는 옆에 있는 인형과 이미 배출구로 들어간 인형을 끌어당기지 않는다',()=>{
 const g={x:0,y:4.6,z:0,sx:0,sz:0,wx:0,wz:0,turn:0}
 const far=Object.assign(plush(1,0),cushion(3.2,2.6))
 const prize=Object.assign(plush(1,0),cushion(3.2,.1),{chute:true})
 const jaws=[.13,.14,.12]
 guardCloth(g,1,jaws,[far,prize],new Map(),-.35,2.05)
 assert.deepEqual([far.x,prize.x,prize.y,g.sx,g.sz,g.y],[2.6,.1,3.2,0,0,4.6])
 assert.deepEqual(jaws,[.13,.14,.12])
})

test('집게는 닿는 부분만 누르고 반대쪽이나 인형 전체를 부풀리지 않는다',()=>{
 const t=plush(1,0),p=t.rig.parts[0]
 t.friction=1
 for(let j=0;j<35;j++){
  pressJaw({t,p,nx:1,ny:0,nz:0},2)
  separateJaw({t,depth:.02,nx:1,ny:0,nz:0})
  flex(t,.01,false)
  relax(t,.01,true)
 }
 assert.deepEqual([t.fill.x,t.fill.y,t.fill.z],[1,1,1])
 assert.ok(p.delta.x>0&&p.delta.x<.015)
 const other=t.rig.parts[1]
 assert.ok(Math.abs(other.delta.x)<p.delta.x)
 for(let j=0;j<200;j++)flex(t,.01,false)
 assert.ok(p.delta.length()<.001)
})
test('놓친 뒤 복귀할 때 걸린 발은 기다리고 빈 발은 닫힌 채로 올라간다',()=>{
 const t=plush(0,0),o={x:0,y:1.14,z:0}
 for(const i of [0,1,2]){
  let a=openJaw
  for(let j=0;j<80;j++){
   const next=returnJaw(i,a,o,1,[t],.01)
   assert.ok(next>=Math.max(openJaw,a-.034001)&&next<=a+.011201)
   if(next<a)assert.ok(contact(i,a+.0112,o,1,[t],true))
   a=next
  }
  assert.ok(a<.185)
  for(let j=0;j<70;j++){
   const next=returnJaw(i,a,{...o,y:6.03},1,[t],.01)
   assert.ok(next>=a)
   a=next
  }
  assert.equal(a,.185)
  assert.equal(returnJaw(i,a,o,1,[],.01),a)
 }
})

import {protectGameSurface} from './joystick.js'
test('게임 영역에서만 기본 끌기와 더블탭을 막고 마우스와 키보드는 그대로 쓴다',()=>{
 const surface=new EventTarget(),dialog=new EventTarget()
 protectGameSurface(surface)
 for(const type of ['touchmove','gesturestart','gesturechange','dragstart','selectstart','dblclick']){
  assert.equal(surface.dispatchEvent(new Event(type,{cancelable:true})),false)
  assert.equal(dialog.dispatchEvent(new Event(type,{cancelable:true})),true)
 }
 const toggle={id:'focus'}
 surface.closest=()=>toggle
 const click=(pointerType,detail=1)=>surface.dispatchEvent(Object.assign(new Event('click',{cancelable:true}),{pointerType,detail}))
 assert.ok(click('touch'))
 assert.equal(click('touch'),false)
 assert.ok(click('mouse'))
 assert.ok(click('',0))
 toggle.id='kick'
 for(let i=0;i<10;i++)assert.ok(click('touch'))
 assert.equal(surface.dispatchEvent(new Event('dblclick',{cancelable:true})),false)
})

import {napDamping} from './dynamics.js'
test('빠르게 떨어진 무거운 인형은 두 받침을 옆으로 밀지 않고 그 위에 앉는다',()=>{
 for(const mass of [.6,1,3]){
  const a=cushion(3,-.65),b=cushion(3,.65)
  const t={...cushion(4.01),mass,falling:true,previousY:4.18,vy:-17}
  pileLoads([a,b,t],null)
  assert.equal(t.falling,false)
  assert.ok(t.bearing&&t.second)
  assert.ok(Math.abs(a.burden-mass/2)<1e-6&&Math.abs(b.burden-mass/2)<1e-6)
  for(let i=0;i<60;i++){
   t.previousY=t.y
   t.vy-=gravity*.01;t.y+=t.vy*.01
   const levels=pileLoads([t,b,a],null)
   settleStack(levels,new Map(),.01)
   separate(t,a);separate(t,b)
  }
  assert.ok(t.y>4&&t.y<4.12)
  assert.equal(a.x,-.65);assert.equal(b.x,.65)
  assert.equal(a.vx,0);assert.equal(b.vx,0)
 }
})
test('세 받침에 대각선으로 닿으면 하중과 수평 운동량을 보존하고, 공중에서는 잡아두지 않는다',()=>{
 const a=cushion(3,-.65),b=cushion(3,.65),c=cushion(3)
 a.z=b.z=-.37;c.z=.75
 const drop={...cushion(3.92),falling:true,previousY:4.16,vy:-24,vx:1.2,vz:-.5}
 const air={...drop,y:4.21,previousY:4.45}
 pileLoads([a,b,c,air],null)
 assert.equal(air.bearing,null)
 const levels=pileLoads([a,c,drop,b],null)
 assert.ok(drop.third)
 assert.ok([a,b,c].every(base=>base.burden>0))
 assert.ok(Math.abs(a.burden+b.burden+c.burden-drop.mass)<1e-9)
 for(const [k,value] of [['vx',1.2],['vz',-.5]]){
  assert.ok(Math.abs(levels.reduce((sum,t)=>sum+t[k]*t.mass,0)-value)<1e-9)
 }
})
test('무게중심이 받침 밖이거나 수평 속도가 너무 크면 더미에 붙지 않는다',()=>{
 for(const move of [{z:.51},{vx:9}]){
  const t={...cushion(4.01),previousY:4.16,vy:-15,falling:true,...move}
  pileLoads([cushion(3,-.65),cushion(3,.65),t],null)
  assert.equal(t.bearing,null)
  assert.ok(t.falling)
 }
})
test('접촉이 끊기면 원단의 미끄럼 저항이 남지 않고 다른 인형으로 넘어가지 않는다',()=>{
 const t=plush(1,0),a={t,rubber:true,squeezeN:1,limitN:2}
 assert.ok(napDamping(t,[a,a],1,1)>napDamping(t,[a,a],1,.3))
 assert.equal(napDamping(t,[a,null],1,1),0)
 assert.equal(napDamping(t,[a,{...a,t:{}}],1,1),0)
 assert.equal(napDamping(t,[a,a],0,1),0)
 assert.equal(napDamping(t,[a,a],1,0),0)
})
test('두 발이 잡힌 방향을 축으로 매달린 인형이 더 자유롭게 기운다',()=>{
 const turn=axis=>{
  const t=plush(1,0),r=t.rig
  Object.assign(r,{omega:0,tilt:0,angle:0,pitch:0})
  const lever=r.center.clone().set(.2,-.4,.2)
  const contacts=[-1,1].map(k=>({x:0,z:0,[axis]:k*.42}))
  for(let i=0;i<25;i++)turnHeld(t,lever,2,false,null,{y:5,sx:0,sz:0},1,.01,contacts)
  return t.obj.rotation
 }
 const across=turn('x'),along=turn('z')
 assert.ok(across.x>along.x&&Math.abs(along.z)>Math.abs(across.z))
})
test('같은 솔기 위치는 다시보기에서만 공유하고 바뀐 프레임과 실제 상태는 독립이다',()=>{
 const t=plush(1,0)
 t.rig.awake=true
 const d=t.rig.parts[0].delta
 d.x=.022
 const first=capturePose(t),next=capturePose(t,false,first)
 assert.equal(first[10],next[10])
 d.y=.003
 const changed=capturePose(t,false,next)
 assert.notEqual(changed[10],next[10])
 assert.equal(first[10][1],0)
 assert.notEqual(capturePose(t,true,changed)[10],changed[10])
})

test('양쪽 볼이 따로 눌리고, 같은 접점을 여러 번 풀어도 압력이 더 쌓이지 않는다',()=>{
 const shape=passes=>{
  const t=plush(0,0),p=t.rig.parts[0]
  for(let i=0;i<45;i++){
   for(const nx of [-1,1])for(let j=0;j<passes;j++)pressJaw({t,p,nx,ny:0,nz:0,depth:.075},1.8)
   flex(t,.01,false)
  }
  assert.ok(p.delta.length()<.000001)
  assert.equal(t.rig.surface.length,16)
  assert.ok(t.rig.surface[0]*t.rig.surface[8]<0)
  assert.ok(t.rig.surface[7]>.025&&t.rig.surface[15]>.025)
  return t.rig.surface
 }
 assert.deepEqual(shape(1),shape(3))
})
test('오래 집은 자국은 스친 자국보다 천천히 돌아오고 회전해도 원단을 따라간다',()=>{
 function recovery(ticks,density){
  const t=plush(0,Math.PI/2),p=t.rig.parts[0]
  t.rig.density=density
  for(let i=0;i<ticks;i++){
   pressJaw({t,p,nx:0,ny:1,nz:0,depth:.1},1.8)
   flex(t,.01,false)
  }
  const frame=capturePose(t),peak=frame[11][7]
  assert.ok(frame[11][4]>.999)
  t.obj.rotation.z=0;pose(t)
  for(let i=0;i<10;i++)flex(t,.01,false)
  const ratio=t.rig.surface[7]/peak
  assert.ok(ratio>0&&ratio<1)
  assert.equal(t.rig.surface[0],frame[11][0])
  assert.equal(frame[11][7],peak)
  for(let i=0;i<200;i++)flex(t,.01,false)
  assert.equal(t.rig.surface,null)
  const live=capturePose(t,true)
  applyPose(frame);assert.equal(t.rig.surface[7],peak)
  applyPose(live);assert.equal(t.rig.surface,null)
  return {ratio,peak}
 }
 const long=recovery(75,1)
 assert.ok(long.ratio>recovery(5,1).ratio)
 assert.ok(long.peak>recovery(75,1.3).peak)
})
test('서로 다른 축으로 봉제된 원단도 같은 자리에서 오목해지고 표면 법선과 원본이 복원된다',()=>{
 const t=plush(0,0),head=t.rig.parts[0]
 t.rig.parts=[head]
 head.rest.set(0,0,0);head.r=.5
 const geometry=new BufferGeometry()
 geometry.setAttribute('position',new Float32BufferAttribute([0,-.25,0,.2,-.25,0,0,.25,0],3))
 geometry.setAttribute('normal',new Float32BufferAttribute([0,-1,0,0,-1,0,0,-1,0],3))
 const mesh=new Mesh(geometry)
 mesh.rotation.z=Math.PI/2;mesh.scale.set(.5,2,1);t.obj.add(mesh)
 for(let i=0;i<50;i++){
  pressJaw({t,p:head,nx:-1,ny:0,nz:0,depth:.1},2)
  flex(t,.01,false)
 }
 const live=capturePose(t,true)
 deform(t)
 const {position,normal}=mesh.geometry.attributes
 assert.ok(position.getY(0)>-.24&&position.getY(0)>position.getY(1))
 assert.ok(Math.abs(position.getY(2)-.25)<.004)
 assert.ok(Math.abs(normal.getX(1))>.01)
 assert.ok(Math.abs(Math.hypot(normal.getX(1),normal.getY(1))-1)<1e-5)
 assert.equal(geometry.attributes.normal.getX(1),0)
 const version=position.version
 deform(t);assert.equal(position.version,version)
 applyPose([...live.slice(0,11),null]);deform(t)
 assert.equal(normal.getX(1),0)
 applyPose(live);deform(t)
 assert.ok(Math.abs(normal.getX(1))>.01)
 unbind(t);assert.equal(mesh.geometry,geometry)
})
test('충격 뒤 몇 프레임 동안 더 내려앉고, 받침이 사라지면 부피가 돌아온다',()=>{
 const t=plush(0,0)
 impact(t,13);relax(t,.01,false)
 const first=t.fill.y
 for(let i=0;i<5;i++)relax(t,.01,false)
 assert.ok(t.fill.y<first-.025)
 for(let i=0;i<220;i++)relax(t,.01,false)
 assert.ok(Math.abs(1-t.fill.y)<.0001)
 assert.equal(t.fill.impact,0)
})
test('두 원단이 맞닿으면 부드러운 쪽이 더 눌리고, 서로 떨어지면 자국이 사라진다',()=>{
 const a=plush(0,0),b=plush(0,Math.PI)
 a.rig.density=.75;b.rig.density=1.25
 b.y=stackHeight(b,a)-.023
 for(let i=0;i<58;i++){
  nest(b,a,1)
  flex(a,.01,false);flex(b,.01,false)
 }
 assert.ok(a.rig.surface[7]>b.rig.surface[7])
 assert.ok(a.rig.surface[5]<0)
 const stored=capturePose(a)
 const replay=capturePose(a,false,stored)
 assert.equal(stored[11],replay[11])
 b.y+=1
 for(let i=0;i<200;i++){
  nest(b,a,1)
  flex(a,.01,false);flex(b,.01,false)
 }
 assert.equal(a.rig.surface,null)
 assert.equal(b.rig.surface,null)
 assert.ok(stored[11][7]>.005)
})

function clampPair(t){
 return [-1,1].map(sign=>({t,x:t.x+sign*.4,z:t.z,nx:-sign,ny:0,nz:0,
  depth:.03*t.size,segment:5,rubber:true,squeezeN:.5,limitN:1}))
}
test('연속 실패 보정은 같은 인형을 실제로 감싸는 동안만 작용한다',()=>{
 const a=attemptRuns(4),t=cushion(3),[left,right]=clampPair(t)
 const power=(n,hits)=>gripPower(n,0,-1,.28,t,hits)
 for(let i=1;i<=4;i++)assert.equal(power(a.drop(2),[left,right]),1)
 assert.equal(power(a.drop(1),[left,right]),1)
 for(const n of [5,6]){
  assert.equal(a.drop(2),n)
  assert.ok(power(n,[left,right])>1)
  for(const hits of [[],[left],[null,right],[left,{...right,t:cushion(3)}],[left,{...right,depth:.001}],
    [left,{...right,upperOnly:true}],[left,{...right,squeezeN:0}],[left,{...right,nx:1}],
    [left,{...right,x:-.25}],[left,{...right,ny:-.85}]]){
   assert.equal(power(n,hits),1)
   assert.equal(gripPower(n,1,.5,.28,t,hits),gripPower(1,1,.5))
  }
  assert.equal(gripPower(n,0,-1,.28,null,[]),1)
  assert.equal(power(n,[])*gripFor(plush(1,0),[],0,0),0)
 }
 assert.equal(winCaption(a.win(2)),'6회 만에 뽑았어요!')
 assert.equal(a.drop(2),1)
 assert.equal(a.drop(1),2)
})

import {rubberSeat} from './soft-body.js'
test('한 발은 팔이나 발 밑을 단단히 받칠 때만 보정된다',()=>{
 const t=cushion(3),hook={...clampPair(t)[0],ny:.68,hook:true,seat:.7,joint:'arm'}
 for(const joint of ['arm','foot'])assert.ok(secureGrip(t,[{...hook,joint}]))
 for(const bad of [{seat:.18},{ny:0},{joint:'ear'},{rubber:false},{hook:false},{depth:0},{squeezeN:.01}]){
  assert.equal(secureGrip(t,[{...hook,...bad}]),false)
 }
})
test('고무는 같은 천을 계속 누르고 있을 때만 눌린 모양에 따라 더 버틴다',()=>{
 const t=plush(1,.6),p=t.rig.parts[0]
 const [a,b]=clampPair(t).map(h=>({...h,p,depth:.06}))
 const force=()=>gripFor(t,[a,b],0,0)
 const before=force()
 for(let i=0;i<30;i++){
  pressJaw(a,1.6)
  flex(t,.01,false)
 }
 assert.ok(rubberSeat(t,a)>.5&&force()>before)
 assert.equal(rubberSeat(t,b),0)
 for(const change of [{squeezeN:0},{depth:0},{p:t.rig.parts[1]},{rubber:false},{nx:0,nz:1}]){
  assert.equal(rubberSeat(t,{...a,...change}),0)
 }
 t.rig.q.setFromAxisAngle(new Vector3(0,0,1),.6+Math.PI)
 assert.equal(rubberSeat(t,a),0)
 assert.ok(rubberSeat(t,b)>.5)
})
test('이전 받침이 빠진 자리로 조금씩 기울고 받침을 모두 잃으면 지체 없이 떨어진다',()=>{
 const l=cushion(3,-.28),r=cushion(3,.77)
 const m={...cushion(4.18),bearing:l,second:r,share:.3}
 const top={...cushion(5.37),bearing:m}
 const step=()=>settleStack([top,m,l],new Map(),.01)
 step()
 Object.assign(m,{lastBearing:l,lastSecond:r,lastShare:.3,second:null,share:0})
 r.x=-2
 step()
 const first=-m.spin,firstAbove=top.vx
 assert.ok(first>0&&firstAbove>0)
 m.lastSecond=null
 for(let i=0;i<5;i++)step()
 assert.ok(-m.spin>first&&top.vx>firstAbove)
 assert.ok(Math.abs(l.vx+m.vx+top.vx)<1e-8)
 m.bearing=null
 step()
 assert.equal(m.unload,null)
})
test('첫 배치마다 인형과 자세를 섞어도 체험판과 정식판의 종류와 저장 순서는 보존된다',()=>{
 for(const ids of [trialIds,rotation]){
  const original=ids.slice()
  const a=pileOrder(ids,()=>.1),b=pileOrder(ids,()=>.95)
  assert.notDeepEqual(a.order,b.order)
  assert.notEqual(a.phase,b.phase)
  assert.deepEqual(ids,original)
  assert.deepEqual(a.order.slice().sort(),original.slice().sort())
  assert.deepEqual(a,pileOrder(ids,()=>.1))
 }
})
test('닫는 시간이 끝나도 한쪽만 닿았으면 빈 발이 남은 거리만큼 닫힌다',()=>{
 const t=cushion(3),[left,right]=clampPair(t),angles=[.12,.185,.08]
 assert.equal(finishStroke([left,null,null],angles),true)
 assert.equal(finishStroke([left,null,null],[.12,.185,.185]),false)
 assert.equal(finishStroke([null,null,null],angles),false)
 assert.equal(finishStroke([left,right,null],angles),false)
 assert.equal(finishStroke([{...left,hook:true},null,null],angles),false)
})

test('세 번째 발이 뒤늦게 닿아도 인형을 처음 각도로 세게 잡아당기지 않는다',()=>{
 const t=plush(1,0),r=t.rig
 const g={y:5,sx:0,sz:0},lever=new Vector3()
 Object.assign(r,{omega:0,tilt:0,angle:0,pitch:0})
 const contacts=[{x:0,z:-.4},{x:0,z:.4}]
 turnHeld(t,lever,2,false,null,g,1,.01,contacts)
 t.obj.rotation.z=.6;t.obj.rotation.x=-.4
 turnHeld(t,lever,3,false,null,g,1,.01)
 // 처음 두 발의 복원력만 이어지고 새 발에는 아직 변형이 없다.
 assert.ok(Math.abs(r.omega+.6*28*.01)<1e-8)
 assert.ok(Math.abs(r.tilt-.4*95*.01)<1e-8)
 const rest=r.angle
 for(let i=0;i<80;i++){
  turnHeld(t,lever,3,false,null,g,1,.01)
  assert.ok(t.obj.rotation.z>=rest-1e-8)
 }
 assert.ok(Math.abs(t.obj.rotation.z-rest)<.001)
})
test('짐을 옮길 때 출발 관성이 남되 짧아진 줄이 반복해서 반대편으로 튀지 않는다',()=>{
 const g={phase:'carry',y:6.03,sx:0,sz:0,wx:.7,wz:0}
 const grips=new Map([[{mass:1,balanceX:0,balanceZ:0},{x:0,y:-1.25,z:0,slip:0}]])
 let peak=0,low=0
 for(let i=0;i<130;i++){
  swingStep(g,.01,1,travel(1),grips)
  peak=Math.max(peak,g.sx);low=Math.min(low,g.sx)
 }
 assert.ok(peak>.025)
 assert.ok(-low<peak*.05)
 assert.ok(Math.abs(g.sx)<.001)
})
test('작은 기계의 유지력 조정은 들어 올린 뒤 이동한 거리에 따라 작용한다',()=>{
 const support=(travel,ratio)=>haulSupport(4,4-travel,1,.1,0,false,ratio)
 for(const [i,motor] of motors.entries()){
  const ratio=motor.carryRatio
  assert.equal(support(0,ratio),support(0,1))
  assert.equal(support(2,ratio)<support(2,1),i===1||i===3)
  assert.ok(support(0,ratio)>support(.5,ratio)&&support(.5,ratio)>support(2,ratio))
  assert.ok(support(2,ratio)>0)
 }
})

test('작은 화면에서 조이스틱 바깥 여백은 닿은 곳에서 시작하고 테두리 방향 입력은 유지한다',()=>{
 const box={left:45,top:362,width:100,height:100}
 const thumb=startStick(box,39,412,true)
 assert.deepEqual(direction(thumb,39,412),[0,0])
 assert.deepEqual(direction(thumb,39,381),[0,-1])
 assert.deepEqual(direction(thumb,70,412),[1,0])
 assert.deepEqual(direction(startStick(box,50,412,true),50,412),[-1,0])
})
import {canStartStick} from './joystick.js'
test('조이스틱이 다른 화면 터치보다 우선하고 조작 중인 손과 두 손가락 확대는 보호한다',()=>{
 const thumb={pointerType:'touch',button:0,isPrimary:false}
 const camera={mobile:true}
 const views=new Map()
 assert.ok(canStartStick(thumb,null,views))
 assert.ok(!canStartStick(thumb,12,views))
 views.set(7,camera)
 assert.ok(canStartStick(thumb,null,views))
 assert.ok(!canStartStick({...thumb,pointerType:'mouse',isPrimary:true},null,views))
 for(const flag of ['pinched','stick']){
  views.set(7,{...camera,[flag]:true})
  assert.ok(!canStartStick(thumb,null,views))
 }
 views.set(7,camera);views.set(8,camera)
 assert.ok(!canStartStick(thumb,null,views))
})

test('윗 테두리에서 아래로 짧게 밀어도 집게가 앞으로 가고 중립 복귀 시 반대로 튀지 않는다',()=>{
 const box={left:26,top:360,width:100,height:100}
 const thumb=startStick(box,76,374,true)
 assert.deepEqual(direction(thumb,76,374),[0,-1])
 assert.ok(direction(thumb,76,392)[1]>.9)
 assert.deepEqual(direction(thumb,76,374),[0,0])
 assert.deepEqual(direction(thumb,76,354),[0,-1])
 const fromBottom=startStick(box,76,447,true)
 assert.deepEqual(direction(fromBottom,76,467),[0,1])
 assert.deepEqual(direction(fromBottom,76,427),[0,-1])
})

import {deckY,frontRail} from './cabinet.js'
test('회전한 인형의 꼬리와 귀도 바닥에 닿으며 압축된 높이를 따라간다',()=>{
 for(const id of [2,9,15,28,29]){
  const t=plush(id,0)
  for(let i=0;i<40;i++){
   t.obj.rotation.set(i*.37,i*.24,i*.13)
   t.fill.y=.86+.14*Math.sin(i)**2
   pose(t)
   const h=deckHeight(t)
   for(const p of t.rig.parts)assert.ok(h+p.world.y>=p.r*t.size*t.fill.y-1e-8)
  }
 }
})
test('얇은 꼬리 끝도 옆 유리와 앞 가림판, 배출구 안팎의 아크릴을 통과하지 않는다',()=>{
 const p={kind:'tail',r:.045,world:new Vector3(.82,-.43,.79)}
 const t={...cushion(2.95,wallX-.7),z:wallZ-.69,rig:{parts:[p]},fill:{x:1.09,y:.89,z:1.05}}
 containPads(t)
 assert.ok(t.x+p.world.x+p.r*t.fill.x<=wallX+1e-8)
 assert.ok(t.z+p.world.z+p.r*t.fill.z<=frontRail-.01)
 p.world.set(-.85,-.43,0)
 t.x=lipX+.78;t.z=hole.z
 clearChuteWall(t)
 assert.ok(t.x+p.world.x-p.r*t.fill.x>=lipX+.017)
 t.chute=true;t.x=hole.x;p.world.x=.84
 guideChute(t)
 assert.ok(t.x+p.world.x+p.r*t.fill.x<=lipX-.017)
 t.y=deckY-1;guideChute(t)
 assert.equal(t.y,deckY-1)
})
test('조준 중 열린 집게의 고무가 위층 인형 옆을 지나면 천이 먼저 비켜난다',()=>{
 const g={phase:'aim',x:0,y:6.03,z:0,sx:0,sz:0,wx:0,wz:0,turn:0}
 const jaws=[openJaw,openJaw,openJaw]
 const [x,y,z]=fingerPoint(0,openJaw,5)
 const t=Object.assign(plush(0,0),cushion(g.y+y-.57,x+.15),{z,rest:2.94,bearing:{}})
 const depth=()=>contact(0,jaws[0],headPose(g,1),1,[t],true)?.excess??0
 assert.ok(depth()>.08)
 const oldY=t.y
 guardCloth(g,1,jaws,[t],new Map(),openJaw,deckY)
 assert.ok(depth()<.001)
 assert.ok(t.y>=oldY-.001)
 assert.equal(g.y,6.03)
 assert.equal(t.vy,0)
})
test('서로 기댄 두 볼은 정지해 있어도 양쪽이 눌리고 떨어지면 원래대로 돌아온다',()=>{
 const a=plush(0,0),b=plush(0,0)
 const span=a.rig.parts[0].r*a.size*2
 b.x=.945*span
 a.rig.density=.72;b.rig.density=1.3
 for(let i=0;i<45;i++){
  separateCores(a,b)
  flex(a,.01,false);flex(b,.01,false)
 }
 assert.ok(a.rig.surface[7]>b.rig.surface[7]&&b.rig.surface[7]>.01)
 assert.ok(a.rig.surface[4]<-.99&&b.rig.surface[4]>.99)
 const before=a.rig.surface[7]
 b.x=3
 for(let i=0;i<200;i++){
  separateCores(a,b)
  flex(a,.01,false);flex(b,.01,false)
  if(!i)assert.ok(a.rig.surface[7]>0&&a.rig.surface[7]<before)
 }
 assert.equal(a.rig.surface,null)
 assert.equal(b.rig.surface,null)
})

import {rakeTravel,settleClose,hubStop} from './dynamics.js'
test('같은 인형에 연속으로 닿아 안쪽으로 움직인 고무 끝만 천을 당긴다',()=>{
 const o={x:.2,y:4,z:-.5,turn:.3,bank:.04,pitch:.06}
 const t=plush(0,0),before=openJaw,after=before+.01
 const pad=angle=>{
  const [x,,z]=fingerPoint(1,angle,5,o.turn,o)
  return {t,x:o.x+x,z:o.z+z,depth:.02,rubber:true,along:1}
 }
 const a=pad(before),b=pad(after)
 const travel=(hit,prior)=>rakeTravel(hit,prior,1,before,after,o,1)
 assert.ok(travel(b,a)>0&&travel(b,a)<.02)
 assert.equal(travel(b,null),0)
 assert.equal(travel(b,{...a,t:plush(0,0)}),0)
 assert.equal(travel({...b,rubber:false},a),0)
 assert.equal(travel(b,{...a,rubber:false}),0)
 assert.equal(travel(b,{...a,traction:false}),0)
 assert.equal(rakeTravel(b,b,1,after,after,o,1),0)
 assert.equal(rakeTravel(a,b,1,after,before,o,1),0)
})
test('충돌을 막는 여유 공간만 스친 경우에는 고무가 천을 당기지 않는다',()=>{
 const pts=[0,.1,.2,.3,.4,.6].map(x=>[x,0,0])
 const t=plush(0,0)
 t.size=1
 t.rig.parts=[{world:new Vector3(),r:.25,kind:'body'}]
 t.x=.6+.25+.045
 const gap=armContact(t,pts,1)
 assert.ok(gap.rubber&&gap.depth>0)
 assert.equal(gap.traction,false)
 t.x-=.03
 assert.equal(armContact(t,pts,1).traction,true)
})
test('몸통이 얇은 방향은 보이는 폭에 닿을 때까지 집게와 떨어져 있다',()=>{
 const t=plush(0,0)
 t.size=1
 t.rig.parts=[{world:new Vector3(),r:.5,kind:'body',axes:new Vector3(.5,.4,.3),local:t.obj.quaternion.clone(),reach:.5}]
 const side=z=>armContact(t,[[-.1,0,z],[.1,0,z]],1)
 assert.equal(side(.42),null)
 assert.ok(side(.32))
 assert.ok(armContact(t,[[.48,0,-.1],[.48,0,.1]],1))
})
test('닫힐 때 받침이 빠지면 더 내려가고 지지점이나 잡은 인형, 기계 바닥을 지킨다',()=>{
 const g={x:0,y:4.8,z:0,turn:.1,sx:0,sz:0,wx:0,wz:0,t:.12}
 const jaws=Array(3).fill(openJaw)
 const t=plush(0,0)
 const move=(hits=[],state={},toys=[])=>{
  const step={...g,...state}
  settleClose(step,1,jaws,toys,hits,2.05,.01)
  return step.y
 }
 assert.ok(move()<g.y&&move()>g.y-.008)
 assert.equal(move([{t},{t}]),g.y)
 assert.equal(move([{t,hook:true}]),g.y)
 assert.equal(move([],{pivot:{arm:1}}),g.y)
 assert.equal(move([],{t:.4}),g.y)
 assert.equal(move([],{y:3}),3)
 t.y=g.y-.2
 assert.ok(hubStop(headPose(g,1),1,[t],2.05)>g.y)
 assert.equal(move([],{},[t]),g.y)
})

import {brushNeighbours} from './soft-body.js'
function clothSample(kind,x,mass=1){
 const t=plush(1,0),rig=t.rig,p=rig.parts[2]
 Object.assign(t,{x,size:1,mass,vx:0,vy:0,vz:0})
 Object.assign(p,{kind,parent:null,r:.16,bend:kind==='earTip'?.9:0})
 p.rest.set(0,0,0)
 rig.parts=[p]
 rig.details=kind==='head'?[]:[p]
 rig.reach=.16
 pose(t)
 return t
}
test('팔과 발, 꼬리와 귀가 깊이 겹치면 양쪽이 접히며 무거운 인형이 덜 움직인다',()=>{
 for(const [first,second] of [['arm','foot'],['tail','earTip'],['bow','trim']]){
  const a=clothSample(first,0),b=clothSample(second,.19,2)
  brushNeighbours(a,b)
  assert.ok(a.x<0&&b.x>.19)
  assert.ok(Math.abs(a.x+2*(b.x-.19))<1e-9)
  assert.ok(b.x-a.x<=.196001)
  assert.equal(a.vx,0);assert.equal(b.vx,0)
  for(const t of [a,b]){flex(t,.01,false);pose(t)}
  assert.ok(a.rig.parts[0].delta.x<0&&b.rig.parts[0].delta.x>0)
  assert.ok(a.rig.surface&&b.rig.surface)
  const gap=b.x-a.x
  b.x=1
  brushNeighbours(a,b)
  assert.equal(b.x,1)
  for(let j=0;j<200;j++)flex(a,.01,false)
  assert.ok(a.rig.parts[0].delta.length()<.00001)
  assert.equal(a.rig.surface,null)
  assert.ok(gap>.19)
 }
})
test('쌓인 인형과 집게에 들린 인형은 작은 부위가 닿아도 받침을 밀지 않는다',()=>{
 for(const state of ['bearing','second','third','held']){
  const a=clothSample('foot',0),b=clothSample('head',.17)
  if(state!=='held')a[state]=b
  brushNeighbours(a,b,state==='held')
  flex(a,.01,false);flex(b,.01,false)
  assert.deepEqual([a.x,a.y,b.x,b.y],[0,0,.17,0])
  assert.ok(a.rig.parts[0].delta.x<0)
  assert.ok(b.rig.surface&&b.rig.surface[4]>0)
  assert.equal(b.rig.parts[0].delta.length(),0)
 }
})
test('접촉 범위 밖과 배출구 안에는 압력이나 이동이 전달되지 않는다',()=>{
 const a=clothSample('arm',0),b=clothSample('bow',.33)
 for(const [x,chute] of [[.33,false],[.1,true]]){
  Object.assign(b,{x,chute})
  brushNeighbours(a,b)
  assert.deepEqual([a.x,b.x],[0,x])
  for(const t of [a,b]){
   assert.equal(t.rig.parts[0].load.length(),0)
   assert.ok(!t.rig.marks?.length)
  }
 }
})

test('다시 배치할 때 남은 인형과 사진 인형은 그대로 두고 한 개만 있어도 자세를 섞는다',()=>{
 const toys=[0,0,30].map((id,index)=>({
  ...cushion(3),id,index,size:index===1?.62:.93,obj:new Group()
 }))
 const inventory=layout(toys)
 assert.ok(validLayout(inventory,.93,31))
 for(const remaining of [toys,toys.slice(-1)]){
  const deal=seed=>{
   const {order,phase}=pileOrder(remaining,()=>seed)
   for(const [i,t] of order.entries()){
    t.x=t.z=0
    scatter(t,i,phase,false,false)
   }
   return layout(order).sort((a,b)=>a.index-b.index)
  }
  const a=deal(.1),b=deal(.8)
  const ids=rows=>rows.map(({id,index,size})=>[id,index,size])
  assert.deepEqual(ids(a),ids(inventory.slice(-remaining.length)))
  assert.deepEqual(ids(b),ids(a))
  assert.notDeepEqual(a.map(t=>[t.x,t.z]),b.map(t=>[t.x,t.z]))
  assert.notDeepEqual(a.map(t=>[t.pitch,t.yaw,t.roll]),b.map(t=>[t.pitch,t.yaw,t.roll]))
 }
})

import {pileRest} from './pile.js'
test('몸통이 살짝 닿으면 솜부터 눌리고 깊이 파고들 때만 두 인형의 중심이 밀린다',()=>{
 const make=x=>Object.assign(plush(0,0),{size:1,x,rest:0,vx:0,vy:0,vz:0,spin:0})
 const a=make(0),b=make(1.23)
 for(let i=0;i<3;i++)separate(a,b)
 assert.deepEqual([a.x,b.x,a.vx,b.vx],[0,1.23,0,0])
 assert.ok(a.fill.px>0&&b.fill.px>0)
 b.x=1.03
 separate(a,b)
 assert.ok(a.x<0&&b.x>1.03)
 assert.ok(Math.abs(a.x+b.x-1.03)<1e-9)
})
test('두 팔이 가볍게 맞닿을 때는 위치를 유지하며 안쪽으로 접힌다',()=>{
 const a=clothSample('arm',0),b=clothSample('arm',.29)
 for(let i=0;i<12;i++){
  brushNeighbours(a,b)
  for(const t of [a,b]){flex(t,.01,false);pose(t)}
 }
 assert.deepEqual([a.x,b.x],[0,.29])
 assert.ok(a.rig.parts[0].delta.x<0&&b.rig.parts[0].delta.x>0)
 assert.ok(a.rig.surface[7]>0&&b.rig.surface[7]>0)
})
test('귀와 꼬리 끝이 접히면 이웃 마디가 따라가고 손을 떼면 제자리로 돌아온다',()=>{
 for(const [id,kind] of [[7,'earTip'],[9,'tail']]){
  const t=plush(id,0)
  const {root,tip,span}=t.rig.links.find(l=>l.tip.kind===kind)
  if(kind==='earTip')assert.ok(root.rest.x*tip.rest.x>0)
  assert.ok(tip.bend>0)
  for(let i=0;i<32;i++){
   tip.load.set(0,0,3);t.rig.awake=true
   flex(t,.01,false)
   assert.ok(tip.delta.distanceTo(root.delta)<=.038+.35*span+1e-8)
  }
  assert.ok(root.delta.z>.001&&tip.delta.z>root.delta.z)
  for(let i=0;i<250;i++)flex(t,.01,false)
  assert.ok(root.delta.length()+tip.delta.length()<.0001)
 }
})
test('한쪽으로 실린 무게에는 조금 기울고 받침 위에서 계속 돌지 않는다',()=>{
 const top=Object.assign(plush(0,0),{x:.29,z:.19,balanceX:0,balanceZ:0,vx:0,vz:0,spin:0})
 const base=Object.assign(plush(1,0),{vx:0,vz:0})
 top.bearing=base
 const step=()=>settleStack([top],new Map(),.01)
 for(let i=0;i<160;i++)step()
 const angle=top.roll
 assert.ok(angle<-.02&&angle>-.11&&top.obj.rotation.x>0)
 for(let i=0;i<160;i++)step()
 assert.ok(Math.abs(top.roll-angle)<.001)
 top.bearing=null
 step()
 assert.equal(top.leanX,0)
 assert.equal(top.loft,0)
})
test('받침과 위 인형 사이에 접힌 발은 옆으로 밀지 않고 눌린 두께만 남긴다',()=>{
 const top=clothSample('foot',0),base=clothSample('head',0)
 Object.assign(top,{y:.18,bearing:base,lastBearing:base,balanceX:0,balanceZ:0})
 for(let i=0;i<10;i++){
  brushNeighbours(top,base)
  settleStack([top],new Map(),.01)
 }
 assert.ok(top.loft>0&&top.loft<=.095)
 assert.equal(top.x,0);assert.equal(base.x,0)
 const loft=top.loft
 for(let i=0;i<30;i++)settleStack([top],new Map(),.01)
 assert.ok(top.loft<loft*.05)
})
test('고무 끝의 보호 범위에만 걸리면 들어 올리거나 연속 실패 보정을 받지 않는다',()=>{
 const t=plush(0,0)
 const pts=[0,.1,.2,.3,.4,.6].map(x=>[x,0,0])
 t.rig.parts=[{world:new Vector3(),r:.25,kind:'body'}]
 t.size=1;t.x=.895
 const h=armContact(t,pts,1)
 assert.equal(h.traction,false)
 assert.equal(armContact(t,pts,1,false,false,true),null)
 const falseHook={...h,hook:true,joint:'foot',ny:.9,seat:.9,depth:.05,limitN:2,squeezeN:1}
 assert.equal(secureGrip(t,[falseHook]),false)
 assert.equal(gripFor(t,[falseHook],0,0),0)
 t.x-=.03
 assert.equal(armContact(t,pts,1,false,false,true).traction,true)
})
test('여유 공간 안의 다른 인형 부위가 진짜 고무 접촉을 가리지 않는다',()=>{
 const t=plush(0,0)
 t.size=1
 const pts=[0,.1,.2,.3,.4,.6].map(x=>[x,0,0])
 const edge={world:new Vector3(.879,0,0),r:.25,kind:'head'}
 const pad={world:new Vector3(.54,.13,0),r:.07,kind:'arm'}
 t.rig.parts=[edge,pad]
 assert.equal(armContact(t,pts,1).p,edge)
 assert.equal(armContact(t,pts,1,false,false,true).p,pad)
})
test('조준 중 가만히 있는 인형만 쉬며 움직임, 받침 변화, 하강 시 즉시 깨어난다',()=>{
 const rest=pileRest(),t=Object.assign(plush(1,0),{vx:0,vy:0,vz:0,spin:0})
 const tick=()=>rest([t],.01,true)
 for(let i=0;i<31;i++)assert.equal(tick(),false)
 assert.equal(tick(),true)
 for(const change of [()=>t.x+=.0001,()=>t.bearing={},()=>t.vz=.05,()=>t.falling=true,()=>t.chute=true]){
  change()
  assert.equal(tick(),false)
  t.vz=0;t.falling=false;t.chute=false
  for(let i=0;i<36;i++)tick()
  assert.equal(tick(),true)
 }
 assert.equal(rest([t],.01,false),false)
 assert.equal(tick(),false)
})

import {drape} from './soft-body.js'
import {settleOnDeck} from './pile.js'
test('이브이와 미첼의 귀는 바닥에서 접히고 몸을 들어 올리면 천천히 펴진다',()=>{
 for(const id of [15,22]){
  const t=plush(id,Math.PI)
  const before=deckHeight(t)
  for(let i=0;i<80;i++){
   t.y=deckY+deckHeight(t)
   flex(t,.01,false);pose(t);drape(t,deckY,.01)
   const h=deckHeight(t)
   for(const p of t.rig.parts)assert.ok(h+p.world.y>=p.r*t.size-1e-6)
  }
  const low=deckHeight(t)
  assert.ok(before-low>.14)
  t.y+=2
  for(let i=0;i<120;i++){
   flex(t,.01,false);pose(t);drape(t,deckY,.01)
   if(!i)assert.ok(deckHeight(t)-low<.07)
  }
  assert.ok(Math.abs(deckHeight(t)-before)<.001)
 }
})
test('납작하게 누운 작은 인형은 실제 두께로 포개지며 빈 곳에 받침이 생기지 않는다',()=>{
 const a=plush(22,0),b=plush(22,0)
 for(const t of [a,b]){
  t.obj.rotation.x=-Math.PI/2
  pose(t)
 }
 assert.ok(stackHeight(a,b)<1.04*a.size)
 b.x=1.5
 assert.equal(stackHeight(a,b),0)
})
test('바닥을 짚은 쪽으로 무게가 쏠린 인형은 기울고 집게에 떠 있을 때는 바닥이 돌리지 않는다',()=>{
 const t=plush(15,2.22)
 t.rest=t.y=deckY+deckHeight(t)
 const prior=t.roll
 settleOnDeck(t,.01)
 assert.ok(t.roll<prior&&prior-t.roll<.013)
 const tipped=t.roll
 t.y+=1
 settleOnDeck(t,.01)
 assert.equal(t.roll,tipped)
})
test('작은 미첼의 앞머리, 손과 고무 바깥쪽도 집게의 이동을 제한한다',()=>{
 const t=plush(22,0)
 assert.ok(t.rig.parts.some(p=>p.kind==='trim'&&p.rest.y>.48))
 assert.ok(t.rig.parts.some(p=>p.kind==='arm'&&p.rest.x>.43))
 t.size=.62
 pose(t)
 const p=t.rig.parts[0]
 t.rig.parts=[p]
 const path=Array.from({length:6},(_,i)=>[p.world.x+(5-i)*.3,p.world.y,p.world.z+p.r*t.size+.045])
 assert.ok(armContact(t,path,1,true).excess>0)
 assert.ok(armContact(t,path,1,true,true).excess>0)
})
test('바닥을 넘은 겉감만 납작해지며 떨어지거나 배출구에 들어가면 해제된다',()=>{
 const geometry=new BufferGeometry()
 geometry.setAttribute('position',new Float32BufferAttribute([0,-.75,0,0,.25,0],3))
 const obj=new Mesh(geometry)
 const t={id:0,size:1,mass:1,obj,x:0,y:deckY+.6,z:0}
 rigToy(t)
 deform(t)
 const attr=obj.geometry.attributes.position
 assert.ok(Math.abs(attr.getY(0)+.6)<1e-6)
 assert.equal(attr.getY(1),.25)
 const version=attr.version
 deform(t)
 assert.equal(attr.version,version)
 t.chute=true
 deform(t)
 assert.equal(obj.geometry,geometry)
 assert.equal(geometry.attributes.position.getY(0),-.75)
})
test('귀와 꼬리가 깊이 눌려도 봉제 부위 외에는 자기 얼굴과 몸통 바깥에 남는다',()=>{
 const axis=new Vector3()
 const separation=(p,q)=>axis.subVectors(p.rest,q.rest).add(p.delta).sub(q.delta).length()
 for(const id of [7,15,22,26,29]){
  const t=plush(id,0)
  t.obj.userData.patternId=id
  rigToy(t)
  const r=t.rig
  for(let i=0;i<24;i++){
   t.obj.rotation.set(.8*Math.sin(i),0,Math.PI*i/12)
   pose(t)
   for(let k=0;k<44;k++){
    t.y=deckY+deckHeight(t)
    flex(t,.01,false);pose(t);drape(t,deckY,.01)
   }
   for(const p of r.flexible)for(let j=0;j<2;j++){
    const q=r.parts[j]
    const keep=Math.min(.975*p.rest.distanceTo(q.rest),q.r+.82*p.r)
    assert.ok(separation(p,q)>=keep-.001)
   }
   for(const {tip,root,span} of r.links){
    const length=separation(tip,root)
    assert.ok(length>.80*span&&length<1.23*span)
   }
  }
 }
})
test('미첼의 귀가 휘어도 앞면과 뒷면이 함께 돌아 단면의 두께가 유지된다',()=>{
 const t=plush(22,0)
 const {tip,root,span}=t.rig.links.find(l=>l.tip.rest.y>1)
 const center=root.rest.clone().lerp(tip.rest,.85)
 const geo=new BufferGeometry()
 geo.userData.seams=new Uint8Array([1,1])
 geo.setAttribute('position',new Float32BufferAttribute([center.x,center.y,center.z+.08,center.x,center.y,center.z-.08],3))
 const ear=new Mesh(geo)
 t.obj.add(ear)
 tip.delta.set(0,-.4*span,.8*span);t.rig.awake=true
 deform(t)
 const attr=ear.geometry.attributes.position
 const a=new Vector3().fromBufferAttribute(attr,0),b=new Vector3().fromBufferAttribute(attr,1)
 assert.ok(Math.abs(a.distanceTo(b)-.16)<1e-5)
 assert.ok(Math.abs(a.y-b.y)>.08)
 const saved=capturePose(t,true)
 tip.delta.set(0,0,0);deform(t)
 applyPose(saved);deform(t)
 assert.ok(a.distanceTo(new Vector3().fromBufferAttribute(attr,0))<1e-6)
 unbind(t)
})
test('작은 미첼이 위층에 옆으로 놓여도 조준 중인 집게는 귀와 머리 밖으로 빠진다',()=>{
 const jaws=[openJaw,openJaw,openJaw]
 for(let i=0;i<3;i++){
  const g={phase:'aim',x:0,y:6.03,z:0,sx:0,sz:0,wx:0,wz:0,turn:0}
  const [x,y,z]=fingerPoint(i,openJaw,5)
  const t=Object.assign(plush(22,1.37),{size:.62,rest:2.6,bearing:{},vx:0,vy:0,vz:0})
  pose(t)
  const head=t.rig.parts[0]
  t.x=x-head.world.x+.07;t.z=z-head.world.z;t.y=g.y+y-head.world.y-.13
  const overlap=()=>contact(i,jaws[i],headPose(g,1),1,[t],true)?.excess??0
  assert.ok(overlap()>.08)
  guardCloth(g,1,jaws,[t],new Map(),openJaw,deckY)
  assert.ok(overlap()<=.001)
  assert.equal(t.vy,0)
 }
})
test('테리어몬과 로프몬의 귀는 뿌리부터 색이 다른 끝까지 양쪽이 독립적으로 이어진다',()=>{
 for(const id of [7,26]){
  const t=plush(id,0)
  t.obj.userData.patternId=id
  rigToy(t)
  for(const side of [-1,1]){
   const pads=t.rig.ears.filter(p=>side*p.rest.x>0).sort((a,b)=>b.rest.y-a.rest.y)
   assert.equal(pads.length,8)
   for(let i=1;i<pads.length;i++){
    const link=t.rig.links.find(l=>l.tip===pads[i])
    assert.equal(link.root,pads[i-1])
    assert.ok(link.span<.205)
   }
   assert.ok(Math.abs(pads.reduce((s,p)=>s+p.m,0)-.06)<1e-6)
  }
  t.obj.rotation.set(-.19,0,1.46)
  pose(t)
  for(let j=0;j<90;j++){
   t.y=t.rest=deckY+deckHeight(t)
   flex(t,.01,false);pose(t);drape(t,deckY,.01)
  }
  const left=t.rig.ears.filter(p=>p.rest.x<0).sort((a,b)=>b.rest.y-a.rest.y)
  // 옆으로 누우면 소매도 바닥을 받치므로 그 아래의 틈을 잰다.
  const sleeve=Math.max(...t.rig.parts.filter(p=>p.kind==='arm').map(p=>p.r*t.size-p.world.y))
  assert.ok(deckHeight(t)-sleeve<.025)
  assert.ok(left[3].delta.length()>.04&&left.at(-1).delta.length()>.16)
  assert.ok(left[0].delta.distanceTo(left.at(-1).delta)>.08)
 }
})
test('같은 접촉이 두 번 보고돼도 솜과 테두리는 한 번만 눌린다',()=>{
 const geometry=new BufferGeometry()
 geometry.setAttribute('position',new Float32BufferAttribute([0,.5,0,.126,.5,0,.21,.5,0],3))
 const obj=new Mesh(geometry),t={id:0,size:1,mass:1,obj}
 rigToy(t)
 t.rig.awake=true
 t.rig.surface=new Float32Array([0,.5,0,.25,0,-1,0,.06])
 deform(t)
 const once=obj.geometry.attributes.position.array.slice()
 assert.ok(once[1]<.5&&once[3]>.126)
 t.rig.surface=new Float32Array([...t.rig.surface,...t.rig.surface])
 deform(t)
 assert.deepEqual(obj.geometry.attributes.position.array,once)
 unbind(t)
})
test('깊이 파고든 귀 끝만 접촉면으로 돌리고 반대편과 바깥은 그대로 둔다',()=>{
 const t=clothSample('earTip',0)
 t.y=4
 const geometry=new BufferGeometry()
 geometry.setAttribute('position',new Float32BufferAttribute([.16,0,0,-.16,0,0,.16,.25,0],3))
 t.obj=new Mesh(geometry)
 pose(t)
 t.rig.stops=[-1,0,0,0,0,0,.1]
 deform(t)
 const p=t.obj.geometry.attributes.position
 assert.ok(Math.abs(p.getX(0))<.001&&p.getX(1)<-.15&&p.getX(2)>.15)
 t.rig.stops=[]
 deform(t)
 assert.deepEqual(t.obj.geometry.attributes.position.array,geometry.attributes.position.array)
 unbind(t)
})
test('원단이 맞닿은 곳의 그림자는 멀리 번지지 않고 압력을 풀면 사라진다',()=>{
 const geo=new BufferGeometry()
 geo.setAttribute('position',new Float32BufferAttribute([0,.5,0,.45,.5,0],3))
 geo.setAttribute('color',new Float32BufferAttribute([.8,.6,.4,.8,.6,.4],3))
 const obj=new Mesh(geo)
 const t={id:0,size:1,mass:1,obj}
 rigToy(t)
 const original=geo.attributes.color
 t.rig.awake=true
 t.rig.surface=new Float32Array([0,.5,0,.25,0,-1,0,.06])
 deform(t)
 const color=obj.geometry.attributes.color
 assert.ok(color.getX(0)<original.getX(0))
 assert.equal(color.getX(1),original.getX(1))
 const darkest=color.getX(0)
 t.rig.surface=new Float32Array([...t.rig.surface,...t.rig.surface])
 deform(t)
 assert.equal(color.getX(0),darkest)
 t.rig.surface=null
 deform(t)
 assert.deepEqual(color.array,original.array)
 unbind(t)
})
test('긴 귀 한가운데를 옆 인형이 누르면 양옆 마디가 휘고 반대쪽 귀는 자연스럽게 처진 모양을 유지한다',()=>{
 for(const id of [7,26]){
  function suspended(){
   const t=Object.assign(plush(id,0),{y:4,vx:0,vy:0,vz:0})
   t.obj.userData.patternId=id
   rigToy(t)
   return t
  }
  const t=suspended(),unloaded=suspended()
  const side=(t,sign)=>t.rig.ears.filter(p=>p.rest.x*sign>0).sort((a,b)=>b.rest.y-a.rest.y)
  const moved=side(t,1),other=side(t,-1),free=side(unloaded,-1),middle=moved[3]
  const neighbour={size:t.size,x:middle.world.x,y:t.y+middle.world.y,z:middle.world.z+.31,
   vx:0,vy:0,vz:0,rig:{panels:[{r:.3,world:new Vector3()}]}}
  const step=t=>{flex(t,.01,false);pose(t);drape(t,deckY,.01)}
  for(let i=0;i<55;i++){brushEars(t,neighbour);step(t);step(unloaded)}
  const peak=-middle.delta.z
  assert.ok(peak>.05)
  assert.ok(moved[2].delta.z<-.01&&moved[4].delta.z<-.01)
  assert.ok(other.every((p,i)=>Math.abs(p.delta.z-free[i].delta.z)<.001))
  assert.ok(neighbour.z-middle.world.z>.3*neighbour.size)
  for(let i=0;i<180;i++)step(t)
  assert.ok(Math.abs(middle.delta.z)<peak*.05)
 }
})

test('0.29.14에서 흰 털과 턱의 음영만 고친 아홉 모델은 삼면도의 알파가 이전과 완전히 같다',async()=>{
 for(const id of [16,17,18,19,20,21,24,25,29]){
  const read=key=>sharp('stock/turns/'+key+'.webp').extractChannel(3).raw().toBuffer()
  const [a,b]=await Promise.all([read('v13-'+id),read(id===29?'v14-29':id)])
  assert.ok(a.equals(b),'삼면도 외곽 변경 '+id)
 }
})
test('피카츄 최신 모델은 세 방향 폭과 눈·입 위치를 지키고 사선과 연결부도 담는다',async()=>{
 // 삼면도 눈금에서 귀 끝 145, 발바닥 635. 모든 각도에 한 배율을 쓴다.
 const widths=[400,319,400]
 for(const key of [29,'pikachu-angles','pikachu-seams']){
  const {data,info:{width,height,channels}}=await sharp('stock/turns/'+key+'.webp').raw().toBuffer({resolveWithObject:true})
  assert.equal(width,3*height)
  assert.equal(channels,4)
  const scale=(1.935/490)*height/2.2
  for(let side=0;side<3;side++){
   const marks=[[],[],[]]
   let lo=height,hi=-1,count=0
   for(let row=0;row<height;row++)for(let col=0;col<height;col++){
    const i=4*(width*row+height*side+col)
    if(data[i+3]<175)continue
    count++
    lo=Math.min(lo,col);hi=Math.max(hi,col)
    if(key!==29||side||data[i]>=136||data[i+1]>=85)continue
    const x=(col+.5-height/2)/scale,y=(row+.5-height*1.13/2.2)/scale+390
    if(y>280&&y<363&&Math.abs(x)>25)marks[x<0?0:1].push([x,y])
    if(y>368&&y<419&&Math.abs(x)<40)marks[2].push([x,y])
   }
   assert.ok(count>height*height*.12&&lo>0&&hi<height-1,key+' / '+side)
   if(key!==29)continue
   assert.ok(Math.abs((hi-lo)/scale/widths[side]-1)<=.03,'삼면도 폭 '+side)
   if(side)continue
   const targets=[[-60.5,337],[60.5,337],[0,395]]
   for(const [j,points] of marks.entries()){
    assert.ok(points.length>100)
    for(const axis of [0,1]){
     const values=points.map(p=>p[axis])
     const center=(Math.max(...values)+Math.min(...values))/2
     assert.ok(Math.abs(center-targets[j][axis])<=213*.02,'눈·입 중심 '+j)
    }
   }
  }
 }
})
test('피카츄의 오른쪽 볼 바깥에 꼬리가 보이고 기계용 꼬리 끝에도 접촉점이 있다',async()=>{
 // Reference crop in the studio camera, below the ear and above the arm.
 for(const [file,panels] of [['stock/turns/29.webp',3],['stock/portraits/29.webp',1]]){
  const {data,info:{width,height}}=await sharp(file).extractChannel('alpha').raw().toBuffer({resolveWithObject:true})
  assert.equal(width,panels*height)
  const scale=height/2.2
  const right=Math.round(height/2+.53*scale)
  const rows=[.03,.09,.15,.21,.25]
  for(const y of rows){
   const i=width*Math.round((1.13-y)*scale)
   assert.ok(data[i+right]>160,file+' 꼬리 끝 '+y)
   assert.ok(data[i+height-right]<30,file+' 반대쪽 '+y)
  }
 }
 const {cutPikachu}=await import('./stock/pikachu.js')
 const pads=patternFor(29,true).filter(p=>p.kind==='tail')
 const tip=new Vector3(),v=new Vector3()
 let tails=0
 cutPikachu((name,geo)=>{
  if(name==='tail'){
   tails++
   const p=geo.attributes.position
   assert.ok(geo.index&&p.count<2000)
   for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i)
    if(v.x>tip.x)tip.copy(v)
   }
  }
  geo.dispose()
 },true)
 assert.equal(tails,1)
 assert.ok(tip.x>.58&&tip.z<-.5)
 assert.ok(Math.abs(Math.min(...pads.map(p=>p.rest.distanceTo(tip)-p.r)))<.02)
})
test('새 가나디 열 종은 고유한 번호에 대응하며 세 면이 모두 보인다',async()=>{
 const {designs}=await import('./stock/ganadi.js')
 const {ganadiKey}=await import('./lineup.js')
 assert.equal(new Set(designs.map(d=>d[0])).size,10)
 for(const [index,[key]]of designs.entries()){
  assert.equal(ganadiKey(30+index),key)
  assert.ok(!Number.isFinite(Number(key)))
  const pic=sharp('stock/turns/ganadi-'+key+'.webp')
  const {width,height}=await pic.metadata()
  assert.equal(width,3*height)
  for(let i=0;i<3;i++){
   const alpha=await pic.clone().extract({left:height*i,top:0,width:height,height}).extractChannel(3).raw().toBuffer()
   assert.ok(alpha.filter(a=>a>127).length>height*height*.12)
   assert.ok(!alpha.slice(0,height).some(a=>a>0)&&!alpha.slice(-height).some(a=>a>0))
  }
 }
})
test('한 발을 디디면 한쪽만 눌리고 몸을 들면 서서히 원래 길이로 돌아온다',()=>{
 for(const id of [16,22,24,29]){
  const t=plush(id,.29)
  t.obj.userData.patternId=id
  rigToy(t)
  const feet=t.rig.limbs.filter(row=>row[0].kind==='foot')
  assert.equal(feet.length,2)
  const [left,right]=feet.map(row=>row[0])
  const step=()=>{flex(t,.01,false);pose(t);drape(t,deckY,.01)}
  pose(t)
  t.y=deckY+left.r*t.size-left.world.y-.009
  for(let i=0;i<28;i++)step()
  const before=left.seat.length()
  assert.ok(before>.002&&before<.38*left.r,'눌림과 잔여 두께 '+id)
  assert.ok(right.seat.length()<before*.25,'반대쪽 발 '+id)
  t.y=deckY+2*t.size
  step()
  assert.ok(left.seat.length()>before*.8&&left.seat.length()<before)
  for(let i=0;i<90;i++)step()
  assert.ok(left.seat.length()<before*.01)
 }
})
test('회전한 타원 봉제면은 압력 방향에 실제로 닿는 지점이 눌린다',async()=>{
 const {indent,stepPressure}=await import('./pressure.js')
 const {Quaternion}=await import('three')
 const rig={density:1},p={rest:new Vector3(),r:.5,k:1,axes:new Vector3(.6,.3,.4),local:new Quaternion().setFromAxisAngle(new Vector3(0,0,1),Math.PI/2)}
 indent(rig,p,new Vector3(0,-1,0),1,.06)
 stepPressure(rig,.01)
 assert.ok(Math.abs(rig.surface[1]-.6)<1e-6)
 assert.ok(Math.abs(rig.surface[0])<1e-6)
})

test('미니와 초소형만 수용량을 늘리고 잘못된 번호와 초과 배치를 거른다',async()=>{
 const {cabinetLimit}=await import('./pile.js')
 for(const [size,count] of [[.93,31],[1.18,31],[.69,40],[.55,50]]){
  assert.equal(cabinetLimit(size),count)
  const rows=Array.from({length:count},(_,index)=>({id:47,index,size,x:0,y:3,z:0,roll:0,yaw:0,pitch:0}))
  assert.ok(validLayout(rows,size,48))
  assert.ok(!validLayout(rows,size,47))
  assert.ok(!validLayout([...rows,{...rows[0],index:count}],size,48))
 }
})

test('신규 18종의 도감 사진과 귀·꼬리·양쪽 팔다리 연결을 확인한다',async()=>{
 for(let id=30;id<48;id++){
  const {width,height,hasAlpha}=await sharp('stock/portraits/'+id+'.webp').metadata()
  assert.deepEqual([width,height,hasAlpha],[512,512,true])
  const t={obj:new Group(),id,size:.93,mass:1}
  t.obj.userData.patternId=id
  rigToy(t)
  const parts=t.rig.parts
  assert.deepEqual(parts.slice(0,2).map(p=>p.kind),['head','body'])
  assert.ok(parts.every(p=>p.r>0&&p.rest.toArray().every(Number.isFinite)))
  assert.ok(parts.some(p=>p.kind==='tail'&&p.rest.z<0&&p.parent===parts[1]))
  for(const side of [-1,1]){
   for(const kind of id===47?['ear']:['ear','arm','foot']){
    assert.ok(parts.some(p=>p.kind===kind&&p.rest.x*side>0&&p.parent===parts[kind==='ear'?0:1]),id+' '+kind+' '+side)
   }
  }
  if(id===47)assert.ok(parts.some(p=>p.kind==='skirt'))
 }
})

test('신규 삼면도는 받침을 제외한 원본 높이로 맞췄을 때 각 면의 폭 차이가 3% 이내다',async()=>{
 // 정면, 왼쪽, 뒤쪽 너비와 기준 높이. 소품을 포함한 사용자 삼면도의 수동 측정값.
 const refs=[[333,250,333,512],[384,327,390,515],[449,310,448,520],[398,250,398,515],
  [281,235,281,526],[307,252,307,470],[406,308,407,509],[384,390,387,557],[364,328,366,525]]
 for(const [i,ref] of refs.entries()){
  const id=i+39
  const outline=await sharp('stock/turns/ref-'+id+'.svg').metadata()
  assert.deepEqual([outline.width,outline.height],[1632,544])
  const images=[id===39?'ganadi-post':id]
  if(id<=45)images.push('base-'+id)
  for(const key of images){
   const {data,info:{width,height}}=await sharp('stock/turns/'+key+'.webp').extractChannel(3).raw().toBuffer({resolveWithObject:true})
   assert.equal(width,height*3)
   let span
   for(let j=0;j<3;j++){
    let l=height,r=0,t=height,b=0
    for(let y=0;y<height;y++)for(let x=0;x<height;x++){
     if(data[y*width+j*height+x]<125)continue
     l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
    }
    assert.ok(l>0&&t>0&&r<height-1&&b<height-1&&r>l&&b>t,key+' '+j)
    if(j===0)span=b-t
    if(key===images[0])assert.ok(Math.abs((r-l)/span*ref[3]/ref[j]-1)<=.03,key+' '+j)
   }
  }
 }
})

test('의상을 가려도 주요 봉제면과 꼬리 자수가 몸통까지 연결된다',async()=>{
 const {cutOutfit}=await import('./stock/collection.js')
 const {outfits}=await import('./lineup.js')
 const {Mesh,MeshBasicMaterial,DoubleSide,Raycaster,Vector3}=await import('three')
 const ray=new Raycaster(),material=new MeshBasicMaterial({side:DoubleSide})
 // A shared screen pixel can hide a gap. Check a triangle edge against the
 // other mesh in rest space, then follow the connected panels to the torso.
 function touches(a,b){
  if(!a.geometry.boundingBox.intersectsBox(b.geometry.boundingBox))return false
  const {index,attributes:{position}}=a.geometry
  const length=index?.count??position.count
  const point=(v,j)=>v.fromBufferAttribute(position,index?index.getX(j):j)
  const start=new Vector3(),delta=new Vector3()
  for(let i=0;i<length;i++){
   point(start,i)
   point(delta,i%3===2?i-2:i+1).sub(start)
   ray.far=delta.length()
   if(!ray.far)continue
   ray.set(start,delta.normalize())
   if(ray.intersectObject(b,false).length)return true
  }
  return false
 }
 for(const key of ['post',...outfits.map(([key])=>key)]){
  const panels=[]
  cutOutfit(key,true,(name,geometry)=>{
   geometry.computeBoundingBox()
   // Exclude facial embroidery, stripes and minor trim from the skeleton.
   const span=geometry.boundingBox.getSize(new Vector3()).length()
   const limit=({face:1,body:.8,tail:.16,ear:.31,paw:.31,foot:.31})[name]
   if(!limit||span<limit){geometry.dispose();return}
   const piece=new Mesh(geometry,material)
   piece.name=name
   panels.push(piece)
  },true)
  const torso=panels.find(p=>p.name==='body')
  assert.ok(torso&&panels.some(p=>p.name==='face'),key)
  if(key==='barleyMel'||key==='barleyMiffy'){
   // Both bakery cuts have covered backs and two exposed ears.
   for(const part of ['ear','foot','paw'])assert.ok(panels.filter(p=>p.name===part).length>=2,key)
  }else assert.ok(panels.some(p=>p.name==='tail'),key)
  const connected=new Set([torso])
  for(const source of connected){
   for(const panel of panels){
    if(!connected.has(panel)&&(touches(source,panel)||touches(panel,source)))connected.add(panel)
   }
  }
  assert.deepEqual(panels.filter(p=>!connected.has(p)).map(p=>p.name),[],key)
  for(const panel of panels)panel.geometry.dispose()
 }
 material.dispose()
})

test('기본 브이몬은 새 재고와 보충에서 빠지고 이전 배치의 미획득 자리만 벨벳으로 바뀐다',async()=>{
 const {available,retiredId,replaceRetired,expandStock,outfitKey,prizeName}=await import('./lineup.js')
 assert.equal(retiredId,8)
 assert.deepEqual([...available].sort((a,b)=>a-b),Array.from({length:50},(_,i)=>i).filter(i=>i!==8))
 const rows=[{id:8,index:3,size:.55},{id:9,index:6,size:.55},{id:48,index:14,size:.55}]
 const restored=replaceRetired(rows)
 assert.equal(outfitKey(restored[0].id),'veemon')
 assert.deepEqual(restored,[{...rows[0],id:46},rows[1],rows[2]])
 assert.equal(rows[0].id,8)
 assert.equal(prizeName('브이몬'),'브이몬')
 assert.equal(trialIds[8],19)
 assert.ok(!expandStock(restored,.55,55,()=>.25).some(t=>t.id===8))
})

test('여섯 번째 배치에서는 새로 생긴 자리만 채우고 옛 인형과 스캔·획득 공백은 보존한다',async()=>{
 const {validLayout,stockCount,oldStockCount,cabinetLimit}=await import('./pile.js')
 const {expandStock}=await import('./lineup.js')
 for(const [size,previous,total] of [[.93,25,30],[.69,40,48],[1.18,16,18],[.55,50,60]]){
  assert.equal(oldStockCount(size),previous)
  assert.equal(stockCount(size),total)
  const old=Array.from({length:previous-3},(_,index)=>({id:index?index%29:48,index:index+4,size,x:0,y:3,z:0,roll:0,yaw:0,pitch:0}))
  const snapshot=structuredClone(old)
  const filled=expandStock(old,size,total-previous,()=>.51)
  assert.deepEqual(old,snapshot)
  assert.deepEqual(filled.slice(0,old.length),snapshot)
  assert.equal(filled.length,total-3)
  assert.equal(new Set(filled.map(t=>t.index)).size,filled.length)
  const added=filled.slice(old.length)
  assert.equal(new Set(added.map(t=>t.id)).size,added.length)
  assert.ok(added.every(t=>t.id>=30&&t.id<50))
  const rows=filled.map(t=>({x:0,y:3,z:0,roll:0,pitch:0,yaw:0,...t}))
  assert.ok(validLayout(rows,size,49,6))
  assert.ok(!validLayout(rows,size,48,6))
  assert.ok(!validLayout(Array(cabinetLimit(size,6)+1).fill(rows[0]),size,49,6))
 }
})

test('높아진 배출구 옆에서 밀어도 통과하지 않고 위에서 안으로 넘어갈 때만 낙하한다',async()=>{
 const {lipY,lipTop,frontTop}=await import('./cabinet.js')
 assert.ok(lipTop>3&&frontTop>2.8&&frontTop<lipY)
 const t={...cushion(3.52,lipX-.05),z:lipZ+.5}
 rim(t,0,lipY)
 assert.ok(t.x>lipX&&!t.chute)
 t.y=lipY+.64;t.x=lipX-.05
 rim(t,0,lipY)
 assert.equal(t.y,lipY+.66)
 pressRim(t,{ny:-1,x:lipX-.32,depth:.085},.01,lipY)
 assert.ok(t.vx<0&&!t.chute)
 t.x-=.25;t.y-=.01
 rim(t,0,lipY)
 assert.equal(t.chute,true)
})

test('지속 하중은 짧은 압박보다 몸통을 더 낮추고 양옆이 막히면 그쪽으로 덜 부푼다',()=>{
 const free=plush(0,0),blocked=plush(0,0)
 for(const t of [free,blocked])Object.assign(t,{rest:t.y,burden:t.mass})
 let short=1
 for(let i=0;i<140;i++){
  compress(blocked,1,0,0,.04)
  for(const t of [free,blocked])relax(t,.01,false)
  if(i===24)short=free.fill.y
 }
 assert.ok(free.fill.y<short-.009&&free.fill.y>.81)
 assert.ok(free.fill.x>1&&blocked.fill.x<free.fill.x)
 const packed=free.fill.y
 free.burden=0
 relax(free,.01,true)
 assert.ok(free.fill.y>packed&&free.fill.y<packed+.01)
 for(let i=0;i<300;i++)relax(free,.01,true)
 assert.ok(Math.abs(free.fill.y-1)<.0001)
})

test('겉면 사이가 비어 있으면 몸통을 감싼 큰 구가 겹쳐도 서로 밀지 않는다',()=>{
 const a=plush(7,0),b=plush(26,0)
 for(const t of [a,b]){
  t.obj.userData.patternId=t.id
  rigToy(t)
  Object.assign(t,{rest:0,vx:0,vy:0,vz:0,spin:0})
 }
 b.x=1.01
 for(let j=0;j<3;j++){separate(a,b);separateCores(a,b)}
 assert.deepEqual([a.x,b.x,a.fill.px,b.fill.px],[0,1.01,0,0])
 b.x=.54
 separate(a,b);separateCores(a,b)
 assert.ok(a.x<0&&b.x>.54)
})

test('납작해진 받침은 가장자리 하중을 받지만 접촉이 끊기면 붙잡지 않는다',()=>{
 const a=plush(0,0),b=plush(0,Math.PI)
 Object.assign(a,{y:3,rest:3,vy:0})
 Object.assign(b,{x:.475*a.size,vy:0})
 const touch=()=>{b.y=a.y+stackHeight(b,a)-.015;pileLoads([a,b],null)}
 touch()
 assert.ok(!b.bearing)
 a.fill.y=.86;pose(a);touch()
 assert.equal(b.bearing,a)
 assert.equal(a.burden,b.mass)
 b.y+=.12
 pileLoads([a,b],null)
 assert.ok(!b.bearing)
 assert.equal(a.burden,0)
})

import {housingContact} from './dynamics.js'
test('집게가 기울어도 금속 본체가 인형을 관통하지 않고 배출된 인형은 건드리지 않는다',()=>{
 for(const bank of [0,.28,-.28]){
  const g={phase:'raise',x:0,y:5,z:0,sx:0,sz:0,wx:0,wz:0,turn:0,tipBank:bank}
  const c=Math.cos(bank),s=Math.sin(bank)
  const sample=()=>Object.assign(clothSample('head',.362*c+.044*s),{y:g.y+.362*s-.044*c,rest:2.55})
  const t=sample(),out=Object.assign(sample(),{chute:true}),start=out.x
  const contact=()=>housingContact(t,headPose(g,1),1)
  assert.ok(contact().excess>.05)
  guardCloth(g,1,[],[t,out],new Map(),openJaw,deckY,.01)
  assert.ok(t.x>start+.05)
  assert.ok((contact()?.excess??0)<.001)
  assert.deepEqual([t.vx,t.vy,t.vz,out.x],[0,0,0,start])
 }
})

test('집게 발 윗면은 인형을 잡지 못하고 상승할 때 얹힌 인형만 경사를 따라 미끄러진다',()=>{
 const path=Array.from({length:6},(_,i)=>{
  const [x,y,z]=fingerPoint(0,0,i)
  return [x,y+5,z]
 })
 const mid=i=>(path[0][i]+path[1][i])*.5
 for(const [phase,held] of [['lower',false],['raise',false],['carry',false],['release',false],['raise',true]]){
  const g={phase,x:0,y:5,z:0,sx:0,sz:0,wx:0,wz:0,turn:0}
  const t=Object.assign(clothSample('head',mid(0)),{y:mid(1)+.1,z:mid(2),rest:2.55,spin:0})
  const hit=armContact(t,path,1)
  assert.ok(hit.upperOnly&&hit.ny>0)
  assert.equal(gripFor(t,[hit,hit],0,0),0)
  const hold={x:t.x,y:t.y-g.y,z:t.z,bases:[],start:t.y}
  guardCloth(g,1,[0],[t],held?new Map([[t,hold]]):new Map(),openJaw,deckY,.01)
  assert.equal(t.vy,0)
  const loose=!held&&phase!=='lower'
  assert.equal(t.vx*mid(0)+t.vz*mid(2)>0,loose)
  assert.equal(Math.abs(t.spin)>0,loose)
  if(held)assert.ok(Math.abs(hold.y+g.y-t.y)<1e-8)
 }
})

test('같은 무게의 인형을 오래 얹어도 몸통은 높이의 88% 이상을 유지하고 부드럽게 복원된다',()=>{
 const t=Object.assign(plush(0,0),{y:3,rest:3,burden:1,friction:1})
 t.rig.density=1
 for(let i=0;i<160;i++)relax(t,.01,false)
 const pressed=t.fill.y
 assert.ok(pressed>.88&&pressed<.91&&t.fill.x>1&&t.fill.x<1.03)
 t.burden=0
 relax(t,.01,false)
 assert.ok(t.fill.y>pressed&&t.fill.y<pressed+.01)
 for(let i=0;i<80;i++)relax(t,.01,false)
 assert.ok(t.fill.y>.95&&t.fill.y<1)
})

test('테리어몬과 로프몬을 옆으로 들면 위쪽 귀 끝이 처지고 봉제선과 집게 접점은 남는다',()=>{
 for(const id of [7,26])for(const sign of [-1,1]){
  const t=plush(id,sign*Math.PI/2)
  t.obj.userData.patternId=id;t.y=4;t.rest=2.7
  rigToy(t)
  const upper=t.rig.ears.filter(p=>p.rest.x*sign>0).sort((a,b)=>b.rest.y-a.rest.y)
  const initial=upper.at(-1).world.y
  for(let j=0;j<100;j++){flex(t,.01,false);pose(t);drape(t,deckY,.01)}
  assert.ok(upper.every(p=>t.rig.panels.includes(p)))
  assert.ok(upper[0].delta.length()<.04)
  assert.ok(initial-upper.at(-1).world.y>.29)
  for(const {root,tip,span} of t.rig.links){
   const ratio=root.world.distanceTo(tip.world)/(t.size*span)
   assert.ok(ratio>.8&&ratio<1.23)
  }
  const frame=capturePose(t),tip=upper.at(-1),before=tip.world.clone()
  t.obj.rotation.z=0
  for(let i=0;i<160;i++){flex(t,.01,false);pose(t);drape(t,deckY,.01)}
  assert.ok(tip.delta.length()<.11)
  applyPose(frame)
  assert.ok(before.distanceTo(tip.world)<1e-6)
 }
})

import * as ring from './ring-drive.js'

function ringTrial(lead,slot=0){
 const table=ring.turntable(Array.from({length:11},(_,i)=>i))
 table.angle=(ring.slots-slot)*ring.pitch-lead*ring.omega
 return table
}

test('고리 기계는 고정 밀대와 만날 때부터 봉 끝까지 걸린 고리만 놓는다',()=>{
 for(const lead of [-.24,.01,.16,.34]){
  const table=ringTrial(lead)
  assert.ok(ring.fire(table))
  assert.equal(ring.fire(table),false)
  const angle=table.angle
  let max=0,result
  for(let i=1;i<=1100;i++){
   const event=ring.advance(table,.001)
   if(event){
    assert.ok(!result)
    result=event
   }
   if(result)continue
   const p=ring.ringPose(table,0),radius=Math.hypot(p.x,p.z)
   max=Math.max(max,radius)
   if(p.y===ring.railHeight&&radius>ring.seat+.00001&&table.shot.time<.18&&table.shot.clears){
    assert.ok(Math.abs(p.x)<=ring.padHalf)
    assert.ok(Math.abs(radius-ring.wire-ring.start-ring.pushDistance(table.shot.time))<1e-7)
   }
   if(lead!==.16)assert.equal(p.y,ring.railHeight)
   if(p.y<ring.chuteFloor){
    assert.ok(Math.abs(p.x)<ring.chuteHalf-.74)
    assert.ok(p.z>2&&p.z<3.12)
   }
  }
  assert.equal(result.outcome,lead===.16?'win':lead===.34?'early':lead===.01?'graze':'late')
  assert.equal(table.empty.size,lead===.16?1:0)
  if(lead===.01)assert.ok(max>ring.seat&&max<ring.pinEnd+ring.wire)
  assert.ok(Math.abs(table.angle-(angle+1.1*ring.omega)%(2*Math.PI))<1e-10)
 }
})

test('고리 기계는 9개 자리 모두 배출구를 통과한 뒤 한 번만 지급하고 뒤에서 보충한다',()=>{
 for(let i=0;i<ring.slots;i++){
  const t=ringTrial(.16,i)
  ring.fire(t)
  assert.equal(ring.advance(t,.16),undefined)
  assert.equal(ring.ringPose(t,i).y,ring.railHeight)
  assert.equal(ring.advance(t,.60),undefined)
  assert.ok(ring.ringPose(t,i).y>ring.chuteFloor)
  assert.equal(ring.advance(t,.10),undefined)
  assert.ok(ring.ringPose(t,i).y<ring.chuteFloor)
  assert.deepEqual(ring.advance(t,.1),{outcome:'win',id:i})
  assert.equal(ring.advance(t,.5),undefined)
  assert.ok(t.empty.has(i))
  for(let j=0;j<50;j++)ring.advance(t,.1)
  assert.ok(!t.empty.size)
  assert.equal(t.ids[i],9)
  assert.equal(new Set([...t.ids,...t.queue]).size,11)
 }
})

test('고리 기계에서는 빈 봉과 연속 실패에 보상이 없고 화면 주사율이 판정을 바꾸지 않는다',()=>{
 const t=ringTrial(.16)
 t.empty.add(0);ring.fire(t)
 assert.equal(ring.advance(t,1).outcome,'empty')
 const counts={}
 for(let j=-670;j<670;j+=2){
  const results=[10,30,60,120].map(hz=>{
   const t=ringTrial(j/1000)
   ring.fire(t)
   for(let f=0;f<=hz;f++){
    const event=ring.advance(t,1/hz)
    if(event)return event.outcome
   }
  })
  assert.equal(new Set(results).size,1)
  counts[results[0]]=(counts[results[0]]||0)+1
 }
 assert.ok(counts.early&&counts.late&&counts.graze&&counts.win)
})

test('회전 고리의 초록 칸은 밀대를 벗어나지 않는 고리 윗부분의 범위와 일치한다',()=>{
 for(let slot=0;slot<ring.slots;slot++){
  for(const side of [-1,1])for(const delta of [-.00001,.00001]){
   const error=side*(ring.tolerance+delta)
   const t=ringTrial(ring.lead-error,slot)
   const mark=ring.timingMark(t)
   assert.equal(mark.index,slot)
   assert.ok(Math.abs(mark.error-error)<1e-12)
   ring.fire(t)
   assert.equal(t.shot.error,mark.error)
   const crown=(time,r)=>Math.abs(r*Math.sin((time-ring.lead+error)*ring.omega))+ring.wire
   const fits=Math.max(crown(ring.touch,ring.seat),crown(ring.release,ring.pinEnd+ring.wire))<=ring.padHalf
   assert.equal(fits,delta<0)
   assert.equal(t.shot.clears,fits)
   assert.equal(t.shot.outcome,fits?'win':'graze')
  }
 }
})

test('확대 중에는 밀대와 회전판이 함께 느려지고 고리가 내려오기 전에 점수를 주지 않는다',()=>{
 for(const hz of [10,30,60,120]){
  for(const error of [-.28,-.09,0,.09,.3]){
   const t=ringTrial(ring.lead-error,5),angle=t.angle
   ring.fire(t)
   const {decision,outcome}=t.shot
   let count=0,seen=0
   for(let frame=1;frame<=2*hz;frame++){
    const event=ring.playStep(t,1/hz)
    if(event){
     assert.equal(event.outcome,outcome)
     if(event.outcome==='win')assert.ok(frame/hz>1.4)
     count++
    }
    if(!t.shot)continue
    assert.ok(Math.abs(t.angle-angle-ring.omega*t.shot.time)<1e-10)
    if(t.shot.time>=ring.touch&&t.shot.time<ring.release)seen++
    if(t.shot.time<decision)assert.equal(ring.ringPose(t,5).y,ring.railHeight)
    assert.equal(ring.fire(t),false)
   }
   assert.ok(seen>=hz*.48)
   assert.equal(count,1)
   assert.equal(t.empty.has(5),error===0)
   assert.equal(outcome,error===0?'win':Math.abs(error)<.1?'graze':error<0?'early':'late')
  }
 }
})

test('선택된 빈 봉은 다음 경품과 바뀌지 않고 성공 구간 중앙에 눌러도 실패한다',()=>{
 const t=ringTrial(ring.lead,2)
 t.empty.add(2)
 const view=ring.timingMark(t)
 assert.ok(view.empty&&Math.abs(view.error)<1e-10)
 const before=t.ids.slice()
 ring.fire(t)
 assert.equal(t.shot.outcome,'empty')
 const result=ring.playStep(t,1.5)
 assert.deepEqual(result,{id:2,outcome:'empty'})
 assert.deepEqual(t.ids,before)
})

import * as slotDrive from './slot-drive.js'

function slotTrial(error,index=0){
 const {turntable,slots,pitch,omega,lead}=slotDrive
 const table=turntable([...Array(11).keys()])
 table.angle=(slots-index)*pitch+(error-lead)*omega
 return table
}

test('얇은 클립과 팁의 실제 너비로 손잡이에 온전히 닿는 양쪽 경계를 정한다',()=>{
 const {slots,timingMark,tolerance,fire,axis,omega,foot,bevel,halfWidth}=slotDrive
 assert.ok(tolerance>.020&&tolerance<.021)
 assert.equal(halfWidth,.106)
 assert.equal(foot,.056)
 for(let i=0;i<slots;i++)for(const side of [-1,1])for(const delta of [-.00001,.00001]){
  const error=side*(tolerance+delta)
  const t=slotTrial(error,i)
  const mark=timingMark(t)
  assert.equal(mark.index,i)
  assert.ok(Math.abs(mark.error-error)<1e-12)
  assert.ok(fire(t))
  const fits=Math.abs(axis*Math.sin(error*omega))+foot<=halfWidth-bevel
  assert.equal(fits,delta<0)
  assert.equal(t.shot.clears,fits)
  assert.equal(t.shot.outcome,fits?'win':'graze')
 }
})

test('뒤 손잡이가 내려갈 때만 앞이 벌어지며 금속 축 위치는 고정된다',()=>{
 const {fire,advance,probePose,axis,halfWidth,foot,bevel,pitch,touch,omega,clipTop,railHeight,fullAngle,clipAngle,clipSpread,pivotZ,pivotY,cordClearance}=slotDrive
 for(let ms=-670;ms<670;ms+=3){
  const t=slotTrial(ms/1000,6)
  fire(t)
  advance(t,touch)
  const stopped=t.angle
  const x=Math.abs(axis*Math.sin(stopped+6*pitch))
  assert.ok(Math.abs(x-Math.abs(axis*Math.sin(omega*ms/1000)))<1e-10)
  const contact=x<halfWidth+foot
  assert.equal(t.shot.seated,x+foot<=halfWidth-bevel)
  let previous=0
  for(let step=0;step<80;step++){
   advance(t,.002)
   assert.equal(t.angle,stopped)
   const p=probePose(t),a=clipAngle(t,6)
   if(step<46)assert.ok(a>=previous)
   previous=a
   assert.ok(a<=fullAngle)
   assert.equal(clipAngle(t,5),0)
   assert.equal(clipAngle(t,7),0)
   assert.equal(t.shot.contact,contact)
   if(contact){
    assert.ok(p.compression>0)
    if(t.shot.seated){
     assert.ok(p.depth>0&&a>0)
     const bearing=axis*Math.cos(omega*ms/1000)+foot
     const surface=railHeight+pivotY+(clipTop-pivotY)/Math.cos(a)+(bearing-pivotZ)*Math.tan(a)
     assert.ok(Math.abs(p.y-surface)<1e-10)
    }else{
     assert.equal(a,0)
     assert.equal(clipSpread(t,6),0)
     const slide=Math.hypot(p.offsetX,p.offsetZ)
     const surface=slotDrive.rearDepth(0,t.shot.error,slide)
     assert.ok(p.depth>=0&&p.depth<=surface+1e-10)
     assert.ok(slide<=halfWidth+foot-x+1e-10)
     assert.equal(Math.sign(p.offsetX),-Math.sign(ms))
    }
   }else{
    assert.equal(a,0)
    assert.equal(p.compression,0)
   }
   if(step===46)assert.equal(clipSpread(t,6)>=cordClearance,t.shot.seated)
  }
  advance(t,.16)
  assert.ok(t.angle!==stopped)
  assert.deepEqual(probePose(t),probePose(slotTrial(0)))
 }
})

test('팁은 중앙에서 곧게 눌리고 클립 사이에선 하중을 받지 않으며 가장자리에서는 옆으로 밀린다',()=>{
 const {fire,advance,probePose,tipSection,radiusAt,length,prizePose,clipAngle,fullAngle,touch,hangerY}=slotDrive
 for(const [error,outcome] of [[-.36,'early'],[-.098,'graze'],[.098,'graze'],[.36,'late'],[0,'win']]){
  const t=slotTrial(error)
  fire(t)
  assert.equal(t.shot.outcome,outcome)
  advance(t,touch+.095)
  const peak=probePose(t)
  assert.ok(peak.compression<=length*.07)
  if(outcome==='graze'){
   assert.ok(peak.offsetX*Math.sign(error)<-.09)
   assert.ok(Math.abs(peak.offsetZ)<.005)
   assert.equal(tipSection(peak,0).x,peak.offsetX)
   assert.equal(tipSection(peak,length/2).x,peak.offsetX/2)
   assert.ok(Math.abs(tipSection(peak,length).x)===0)
   assert.ok(Math.abs(tipSection(peak,length).z)===0)
  }else assert.equal(Math.hypot(peak.offsetX,peak.offsetZ),0)
  assert.equal(tipSection(peak,0).radius,radiusAt(0))
  assert.equal(tipSection(peak,length).height,length-peak.compression)
  if(outcome==='graze'||outcome==='win'){
   assert.ok(peak.compression>0)
   assert.ok(tipSection(peak,.18).radius>radiusAt(.18))
   assert.equal(clipAngle(t,0)===fullAngle,outcome==='win')
  }else assert.equal(clipAngle(t,0),0)
  if(outcome!=='win')assert.equal(prizePose(t,0).y,hangerY)
  advance(t,.25)
  assert.deepEqual(probePose(t),probePose(slotTrial(0)))
  assert.deepEqual(advance(t,.5),{outcome,id:0})
  assert.equal(t.empty.size,outcome==='win'?1:0)
 }
})

test('눌린 실리콘의 단면 순서와 부피가 유지되고 금속 축은 수직으로만 움직인다',()=>{
 const {fire,advance,probePose,tipSection,length,radiusAt}=slotDrive
 for(const error of [-.4,-.038,0,.038,.1,.18]){
  const t=slotTrial(error)
  fire(t)
  advance(t,t.shot.decision+.046)
  const p=probePose(t)
  let prev=tipSection(p,0),volume=0,rest=0
  for(let i=1;i<=500;i++){
   const h=i*length/500,section=tipSection(p,h)
   assert.ok(section.height>prev.height)
   volume+=(section.radius**2+prev.radius**2)*(section.height-prev.height)
   rest+=(radiusAt(h)**2+radiusAt(h-length/500)**2)*length/500
   prev=section
  }
  assert.ok(Math.abs(volume/rest-1)<.001)
  assert.equal(prev.radius,radiusAt(length))
 }
})

test('앞쪽 고무가 끈 두께만큼 벌어진 순간에만 끈이 빠지고 배출구를 지난 경품 하나만 지급한다',()=>{
 const {fire,advance,unlock,prizePose,clipSpread,cordClearance,hangerY,chuteFloor,slots}=slotDrive
 for(let i=0;i<slots;i++){
  const t=slotTrial(0,i)
  fire(t)
  advance(t,unlock-.001)
  assert.ok(clipSpread(t,i)<cordClearance)
  assert.equal(prizePose(t,i).y,hangerY)
  advance(t,.002)
  assert.ok(clipSpread(t,i)>cordClearance)
  assert.ok(prizePose(t,i).y<hangerY)
  const {x,z}=prizePose(t,i)
  assert.equal(advance(t,.65),undefined)
  assert.ok(prizePose(t,i).y<chuteFloor)
  assert.deepEqual([prizePose(t,i).x,prizePose(t,i).z],[x,z])
  assert.equal(clipSpread(t,(i+1)%slots),0)
  assert.equal(prizePose(t,(i+1)%slots).y,hangerY)
  assert.deepEqual(advance(t,.06),{outcome:'win',id:i})
  assert.ok(t.empty.has(i))
  for(let k=0;k<100;k++)assert.equal(advance(t,.1),undefined)
  assert.equal(t.ids[i],9)
  assert.equal(new Set([...t.ids,...t.queue]).size,11)
 }
})

test('회전 클립의 빈자리와 중복 입력은 지급되지 않고 확대 중 주사율이 판정을 바꾸지 않는다',()=>{
 for(const hz of [10,30,60,120])for(const error of [-.35,-.33,-.274,-.273,-.04,-.024,-.023,-.021,-.020,0,.020,.021,.023,.024,.035,.036,.21,.273,.274,.42]){
  for(const empty of [true,false]){
   const t=slotTrial(error,4)
   if(empty)t.empty.add(4)
   slotDrive.fire(t)
   const events=[]
   for(let f=0;f<hz*2;f++){
    if(t.shot)assert.equal(slotDrive.fire(t),false)
    const result=slotDrive.playStep(t,1/hz)
    if(result)events.push(result)
   }
   const expected=Math.abs(error)<=.020?(empty?'empty':'win'):Math.abs(error)<.274?'graze':error<0?'early':'late'
   assert.deepEqual(events,[{outcome:expected,id:4}])
   assert.equal(t.empty.has(4),empty||expected==='win')
  }
 }
})

test('눌림을 풀면 집게가 원래 각도로 돌아오고 옆 클립은 닫힌 채로 남는다',()=>{
 const {fire,advance,touch,clipSpread,prizePose,hangerY}=slotDrive
 for(const offset of [0,-.3,.098]){
  const t=slotTrial(offset,3)
  fire(t)
  advance(t,touch+.004)
  assert.equal(clipSpread(t,3),0)
  assert.equal(prizePose(t,3).y,hangerY)
  advance(t,.095)
  assert.equal(clipSpread(t,3)>.12,offset===0)
  assert.equal(clipSpread(t,4),0)
  assert.equal(prizePose(t,3).y<hangerY,offset===0)
  advance(t,.15)
  assert.equal(clipSpread(t,3),0)
 }
})

test('16개 클립 중 빈 5곳은 눌러도 보상이 없고 뒤에서 인형을 보충하지 않는다',()=>{
 const {clipTable,lead,omega,timingMark,fire,advance,clipSpread,prizePose,hangerY}=slotDrive
 for(const n of [11,48])for(let i=0;i<16;i++){
  const ids=Array.from({length:n},(_,j)=>j)
  const t=clipTable(ids)
  assert.equal(t.slots,16)
  const vacant=t.ids.map(id=>id===null)
  assert.equal(vacant.filter(Boolean).length,5)
  assert.deepEqual([...t.ids.filter(id=>id!=null),...t.queue],ids)
  const id=t.ids[i]
  t.angle=(16-i)*t.pitch-omega*lead
  assert.equal(timingMark(t).index,i)
  assert.equal(timingMark(t).empty,vacant[i])
  fire(t)
  advance(t,slotDrive.touch+.153)
  assert.ok(clipSpread(t,i)>0)
  assert.equal(clipSpread(t,(i+1)%16),0)
  assert.equal(prizePose(t,i).y<hangerY,!vacant[i])
  assert.deepEqual(advance(t,.62),{outcome:vacant[i]?'empty':'win',id})
  assert.equal(t.empty.has(i),!vacant[i])
  for(let k=0;k<120;k++)assert.equal(advance(t,.1),undefined)
  assert.deepEqual(t.ids.map(id=>id===null),vacant)
  assert.equal(t.ids[i],vacant[i]||n===11?id:11)
  assert.equal(clipSpread(t,i),0)
  assert.deepEqual([...t.ids.filter(id=>id!=null),...t.queue].sort((a,b)=>a-b),ids)
 }
})

test('누른 뒤 하강하는 동안 같은 속도로 돌고 접촉 위치에서 팁이 들릴 때까지 멈춘다',()=>{
 const {clipTable,timingMark,clipPitch,clipPeriod,advance,fire,playStep,tolerance,lead,touch,omega}=slotDrive
 assert.equal(lead,touch)
 assert.equal(touch,.46)
 for(const hz of [10,30,60,120]){
  for(const drift of [-.024,-.023,-.021,-.020,0,.020,.021,.023,.024]){
   const t=clipTable([...Array(11).keys()])
   t.angle=0
   advance(t,clipPeriod-lead+drift)
   const visible=t.angle
   assert.ok(Math.abs(visible-clipPitch*(1+(drift-lead)/clipPeriod))<1e-12)
   const frame=timingMark(t)
   assert.ok(Math.abs(frame.error-drift)<1e-12)
   fire(t)
   assert.equal(t.shot.index,frame.index)
   assert.equal(t.shot.seated,Math.abs(frame.error)<=tolerance)
   for(let f=0;f<hz*.8;f++){
    playStep(t,1/hz)
    const travel=omega*Math.min((f+1)/hz,touch)
    assert.ok(Math.abs(t.angle-visible-travel)<1e-12)
    assert.equal(t.shot.index,frame.index)
   }
  }
 }
})

test('성공·빈 클립·미끄러짐·빗나감 다시보기는 실제 시도와 같은 장면을 남기고 원판과 재고를 건드리지 않는다',()=>{
 const {clipTable,clipReplay,fire,playStep,lead,omega,probePose,prizePose,chuteFloor}=slotDrive
 for(const [index,error,outcome] of [[0,0,'win'],[2,0,'empty'],[1,-.05,'graze'],[4,.37,'late']]){
  const t=clipTable([...Array(15).keys()])
  t.angle=-index*t.pitch+(error-lead)*omega
  t.empty.add((index+8)%16)
  assert.deepEqual(clipReplay(t,0),[])
  fire(t)
  const before=structuredClone(t),take=clipReplay(t,.6)
  assert.deepEqual(t,before)
  assert.equal(take[0].zoom,.6)
  assert.ok(take.every(frame=>frame.zoom===.6))
  assert.ok(take.length>75&&take.length<100)
  let result
  for(const frame of take){
   assert.deepEqual(probePose(frame),probePose(t))
   assert.deepEqual(prizePose(frame,index),prizePose(t,index))
   assert.deepEqual(frame.ids,t.ids)
   assert.deepEqual(frame.empty,t.empty)
   assert.equal(frame.shot.outcome,outcome)
   result=playStep(t,.02)
  }
  assert.equal(result.outcome,outcome)
  assert.equal(prizePose(take.at(-1),index).y<chuteFloor,outcome==='win')
  assert.deepEqual(take[0].ids,before.ids)
  assert.deepEqual(take[0].empty,before.empty)
  assert.deepEqual(take[0].shot,before.shot)
 }
})

test('16개 클립의 윗판 모서리와 팁 반지름으로 양쪽 경계를 판정한다',()=>{
 const {clipTable,clipPeriod,omega,lead,tolerance,fire}=slotDrive
 assert.ok(Math.abs(clipPeriod-1.12)<1e-10)
 for(let i=0;i<16;i++)for(const side of [-1,1])for(const delta of [-.00001,.00001]){
  const t=clipTable(Array.from({length:11},(_,j)=>j))
  t.angle=(16-i)*t.pitch+omega*(side*(tolerance+delta)-lead)
  fire(t)
  assert.equal(t.shot.index,i)
  assert.equal(t.shot.seated,delta<0)
  assert.equal(t.shot.clears,delta<0&&t.ids[i]!=null)
 }
})

import {clothStops} from './soft-body.js'
test('맞닿은 두 인형의 천은 한 경계에서 만나고 반대쪽과 이웃 천은 그대로 남는다',()=>{
 for(const kind of ['head','body','arm','foot','tail','earTip']){
  const make=(x,sign)=>{
   const t=clothSample(kind,x)
   t.y=4
   t.fill.x=.9
   t.rig.density=sign===1?.78:1.18
   const geo=new BufferGeometry()
   geo.setAttribute('position',new Float32BufferAttribute([.16*sign,0,0,-.16*sign,0,0,0,.16,0],3))
   t.obj=new Mesh(geo)
   pose(t)
   return t
  }
  const a=make(0,1),b=make(.24,-1)
  const surface=t=>t.x+t.fill.x*t.obj.geometry.attributes.position.getX(0)
  assert.ok(surface(a)>surface(b))
  clothStops([a,b])
  for(const t of [a,b]){
   deform(t)
   const attr=t.obj.geometry.attributes.position
   assert.ok(Math.abs(attr.getX(1))>.159)
   assert.equal(attr.getX(2),0)
   assert.ok(attr.getY(2)>.159)
  }
  assert.ok(surface(a)<=surface(b)+1e-6)
  assert.ok(surface(b)-surface(a)<.006)
  assert.ok(surface(a)<.12)
  const packed=[a,b].map(t=>capturePose(t))
  const before=surface(a)
  b.x=1
  clothStops([a,b]);deform(a);deform(b)
  assert.ok(surface(a)>.143)
  packed.forEach(applyPose)
  clothStops([a,b]);deform(a);deform(b)
  assert.equal(surface(a),before)
  assert.ok(surface(a)<=surface(b)+1e-6)
  unbind(a);unbind(b)
 }
})

test('팔이 눌릴 때 양쪽 몸의 솜에도 힘이 전달되며 기존 저장 범위를 지킨다',()=>{
 const a=clothSample('arm',0),b=clothSample('body',.18)
 brushNeighbours(a,b)
 assert.ok(a.fill.px>0&&b.fill.px>0)
 for(const t of [a,b]){
  t.friction=1
  for(let i=0;i<100;i++){
   compress(t,1,0,0,1)
   relax(t,.01,true)
  }
  assert.ok(t.fill.x>=.81&&t.fill.x<.83)
  assert.ok(t.fill.y>1&&t.fill.y<=1.11)
 }
})

import {openingContacts,retainsPrize} from './dynamics.js'
test('배출 때 집게를 벌리면 지지력에 따라 놓고 이미 떨어진 접점을 되살리지 않는다',()=>{
 const t={x:0,z:0,y:0,roll:0,size:.93,mass:1}
 const head={x:0,y:1.12,z:0},held=new Set([t])
 const hits=[0,1,2].map(i=>({...contact(i,.13,head,1,[t]),squeezeN:1.6,limitN:2}))
 const partly=openingContacts(held,hits,[0,0,0],head,1)
 assert.ok(retainsPrize(t,partly,head,1))
 t.burden=1
 assert.ok(!retainsPrize(t,partly,head,1))
 t.burden=0
 const open=openingContacts(held,partly,[-.2,-.2,-.2],head,1)
 assert.ok(!retainsPrize(t,open,head,1))
 assert.deepEqual(openingContacts(held,open,[.13,.13,.13],head,1),[null,null,null])
 assert.deepEqual(openingContacts(new Set(),hits,[.13,.13,.13],head,1),[null,null,null])
})

test('바닥에 닿은 인형은 착지 충격을 흡수하고 공중의 두 인형은 운동량을 보존한다',()=>{
 for(const rest of [3,2]){
  const base={mass:1,size:1,x:0,z:0,y:3,rest,vx:0,vy:0,vz:0,spin:0}
  const top={...base,x:.09,y:4.22,previousY:4.32,vy:-10,vx:1.9,falling:true}
  assert.ok(cushionLanding(top,base))
  assert.equal(top.vx,base.vx)
  assert.equal(base.vx,rest===3?0:.95)
  assert.equal(top.vy,0)
 }
})

test('회전 클립의 성공과 빈자리 표시는 끈이 통과하는 순간부터 켜진다',()=>{
 const wheel=slotDrive.clipTable(Array.from({length:11},(_,i)=>i))
 for(const i of [0,2]){
  wheel.angle=-i*wheel.pitch-slotDrive.lead*slotDrive.omega
  assert.ok(slotDrive.fire(wheel))
  assert.equal(wheel.shot.decision,slotDrive.unlock)
  assert.equal(wheel.shot.clears,i===0)
  slotDrive.advance(wheel,wheel.shot.decision)
  assert.ok(slotDrive.clipSpread(wheel,i)>=slotDrive.cordClearance-1e-9)
  slotDrive.advance(wheel,2)
 }
})

test('원판은 늦은 프레임을 나눠 따라가고 정지 명령 뒤에 밀리지 않는다',()=>{
 for(const hz of [10,30,60,90,120]){
  const dt=1/hz,clock=slotDrive.rotationClock()
  for(let i=0;i<24;i++)assert.equal(clock.step(dt),dt)
  assert.equal(clock.step(0),0)
  const delayed=clock.step(dt*3)
  assert.ok(delayed<dt*3)
  let total=delayed
  for(let i=0;i<20;i++)total+=clock.step(dt)
  assert.ok(Math.abs(total-23*dt)<1e-10)
  clock.step(dt*3)
  clock.reset()
  assert.equal(clock.step(dt),dt)
 }
})

import {applyGrain} from './cloth-grain.js'
test('같은 원단을 공유해도 흰 천과 자수의 색, 요철은 다른 인형에 섞이지 않는다',()=>{
 const w=512,h=256
 function sample(white){
  const rgba=new Uint8ClampedArray(w*h*4).fill(255)
  for(let i=0;i<rgba.length;i+=4){
   const shade=i%8?24:208
   rgba[i]=rgba[i+1]=rgba[i+2]=shade
  }
  return {rgba,relief:applyGrain(rgba,w,h,white)}
 }
 const a=sample(false),b=sample(true)
 assert.notDeepEqual(a.rgba,b.rgba)
 assert.deepEqual(a.relief,b.relief)
 assert.notEqual(a.relief,b.relief)
 a.relief.fill(0)
 assert.deepEqual(sample(true),b)
 for(let i=4;i<b.rgba.length;i+=8)assert.equal(a.rgba[i],b.rgba[i])
})

import {advanceAimClock,roundHistory,roundLens,lensStep,lensEase,gifFrame} from './round.js'

test('두 기계는 같은 결과판을 쓰고 실패·빈 클립·동시 획득과 다음 기록을 따로 센다',()=>{
 const history=roundHistory(attemptRuns(2))
 assert.equal(history.begin(0),1)
 assert.equal(history.begin(0),1)
 assert.equal(history.finish().message,'1회차 · 인형을 잡지 못했어요')
 assert.equal(history.begin(1),1)
 assert.equal(history.finish('인형이 없어요',true).status,'empty')
 for(const machine of [0,1]){
  assert.equal(history.begin(machine),2)
  history.prize({name:'인형',reward:15})
  const result=history.finish()
  assert.equal(result.message,'2회 만에 뽑았어요!\n인형  +15 P')
  assert.equal(replayInfo(result.tries,result.won).caption,'2회 만에 뽑았어요!')
  assert.equal(history.finish(),undefined)
  history.prize({name:'중복',reward:15})
  assert.deepEqual(history.stats(machine),{plays:2,wins:1})
 }
 assert.equal(history.begin(0),1)
 history.prize({name:'첫째',reward:15})
 history.prize({name:'둘째',reward:20})
 assert.equal(history.finish().message,'1회 만에 뽑았어요!\n2개 동시 획득  +35 P')
 assert.deepEqual(history.stats(0),{plays:3,wins:3})
 assert.deepEqual(history.stats(1),{plays:2,wins:1})
})

test('두 기계는 결과와 다음 코인에서 누른 배율을 유지하고 직접 바꿀 때만 풀린다',()=>{
 const lens=roundLens()
 assert.equal(lens.held,false)
 assert.equal(lens.coin(),true)
 for(const view of [1,0,.19,.72]){
  lens.hold(view)
  for(let n=0;n<3;n++){
   assert.equal(lens.coin(),view>=.5)
   assert.equal(lens.held,true)
  }
  lens.release()
  assert.equal(lens.held,false)
  assert.equal(lens.coin(),true)
 }
})

test('정면 확대는 같은 시간에 같은 배율에 도착하고 움직임 줄이기를 따른다',()=>{
 for(const hz of [30,60,90,120]){
  let u=0
  for(let i=1;i<=hz;i++){
   const next=lensStep(u,true,1/hz)
   assert.ok(lensEase(next)>=lensEase(u))
   assert.ok(Math.abs(next-Math.min(1,i/(hz*.56)))<1e-10)
   u=next
  }
  assert.equal(u,1)
  for(let i=0;i<hz;i++)u=lensStep(u,false,1/hz)
  assert.equal(u,0)
 }
 assert.equal(lensStep(.25,true,.01,true),1)
 assert.equal(lensStep(.62,false,.01,true),0)
})

test('같은 GIF 저장 방식으로 짧은 판과 긴 판의 첫 장면·마지막 장면·재생 시간을 보존한다',()=>{
 for(const count of [1,2,3,9,80,91,360,490,599,600]){
  let index=0,total=0,n=0
  while(true){
   const {next,last,delay}=gifFrame(index,count)
   n++
   if(last){
    assert.equal(index,count-1)
    assert.equal(delay,600)
    break
   }
   assert.ok(next>index&&next<count)
   if(count<=360)assert.ok(delay<=60)
   total+=delay
   index=next
  }
  assert.equal(total,(count-1)*20)
  assert.ok(n<=121)
 }
})

test('방향 입력 전에는 40초를 보존하고 첫 이동부터 손을 떼도 시간이 흐른다',()=>{
 const clock={time:40,clockRunning:false}
 assert.equal(advanceAimClock(clock,0,0,60),false)
 assert.equal(clock.time,40)
 assert.equal(advanceAimClock(clock,0,-.2,.25),true)
 assert.equal(clock.time,39.75)
 advanceAimClock(clock,0,0,1)
 assert.equal(clock.time,38.75)
 advanceAimClock(clock,0,0,40)
 assert.equal(clock.time,0)
 const next={time:40,clockRunning:false}
 assert.equal(advanceAimClock(next,1,0,1),true)
 assert.equal(next.time,39)
})

import {frameBudget,queueRange,panelGrid,prepareDetail,setDetail,beginPatch,endPatch} from './render-budget.js'
import {SphereGeometry} from 'three'
test('움직이지 않는 인형도 이웃 귀 끝이나 받침이 바뀌면 접촉면을 다시 계산한다',()=>{
 const a=clothSample('head',0),b=clothSample('earTip',.24),c=clothSample('foot',3)
 const pile=[a,b,c]
 clothStops(pile)
 const first=a.rig.stops.slice()
 assert.ok(first.length)
 c.x+=.1;clothStops(pile)
 assert.equal(a.rig.clothCache.dirty,false)
 assert.deepEqual(a.rig.stops,first)
 b.rig.parts[0].delta.x=.03;pose(b);clothStops(pile)
 assert.ok(a.rig.clothCache.dirty)
 assert.notDeepEqual(a.rig.stops,first)
 clothStops([a,c])
 assert.deepEqual(a.rig.stops,[])
 const replacement=clothSample('tail',.24)
 clothStops([a,replacement,c])
 assert.deepEqual(a.rig.stops,first)
})
test('멀리 보이는 재단면을 줄여도 원본과 옆 인형은 유지하고 집게 근처에서 바로 복원한다',()=>{
 const geo=new SphereGeometry(1,42,30)
 geo.userData.grids=[panelGrid(geo)]
 const original=geo.index.array.slice()
 const make=()=>{
  const mesh=new Mesh(new BufferGeometry().copy(geo))
  const detail=prepareDetail(mesh.geometry,geo)
  return {rig:{skins:[{mesh,detail}]}}
 }
 const a=make(),b=make(),skin=a.rig.skins[0]
 setDetail(a,65,false)
 const {start,count}=skin.mesh.geometry.drawRange
 assert.equal(start,original.length)
 assert.ok(count>0&&count<start)
 for(const index of skin.mesh.geometry.index.array.subarray(start))assert.ok(index<geo.attributes.position.count)
 assert.equal(b.rig.skins[0].mesh.geometry.drawRange.start,0)
 setDetail(a,85,false)
 assert.equal(skin.mesh.geometry.drawRange.start,start)
 setDetail(a,65,true)
 assert.deepEqual(skin.mesh.geometry.drawRange,{start:0,count:original.length})
 assert.deepEqual(geo.index.array,original)
 assert.deepEqual(skin.mesh.geometry.index.array.slice(0,original.length),original)
 assert.equal(panelGrid(new SphereGeometry(1,8,6)),null)
})
test('화면 밖에서 기다리는 옷감은 누적한 변경 범위만 전송하고 같은 값은 재전송하지 않는다',()=>{
 const attr=new Float32BufferAttribute(new Float32Array(27),3)
 const skin={mesh:new Mesh(new BufferGeometry().setAttribute('position',attr))}
 beginPatch(skin,false);endPatch(skin)
 assert.equal(attr.version,0)
 beginPatch(skin,false);attr.setY(3,.25);endPatch(skin)
 assert.deepEqual(attr.updateRanges,[{start:10,count:1}])
 beginPatch(skin,false);attr.setX(1,1);endPatch(skin)
 assert.deepEqual(attr.updateRanges,[{start:3,count:8}])
 queueRange(attr,18,24)
 assert.deepEqual(attr.updateRanges,[{start:3,count:21}])
 const version=attr.version
 beginPatch(skin,false);attr.setX(1,0);attr.setX(1,1);endPatch(skin)
 assert.equal(attr.version,version)
 attr.clearUpdateRanges()
 beginPatch(skin,false);attr.setY(3,0);endPatch(skin)
 assert.deepEqual(attr.updateRanges,[{start:10,count:1}])
})
test('잠깐 느려진 화면은 해상도를 유지하고 지속적인 부하만 단계별로 조절한다',()=>{
 for(const ring of [false,true]){
  const budget=frameBudget()
  let q=1
  for(const dt of [.032,.032,.12,0,.1,.1,1,.1,.1])q=budget(q,dt,ring)
  assert.equal(q,1)
  q=budget(q,.1,ring)
  assert.equal(q,ring?.64:.5)
  for(let i=0;i<550;i++)q=budget(q,1/60,ring)
  assert.equal(q,1)
  for(let i=0;i<60;i++)q=budget(q,1/30,ring)
  assert.equal(q,ring?.76:.64)
  for(let i=0;i<30;i++)q=budget(q,1/60,ring)
  assert.equal(q,ring?.76:.64)
 }
})

import {separateHeld} from './pile.js'
import {takeUpCable} from './dynamics.js'

test('같이 걸린 두 인형은 서로 밀착해도 집게 위로 밀려 올라가지 않고 걸린 위치도 따라간다',()=>{
 const a=Object.assign(plush(0,0),cushion(4.3,-.22))
 const b=Object.assign(plush(0,0),cushion(4.15,.22))
 const ha={x:a.x,z:0,slip:0},hb={x:b.x,z:0,slip:0}
 for(let i=0;i<3;i++)separateHeld(a,b,ha,hb)
 assert.ok(b.x-a.x>.65)
 for(const [t,h,y] of [[a,ha,4.3],[b,hb,4.15]]){
  assert.ok(t.y<=y&&t.y>=t.rest&&Math.abs(y-t.y-h.slip)<1e-9)
  assert.ok(Math.hypot(t.x-h.x,t.z-h.z)<1e-9)
 }
})
test('받침의 얼굴에 깊게 파묻힌 머리는 밑 인형을 밀어내지 않고 조금씩 올라온다',()=>{
 const base=plush(0,0),top=plush(0,0)
 for(const t of [top,base])t.rig.supports=[t.rig.parts[0]]
 top.bearing=base
 top.y=top.supportY=base.rig.parts[0].r*base.size*1.35
 nest(top,base,1)
 assert.ok(top.supportY>top.y&&top.supportY-top.y<.08*base.size)
 assert.deepEqual([base.x,base.y,base.z],[0,0,0])
})
test('오래 누른 방향으로만 솜의 복원이 늦어지고 놓아두면 원래 두께로 돌아온다',()=>{
 const a=plush(0,0),b=plush(0,0)
 for(let i=0;i<85;i++){
  compress(a,1,0,0,.18);relax(a,.01,true)
 }
 assert.ok(a.fill.packX>0&&a.fill.packY===0&&a.fill.packZ===0)
 b.fill.x=a.fill.x
 for(let i=0;i<15;i++)for(const t of [a,b])relax(t,.01,true)
 assert.ok(a.fill.x<b.fill.x&&a.fill.x>.82)
 for(let i=0;i<180;i++)relax(a,.01,true)
 assert.ok(Math.abs(1-a.fill.x)<.001)
})
test('높이가 다른 받침의 하중 비율이 안착 높이에 반영되고 위에 짐이 있으면 덜 밀린다',()=>{
 function height(offset){
  const a=cushion(3,-.65),b=cushion(3.06,.65),top=cushion(4.12)
  top.rig={com:{x:offset,z:0}}
  pileLoads([top,a,b],null)
  assert.ok(top.second)
  return top.bridgeY
 }
 assert.ok(height(.13)>height(-.13))
 function speed(burden){
  const base={...cushion(3),rest:2,burden}
  const top={...base,x:.09,y:4.22,previousY:4.32,vy:-10,vx:1.9,falling:true}
  assert.ok(cushionLanding(top,base))
  return base.vx
 }
 assert.ok(speed(2)>0&&speed(2)<speed(0))
})
test('같은 고무라도 옆으로 당기는 힘이 한계를 넘으면 미끄러지며 금속 윗부분은 지지하지 않는다',()=>{
 const t=plush(0,0),hold={speed:0}
 t.balanceX=t.balanceZ=t.rig.omega=t.rig.tilt=0
 const h={t,p:t.rig.parts[0],x:.3,z:0,nx:-1,ny:0,nz:0,rubber:true,squeezeN:1}
 fingerFriction(t,[h],hold,.4,2,0)
 assert.equal(h.sliding,false)
 fingerFriction(t,[h],hold,.4,0,2)
 assert.equal(h.sliding,true)
 fingerFriction(t,[{...h,traction:false}],hold,.4)
 assert.equal(hold.pads[0],null)
})
test('와이어의 느슨한 부분을 먼저 감고 남은 거리만큼 집게가 오른다',()=>{
 const g={slack:.08}
 assert.equal(takeUpCable(g,.05),0)
 assert.ok(Math.abs(takeUpCable(g,.04)-.01)<1e-9)
 assert.equal(g.slack,0)
 assert.equal(takeUpCable(g,.02),.02)
})
test('꼬리가 반대로 꺾여도 두 마디의 두께와 팔목 이음매를 유지한다',()=>{
 const t=plush(6,0)
 t.obj.userData.patternId=6
 rigToy(t)
 const {prior,tip,chord}=t.rig.links.find(l=>l.prior&&l.tip.kind==='tail')
 tip.delta.subVectors(prior.rest,tip.rest)
 const [root,paw]=t.rig.limbs.find(row=>row.length>1)
 paw.delta.x+=.25
 t.y=5
 pose(t);drape(t,deckY,.01)
 const dist=(a,b)=>a.rest.clone().add(a.delta).distanceTo(b.rest.clone().add(b.delta))
 assert.ok(dist(prior,tip)>.69*chord)
 assert.ok(dist(root,paw)<=1.161*paw.seam)
})
test('아크릴 꼭짓점 양쪽에서 회전 방향이 이어지고 추가 위치 보정으로 감속이 중복되지 않는다',()=>{
 function tilt(offset){
  const t={...cushion(3.57,lipX-.12+offset),z:lipZ+.12,previousY:3.6,vy:-.2,friction:1,
   rig:{com:{x:0,y:0,z:0},inertia:.3}}
  rim(t,.01)
  assert.ok(!t.chute&&t.spin>0&&t.pitchSpeed>0)
  const before=[t.spin,t.pitchSpeed,t.vx,t.vz]
  t.y-=.001;rim(t,0)
  assert.deepEqual([t.spin,t.pitchSpeed,t.vx,t.vz],before)
  return t.spin/t.pitchSpeed
 }
 assert.ok(Math.abs(tilt(-.001)-tilt(.001))<.06)
})
import {restingCloth} from './render-budget.js'

test('작게 보이는 인형도 낙하나 압력 변화, 이음매 이동 시 표시를 미루지 않는다',()=>{
 const t=Object.assign(plush(0,0),cushion(3))
 const r=t.rig
 assert.equal(restingCloth(t,52),false)
 r.lastSkin=r.parts.map(p=>p.delta.clone())
 assert.ok(restingCloth(t,52))
 t.falling=true
 assert.equal(restingCloth(t,52),false)
 t.falling=false
 t.vx=.7
 assert.equal(restingCloth(t,52),false)
 t.vx=0
 r.parts[0].delta.z=.009
 assert.ok(restingCloth(t,52))
 assert.equal(restingCloth(t,90),false)
 r.parts[0].delta.z=0
 r.stops=[0,1,0,0,.1,0,.2]
 assert.equal(restingCloth(t,52),false)
 r.lastStops=r.stops.slice()
 assert.ok(restingCloth(t,52))
 r.stops[4]+=.02
 assert.equal(restingCloth(t,52),false)
 r.stops[4]-=.02
 r.surface=new Float32Array([0,0,0,.3,0,1,0,.05])
 r.lastSurface=r.surface.slice()
 assert.ok(restingCloth(t,52))
 r.surface[7]+=.04
 assert.equal(restingCloth(t,52),false)
})

test('천을 구간별로 검사해도 모서리에 걸친 눌림과 여러 접촉면이 작은 조각으로 그린 결과와 같다',()=>{
 const points=[]
 for(let i=0;i<259;i++)points.push(.65*Math.cos(i*.069),.58*Math.sin(i*.069),.03*Math.sin(i*.11))
 const full=new Float32Array(points)
 function surface(data){
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(data,3))
  const t={id:0,size:1,mass:1,x:0,y:deckY+.54,z:0,obj:new Mesh(geo)}
  rigToy(t)
  t.rig.awake=true;t.rig.parts[0].delta.y=-.02
  t.rig.surface=new Float32Array([.58,.1,0,.44,-1,0,0,.07,-.58,.1,0,.38,1,0,0,.05])
  t.rig.stops=[1,0,0,-.54,0,0,.3,-1,0,0,.54,0,0,.38,0,-1,0,0,.49,0,.2,0,0,1,.57,0,.02,.25]
  deform(t)
  const vertices=t.obj.geometry.attributes.position.array.slice()
  unbind(t);return vertices
 }
 const result=surface(full)
 assert.notDeepEqual(result,full)
 for(let start=0;start<full.length;start+=3*19){
  const end=start+3*19
  assert.deepEqual(result.slice(start,end),surface(full.slice(start,end)))
 }
})

import {nextKick} from './kick.js'
test('발로 차기는 빠른 연타도 하나씩 세고 반동을 제한하며 쉬면 초기화한다',()=>{
 let streak=nextKick(null,0)
 assert.equal(streak.power,1)
 for(let i=1;i<=50;i++){
  const next=nextKick(streak,i*20)
  assert.equal(next.count,i+1)
  assert.ok(next.power>=streak.power&&next.power<=1.56)
  streak=next
 }
 assert.deepEqual(nextKick(streak,1520),{count:1,time:1520,power:1})
})

import {lensHeight} from './round.js'
test('첫 코인의 정면 확대는 주사율과 무관하게 1초간 이어지고 긴 프레임에도 건너뛰지 않는다',()=>{
 for(const hz of [30,60,120]){
  let u=0,height=10
  for(let i=1;i<=hz;i++){
   u=lensStep(u,true,1/hz,false,true)
   const h=lensHeight(10,4,lensEase(u))
   assert.ok(h<height&&h>=4)
   if(i===hz/2)assert.ok(Math.abs(h-Math.sqrt(40))<1e-8)
   height=h
  }
  assert.ok(Math.abs(height-4)<1e-8)
 }
 assert.equal(lensStep(0,true,1,false,true),.06)
 assert.equal(lensStep(0,true,0,true,true),1)
 assert.ok(lensStep(0,true,.04)>lensStep(0,true,.04,false,true))
})

import {stepTread,treadAt} from './dynamics.js'
test('고무 압력은 닿은 집게 발과 위치에만 걸리고 놓은 뒤 독립적으로 복원된다',()=>{
 const pads=new Float32Array(12)
 const hit={rubber:true,depth:.05,squeezeN:2,limitN:2,along:1}
 for(const patch of [{rubber:false},{upperOnly:true},{traction:false},{depth:0},{squeezeN:0}])
  assert.equal(stepTread(pads,1,{...hit,...patch},1,.01),0)
 assert.ok(pads.every(x=>x===0))
 for(let i=0;i<10;i++)stepTread(pads,1,hit,1,.01)
 const saved=pads.slice()
 assert.ok(treadAt(pads,1,1)>.94)
 assert.ok(treadAt(pads,1,.8)<treadAt(pads,1,1))
 assert.equal(treadAt(pads,1,0),0)
 assert.equal(treadAt(pads,0,1)+treadAt(pads,2,1),0)
 stepTread(pads,1,null,1,.01)
 assert.ok(pads[7]>0&&pads[7]<saved[7])
 for(let i=0;i<60;i++)stepTread(pads,1,null,1,.01)
 assert.ok(pads.every(x=>x===0))
 assert.ok(saved[7]>.94)
 assert.ok(stepTread(pads,2,{...hit,depth:.001},1,.01)<.05)
})

test('인형 표면은 스칠 때보다 누를 때 넓게 닿고 힘을 빼면 자국이 좁아진다',async()=>{
 const {indent,stepPressure}=await import('./pressure.js')
 for(const jaw of [false,true]){
  const rig={density:1},p={kind:'head',rest:new Vector3(),k:1,r:.5}
  const press=force=>{indent(rig,p,new Vector3(0,-1,0),force,.09,jaw);stepPressure(rig,.01)}
  press(.08)
  const first=rig.surface[3]
  for(let i=0;i<20;i++)press(2)
  const max=rig.surface[3]
  assert.ok(max>first)
  for(let i=0;i<30;i++)stepPressure(rig,.01)
  assert.ok(rig.surface[3]<max)
  for(let i=0;i<200;i++)stepPressure(rig,.01)
  assert.equal(rig.surface,null)
 }
})

test('연타 반동은 현재 위치에서 시작해 제한된 범위 안에서 감쇠한다',async()=>{
 const {impulse}=await import('./kick.js')
 let motion
 for(let i=0;i<80;i++){
  const dt=(i%10+1)*.016
  const next=impulse(motion,dt,1.56)
  if(motion)for(const axis of [0,2])assert.equal(next(0)[axis],motion(dt)[axis])
  motion=next
  for(let j=0;j<=56;j++){
   const [x,,roll]=motion(j*.01)
   assert.ok(Math.abs(x)<12&&Math.abs(roll)<3.6)
   if(j===56)assert.ok(Math.abs(x)<.01&&Math.abs(roll)<.03)
  }
 }
})

test('상대 기계의 발차기는 움직이는 집게에만 제한된 충격을 주고 조작 전 시간과 결과를 지킨다',async()=>{
 const {peerImpact}=await import('./kick.js')
 const k=peerImpact()
 const g={phase:'aim',paused:false,clockRunning:false,x:-1,z:1,sx:0,sz:0,wx:0,wz:0,time:40}
 const idle={...g}
 assert.equal(k.hit(g,false,false,6,100,1),false)
 assert.deepEqual(g,idle)
 g.clockRunning=true
 assert.ok(k.hit(g,false,false,6,110,1))
 assert.ok(g.wx>0&&g.wx<=1.9&&g.wz<0)
 const moving={...g}
 assert.equal(k.hit(g,false,false,6,1709,1),false)
 assert.deepEqual(g,moving)
 g.phase='carry'
 assert.ok(k.hit(g,false,false,6,1710,1))
 assert.ok(g.wx<=1.9)
 for(const phase of ['idle','release','return']){
  g.phase=phase
  assert.equal(k.hit(g,false,false,1,5000,1),false)
 }
 assert.equal(g.time,40)
 assert.equal(g.x,idle.x)
 assert.equal(g.z,idle.z)
 g.paused=true
 assert.equal(k.hit(g,true,true,5,5001,1),false)
})

test('공유 발차기의 원판 가속은 프레임과 무관하게 감쇠하고 누른 뒤에는 적용되지 않는다',async()=>{
 const {peerImpact}=await import('./kick.js')
 const duration=hz=>{
  const k=peerImpact()
  assert.equal(k.hit({},true,false,1,0,1),false)
  assert.ok(k.hit({},true,true,3,1,1))
  let t=0
  for(let i=0;i<2*hz;i++)t+=k.wheelStep(1/hz)
  assert.ok(t>2.05&&t<2.09)
  assert.equal(k.wheelStep(.1),.1)
  assert.ok(k.hit({},true,true,1,2010,1))
  k.reset()
  assert.equal(k.wheelStep(.02),.02)
  return t
 }
 assert.ok(Math.abs(duration(30)-duration(120))<.0001)
})

test('발차기는 받침이 있는 인형에만 수평 충격을 주고 무게가 실린 아래쪽을 덜 민다',async()=>{
 const {peerImpact}=await import('./kick.js')
 const drive=peerImpact(),g={phase:'lower',x:1,z:-1,wx:0,wz:0}
 const body={x:1,y:1,z:1,rest:1,size:.8,mass:1,vx:0,vy:0,vz:0,spin:0}
 const base={...body,burden:1},top={...body,bearing:base,y:2},floor={...body}
 const excluded=[{...body},{...body,chute:true},{...body,falling:true},{...body,y:2}]
 const pile=[base,top,floor,...excluded],grips=new Map([[excluded[0],{}]])
 assert.ok(drive.hit(g,false,false,1,0,1,pile,grips))
 assert.ok(top.vx<floor.vx&&floor.vx<base.vx&&base.vx<0)
 assert.ok(top.vz>0&&top.spin>0&&top.pitchSpeed>0)
 for(const t of pile)assert.deepEqual([t.x,t.z,t.vy],[1,1,0])
 for(const t of excluded)assert.deepEqual([t.vx,t.vz,t.spin,t.pitchSpeed],[0,0,0,undefined])
 const speed=top.vx
 assert.equal(drive.hit(g,false,false,6,1599,1,pile,grips),false)
 assert.equal(top.vx,speed)
})

test('한 번 찼을 때 집게는 크게 흔들리지만 걸리거나 초기화한 뒤에는 추가 힘이 없다',async()=>{
 const {peerImpact,impulse}=await import('./kick.js')
 const motion=impulse(null,0,1)
 assert.ok(Math.abs(motion(.02)[0])>6&&Math.abs(motion(.04)[2])>1.8)
 for(const size of [.55/.93,.69/.93,1,1.18/.93]){
  const drive=peerImpact(),g={phase:'aim',clockRunning:true,x:0,z:0,y:6.03,wx:0,wz:0,sx:0,sz:0}
  drive.hit(g,false,false,1,0,size)
  let peak=0
  for(let i=0;i<60;i++){
   drive.cableStep(g,.01,size)
   swingStep(g,.01,size,travel(size))
   peak=Math.max(peak,Math.hypot(g.sx,g.sz)/size)
  }
  assert.ok(peak>.3&&peak<.48)
  for(const pivot of [true,false]){
   assert.ok(drive.hit(g,false,false,1,pivot?1600:3200,size))
   const {wx,wz}=g
   if(pivot)g.pivot={}
   else drive.reset()
   drive.cableStep(g,.01,size)
   g.pivot=null
   drive.cableStep(g,.01,size)
   assert.deepEqual([g.wx,g.wz],[wx,wz])
  }
 }
})

test('차면 회전판이 잠깐 가속하고 고리에 달린 인형만 기울며 다시보기에도 반동이 남는다',async()=>{
 const {peerImpact}=await import('./kick.js')
 const {clipTable,prizePose,playStep,clipReplay,fire,hangerY}=slotDrive
 const drive=peerImpact(),table=clipTable([0,1,2,3,4,5])
 assert.ok(drive.hit({},true,true,1,0,1))
 table.swingTime=0
 const elapsed=drive.wheelStep(.08)
 assert.ok(elapsed>.13&&elapsed<.17)
 playStep(table,elapsed)
 const pose=prizePose(table,0)
 assert.ok(pose.tilt<-.1)
 assert.equal(pose.y,hangerY)
 assert.ok(fire(table))
 const take=clipReplay(table,0)
 assert.deepEqual(prizePose(take[0],0),pose)
 assert.deepEqual(take[0].shot,table.shot)
 assert.equal(drive.hit({},true,false,1,1800,1),false)
 assert.ok(Math.abs(prizePose(take.at(-1),1).tilt)<.002)
})

function stockEars(id,roll=0){
 const t=plush(id,roll)
 t.y=4
 t.vx=t.vy=t.vz=0
 t.obj.userData.patternId=id
 rigToy(t)
 return t
}
function earSide(t,sign){
 return t.rig.ears.filter(p=>sign*p.rest.x>0).sort((a,b)=>a.mobility-b.mobility)
}
function stepEars(t){flex(t,.01,false);pose(t);drape(t,deckY,.01)}

test('기계에 나오는 모든 귀를 좌우 봉제선에 따라 연결하고 질량과 접점을 유지한다',async()=>{
 const {available}=await import('./lineup.js')
 for(const id of available){
  const t=stockEars(id)
  for(const sign of [-1,1]){
   const side=earSide(t,sign)
   if(hasCut(id)){
    const original=sewnCut(id).pads.filter(([kind,x])=>kind.startsWith('ear')&&x*sign>0)
    assert.ok(Math.abs(side.reduce((s,p)=>s+p.m,0)-.015*original.length)<1e-7,id)
   }
   if(side.length<2){
    assert.ok(!side[0]?.mobility)
    continue
   }
   assert.equal(side[0].previous,null)
   assert.equal(side[0].parent,t.rig.parts[0])
   for(const [i,p] of side.entries()){
    assert.ok(t.rig.panels.includes(p)&&!t.rig.solidPanels.includes(p))
    if(!i)continue
    assert.equal(p.previous,side[i-1])
    const link=t.rig.links.find(l=>l.tip===p)
    assert.ok(link.root===p.previous&&link.span>0&&link.span<=.205001,id)
   }
  }
 }
 const hood=earSide(stockEars(45),1)
 assert.ok(hood[1].rest.y>hood[0].rest.y&&hood.at(-1).rest.y<hood[0].rest.y)
 const bent=stockEars(47)
 assert.ok(earSide(bent,-1).at(-1).rest.y>earSide(bent,1).at(-1).rest.y)
})

test('같은 인형에 긴 귀와 짧은 귀를 달면 길이와 두께, 중력 방향에 따라 처짐이 달라진다',()=>{
 function sag(length,r,angle=0){
  const t=plush(0,angle)
  t.y=4
  const [head,body,root,tip]=patternFor(0,true)
  for(const [p,x] of [[root,.52],[tip,.52+length]]){
   p.kind='ear';p.r=r;p.rest.set(x,head.rest.y,head.rest.z)
  }
  t.obj.userData.pads=[head,body,tip,root]
  rigToy(t)
  const start=tip.world.y
  for(let i=0;i<100;i++)stepEars(t)
  return start-tip.world.y
 }
 const long=sag(.68,.10)
 assert.ok(long>sag(.24,.10)+.05)
 assert.ok(long>sag(.68,.22)+.01)
 assert.ok(long>sag(.68,.10,Math.PI/2)+.05)
})

test('선 귀, 늘어진 귀, 짧은 귀와 되접힌 귀는 누른 쪽만 휘고 원래 굽이로 돌아온다',()=>{
 for(const id of [2,16,24,29,45,47])for(const sign of [-1,1]){
  const t=stockEars(id),tip=earSide(t,sign).at(-1),other=earSide(t,-sign).at(-1)
  for(let i=0;i<80;i++)stepEars(t)
  const rest=tip.delta.clone(),opposite=other.delta.clone()
  const n={size:1,x:tip.world.x,y:t.y+tip.world.y,z:tip.world.z+tip.r*t.size+.045,
   vx:0,vy:0,vz:0,rig:{panels:[{r:.19,world:new Vector3()}]}}
  for(let i=0;i<42;i++){brushEars(t,n);stepEars(t)}
  assert.ok(tip.delta.distanceTo(rest)>.06&&other.delta.distanceTo(opposite)<.005,id)
  for(const link of t.rig.links)if(link.tip.mobility){
   const ratio=link.tip.world.distanceTo(link.root.world)/(t.size*link.span)
   assert.ok(ratio>.86&&ratio<1.1,id)
  }
  const frame=capturePose(t),pressed=tip.world.clone()
  for(let i=0;i<140;i++)stepEars(t)
  assert.ok(tip.delta.distanceTo(rest)<.002,id)
  applyPose(frame)
  assert.ok(tip.world.distanceTo(pressed)<1e-6,id)
 }
})

test('꼬리 접점은 엉덩이부터 끊김 없이 이어지고 접점을 추가해도 질량이 유지된다',async()=>{
 const {available}=await import('./lineup.js')
 for(const id of available){
  const {tails,parts,links,panels}=stockEars(id).rig
  if(hasCut(id)){
   const count=sewnCut(id).pads.filter(([kind])=>kind==='tail').length
   assert.ok(Math.abs(tails.reduce((m,p)=>m+p.m,0)-count*.015)<1e-7,id)
  }
  if([3,4,5].includes(id))assert.equal(tails.length,1)
  if(!tails.length)continue
  const root=tails.find(p=>!p.previous)
  assert.equal(root.parent,parts[1])
  assert.equal(links.filter(l=>l.tip.kind==='tail').length,tails.length-1)
  if(tails.length===1){
   assert.ok(root.foldTravel<root.r*.5)
   continue
  }
  const seen=new Set()
  for(let p=root;p;p=tails.find(q=>q.previous===p)){
   assert.ok(!seen.has(p)&&p.parent===parts[1]&&panels.includes(p),id)
   if(p.previous)assert.ok(p.rest.distanceTo(p.previous.rest)<p.r+p.previous.r,id)
   seen.add(p)
  }
  assert.equal(seen.size,tails.length)
  if(id===14)assert.ok(Math.abs(root.rest.x)<.03)
 }
})

test('꼬리가 이웃 머리에 눌리면 밑동을 유지하며 감싸고, 치우면 제자리로 돌아온다',()=>{
 for(const id of [6,9,10,14,15,23,29,42,46,47]){
  const t=stockEars(id),{tails,links}=t.rig
  const root=tails.find(p=>!p.previous),tip=tails.find(p=>!tails.some(q=>q.previous===p))
  for(let i=0;i<135;i++)stepEars(t)
  const before=tip.delta.clone(),base=root.delta.clone()
  const other=clothSample('head',0),head=other.rig.parts[0]
  head.r=.65*t.size
  other.rig.reach=head.r
  const axis=tip.world.clone().sub(t.rig.parts[1].world).normalize().lerp(new Vector3(-.7,.2,-.5),.53).normalize()
  const center=tip.world.clone().addScaledVector(axis,head.r+tip.r*t.size-Math.min(.155,tip.r*1.25))
  other.x=center.x;other.y=t.y+center.y;other.z=center.z;pose(other)
  const gap=()=>Math.min(...tails.map(p=>p.world.distanceTo(center)-head.r-p.r*t.size))
  assert.ok(gap()<-.05,id)
  // Hold the two bodies still. Lateral displacement alone cannot pass this check.
  for(let i=0;i<100;i++){brushNeighbours(t,other,true);stepEars(t)}
  assert.ok(gap()>-.024,id)
  assert.ok(tip.delta.distanceTo(before)>.04&&root.delta.distanceTo(base)<.025,id)
  for(const {root,tip,span} of links)if(tip.kind==='tail'){
   const ratio=tip.world.distanceTo(root.world)/(t.size*span)
   assert.ok(ratio>.85&&ratio<1.10,id)
  }
  const frame=capturePose(t),pressed=tip.world.clone()
  stepEars(t)
  assert.ok(pressed.distanceTo(tip.world)<.035,id)
  for(let i=0;i<165;i++)stepEars(t)
  assert.ok(tip.delta.distanceTo(before)<.002,id)
  applyPose(frame)
  assert.ok(tip.world.distanceTo(pressed)<1e-6,id)
 }
})

test('맞닿은 꼬리의 봉제선은 두 접점 사이로 돌출돼도 상대 외피를 뚫지 않는다',()=>{
 for(const kind of ['head','earTip','tail']){
  const a=clothSample('tail',0),b=clothSample(kind,.34)
  a.rig.parts[0].mobility=.65
  for(const [t,x] of [[a,.198],[b,-.17]]){
   t.y=4
   const geo=new BufferGeometry()
   geo.setAttribute('position',new Float32BufferAttribute([x,0,0,-x,0,0],3))
   t.obj=new Mesh(geo)
   pose(t)
  }
  const edge=t=>t.x+t.obj.geometry.attributes.position.getX(0)
  assert.ok(edge(a)>edge(b))
  clothStops([a,b]);deform(a);deform(b)
  assert.ok(edge(a)<=edge(b))
  assert.ok(a.obj.geometry.attributes.position.getX(1)<-.19)
  b.x+=1;clothStops([a,b]);deform(a)
  assert.ok(edge(a)>.197)
  unbind(a);unbind(b)
 }
})

test('가는 꼬리와 큰 머리가 닿으면 머리의 넓은 삼각형 사이로 꼬리가 박히지 않는다',()=>{
 const a=clothSample('tail',0),b=clothSample('head',.5)
 a.rig.parts[0].mobility=.7
 for(const [t,r,vertices] of [
  [a,.06,[.077,0,0,-.06,0,0]],
  [b,.44,[-.454,.12,0,-.454,-.12,0,-.454,0,.12,-.39,.24,0]]
 ]){
  t.y=4
  t.rig.parts[0].r=t.rig.reach=r
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3))
  t.obj=new Mesh(geo)
  pose(t)
 }
 clothStops([a,b]);deform(a);deform(b)
 const edge=t=>t.obj.geometry.attributes.position
 assert.ok(edge(a).getX(0)<=b.x+(edge(b).getX(0)+edge(b).getX(1))/2)
 assert.ok(Math.abs(edge(b).getX(3)+.39)<1e-6)
 unbind(a);unbind(b)
})

test('꼬리 끝이 두 방향에서 동시에 눌려도 한쪽의 압력만 남지 않는다',()=>{
 const t=stockEars(9)
 for(let i=0;i<100;i++)stepEars(t)
 const {tails}=t.rig
 const tip=tails.find(p=>!tails.some(q=>q.previous===p))
 const start=tip.world.clone()
 const panels=[new Vector3(1,0,0),new Vector3(0,0,-1)].map(n=>({
  r:.27,world:start.clone().addScaledVector(n,.27+tip.r*t.size-.084)
 }))
 const corner={size:1,x:0,y:t.y,z:0,vx:0,vy:0,vz:0,rig:{panels}}
 brushNeighbours(t,corner,true)
 stepEars(t)
 for(const q of panels)assert.ok(tip.world.distanceTo(q.world)>q.r+tip.r*t.size-.05)
 for(let i=0;i<180;i++)stepEars(t)
 assert.ok(tip.world.distanceTo(start)<.002)
})

test('꼬리 안감과 겉감은 한 겹으로 이어지고 휘어도 같은 단면을 유지한다',async()=>{
 const {sweep}=await import('./tailoring.js')
 const t=stockEars(9)
 sweep(t.obj,0xf77c23,[[0,-.433,-.12,0],[0,-.517,-.418,.149],[0,-.61,-.683,.118],
  [.047,-.537,-.86,.096],[.075,-.368,-.947,.069],[.086,-.26,-.957,0]],1,2,0xffe69a)
 const mesh=t.obj.children[0],geo=mesh.geometry
 const {centres}=mesh.userData
 const stride=geo.parameters.widthSegments+1
 const {position,color}=geo.attributes
 assert.equal(position.count,stride*centres.length/3)
 const middle=Math.floor(position.count/stride/2)*stride
 const lining=[color.getY(middle),color.getY(middle+(stride-1)/2)]
 assert.ok(Math.max(...lining)>.5&&Math.min(...lining)<.3)
 geo.userData.seams=new Uint8Array(position.count).fill(2)
 geo.userData.sections=[{start:0,stride,centres}]
 const tip=t.rig.tails.find(p=>!t.rig.tails.some(q=>q.previous===p))
 const panel={r:.27,world:tip.world.clone().add(new Vector3(.18,0,-.13))}
 const other={size:1,x:0,y:t.y,z:0,vx:0,vy:0,vz:0,rig:{panels:[panel]}}
 for(let i=0;i<50;i++){brushNeighbours(t,other,true);stepEars(t)}
 deform(t)
 const after=mesh.geometry.attributes.position
 const v=(attr,i)=>new Vector3().fromBufferAttribute(attr,i)
 for(let j=0;j<position.count;j+=stride){
  assert.ok(v(after,j).distanceTo(v(after,j+stride-1))<1e-5)
  const k=j+(stride-1)/2
  const original=v(position,j).distanceTo(v(position,k))
  const pressed=v(after,j).distanceTo(v(after,k))
  assert.ok(pressed>=original*.93-1e-6&&pressed<=original*1.02+1e-6)
 }
 unbind(t)
})

test('작은 손과 꼬리의 중심 간격이 커도 겉감이 닿으면 양쪽을 분리한다',()=>{
 for(const reverse of [false,true]){
  const a=clothSample('tail',0),b=clothSample('arm',.34)
  a.rig.parts[0].mobility=.7
  a.rig.tails=a.rig.parts
  b.rig.tails=[]
  for(const [t,r,x] of [[a,.13,.17],[b,.16,-.19]]){
   t.y=4
   t.rig.parts[0].r=t.rig.reach=r
   const geo=new BufferGeometry()
   geo.setAttribute('position',new Float32BufferAttribute([x,0,0,-x,0,0],3))
   t.obj=new Mesh(geo)
   pose(t)
  }
  const edge=t=>t.x+t.obj.geometry.attributes.position.getX(0)
  assert.ok(a.x+a.rig.right<b.x+b.rig.left&&edge(a)>edge(b))
  clothStops(reverse?[b,a]:[a,b])
  deform(a);deform(b)
  assert.ok(edge(a)<=edge(b))
  unbind(a);unbind(b)
 }
})
