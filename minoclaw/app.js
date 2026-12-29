import {seatGarments} from './garment-contact.js'
import {rooms as trialRooms} from './src/rooms.js'
import {wireKick,cabinetShake,peerImpact} from './kick.js'
import {frameBudget,queueRange,setDetail,restingCloth} from './render-budget.js'
import {advanceAimClock,roundHistory,roundLens,lensStep,lensEase,ringSlope,cabinetHeight,gifFrame} from './round.js'
import {clipTable,clipReplay,rotationClock,fire,clipPeriod as period,tolerance,timingMark,playStep,unlock} from './slot-drive.js'
import {ringCabinet} from './ring-cabinet.js'
import {samePressure} from './pressure.js'
import {attemptRuns,gripPower} from './attempts.js'
import {compress,relax} from './stuffing.js'
import {startStick,direction,protectGameSurface,canStartStick} from './joystick.js'
import {gifCapture,previewGif} from './replay-gif.js'
import release from './version.json' with {type:'json'}
import {prizeName,rotation,available,retiredId,replaceRetired,restoreIds,trialIds,pileOrder,expandStock} from './lineup.js'
import portraits from './stock/portraits.json' with {type:'json'}
import {gallery,restoreShelves,shelfOrder,putPrize} from './gallery.js'
import {arcade} from './arcade.js'
import {clothStops,brushNeighbours,coreDepth,separateCores,fabricContact,pullAlong,rigToy,pose,drape,placePlush,capturePose,applyPose,flex,pressJaw,unbind,deform,impact} from './soft-body.js'
import {widthFactor,depthFactor,deckY as floor,frontRail,wallX,wallZ,hole,lipX,lipZ,lipY,frontY,railX,travel} from './cabinet.js'
import {takeUpCable,clawStep,guardStep,rimAngle,carryPreload,jawDrive,motors,windCable,distanceAssist,jawPush,turnHeld,hangingJoint,headPose,steerCable,openingContacts,retainsPrize,letGo,brakeForDrop,swingStep,swingContact,braced,rakeTravel,hubStop,settleClose,finishStroke,separate,slipRate,napDamping,angles,armPath,fingerPoint,contact,gripFor,pickupForce,topGrip,gravity,metre,drive,haulSupport,checkPivot,seatClaw,landingRoll,cableRebound,pressure,referenceKg,compressionLimit,openJaw,limitJaw,resolveJaws,tipTorque,trackSupport,feelJaw,fingerFriction,catchSeam,bendPad,stepTread,treadAt,returnJaw,guardCloth} from './dynamics.js'
import {cabinetLimit,stockCount,oldStockCount,settleOnDeck,pileRest,delivered,settleStack,scatter,deckHeight,stackHeight,pickupBases,pickupFloor,guideChute,containPads,pressRim,separateHeld,clearChuteWall,pileLoads,ride,lossLabel,layout,validLayout,tug,rollPrize,rim} from './pile.js'
import {storageKey} from './storage.js'
import {$} from './dom.js'
import {shadePlush} from './tailoring.js'
import {buildPlush} from './plush.js'
import {stock as allStock,prepareStock,instance} from './stock.js'
import {openCatalog} from './catalog.js'
import {studio as openStudio,loadDesigns,rebuild} from './workshop.js'

import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
const trial=typeof __MINO_TRIAL__==='boolean'?__MINO_TRIAL__:document.body.hasAttribute('data-trial')
const startOnRing=trial&&document.body.hasAttribute('data-ring')
const stock=trial?trialIds.map(i=>allStock[i]):allStock
;prepareStock(stock).then(start).catch(error=>{
 console.error(error)
 const status=$(trial?'trialStatus':'gameStatus')
 if(status)status.textContent='인형을 불러오지 못했어요. 새로고침해 주세요.'
 $('coin').disabled=true
 $('coin').textContent='인형 로딩 실패'
 $('toast').hidden=false
 $('toast').textContent='인형을 불러오지 못했어요. 새로고침해 주세요.'
})
async function start(){
if(trial){
 $('resetTrial').onclick=()=>{
  show('<h2>체험을 처음부터 시작할까요?</h2><p>체험 중 모은 인형과 포인트, 현재 배치와 다시보기가 사라져요. 로그인 계정 기록은 그대로예요.</p><button id="resetNow">체험 초기화</button>','취소')
  $('resetNow').onclick=()=>location.reload()
  $('close').focus()
 }
}
const canvas=$('scene')
let shareFrame
arcade($('sky'))
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
// Shade the closest opaque surfaces first. Occluded cloth and cabinet
// panels can then fail the depth test before the lighting and pile shader.
renderer.setOpaqueSort((a,b)=>a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||
 a.z-b.z||a.id-b.id)
const scene=new T.Scene(), camera=new T.PerspectiveCamera(35,1,.1,100)
const pi=Math.PI,clamp=T.MathUtils.clamp, sin=Math.sin,cos=Math.cos
const enamel=0xe4ebf3,trim=0x273346,alloy=0x8997aa,white=0xfaffff,graphite=0x192537,dark=0x232134
const studio=texture(512,256,(c,w,h)=>{
 const g=c.createLinearGradient(0,0,0,h)
 for(const [a,b] of [[0,'#192436'],[.21,'#f7fdff'],[.31,'#67869f'],[.45,'#eefbff'],[.48,'#17263c'],[.52,'#536881'],[.54,'#fff'],[.75,'#a3c8e9'],[1,'#253554']])g.addColorStop(a,b)
 c.fillStyle=g;c.fillRect(0,0,w,h)
 // Light boxes, dark rails and warm reflections from the neighbouring aisle.
 for(const [x,width,color] of /** @type {[number,number,string][]} */ ([[0,68,'#091525'],[83,14,'#fffdf7'],[120,82,'#131319'],[191,8,'#ffcfbc'],[213,22,'#d8f8ff'],[258,58,'#0b1120'],[327,12,'#d7eeff'],[384,89,'#1c1a24'],[470,6,'#fff5cc']])){
  const band=c.createLinearGradient(x,0,x+width,0)
  for(const [stop,alpha] of [[0,'00'],[.14,'f7'],[.74,'e0'],[1,'00']])band.addColorStop(stop,String(color)+alpha)
  c.fillStyle=band;c.fillRect(x,0,width,h)
 }
})
studio.mapping=T.EquirectangularReflectionMapping
const chrome=new T.MeshPhongMaterial({color:0x9aa9bc,envMap:studio,reflectivity:.87,combine:T.MixOperation,specular:0xffffff,shininess:85})
const led=new T.MeshBasicMaterial({color:0xb4faff}),blue=new T.MeshBasicMaterial({color:0x148fff})
const materials=new Map(),sphere=new T.SphereGeometry(1,22,16),smallSphere=new T.SphereGeometry(1,10,8)
function mat(color){
 if(color?.isMaterial)return color
 if(!materials.has(color))materials.set(color,new T.MeshPhongMaterial({color,specular:0x393147,shininess:32}))
 return materials.get(color)
}
function put(p,o,x=0,y=0,z=0){p.add(o);o.position.set(x,y,z);return o}
function group(p,...args){return put(p,new T.Group(),...args)}
function mesh(p,geo,c,...args){return put(p,new T.Mesh(geo,mat(c)),...args)}
function ball(p,c,x,y,z,w,h=w,d=w){const o=mesh(p,w<.205?smallSphere:sphere,c,x,y,z);o.scale.set(w,h,d);return o}
function box(p,c,x,y,z,w,h,d,r=.04){return mesh(p,r?new RoundedBoxGeometry(w,h,d,r<.05?1:2,r):new T.BoxGeometry(w,h,d),c,x,y,z)}
function cyl(p,c,x,y,z,r,h,r2=r){return mesh(p,new T.CylinderGeometry(r,r2,h,24),c,x,y,z)}
function bar(p,c,a,b,r){const v=new T.Vector3(...a),u=new T.Vector3(...b),o=cyl(p,c,...v.clone().lerp(u,.5).toArray(),r,v.distanceTo(u));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),u.sub(v).normalize());return o}
function texture(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map
}
function plane(p,map,x,y,z,w,h,opacity=1){
 return mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity}),x,y,z)
}
const shade=texture(128,128,c=>{let g=c.createRadialGradient(64,64,1,64,64,64);g.addColorStop(0,'#000610ed');g.addColorStop(.6,'#02041280');g.addColorStop(1,'#05132800');c.fillStyle=g;c.fillRect(0,0,128,128)})
function shadow(p,x,y,z,w,d,a=.65){const m=plane(p,shade,x,y,z,w,d,a);m.rotation.x=-pi/2;return m}
function lights(p){
 p.add(new T.HemisphereLight(0xfff8f0,0x716365,1.24))
 put(p,new T.DirectionalLight(0xfff3e6,2.04),4,9,4)
 put(p,new T.DirectionalLight(0xb2ebff,1.73),-4,4,-3)
}
lights(scene)
put(scene,new T.PointLight(0xfffcf3,7,8,1.7),-.85,6.82,1.4)
const cabinetLamp=put(scene,new T.PointLight(0xd4efff,4,7,1.7),2.92,6.5,-.88)
const machine=group(scene)
const shell=group(machine)
shell.scale.set(widthFactor,1,depthFactor)
shadow(scene,0,-4.5,0,13,10,.65);shadow(scene,0,-4.49,0,11,8,.86)
for(let x of [-2.85,2.85])for(let z of [-1.65,1.65]){
 cyl(shell,graphite,x,-4.30,z,.275,.35)
 cyl(shell,chrome,x,-4.13,z,.29,.12)
}
box(shell,trim,0,-3.99,0,6.9,.45,4.6,.11)
// Four strips form an open rectangular shaft through each deck layer.
function aroundChute(material,y,w,h,d){
 const a=(hole.x-.79)/widthFactor,b=(hole.x+.79)/widthFactor
 const c=(hole.z-.75)/depthFactor,e=(hole.z+.75)/depthFactor
 for(const [l,r,back,front] of [[-w/2,a,-d/2,d/2],[b,w/2,-d/2,d/2],[a,b,-d/2,c],[a,b,e,d/2]]){
  box(shell,material,(l+r)/2,y,(back+front)/2,r-l,h,front-back,0)
 }
}
aroundChute(enamel,-1.04,6.94,5.59,4.62)
box(shell,graphite,0,-1.57,2.31,6.58,4.09,.052,.03)
// Clear-coated access door with a brushed finish and a shadow below the console.
const finish=texture(768,512,(ctx,w,h)=>{
 const sheen=ctx.createLinearGradient(0,0,w,h*.41)
 for(const [n,v] of [[0,'#363f4d'],[.28,'#697684'],[.55,'#404956'],[.84,'#313947'],[1,'#434856']])sheen.addColorStop(n,v)
 ctx.fillStyle=sheen;ctx.fillRect(0,0,w,h)
 for(let i=0;i<h;i++){
  ctx.fillStyle='rgba(255,255,255,'+(.013+.012*sin(i*913.71))+')'
  ctx.fillRect(0,i,w,1)
 }
 const edge=ctx.createLinearGradient(0,0,0,h)
 edge.addColorStop(0,'#03070cbb');edge.addColorStop(.19,'#050f2100');edge.addColorStop(1,'#03071266')
 ctx.fillStyle=edge;ctx.fillRect(0,0,w,h)
})
box(shell,new T.MeshPhongMaterial({map:finish,envMap:studio,combine:T.MixOperation,reflectivity:.038}),0,-1.57,2.353,6.48,4,.043,.025)
// Side vents and upper stamped slits are fixed paint details.
// One opaque cutout material for both sides, sorted with the cabinet.
const grille=texture(256,256,c=>{
 c.fillStyle='#192537'
 for(let j=0;j<10;j++)c.fillRect(0,13*j,256,6)
 c.fillStyle='#273346'
 for(let j=0;j<6;j++)c.fillRect(0,130+10*j,256,4)
 c.fillStyle='#8997aa'
 for(let j=0;j<10;j++){
  c.save();c.translate(17+24.5*j,224);c.rotate(-.20);c.fillRect(-4,-30,8,60);c.restore()
 }
})
const grilleInk=new T.MeshPhongMaterial({map:grille,alphaTest:.3})
function grillePanel(side,x,y,z,w,h,top,bottom){
 const geo=new T.PlaneGeometry(w,h),uv=geo.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setY(i,1-(bottom+(top-bottom)*uv.getY(i))/256)
 mesh(shell,geo,grilleInk,x*side,y,z).rotation.y=side*pi/2
}
for(const i of [-1,1]){
 box(shell,blue,i*3.31,-1.50,2.345,.056,4.22,.04,.01)
 box(shell,led,i*3.31,-1.50,2.37,.02,4.2,.015,0)
 box(shell,chrome,i*3.475,-1.04,0,.014,5.27,4.36,0)
 box(shell,0x253144,i*3.49,-1.04,0,.02,5.04,4.19,0)
 grillePanel(i,3.52,-2.9375,0,2.48,.805,0,123)
}
const vents=texture(384,240,(ctx,w,h)=>{
 for(let j=0;j<9;j++){
  ctx.fillStyle='#a6b3c1';ctx.fillRect(0,j*24+3,w,12)
  ctx.fillStyle='#080b10';ctx.fillRect(0,j*24,w,12)
 }
})
plane(shell,vents,1.97,-2.68,2.388,1.48,.89,.87)
cyl(shell,chrome,.71,-1.42,2.406,.105,.076).rotation.x=pi/2
box(shell,graphite,.71,-1.42,2.45,.026,.104,.022,0)
aroundChute(white,1.83,7.08,.38,4.74)
aroundChute(0xacc7d8,1.98,6.6,.13,4.35)
// Frosted glass carries only the soft light from the case. Paint it once
// so even a full machine never needs a second scene or render target.
const frost=texture(256,192,(c,w,h)=>{
 const tint=c.createLinearGradient(0,0,0,h)
 for(const [y,color] of /** @type {[number,string][]} */ ([[0,'#162535'],[.13,'#354d65'],[.48,'#384d65'],[1,'#1e2e42']]))tint.addColorStop(y,color)
 c.fillStyle=tint;c.fillRect(0,0,w,h)
 for(const x of [0,w]){
  const edge=c.createLinearGradient(x,0,x===0?70:w-70,0)
  edge.addColorStop(0,'#7ce6ff60');edge.addColorStop(1,'#7ce6ff00')
  c.fillStyle=edge;c.fillRect(0,0,w,h)
 }
 const light=c.createLinearGradient(18,0,170,90)
 light.addColorStop(0,'#cde7ff00');light.addColorStop(.46,'#cde7ff15')
 light.addColorStop(.61,'#cde7ff04');light.addColorStop(1,'#cde7ff00')
 c.fillStyle=light;c.fillRect(0,0,w,h)
})
mesh(shell,new T.PlaneGeometry(6.57,5.39),new T.MeshBasicMaterial({map:frost}),0,4.715,-2.12)
for(const side of [-1,1]){
 box(shell,enamel,side*2.97,4.69,-2.04,.32,5.32,.105)
 for(let n=0;n<12;n++)box(shell,trim,side*2.95,2.51+.38*n,-1.98,.032,.144,.012,0)
 box(shell,chrome,side*2.77,4.69,-2.025,.05,5.32,.1)
 box(shell,white,side*2.71,4.69,-2.025,.025,5.32,.06)
}
const glow=texture(128,16,c=>{
 const g=c.createLinearGradient(0,0,128,0)
 for(const [n,v] of [[0,'#169aff00'],[.36,'#00c8ff6b'],[.5,'#abfaff'],[.64,'#00c8ff6b'],[1,'#169aff00']])g.addColorStop(n,v)
 c.fillStyle=g;c.fillRect(0,0,128,16)
})
for(let i of [-1,1]){
 for(let j of [-1,1]){
 box(shell,enamel,3.32*i,4.72,j*2.14,.25,5.75,.25,.03)
 box(shell,chrome,3.22*i,4.72,j*2.14+.12,.045,5.54,.045,.01)
 box(shell,trim,3.33*i,4.72,j*2.14+.132,.098,5.4,.024,.01)
 box(shell,led,3.33*i,4.72,j*2.14+.15,.052,5.35,.025,.01)
 plane(shell,glow,3.33*i,4.72,j*2.14+.17,.45,5.25,.75)
 box(shell,blue,3.45*i,4.72,j*2.14,.01,5.43,.083,0)
 }
 box(shell,chrome,3.33*i,2.11,0,.27,.19,4.5)
 bar(shell,chrome,[i*2.99,7.04,-2.1],[i*2.99,7.04,2.1],.105)
 grillePanel(i,3.51,1.1275,1.18,.92,.568,130,184)
}
box(shell,graphite,0,7.42,0,7.04,.25,4.67,.05)
box(shell,enamel,0,7.99,0,7.12,1.1,4.78,.09)
box(shell,alloy,0,8.53,0,7.01,.048,4.66,.02)
box(shell,graphite,0,8,2.392,6.73,.782,.06,.03)
box(shell,led,0,7.44,2.36,6.87,.06,.12,.02)
plane(shell,glow,0,7.42,2.45,.62,6.9,.8).rotation.z=pi/2
for(let i of [-1,1]){
 box(shell,graphite,3.565*i,8,0,.02,.76,4.45,.01)
 box(shell,blue,3.578*i,7.76,0,.02,.053,4.4,.01)
 grillePanel(i,3.59,8.055,1.228,1.51,.38,192,256)
 for(let j=0;j<3;j++)box(shell,[blue,led,blue][j],i*(2.51+j*.238),8,2.435,.13,.49,.022,.01).rotation.z=-.395
}
function sign(txt,x,y,z,w,h,color){
 const map=texture(1024,176,(c)=>{
 c.textBaseline='middle';c.translate(512,98);c.transform(1,0,-.21,1,0,0)
 c.font='900 151px Arial, sans-serif';c.lineWidth=5;c.textAlign='center';c.letterSpacing='7px'
 c.fillStyle=c.strokeStyle=color;c.strokeText(txt,0,0,967);c.fillText(txt,0,0,967)
 })
 return plane(shell,map,x,y,z,w,h)
}
const marquee=sign('MINOCLAW',0,8.01,2.46,4.4,.67,'#edfcff')
sign('PRIZE',-1.31,-1.16,2.58,2.05,.35,'#ecfaff')
box(shell,chrome,-1.31,-1.61,2.39,3.34,2.07,.17,.105)
box(shell,graphite,-1.31,-1.61,2.49,3.17,1.93,.14,.09)
box(shell,0x0c1525,-1.31,-1.61,2.56,2.87,1.64,.022,.01)
box(shell,0x28374c,-1.31,-1.94,2.575,2.82,.92,.02,.008)
bar(shell,chrome,[-2.68,-1.45,2.59],[.07,-1.45,2.59],.036)
box(shell,led,-1.31,-.82,2.58,2.84,.042,.026,.01)
box(shell,trim,1.98,-.34,2.41,1.52,1.31,.12,.06)
box(shell,chrome,1.98,-.34,2.49,1.3,1.11,.075,.035)
box(shell,graphite,1.98,-.31,2.54,.94,.49,.11,.05)
box(shell,led,1.98,-.22,2.608,.74,.048,.01,0)
const reader=texture(288,104,(c,w,h)=>{
 c.fillStyle='#181b20';c.fillRect(0,0,w,h)
 c.fillStyle='#eceff1';c.font='bold 48px Arial';c.fillText('CARD',14,71)
 for(let j=0;j<3;j++){
  c.strokeStyle='#96e2ff';c.lineWidth=6;c.beginPath();c.arc(190,52,17+j*17,-.79,.79);c.stroke()
 }
})
plane(shell,reader,1.98,-.688,2.55,1.09,.35)
const price=texture(600,168,(c,w,h)=>{
 c.fillStyle='#b52d24';c.fillRect(0,0,w,h)
 c.fillStyle='#faf2da';c.fillRect(9,9,w-18,h-18)
 c.fillStyle='#241e1e';c.font='bold 76px Arial';c.textAlign='center';c.fillText('1 COIN   1 PLAY',300,112,530)
})
plane(shell,price,2.42,2.37,2.55,1.32,.41)
for(const x of [-3,3])for(const y of [-3.37,.22])cyl(shell,chrome,x,y,2.4,.04,.06).rotation.x=pi/2
for(let i=0;i<5;i++)box(shell,trim,1.37+i*.215,1,2.32,.106,.44,.05).rotation.z=-.28
box(shell,trim,2.86,1.15,2.32,.56,.91,.06)
box(shell,chrome,2.86,1.26,2.36,.39,.55,.05)
box(shell,graphite,2.86,1.27,2.4,.065,.4,.035)
box(shell,blue,2.86,.86,2.36,.33,.05,.03)
box(shell,led,0,.62,2.366,6.62,.033,.01)
for(const x of [-3.32,3.32])for(const y of [.83,1.57])cyl(shell,chrome,x,y,2.33,.054,.025).rotation.x=pi/2
const deck=group(machine,0,1.65,2.65+2.35*(depthFactor-1));deck.rotation.x=.13
box(deck,trim,0,-.12,0,4.12,.46,1.19,.17)
box(deck,alloy,0,.06,0,4.19,.36,1.23,.16)
box(deck,white,0,.19,0,4.04,.14,1.12,.065)
const stick=group(deck,-1.25,.28,0)
cyl(deck,graphite,-1.25,.28,0,.31,.1);cyl(stick,chrome,0,.33,0,.09,.62)
ball(stick,0xed3226,0,.72,0,.299)
ball(stick,white,-.11,.85,.235,.063,.052,.03)
cyl(deck,trim,1.27,.28,0,.45,.1)
const push=cyl(deck,0xe73219,1.27,.4,0,.374,.19)
cyl(push,0xff4a2a,0,.094,0,.326,.02)
const slot=group(deck,0,.29,0);box(slot,graphite,0,0,0,.83,.1,.5);box(slot,dark,0,.06,0,.61,.04,.12)
const token=cyl(slot,0xffc024,0,.38,0,.24,.08);token.rotation.x=pi/2
const shaft=group(machine)
box(shaft,dark,hole.x,floor-4.25,hole.z,1.64,.05,1.56)
for(const side of [-1,1]){
 box(shaft,graphite,hole.x+side*.79,floor-2.13,hole.z,.018,4.23,1.5,0)
 box(shaft,graphite,hole.x,floor-2.13,hole.z+side*.75,1.58,4.23,.018,0)
}
for(let i of [-1,1]){
box(shaft,white,hole.x+i*.83,2.16,hole.z,.084,.23,1.64)
box(shaft,white,hole.x,2.16,hole.z+i*.78,1.69,.23,.084)
}
// One clear sheet per pane. The previous closed boxes blended their
// near and far faces separately, even viewed from inside the cabinet.
const glass=new T.MeshBasicMaterial({color:0xc3d6eb,transparent:true,opacity:1-.983**2,depthWrite:false,side:T.DoubleSide})
glass.forceSinglePass=true
for(const i of [-1,1])mesh(shell,new T.PlaneGeometry(4.2,5.34),glass,i*wallX/widthFactor,4.71,0).rotation.y=i*pi/2
mesh(shell,new T.PlaneGeometry(6.5,5.34),glass,0,4.71,wallZ/depthFactor)
for(let x of [-2.91,-2.62,2.92])box(shell,new T.MeshBasicMaterial({color:white,transparent:true,opacity:.13,depthWrite:false}),x,x<0?6.46:3.08,2.16,x==-2.91?.16:.055,1.43,.01,0).rotation.z=-.39
// Soft reflections from light strips on neighbouring cabinets.
// Broad edge highlights leave the middle of the glass clear.
const reflectedLights=texture(192,128,(ctx,w,h)=>{
 const glow=ctx.createLinearGradient(0,0,w,h*.4)
 for(const [x,color] of /** @type {[number,string][]} */ ([[0,'#ffffff00'],[.12,'#dbf9ff66'],[.18,'#dbf9ff05'],[.72,'#ffffff00'],[.9,'#ebeaff42'],[1,'#ebeaff00']]))glow.addColorStop(x,color)
 ctx.fillStyle=glow;ctx.fillRect(0,0,w,h)
})
const glare=plane(shell,reflectedLights,0,4.74,2.155,6.4,5.35,.19)
for(const side of [-1,1]){
 const reflection=plane(shell,reflectedLights,side*(wallX/widthFactor-.01),4.74,0,4.1,5.3,.07)
 reflection.rotation.y=-side*pi/2
}
// Batch fixed opaque panels once. Keep the base, case and canopy
// separate so a close-up can still cull everything above or below it.
function batchCabinet(root){
 const sections=[new Map(),new Map(),new Map()]
 for(const part of root.children){
  if(!part.isMesh||part.material.transparent)continue
  const groups=sections[part.position.y<1.9?0:part.position.y<7.4?1:2]
  if(!groups.has(part.material))groups.set(part.material,[])
  groups.get(part.material).push(part)
 }
 for(const groups of sections)for(const [material,parts] of groups){
  if(parts.length<2)continue
  const geometry=mergeGeometries(parts.map(part=>{
   part.updateMatrix()
   const g=part.geometry
   return (g.index?g.toNonIndexed():g.clone()).applyMatrix4(part.matrix)
  }))
  root.remove(...parts)
  mesh(root,geometry,material,0,0,0)
 }
}
batchCabinet(shell)
batchCabinet(shaft)
// Preserve scan IDs starting at 9, including in legacy offline saves.
const types=new Array(stock.length)
const themes=[['기본',0],['라벤더',40],['코랄',60],['민트',80]]
const colors=[0,0x9257ff,0xff5573,0x08e9a7]
const machines=[
 {name:'봉제인형',hint:'기본 3발 집게',cost:0,size:.93,speed:1.75,power:1.12,rows:[5,5,4],accent:0x148fff},
 {name:'미니 키링',hint:'고리 달린 인형과 소형 집게',cost:30,size:.69,speed:1.45,power:1.18,rows:[7,7,7,5],accent:0xd582ff},
 {name:'대형 인형',hint:'넓은 집게와 묵직한 이동',cost:60,size:1.18,speed:1.24,power:1.055,rows:[4,4,3],accent:0xff7851},
 {name:'초소형 인형',hint:'작은 집게로 정밀 조준',cost:90,size:.55,speed:1.05,power:1.21,rows:[9,9,9,8,7],accent:0x38eac7}
]
// Keep stable IDs when a trial viewer watches an account-only cabinet.
const roomNames=[...machines.map(m=>m.name),'회전 클립 뽑기']
const ringRoomId=roomNames.length-1
if(trial)machines.length=1
const ringIndex=machines.length
const rounds=roundHistory(attemptRuns(machines.length+Number(trial),trial?null:localStorage,storageKey('minoAttempts')))
let resultCard=null
const rewards=new Array(stock.length)
const scanStart=types.length,designs=trial?[]:loadDesigns()
stock.forEach(({name,fur,reward},i)=>{types[i]=[name,fur,'봉제인형'];rewards[i]=reward})
function register(d){
 const baseName=d.name.replace(/[<>&"'\x00-\x1f]/g,'').slice(0,40)||'사진 인형'
 let safeName=baseName,copy=1
 while(types.some(t=>t?.[0]===safeName))safeName=baseName+' '+(++copy)
 types.push([safeName,white,'커스텀 · '+(['일반','고급','희귀','에픽','전설'][d.rank]||'일반')])
 rewards.push(10)
}
designs.forEach(register)
function safeRead(s){try{return JSON.parse(s)}catch{return null}}
let ringMode=false,carousel,renderRing
let ringArmed=false
const wheelClock=rotationClock(),roundView=roundLens()
let owned=[0],selected=0,points=0
const profile=()=>machines[selected]
const scale=()=>profile().size/.93
const bounds=machines.map(m=>travel(m.size/.93))
const toys=[],racks=new Map()
const boardVersion=6
const heads=Array.from({length:Math.max(...machines.map(m=>cabinetLimit(m.size,boardVersion)))},()=>new T.Vector4(0,-20,0,0))
// One transparent draw for the whole pile. Rebuild the active range
// from the visible poses, including retired prizes shown in a replay.
const shadePlanes=mergeGeometries(heads.map(()=>new T.PlaneGeometry(1,1)))
const shadeAlpha=new T.BufferAttribute(new Float32Array(heads.length*16).fill(1),4)
shadePlanes.setAttribute('color',shadeAlpha)
const pileShadow=mesh(machine,shadePlanes,new T.MeshBasicMaterial({
 map:shade,vertexColors:true,transparent:true,depthWrite:false
}),0,2.064,0)
pileShadow.frustumCulled=false
// Same 2.5D contact shadows. Cache by draw slot, not by prize, so
// collection, replay and reordering cannot leave a stale silhouette.
const footprints=new Float64Array(heads.length*3).fill(NaN)
function updateShadows(){
 const attr=shadePlanes.attributes.position
 let n=0,left=Infinity,right=0,first=Infinity,last=0
 for(const t of toys){
  if(t.y<floor)continue
  const w=t.size,d=.76*w,opacity=Math.fround(clamp(.93-(t.y-t.rest)*.34,.12,.93))
  const i=3*n/4
  if(footprints[i]!==t.x||footprints[i+1]!==t.z||footprints[i+2]!==w){
   footprints[i]=t.x;footprints[i+1]=t.z;footprints[i+2]=w
   attr.setXYZ(n,t.x-w,0,t.z-d)
   attr.setXYZ(n+1,t.x+w,0,t.z-d)
   attr.setXYZ(n+2,t.x-w,0,t.z+d)
   attr.setXYZ(n+3,t.x+w,0,t.z+d)
   left=Math.min(left,n);right=n+4
  }
  if(shadeAlpha.getW(n)!==opacity){
   for(let k=0;k<4;k++)shadeAlpha.setW(n+k,opacity)
   first=Math.min(first,n);last=n+4
  }
  n+=4
 }
 shadePlanes.setDrawRange(0,n/4*6)
 queueRange(attr,3*left,3*right)
 queueRange(shadeAlpha,4*first,4*last)
}
const jawTips=angles.map(()=>new T.Vector4(0,-20,0,1))
const jawSpans=angles.map(()=>new T.Vector3())
const treadSpans=angles.map(()=>new T.Vector4())
const treadLoads=angles.map(()=>new T.Vector4())
const jawElbows=angles.map(()=>new T.Vector3()),jawRoots=angles.map(()=>new T.Vector3())
const jawBases=angles.map(()=>new T.Vector3())
const shadePhoto=shadePlush(heads,jawTips,jawSpans,treadSpans,jawElbows,jawRoots,jawBases,treadLoads)
const icons=types.map((_,id)=>id<scanStart?(stock[id].model?stock[id].src:portraits[stock[id].patternId]):designs[id-scanStart].src)
const plushStyle=window.claw?icons[0]:null
const state=trial?null:window.claw?.progress.initial??safeRead(localStorage[storageKey('minoArcade')]||'null')
const won=trial?[]:state?.won||safeRead(localStorage[storageKey('minoclaw')]||'[]')||[]
let lighting=state?.lighting??0,skins=state?.skins??[0]
const collection=new Map()
for(const [oldName,count] of state?.collection||[]){
 const name=prizeName(oldName)
 collection.set(name,(collection.get(name)||0)+count)
}
if(state){
 points=state.points;owned=state.owned;selected=state.selected
}
if(!state?.collection)for(const i of won){
 if(!state)points+=[10,10,15,20,30,50,20,30,15][i]||rewards[i]||0
 // Legacy numeric saves place the first scanned prize at 9.
 const scan=types[scanStart+i-9]
 if(i>=9&&scan)collection.set(scan[0],(collection.get(scan[0])||0)+1)
}
const oldShelf=trial?null:safeRead(localStorage.getItem(storageKey('display1')))
const shelves=restoreShelves(collection,state?.shelves,Array.isArray(oldShelf)?oldShelf.map(prizeName):oldShelf)
const snapshot=()=>({shelves:shelfOrder(collection,shelves),points,owned,selected,lighting,skins,collection:[...collection]})
if(window.claw&&(!window.claw.progress.initial&&(state||won.length)||!state?.shelves&&oldShelf&&collection.size))window.claw.progress.save(snapshot())

const boardKey=i=>storageKey('minoPile'+boardVersion+'-'+i+'-barley')
const saved=new Map()
if(!trial)for(const i of owned){
 const current=localStorage.getItem(boardKey(i))
 let rows=safeRead(current),generation=boardVersion
 if(current===null)for(const [version,count] of [[6,48],[5,48],[4,30],[3,27],[2,15],[1,6]]){
  const savedBoard=localStorage.getItem(storageKey('minoPile'+version+'-'+i))
  if(savedBoard===null)continue
  generation=version
  rows=restoreIds(safeRead(savedBoard),count,scanStart)
  break
 }
 const size=machines[i].size
 if(!validLayout(rows,size,types.length,generation))continue
 rows=replaceRetired(rows)
 if(generation<boardVersion){
  const previous=generation<5?Math.min(31,oldStockCount(size)):oldStockCount(size)
  const extra=Math.min(stockCount(size)-previous,cabinetLimit(size,boardVersion)-rows.length)
  rows=expandStock(rows,size,extra)
 }
 try{
  for(const row of rows)if(row.id>=scanStart)row.model=await rebuild(designs[row.id-scanStart])
  saved.set(i,rows)
 }catch{console.warn('사진 인형 배치를 복원하지 못했어요.')}
}
function saveBoard(){
 if(trial)return
 try{localStorage.setItem(boardKey(selected),JSON.stringify(layout(toys)))}
 catch{toast('배치를 저장할 공간이 부족해요.')}
}
function loadBoard(){
 const rows=saved.get(selected)
 if(!rows){
  fill()
  // Remember the initial stock before the first coin. Leave an unreadable save intact.
  if(!trial&&localStorage.getItem(boardKey(selected))===null)saveBoard()
  return
 }
 // First opening per machine in this session. Restore the prizes, not
 // yesterday's coordinates. Returning to a parked machine uses racks.
 for(const row of rows)addPlush(0,0,row.size,0,0,row.index,row)
 fill(Math.random,true)
 saveBoard()
 saved.delete(selected)
}
const lineup=trial?trialIds.map((_,i)=>i):[...available,...stock.slice(rotation.length).map((_,i)=>rotation.length+i)]
let cycle=0
function addPlush(x,z,size,roll,yaw,index,row){
 const id=row.id,item=stock[id]||row
 const obj=row?.model?row.model:item.model?instance(item.model):new T.Group()
 if(obj.isMesh)shadePhoto(obj.material)
 else buildPlush(obj,item.patternId)
 machine.add(obj)
 obj.scale.setScalar(size);obj.rotation.order='YXZ'
 const centered=Math.abs(x)<.01
 roll*=centered?.58:.85
 obj.rotation.set(-.10-.20*Math.abs(sin(index*1.3)),yaw*(centered?.67:1.13),roll)
 const rest=floor+size*(.9-.09*Math.abs(sin(roll)))
 toys.push({obj,id,index,spin:0,center:obj.userData.center,mass:Number(item.mass??obj.userData.mass)*(size/.93)**2*Math.min(1,size/profile().size),size,x,z,y:rest,rest,vx:0,vz:0,vy:0,roll})
 rigToy(toys.at(-1))
}
function fill(random=Math.random,rearrange=false,spreadWork=false){
 // Reuse the actual prizes, including scans and their sizes. A reshuffle
 // never advances the stock rotation or replenishes empty slots.
 const {order,phase}=pileOrder(rearrange?toys.splice(0):lineup,random)
 if(!trial&&!rearrange){
  const key=storageKey('minoRotation-'+selected)
  try{
   const last=Number(localStorage.getItem(key))
   cycle=Number.isSafeInteger(last)&&last>=0?last%lineup.length:0
   localStorage.setItem(key,String((cycle+13)%lineup.length))
  }catch{cycle=0}
 }
 let idx=0
 const {size,rows}=profile()
 function stockToy(x,z,k,upper=false,front=false){
  if(rearrange){
   const prize=order[idx]
   if(!prize)return
   k=prize.size
   Object.assign(prize,{x,z,vx:0,vy:0,vz:0,spin:0,pitchSpeed:0,yawSpeed:0,
    falling:false,bearing:null,second:null,third:null,unload:null,burden:0})
   toys.push(prize)
  }else{
   const id=order[(idx+selected+cycle)%order.length]
   addPlush(x,z,k,0,0,idx,{id})
  }
  const t=toys.at(-1)
  scatter(t,idx++,phase,upper,front)
  pose(t)
  t.y=t.rest=floor+deckHeight(t)
  if(upper){
   // Bias the back row toward shoulders in the lower layer. Keep the
   // middle and front loose so a pull can open a gap in the pile.
   if(z<-.85){
    const base=toys.slice(0,rows[0]).reduce((a,b)=>Math.abs(a.x-x)<Math.abs(b.x-x)?a:b)
    const lean=selected===3?.12:.23
    t.x=base.x+lean*(x-base.x)+.22*k*sin(idx*1.6+phase*.35)
    t.z=base.z+lean*(z-base.z)+k*(.11+.18*cos(idx*2.3+phase*.81))
   }
   // Drop each toy onto the first surface below it, including toys
   // straddling two neighbours. Let gravity settle it into the gaps.
   for(const b of toys){
    if(b===t||b.y>b.rest+.3*size)continue
    const height=stackHeight(t,b,true)
    if(height>0)t.y=Math.max(t.y,b.y+height+.06*size)
   }
   t.falling=true
  }
 }
 const slots=[]
 rows.forEach((count,row)=>{
 const front=row===rows.length-1
 let min=front?lipX+.07+size*.76:-wallX+.04+size*.83,max=wallX-.04-size*.83
 for(let k=0;k<count;k++){
 const center=selected!==3&&row===1&&k===Math.floor(count/2)
 let x=center?0:min+(max-min)*k/(count-1)
 let z=center?0:(-1.43+row*2.88/(rows.length-1))*depthFactor
 if(row===1&&count%2===0&&k<Math.floor(count/2))x=min*(1-k/(count/2))
 if(row===1&&count%2===0&&k>Math.floor(count/2))x=max*(k-count/2)/(count/2-1)

 if(z>lipZ&&x<lipX)continue
 if(selected===0&&front&&k===1)continue
 // Large plushes need room to relax without pushing the whole pile.
 const variation=sin(slots.length)
 slots.push({x,z,k:size*(selected===2?.93+.02*variation:.99+.055*variation),front})
 }
 })
 if(selected===0){
  slots.push({x:-.36,z:1.82,k:.62,front:true},{x:.38,z:1.48,k:.62,front:true})
 }
 // A nearly empty cabinet should not always refill the back-left corner.
 const ground=rearrange&&order.length<slots.length?pileOrder(slots,random).order:slots
 for(const {x,z,k,front} of ground)stockToy(x,z,k,false,front)
 // Back and side banks, then offset neighbours across the front.
 const upperSpots=[
  [[-2.62,-1.46],[-1.18,-1.25],[.42,-1.72],[1.9,-1.14],[3,-1.59],
   [-1.25,.1],[.5,-.04],[2.38,.29],[-.6,1.43],[1.56,1.49],
   [-2.74,-.31],[-.15,-.78],[1.48,.32],[-1.35,1.57],[2.88,1.41]],
  [[-2.7,-1.68],[-1.21,-.91],[.16,-1.67],[1.42,.19],[2.96,-.98],[.22,1.26],
   [-2.18,-.18],[-.52,-.38],[.75,-.68],[2.09,-1.4],[2.87,.54],[-1.24,1.21],[1.45,1.4],[2.72,1.59],
   [-3.04,-.26],[-2.32,-1.33],[-.53,-1.65],[1.11,-1.64],[2.29,-.55],[.39,.29],[-.58,1.55],[2.47,.55]],
  [[-1.6,-1.48],[.06,-1.49],[1.88,-1.24],[2.76,.26],[.47,1.29],[-.94,.64],[2.41,1.26]],
  [[-3.06,-1.82],[-2.22,-1.79],[2.93,-1.63],[2.12,-1.8],[-1.23,-.52],[.28,-1.38],[1.39,.15],[-.27,1.03],[2.86,.93],[1.9,1.62],
   [-3.14,-.46],[-1.31,-1.7],[1.26,-1.51],[2.72,-.58],[-.68,.22],[1.83,.4],[-1.52,1.49],[.68,1.65],[3.13,1.68],[-2.15,.13]]
 ]
 const spots=upperSpots[selected]
 // Older saved boards can have more slots than today's stock pattern.
 const count=rearrange?order.length-idx:stockCount(size)-idx
 for(let i=0;i<count;i++){
  const [x,z]=spots[i%spots.length]
  stockToy(x,z,size*(selected===2?.91:.96),true,z>1)
 }
 settle(spreadWork)
}
const rail=group(machine,0,7,0)
for(let z of [-.18,.18])bar(rail,chrome,[-railX,0,z],[railX,0,z],.075)
const cart=group(rail)
box(cart,enamel,0,.009,0,1.15,.73,.88,.054)
box(cart,trim,0,-.365,0,.82,.105,.62)
for(const x of [-.43,.43]){
 cyl(cart,chrome,x,-.21,.45,.05,.04).rotation.x=pi/2
 cyl(cart,alloy,x,.15,.45,.05,.04).rotation.x=pi/2
}
box(cart,graphite,0,-.005,.46,.39,.13,.03)
box(cart,blue,0,-.005,.49,.21,.047,.02)
// The cart and the hanging head move independently. Join their actual
// sockets, even during a diagonal swing on the larger machines.
const up=new T.Vector3(0,1,0),span=new T.Vector3()
const cable=cyl(machine,chrome,0,0,0,.016,1)
const helix=new T.CatmullRomCurve3(Array.from({length:281},(_,i)=>new T.Vector3(.09*cos(i*pi/7)+.25*sin(pi*i/280),i/280,.09*sin(i*pi/7))))
const spring=mesh(machine,new T.TubeGeometry(helix,350,.024,6,false),graphite)
function suspend(size){
 cable.position.set(0,.34*size,0).applyQuaternion(claw.quaternion).add(claw.position)
 const length=span.set(g.x,6.61,g.z).sub(cable.position).length()
 cable.position.addScaledVector(span,.5)
 cable.scale.y=length
 cable.quaternion.setFromUnitVectors(up,span.normalize())
 spring.position.set(.21*size,.19*size,0).applyQuaternion(claw.quaternion).add(claw.position)
 spring.scale.y=span.set(g.x+.3,6.61,g.z).sub(spring.position).length()
 spring.quaternion.setFromUnitVectors(up,span.normalize())
}
const acrylic=new T.MeshPhongMaterial({color:0x9edaff,transparent:true,opacity:.17,side:T.DoubleSide,depthWrite:false})
const lipBase=floor+.055,frontBase=floor+.08
for(const x of [hole.x-.82,lipX]){
 box(machine,acrylic,x,(lipBase+lipY)/2,hole.z,.035,lipY-lipBase,1.58,.012)
 box(machine,chrome,x,lipY,hole.z,.025,.026,1.58)
}
box(machine,acrylic,hole.x,(lipBase+lipY)/2,lipZ,1.64,lipY-lipBase,.028)
box(machine,chrome,hole.x,lipY,lipZ,1.64,.026,.03)
box(machine,acrylic,0,(frontBase+frontY)/2,frontRail,6.33*widthFactor,frontY-frontBase,.02)
box(machine,chrome,0,frontY,frontRail,6.33*widthFactor,.021,.022)
const claw=group(machine)
// Wound actuator, stamped flanges and fasteners. Hinge axes stay on the contact model.
const steel=new T.MeshPhongMaterial({color:0x7c7473,envMap:studio,reflectivity:.58,combine:T.MixOperation,specular:0xf6ede5,shininess:72})
cyl(claw,steel,0,.02,0,.226,.62)
bar(claw,graphite,[.204,.19,0],[.304,.19,0],.041)
for(const [y,r,h] of [[.323,.265,.04],[.28,.233,.02],[-.044,.301,.105],[-.132,.25,.028],[-.29,.237,.037]]){
 cyl(claw,chrome,0,y,0,r,h)
}
cyl(claw,graphite,0,.345,0,.121,.05)
for(let i=0;i<6;i++){
 const a=i*pi/3
 cyl(claw,steel,.284*sin(a),-.044,.284*cos(a),.038,.051).rotation.set(pi/2,a,0,'YXZ')
}
// Each sleeve bends independently from the same rest surface.
const elastomer=new T.MeshPhongMaterial({color:0xf6503e,specular:0x36201c,shininess:9})
const tread=mergeGeometries([
 new RoundedBoxGeometry(.184,.109,.252,2,.037),
 ...[-.081,-.027,.027,.081].map(z=>new RoundedBoxGeometry(.16,.021,.026,1,.009).translate(0,.055,z))
])
const fingers=[],pads=[]
for(let i=0;i<3;i++){
 let pivot=group(claw,0,-.3,0);pivot.rotation.y=angles[i]
 const arm=group(pivot,0,0,.27)
 box(pivot,steel,0,.124,.271,.086,.296,.067,.012)
 cyl(pivot,chrome,0,0,.27,.053,.144).rotation.z=pi/2
 const curve=new T.CatmullRomCurve3(armPath.map(([r,y])=>new T.Vector3(0,y,r)))
 const strip=new T.Shape()
 strip.moveTo(-.07,-.024);strip.lineTo(.07,-.024);strip.lineTo(.07,.024);strip.lineTo(-.07,.024);strip.closePath()
 mesh(arm,new T.ExtrudeGeometry(strip,{steps:52,bevelEnabled:false,extrudePath:curve}),chrome)
 bar(arm,steel,[0,.195,.02],[0,-.26,.31],.028)
 cyl(arm,chrome,0,-.26,.31,.044,.168).rotation.z=pi/2
 const grip=group(arm,0,-1.265,.19)
 grip.rotation.x=-Math.atan2(.11,.17)
 box(grip,graphite,0,0,.115,.186,.113,.046,.018)
 pads.push(mesh(grip,tread.clone(),elastomer))
 fingers.push(arm)
}
// Merge only siblings with a rigid local pose. Hinges, coil, moving
// rubber pads and the three driven fingers keep independent transforms.
for(const root of [rail,cart,claw,...fingers])batchCabinet(root)
const guide=group(machine)
for(let i=0;i<7;i++)ball(guide,0x69faff,0,4.05+i*.11,0,.028)
const mark=mesh(machine,new T.RingGeometry(.43,.47,48),new T.MeshBasicMaterial({color:0x80fff5,side:T.DoubleSide}),0,2.07,0);mark.rotation.x=-pi/2
function saveGame(){
 if(trial)return true
 const data=snapshot()
 window.claw?.progress.save(data)
 try{localStorage[storageKey('minoArcade')]=JSON.stringify(data);return true}
 catch{toast('저장 공간을 확인해 주세요');return false}
}
function refresh(){
 $('model').textContent=ringMode?'회전 클립 뽑기':profile().name+' 기계'
 $('points').textContent=points+' P'
 blue.color.setHex(colors[lighting]||profile().accent)
 cabinetLamp.color.copy(blue.color).lerp(new T.Color(0xffffff),.68)
 $('count').textContent=[...collection.values()].reduce((n,v)=>n+v,0)+'개'
 const slots=$('slots')
 slots.replaceChildren()
 const names=[...collection.keys()].slice(-4)
 for(let k=0;k<4;k++){
  const slot=document.createElement('span'),name=names[k]
  slot.className='slot'
  const i=types.findIndex(t=>t?.[0]===name)
  if(name&&icons[i]){
   const img=new Image();img.src=icons[i];img.alt=name;slot.append(img)
  }else slot.textContent=name?.slice(0,1)||'?'
  slots.append(slot)
 }
}
refresh()
// Batch round parts (including the moving toys) into two draw calls.
// Per-fibre shading, seam and soft contact shadows between nearby plush heads.
const fabric=new T.MeshPhongMaterial({specular:0x17171a,shininess:8})
fabric.onBeforeCompile=shader=>{
 shader.uniforms.heads={value:heads}
 shader.vertexShader='uniform vec4 heads['+heads.length+']; varying vec3 pos,localPos; varying float radius,ambient;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
 #include <begin_vertex>
 pos=(instanceMatrix*vec4(position,1.)).xyz;
 localPos=position;
 radius=length(instanceMatrix[0].xyz);
 ambient=1.;
 if(pos.y>1.97 && radius>.09)
 for(int i=0;i<${heads.length};i++){
 if(heads[i].w<=0.)break;
 vec3 delta=pos-heads[i].xyz;
 float range=heads[i].w+.55;
 float d2=dot(delta,delta);
 if(d2>range*range)continue;
 float dist=sqrt(d2);
 float facing=max(0.,dot(-delta/max(dist,.0001),normalize(mat3(instanceMatrix)*normal)));
 ambient*=1.-.59*facing*(1.-smoothstep(-.02,.55,dist-heads[i].w));
 }

 `)
 shader.fragmentShader='varying vec3 pos,localPos; varying float radius,ambient;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 if(pos.y>1.97 && radius>.09){
 float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
 vec3 r=fract(floor(localPos*radius*127.)*.1031);
 r+=dot(r,r.yzx+33.33);
 float fuzz=fract((r.x+r.y)*r.z)-.5;
 float seam=1.-smoothstep(0.,.016,abs(localPos.z-.128));
 outgoingLight=(outgoingLight*(1.+.16*fuzz-.17*seam)+vec3(.27,.245,.23)*rim*(1.+.75*fuzz))*ambient;
 }
 #include <opaque_fragment>
 `)
}
const batches=[sphere,smallSphere].map(geo=>{
 const inst=new T.InstancedMesh(geo,fabric,2800)
 inst.frustumCulled=false
 scene.add(inst)
 return inst
})
function batchBalls(){
 const k=scale(),p=claw.position,headPoseNow=origin()
 for(let i=0;i<3;i++){
  const [x,y,z]=fingerPoint(i,jaws[i],armPath.length-1,g.turn,headPoseNow)
  const [u,v,w]=fingerPoint(i,jaws[i],2,g.turn,headPoseNow)
  const [a,b,c]=fingerPoint(i,jaws[i],armPath.length-2,g.turn,headPoseNow)
  const [ex,ey,ez]=fingerPoint(i,jaws[i],3,g.turn,headPoseNow)
  const [rx,ry,rz]=fingerPoint(i,jaws[i],1,g.turn,headPoseNow)
  jawElbows[i].set(ex-x,ey-y,ez-z).multiplyScalar(k)
  jawRoots[i].set(rx-x,ry-y,rz-z).multiplyScalar(k)
  const [bx,by,bz]=fingerPoint(i,jaws[i],0,g.turn,headPoseNow)
  jawBases[i].set(bx-x,by-y,bz-z).multiplyScalar(k)
  const load=treadLoads[i].fromArray(padForce,4*i)
  treadSpans[i].set((a-x)*k,(b-y)*k,(c-z)*k,Math.max(load.x,load.y,load.z,load.w))
  jawTips[i].set(p.x+x*k,p.y+y*k,p.z+z*k,k)
  jawSpans[i].set(u-x,v-y,w-z).multiplyScalar(k)
 }
 for(let i=0;i<heads.length;i++){
 const t=toys[i]
 if(t){
  const head=t.rig.parts[0]?.world
  heads[i].set(t.x+(head?.x??0),t.y+(head?.y??0),t.z+(head?.z??0),(t.rig.parts[0]?.r??.62)*t.size)
 }
 else heads[i].set(0,-20,0,0)
 }
 machine.updateMatrixWorld(true)
 for(const b of batches)b.count=0
 machine.traverse(m=>{
 if(!m.isMesh||!m.material.isMeshPhongMaterial)return
 const b=m.geometry===sphere?batches[0]:m.geometry===smallSphere?batches[1]:null
 if(!b)return
 if(m.parent===guide&&!guide.visible){m.visible=false;return}
 m.visible=false
 b.setMatrixAt(b.count,m.matrixWorld)
 b.setColorAt(b.count++,m.material.color)
 })
 for(const b of batches){
  b.instanceMatrix.addUpdateRange(0,b.count*16)
  b.instanceColor.addUpdateRange(0,b.count*3)
  b.instanceMatrix.needsUpdate=true;b.instanceColor.needsUpdate=true
 }
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let focus=0,inside=false,coinGlide=false,shotView
const homeYaw=0,homePitch=.105
let yaw=homeYaw,pitch=homePitch,zoom=1,dirty=true
const budget=frameBudget()
let quality=1
let lastWidth=0,lastHeight=0,fullDetail=true,encoding=false
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 const base=Math.min(devicePixelRatio,ringMode?1.55:1.4,(ringMode?860:960)/Math.max(w,h))
 // Preserve the edge of the narrow clip on low-DPI screens. Restore
 // clarity at rest without resetting the measured playing quality.
 // Encode at the GIF's actual resolution. At rest restore the full
 // image on both machines, without resetting the measured play budget.
 const ratio=encoding?Math.min(1,448/Math.max(w,h)):
  fullDetail?base:Math.max(Math.min(ringMode?.8:.72,base),base*quality)
 if(w===lastWidth&&h===lastHeight&&ratio===renderer.getPixelRatio())return
 lastWidth=w;lastHeight=h
 renderer.setDrawingBufferSize(w,h,ratio)
 camera.aspect=w/h
 dirty=true
}
new ResizeObserver(resize).observe(canvas);if(!startOnRing)resize()
const clothView=new T.Frustum(),clipMatrix=new T.Matrix4(),envelope=new T.Box3()
let clothPhase=0
function frame(cameraOnly=false){
 const blend=lensEase(focus)
 marquee.material.opacity=1-T.MathUtils.smoothstep(blend,.36,.77)
 marquee.visible=marquee.material.opacity>0
 canvas.classList.toggle('closeup',blend>.32||zoom>1.15)
 const sideText=Math.abs(yaw)>1.3?'정면 보기':'측면 보기'
 if($('side').textContent!==sideText)$('side').textContent=sideText
 const mobile=canvas.clientWidth<760&&canvas.clientHeight>canvas.clientWidth
 const y=1.91+blend*(mobile?2.31:2.45)
 const follow=blend*clamp(g.x*.93,-2.98,2.98)
 const depth=blend*g.z*.84
 const distance=30-17*blend
 const elevation=pitch+.094*blend
 const height=cabinetHeight(canvas.clientWidth,canvas.clientHeight,blend,yaw)
 camera.position.set(follow+distance*sin(yaw)*cos(elevation),y+distance*sin(elevation),depth+distance*cos(yaw)*cos(elevation))
 glare.material.opacity=(.13+.11*Math.abs(sin(yaw)))*(1-.52*blend)
 glare.position.x=.14*sin(yaw)
 camera.lookAt(follow,y,depth)
 camera.fov=2*Math.atan(height/(2*distance))*180/pi
 camera.zoom=zoom
 camera.updateProjectionMatrix()
 // Project head size along the actual viewing direction, including
 // side and top views. Keep the working area and replay at full detail.
 const pixels=lastHeight*zoom*distance/height
 camera.updateMatrixWorld()
 const eye=camera.matrixWorldInverse.elements
 clothView.setFromProjectionMatrix(clipMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 // Stagger only the cloth of quiet background prizes. Positions,
 // rotation, shadows and the full collision solver still follow every tick.
 const busy=quality<1&&toys.length>=18
 const stagger=!cameraOnly&&!playing&&!capture&&!g.paused&&g.phase!=='idle'&&(toys.length>=40||busy)
 const period=busy?3:2
 if(!cameraOnly)clothPhase=(clothPhase+1)%period
 let slot=clothPhase
 for(const t of toys){
  const wave=slot++%period
  const depth=-(eye[2]*t.x+eye[6]*t.y+eye[10]*t.z+eye[14])
  const near=(t.x-claw.position.x)**2+(t.z-claw.position.z)**2<(scale()+t.size)**2
  const px=1.32*t.size*pixels/Math.max(1,depth)
  const precise=near||grips.has(t)||playing||zoom>1.15
  const r=t.rig
  if(!precise&&(toys.length>=40||busy)){
   // Include the entire flexible rig plus the surrounding nap. Only
   // defer vertices, never the position, contact solver or replay pose.
   const pad=.32*t.size
   envelope.min.set(t.x+r.left-pad,t.y+r.low-pad,t.z+r.back-pad)
   envelope.max.set(t.x+r.right+pad,t.y+r.ceiling+pad,t.z+r.front+pad)
   if(!clothView.intersectsBox(envelope)){r.deferred=true;continue}
  }
  if(!cameraOnly||r.deferred||precise&&r.coarse){
   // Accumulate subpixel motion against the last completed skin.
   const coarse=!precise&&(toys.length>=40||busy)&&px<95
   const delay=coarse&&stagger&&wave&&(r.delayed||0)<period-1&&!r.deferred&&r.coarse&&restingCloth(t,px)
   if(!delay)deform(t,!playing&&toys.length>=24&&!grips.has(t),coarse?Math.min(.005,.29/px):0)
   r.delayed=delay?(r.delayed||0)+1:0
   r.deferred=false;r.coarse=coarse
  }
  setDetail(t,px,precise)
 }
 if(!cameraOnly){seatGarments(toys,claw,fingers,jaws);batchBalls()}
 renderer.render(scene,camera);dirty=false
 if(shareFrame&&!encoding)shareFrame(playing?'replay':resultCard?.status??g.phase,height,blend,selected)
}
const g={turn:0,twist:0,tipPitch:0,tipBank:0,leanX:0,leanZ:0,pitchRate:0,bankRate:0,blocked:0,pivot:null,attempt:0,phase:'idle',t:0,time:40,clockRunning:false,x:hole.x,z:hole.z,y:6.03,vx:0,vz:0,sx:0,sz:0,wx:0,wz:0,close:0,held:null,paused:false}
let clack,ac,mute=false,motor,volume,notice,winch,wire
const kickBlocked=()=>playing||g.paused||document.hidden||encoding
const resetKick=trial?wireKick(canvas,reducedMotion,()=>kickBlocked()||document.body.hasAttribute('data-room'),()=>{
 kickFeedback(true)
 applyHit(1)
}):null
const impactDrive=peerImpact()
const remoteShake=$('watchFrame')?cabinetShake($('watchFrame')):null
const incomingShake=$('peerKick')?cabinetShake(canvas):null
function applyHit(hits){
 if(!impactDrive.hit(g,ringMode,ringArmed&&!carousel?.shot,hits,performance.now(),scale(),toys,grips))return
 if(ringMode)carousel.swingTime=0
 dirty=true
}
function roomImpact(hits,preview,local=false){
 if(!hits){
  incomingShake?.reset();remoteShake?.reset();impactDrive.reset()
  return
 }
 if(kickBlocked())return
 kickFeedback(local)
 if(local){
  if(preview&&!reducedMotion.matches)remoteShake?.strike(hits)
  return
 }
 if(!reducedMotion.matches)incomingShake?.strike(hits)
 applyHit(hits)
}
let thud
function kickFeedback(local){
 if(mute)return
 if(local&&!reducedMotion.matches)navigator.vibrate?.(22)
 if(local)enableSound()
 if(!ac||ac.state==='closed')return
 // Cache the short knock and descending cabinet resonance across taps.
 if(!thud){
  thud=ac.createBuffer(1,Math.round(ac.sampleRate*.19),ac.sampleRate)
  const samples=thud.getChannelData(0)
  for(let i=0;i<samples.length;i++){
   const t=i/ac.sampleRate,phase=2*pi*(70*t+2*(1-Math.exp(-48*t)))
   samples[i]=Math.min(1,t*900)*(
    (.46*sin(phase)+.21*sin(2.07*phase))*Math.exp(-24*t)+
    (.23*sin(2*pi*631*t)+.1*sin(2*pi*1286*t))*Math.exp(-105*t))
  }
 }
 const source=ac.createBufferSource()
 source.buffer=thud;source.connect(ac.destination);source.start()
}
const coinHTML=$('coin').innerHTML
function enableSound(){
 if(!window.AudioContext)return
 if(!ac){
 ac=new AudioContext()
 clack=ac.createBuffer(1,Math.round(ac.sampleRate*.085),ac.sampleRate)
 const samples=clack.getChannelData(0)
 for(let i=0;i<samples.length;i++){
  const t=i/ac.sampleRate
  samples[i]=(Math.random()-.5)*Math.exp(-90*t)+.21*sin(2*pi*327*t)*Math.exp(-44*t)
 }
 motor=ac.createOscillator();volume=ac.createGain();volume.gain.value=0;motor.type='triangle';motor.connect(volume).connect(ac.destination);motor.start()
 winch=ac.createOscillator();wire=ac.createGain();wire.gain.value=0
 winch.type='sawtooth';winch.connect(wire).connect(ac.destination);winch.start()
 }
 if(ac.state==='suspended')ac.resume()
}
function tone(hz,d=.12,delay=0){
 if(!ac||mute)return
 const t=ac.currentTime+delay,o=ac.createOscillator(),v=ac.createGain()
 o.frequency.value=hz;o.type='sine';v.gain.setValueAtTime(.115,t);v.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(v).connect(ac.destination);o.start(t);o.stop(t+d)
}
function soundIcon(){
 $('sound').innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3zM'+(mute?'17 10l5 5m0-5-5 5':'17 8q4 4 0 8M20 5q6 7 0 14')+'"/></svg>'
 $('sound').ariaLabel=mute?'소리 켜기':'소리 끄기'
}
soundIcon()
$('sound').onclick=()=>{enableSound();mute=!mute;soundIcon();tone(550)}
function toast(s){clearTimeout(notice);$('toast').textContent=s;$('toast').hidden=false;notice=setTimeout(()=>$('toast').hidden=true,1800)}
const keys=new Set(),touch=new Map(),dirs=[[0,-1],[-1,0],[1,0],[0,1]]
const pad=/** @type {HTMLElement} */(document.querySelector('.pad')),knob=pad.querySelector('i')
function stop(){pointer=null;knob.style.transform='';keys.clear();touch.clear();g.vx=g.vz=0;stick.rotation.set(0,0,0)}
function change(phase,msg){
 if(clack&&!mute&&['close','raise','carry','release'].includes(phase)){
  const click=ac.createBufferSource(),gain=ac.createGain()
  click.buffer=clack;click.playbackRate.value=(phase==='release'?.84:1)*profile().speed/1.5
  gain.gain.value=.24;click.connect(gain).connect(ac.destination);click.start()
 }
 if(['close','raise','release','idle'].includes(phase)){tone(132,.055);tone(71,.09,.036)}
 if(phase==='close')upperLayer=upperPrizes()
 if(phase==='lower')g.attempt=rounds.begin(selected)
 if(phase==='idle')g.attempt=0
 if(phase!=='close')g.pivot=null
 if(phase==='lower'||phase==='idle')g.slack=g.leanX=g.leanZ=g.blocked=g.seated=0
 g.phase=phase;g.t=0
 $('studio').disabled=$('machines').disabled=phase!=='idle'
 $('focus').hidden=phase!=='aim'
 $('side').hidden=phase==='idle'
 $('coin').disabled=phase!=='idle'
 $('coin').classList.toggle('live',phase!=='idle')
 $('coin').innerHTML=msg||coinHTML
 $('pause').style.display=phase==='aim'?'flex':'none'
 dirty=true
}
// Keep one short, in-memory take. Render transforms only, never replay
// physics, API requests, points, collection events or the coin timer.
let loss="",lossTime=0
let playing=false,elapsed=0,sample=0,before,capture=null,gifIndex=0
const frames=[],retired=[]
function clearReplay(){
 for(const t of retired.splice(0))disposePrize(t)
 resultCard=null;frames.length=0;sample=0;loss='';lossTime=0
 document.body.removeAttribute('data-result')
 $('replayActions').hidden=true
}
function counters(index){
 const {plays,wins}=rounds.stats(index)
 $('roundPlays').textContent=String(plays)
 $('roundWins').textContent=String(wins)
}
function finishRound(reason='',empty=false){
 const result=rounds.finish(reason,empty)
 if(!result)return
 resultCard=result
 fullDetail=true
 document.body.setAttribute('data-result','')
 counters(ringMode?ringIndex:selected)
 roundMessage(result.status,result.badge,result.message)
 if(!ringMode)$('clawResult').textContent=result.badge+' · '+result.message
 $('replayActions').hidden=!frames.length
 resize()
 $('coin').focus({preventScroll:true})
 dirty=true
}
function recordFrame(){
 if(frames.length>=600)return
 const previous=frames.at(-1)?.poses
 frames.push({x:g.x,y:g.y,z:g.z,sx:g.sx,sz:g.sz,turn:g.turn,tipPitch:g.tipPitch,tipBank:g.tipBank,leanX:g.leanX,leanZ:g.leanZ,jaws:[...jaws],padForce:padForce.slice(),padBend:[...padBend],
  poses:toys.map((t,i)=>capturePose(t,false,previous?.[i]))})
}
function playback(active){
 resetKick?.();incomingShake?.reset();impactDrive.reset()
 playing=active
 fullDetail=!active
 encoding=!!capture&&active
 resize()
 if(!active){capture?.dispose();capture=null}
 $('gif').hidden=!!capture
 $('coin').disabled=$('machines').disabled=$('studio').disabled=active
 $('coin').innerHTML=active?'0.5배 재생 중':coinHTML
 $('coin').classList.toggle('live',active)
 $('replayLabel').textContent=active?'재생 종료':'다시 보기 ×0.5'
 $('side').hidden=!active||ringMode
 $('toast').hidden=true
 document.body.toggleAttribute('data-replaying',active)
 if(ringMode){
  elapsed=0;before=active?{frame:null}:null
  dirty=true
  return
 }
 if(active){
  // Physics is paused for replay. Save each live pose once, including
  // prizes that have already passed through the chute.
  const poses=new Map([...toys,...retired].map(t=>[t,capturePose(t,true)]))
  elapsed=0;before={focus,yaw,pitch,zoom,poses,frame:null}
  ;({focus,yaw,pitch,zoom}=shotView)
 }else{
  ;({focus,yaw,pitch,zoom}=before)
  before=null
  for(const t of retired)machine.remove(t.obj)
  dirty=true
 }
}
function playFrame(dt){
 // Encode fixed simulation times irrespective of device refresh rate.
 if(capture)elapsed=gifIndex*.02
 else elapsed+=Math.min(dt,.12)*.5
 const f=frames[capture?gifIndex:Math.floor(elapsed/.02)]
 if(!f)return playback(false)
 if(!capture&&!dirty&&before.frame===f)return
 before.frame=f
 const caption=capture?'GIF 만드는 중 '+Math.round(100*gifIndex/frames.length)+'%':loss&&elapsed>=lossTime&&elapsed<lossTime+.85?loss:'0.5배 재생 중'
 if($('coin').textContent!==caption)$('coin').textContent=caption
 if(ringMode){
  drawRing(f,f.zoom)
  dirty=false
  encodeFrame()
  return
 }
 const live={...g},anglesNow=jaws,forceNow=padForce,bendNow=padBend,original=toys.splice(0)
 const {poses,jaws:recorded,padForce:forces,padBend:bends,...position}=f
 Object.assign(g,position);jaws=recorded;padForce=forces;padBend=bends
 for(const t of retired)machine.remove(t.obj)
 for(const t of original)if(!poses.some(row=>row[0]===t))machine.remove(t.obj)
 for(const row of poses){
  const t=row[0]
  if(!t.obj.parent)machine.add(t.obj)
  toys.push(t)
  applyPose(row)
 }
 draw()
 for(const row of poses)applyPose(before.poses.get(row[0]))
 for(const t of original)if(!t.obj.parent)machine.add(t.obj)
 toys.splice(0,toys.length,...original);Object.assign(g,live);jaws=anglesNow;padForce=forceNow;padBend=bendNow
 encodeFrame()
}
function encodeFrame(){
 if(capture){
  try{
   const {last,delay,next}=gifFrame(gifIndex,frames.length)
   capture.add(delay)
   if(last){
    const file=capture.finish()
    playback(false)
    previewGif(file,show,resultCard.tries,resultCard.won)
   }else gifIndex=next
  }catch{
   playback(false);toast('GIF를 만들지 못했어요. 다시 시도해 주세요.')
  }
 }
}
$('gif').onclick=()=>{
 if(!resultCard||!frames.length||g.phase!=='idle'||capture||g.paused)return
 // Saving mid-replay always starts at frame zero. Keep the original
 // camera snapshot so cancelling or completing restores the live view.
 try{capture=gifCapture(canvas,resultCard.tries,resultCard.won)}
 catch{toast('GIF를 만들지 못했어요. 다시 시도해 주세요.');return}
 gifIndex=0
 if(!playing)playback(true)
 else{encoding=true;resize()}
 $('gif').hidden=true
 $('replayLabel').textContent='만들기 취소'
}
$('replay').onclick=()=>{if(resultCard&&frames.length&&g.phase==='idle'&&!g.paused)playback(!playing)}
$('side').onclick=()=>{
 yaw=Math.abs(yaw)>1.3?0:pi/2;pitch=.165;zoom=1;dirty=true
 $('side').textContent=yaw?'정면 보기':'측면 보기'
}
function insert(){
 if(g.phase!=='idle'||g.paused||playing)return
 if(document.hidden||ringMode&&(ringArmed||carousel.shot))return
 clearReplay()
 fullDetail=false
 coinGlide=!roundView.held
 inside=roundView.coin()
 if(!roundView.held){yaw=homeYaw;pitch=homePitch;zoom=1}
 $('focus').textContent=inside?'전체 보기':'내부 보기'
 if(ringMode){
  enableSound();tone(910);tone(1450,.28,.1)
  wheelClock.reset()
  ringArmed=true
  ringControls()
  resize()
  roundMessage('','','흰 클립이 팁 아래에 오기 전에 눌러요')
  aimRing()
  last=performance.now()
  $('ringPush').focus({preventScroll:true})
  return
 }
 window.claw?.record('play')
 enableSound();tone(910);tone(1450,.28,.1)
 $('toast').hidden=true
 g.time=40;g.clockRunning=false;pileQuiet=false;last=performance.now();acc=0
 change('aim','조작 대기')
 resize()
}
function drop(){
 if(g.paused||playing)return
 if(g.phase==='idle')return toast('코인을 넣고 시작하세요.')
 if(g.phase!=='aim')return
 tone(220);tone(115,.14,.055)
 // Capture the last velocity before cutting drive. The cable can still swing.
 brakeForDrop(g);stop()
 pointer=null
 for(const [id,input] of viewTouches)if(input.stick)viewTouches.delete(id)
 roundView.hold(focus)
 shotView={focus,yaw,pitch,zoom}
 change('lower','집게 하강 중');recordFrame()
}
$('focus').onclick=()=>{
 if(playing||(ringMode?!ringArmed||carousel.shot:g.phase!=='aim'))return
 roundView.release()
 coinGlide=false
 inside=!inside;zoom=1;dirty=true
 $('focus').textContent=inside?'전체 보기':'내부 보기'
}
// A second touch need not generate a click while the stick has capture.
$('drop').onpointerdown=e=>{
 if(e.button!==0||g.phase!=='aim'||(viewTouches.size&&![...viewTouches.values()].some(a=>a.stick)))return
 e.preventDefault()
 drop()
}
$('drop').onclick=e=>{if(e.detail===0||g.phase==='idle')drop()}
$('coin').onclick=insert
function show(html,btn='계속하기'){
 stop();g.paused=true;viewTouches.clear()
 $('content').innerHTML=html;$('close').textContent=btn;if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0
}
$('modal').onclose=()=>{g.paused=false;dirty=true;last=performance.now()}
$('close').onclick=()=>$('modal').close()
$('studio').onclick=()=>{
 if(g.phase!=='idle')return
 if(trial){
  show('<h2>체험을 끝낼까요?</h2><p>지금 모은 포인트와 인형은 계정에 옮겨지지 않아요.</p><button id="signInNow">로그인 화면으로</button>','계속 체험하기')
  $('signInNow').onclick=()=>location.replace('/signin')
  return
 }
 const restore=d=>{designs.push(d);register(d);icons.push(d.src)}
 openStudio({show,designs,plushStyle,modelStyles:new Map(lineup.map(i=>[stock[i].name,icons[i]])),restore,insert:(index,model,d)=>{
  clearReplay()
  if(d){window.claw?.record('scan');restore(d)}
  const id=scanStart+index
  const existing=toys.find(t=>t.id===id)
  const front=t=>Math.hypot(t.x,t.z-1.5)+(t.id>=scanStart?3:0)
  const spot=existing||toys.reduce((a,b)=>front(a)<front(b)?a:b)
  spot.rest=spot.y=floor+spot.size*.96
  disposePrize(spot)
  machine.remove(spot.obj)
  spot.obj=model;spot.id=id;spot.roll=0;spot.mass=model.userData.mass*(spot.size/.93)**2;spot.center=model.userData.center;spot.spin=0
  model.rotation.set(-.17,-.22,0)
  model.scale.setScalar(spot.size);machine.add(model);rigToy(spot)
  $('modal').close();$('reset').click();refresh()
  settle();saveBoard();toast(types[id][0]+' 배치 완료')
 }})
}
const ringOption='<div class="shop"><button id="openRing"><span>회전 클립 뽑기<small>흰 클립 뒤쪽 중앙을 눌러요.</small></span><em>무료</em></button></div>'
function drawRing(table,lens){
 renderRing(renderer,table,camera.aspect,lens)
 if(!shareFrame||encoding)return
 const blend=lensEase(lens)
 const phase=playing?'replay':ringArmed?(table.shot?'press':'spin'):resultCard?.status??'idle'
 shareFrame(phase,ringSlope(camera.aspect,blend)*32,blend,ringRoomId)
}
function ringControls(){
 document.body.toggleAttribute('data-ring-play',ringArmed)
 $('ringPush').disabled=!ringArmed||!!carousel.shot
 $('coin').disabled=ringArmed
 $('machines').disabled=ringArmed
 $('focus').hidden=!ringArmed||!!carousel.shot
 $('focus').textContent=inside?'전체 보기':'내부 보기'
 dirty=true
}
function switchRing(active){
 if(!trial)return
 resetKick?.();incomingShake?.reset();impactDrive.reset()
 clearReplay()
 if(active){
  if(!carousel){
   const ids=stock.flatMap((item,i)=>item.model?[]:[i])
   for(let i=ids.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[ids[i],ids[j]]=[ids[j],ids[i]]
   }
   carousel=clipTable(ids)
   renderRing=ringCabinet(stock,{put,group,mesh,box,cyl,ball,bar,texture,chrome,studio,lights})
  }
  stop();viewTouches.clear();$('toast').hidden=true
 }
 if(!active&&!boardReady){
  loadBoard()
  boardReady=true
 }
 ringMode=active
 roundView.release()
 focus=0;inside=false
 document.body.toggleAttribute('data-ring',active)
 if(active){
  counters(ringIndex)
  roundMessage('','','코인을 넣으면 원판이 돌아가요')
  ringControls()
 }else{
  $('focus').hidden=true
  $('focus').textContent=inside?'전체 보기':'내부 보기'
 }
 canvas.ariaLabel=active?'회전 클립 뽑기 기계':'미노클로 인형뽑기 기계'
 quality=budget(1,0,ringMode);dirty=true
 resize();last=performance.now();refresh()
}
const sight=$('ringSight'),needle=$('ringNeedle'),feedback=$('roundFeedback')
$('ringWindow').style.width=(200*tolerance/period)+'%'
function timingLabel(error){
 const ms=Math.round(Math.abs(error)*1000)
 if(!ms)return '정중앙'
 return (ms/1000).toFixed(3)+'초 '+(error<0?'빠름':'늦음')
}
function roundMessage(status,heading,message){
 if(status)feedback.dataset.outcome=status
 else delete feedback.dataset.outcome
 $('roundBadge').textContent=heading
 $('roundText').textContent=message
}
function aimRing(){
 // Keep the optional gauge dormant while players aim by the physical clip.
 if(sight.hidden)return
 const shot=carousel.shot
 const {index,error,empty}=shot||timingMark(carousel)
 // Latch the actual press until the close-up ends. Don't let a later hook
 // replace the target, even when the press was very early or very late.
 needle.style.left=(50+100*error/period)+'%'
 const decided=shot&&shot.time>=shot.decision
 const state=decided?(shot.clears?'win':shot.seated?'empty':'miss'):shot?'pushing':'aim'
 if(sight.dataset.outcome===state&&sight.dataset.pin===String(index))return
 sight.dataset.pin=String(index)
 sight.dataset.outcome=state
 sight.toggleAttribute('data-empty',empty)
 $('ringTarget').textContent=decided?(shot.clears?'✓ 명중':shot.seated?'✓ 빈 클립':shot.contact?'✕ 가장자리':'✕ 클립 사이'):
  empty?'빈 클립':types[carousel.ids[index]][0]
 $('ringCall').textContent=decided?timingLabel(error):shot?'하강 중':empty?'다음 인형을 노려요':'조준 중  →'
}
function pressRing(){
 if(!ringMode||!ringArmed||g.paused||document.hidden||carousel.shot)return
 // Start from the last visible pose. The wheel coasts during descent.
 if(!fire(carousel))return
 impactDrive.reset()
 rounds.begin(ringIndex)
 roundView.hold(focus)
 frames.push(...clipReplay(carousel,focus))
 last=performance.now()
 aimRing()
 ringControls()
 roundMessage('','','실리콘 팁이 내려가는 중')
 counters(ringIndex)
 window.claw?.record('play')
 enableSound();tone(186,.09);tone(108,.1,.08)
}
$('ringPush').onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 e.preventDefault();pressRing()
}
$('ringPush').onclick=e=>{if(!e.detail)pressRing()}
function missReason(shot){
 if(shot.seated)return '정확히 맞혔지만 인형이 없어요'
 return (shot.contact?'가장자리 미끄러짐 · ':'')+timingLabel(shot.error)
}
function stepRing(dt){
 const shot=carousel.shot
 const previous=shot?.time
 const result=playStep(carousel,dt)
 aimRing()
 if(shot&&previous<shot.decision&&shot.time>=shot.decision){
  if(shot.clears){
   roundMessage('win','명중','클립이 열렸어요')
   tone(740,.08)
  }else if(shot.seated){
   roundMessage('empty','빈 클립',missReason(shot))
   tone(320,.09)
  }else{
   roundMessage('miss','실패',missReason(shot))
   tone(290,.12);tone(155,.19,.10)
  }
 }
 if(shot?.clears&&previous<unlock&&shot.time>=unlock){
  roundMessage('win','명중','인형이 떨어지고 있어요')
  tone(132,.055);tone(71,.09,.036)
 }
 if(!result)return
 ringArmed=false
 ringControls()
 if(result.outcome==='win'){
  award(result.id)
  refresh();saveGame();winSound()
 }
 finishRound(shot.clears?'':missReason(shot),result.outcome==='empty')
}
$('machines').onclick=()=>{
 if(g.phase!=='idle'||ringArmed||playing)return
 if(ringMode){
  show('<h2>기계 선택</h2><div class="shop"><button class="active" disabled>회전 클립 뽑기<em>사용 중</em></button><button id="leaveRing">'+profile().name+' 기계<em>돌아가기</em></button></div><p>집게 기계에 남겨 둔 인형은 그대로예요.</p>','닫기')
  return
 }
 const refill='<div class="shop"><button id="restock"><span>다시 채우기<small>인형 종류와 위치를 무작위로 바꿔요.</small></span><em>무료</em></button></div>'+
  (toys.some(t=>t.id>=scanStart)?'<p>직접 만든 인형은 인형 스캔에서 다시 넣을 수 있어요.</p>':'')
 if(trial){
  show('<h2>기계 선택</h2><p>집게와 회전 클립 뽑기로 미피와 멜라니, 가나디 5종을 포함한 인형 '+trialIds.length+'종을 모을 수 있어요.</p>'+ringOption+refill+'<p>보유 포인트 <b class="wallet">'+points+' P</b></p>','닫기')
  return
 }
 show('<h2>기계 선택</h2>'+refill+'<p>보유 포인트 <b class="wallet">'+points+' P</b></p><div class="shop">'+machines.map((m,i)=>{
 const own=owned.includes(i)
 return '<button data-i="'+i+'" class="'+(i===selected?'active':'')+'" '+(i===selected||(!own&&m.cost>points)?'disabled':'')+'><span>'+m.name+'<small>'+m.hint+'</small></span><em>'+(i===selected?'사용 중':own?'선택':m.cost+' P 구매')+'</em></button>'
 }).join('')+'</div><p>인형마다 10~15 P, 첫 수집은 10 P를 더 받아요.</p><h3>기계 조명</h3><div class="shop">'+themes.map(([name,cost],i)=>'<button data-light="'+i+'" '+(lighting===i||(!skins.includes(i)&&points<Number(cost))?'disabled':'')+'><span>'+name+'</span><em>'+(lighting===i?'사용 중':skins.includes(i)?'선택':cost+' P 구매')+'</em></button>').join('')+'</div>','닫기')
}
$('content').onclick=e=>{
 if(!(e.target instanceof Element))return
 const ring=e.target.closest('#openRing,#leaveRing')
 if(trial&&ring&&g.phase==='idle'&&!playing&&!ringArmed){
  switchRing(ring.id==='openRing');$('modal').close()
  if(ringMode)$('coin').focus({preventScroll:true})
  return
 }
 if(e.target.closest('#restock')&&g.phase==='idle'&&!ringMode&&!playing&&!organizing){
  show('<h2>인형을 새로 채우고 있어요</h2><progress id="stockProgress" aria-label="인형 배치" value="0" max="'+settleSteps+'"></progress>','준비 중')
  $('close').toggleAttribute('disabled',true)
  clearReplay()
  for(const t of toys.splice(0)){machine.remove(t.obj);disposePrize(t)}
  fill(Math.random,false,true)
  return
 }
 if(!trial&&e.target.id==='dexLink'){
  openCatalog($('content'),$('book').onclick);$('modal').scrollTop=0;return
 }
 const light=e.target.closest('[data-light]')
 if(!trial&&g.phase==='idle'&&light instanceof HTMLButtonElement&&!light.disabled){
  const i=Number(light.dataset.light),cost=Number(themes[i][1])
  if(!skins.includes(i)){if(points<cost)return;skins.push(i);points-=cost}
  lighting=i;refresh();saveGame();dirty=true;$('machines').click();return
 }
 const btn=e.target.closest('[data-i]')
 if(trial||!(btn instanceof HTMLButtonElement)||btn.disabled||g.phase!=='idle')return
 const id=Number(btn.dataset.i),model=machines[id]
 if(!owned.includes(id)){
 if(points<model.cost)return
 points-=model.cost;owned.push(id)
 }
 clearReplay();saveBoard();racks.set(selected,toys.splice(0))
 for(const t of racks.get(selected))machine.remove(t.obj)
 roundView.release();focus=0;inside=false
 selected=id;Object.assign(g,hole);jaws.fill(opening())
 if(racks.has(id)){
 for(const t of racks.get(id)){toys.push(t);machine.add(t.obj)}
 racks.delete(id)
 }else loadBoard()
 refresh();saveGame();$('modal').close();$('reset').click()
}
$('pause').onclick=()=>show('<h2>잠시 멈춤</h2><p>남은 시간 '+Math.ceil(g.time)+'초</p>')
function gameHelp(){
 if(ringMode){
  show('<h2>회전 클립 뽑기</h2><p>무료 코인 한 개로 한 번 눌러요. 코인을 넣으면 정면에서 한 번 확대되고 원판이 돌아가요. 누를 때는 시점이 유지돼요.</p><p>인형이 달린 흰 클립을 보세요. 누르기 버튼이나 스페이스 키를 누르면 팁이 내려오는 0.46초 동안 원판이 더 돌아요. 뒤쪽 손잡이 가운데가 팁 아래로 들어오도록 미리 눌러요.</p><p>팁이 손잡이 위에 온전히 올라가면 뒤가 내려가고 앞이 열려요. 가장자리에 걸치면 팁이 옆으로 미끄러져요. 빈 클립 5개에는 인형이 없어요.</p><p>성공과 실패 모두 다시 보거나 GIF로 저장하고 공유할 수 있어요. 다시 코인을 넣거나 기계 이름을 눌러 집게 기계로 돌아갈 수 있어요.</p>','확인')
  window.claw?.account($('content'))
  return
 }
 show('<h2>미노클로 게임 방법</h2><button id="releaseLink">버전 정보 <b>v'+release.version+'</b><span aria-hidden="true">›</span></button><p>첫 코인을 넣으면 정면에서 한 번 확대돼요. 조이스틱이나 방향키로 처음 움직일 때부터 40초를 세요. 바로 뽑을 수도 있어요. 코인은 계속 쓸 수 있어요.</p><p>한 판이 끝나면 화면 위에서 다시 보거나 GIF로 저장하고 공유할 수 있어요.</p><p>조이스틱을 밀거나<br>방향키 · WASD로 집게를 움직여요.<br>기계를 돌려 깊이도 확인해 보세요.</p><p>뽑기 버튼이나 스페이스로 내려요.<br>시간이 끝나면 자동으로 내려가요.</p><p>인형 가장자리 바깥으로 집게 한 발을 내려 안쪽으로 끌어 보세요. 다른 인형 위로 떨어지면 쌓이고, 배출구 턱에 걸치면 다음 판에 밀어 넣을 수 있어요.</p><p>작은 인형 두 개가 붙어 있으면 사이를 노려 보세요. 쌓인 인형 아래를 밀면 위쪽이 기울어요.</p><p>집게가 멈추고 흔들림이 잦아들 때 인형 중심을 노려 보세요. 첫 수집은 10 P를 더 받아요. 게임을 다시 켜면 남은 인형의 위치와 자세가 바뀌어요. 기계 이름을 누르면 무료로 다시 채울 수 있어요. 인형 종류와 위치가 매번 바뀌어요.'+(trial?' 대기 중 기계 이름을 눌러 회전 클립 뽑기로 바꿀 수도 있어요.':' 기계와 조명도 구매할 수 있어요.')+'</p>','확인')
 $('releaseLink').onclick=versionInfo
 window.claw?.account($('content'))
}
function versionInfo(){
 const notes=release.changes.filter(note=>trial?note.trial:!note.trialOnly)
 const {wins,attempts:plays}=release.simulation
 const average=(100*wins/plays).toFixed(2)
 const edition=trial?'체험판':window.claw?'온라인':'오프라인'
 show(`<section id="release">
  <div class="releaseHead">
   <div>미노클로 · ${edition}<h2 tabindex="-1">버전 정보 <b>v${release.version}</b></h2>기본 인형 ${lineup.length}종</div>
   <img alt="" width="84" height="84">
  </div>
  <h3>이번에 달라진 점</h3>
  <dl>${notes.map(({title,detail})=>`<dt>${title}</dt><dd>${detail}</dd>`).join('')}</dl>
  <h3>뽑힐 확률</h3>
  <p>같은 기계에서 4번 연속 놓치면 5번째부터 성공할 때까지 인형을 양쪽에서 감싸거나 팔다리 밑에 단단히 걸었을 때만 힘을 더해요. 스치거나 놓치면 보정이 꺼지고, 성공은 보장되지 않아요.</p>
  <p>${release.simulation.version} 정식판 기계 4종에서 같은 방식으로 ${release.simulation.attempts.toLocaleString('ko-KR')}회 조준했을 때 평균 획득률은 ${average}%였어요.</p>
  <p>서울 날씨 제공 · <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" style="color:inherit">Open-Meteo</a></p>
  <button id="backToHelp">게임 방법으로 돌아가기</button>
 </section>`,'닫기')
 $('release').querySelector('img').src=portraits[trial?35:39]
 $('backToHelp').onclick=()=>{gameHelp();$('releaseLink').focus()}
 $('release').querySelector('h2').focus({preventScroll:true})
}
$('help').onclick=gameHelp
$('tray').onclick=()=>gallery(show,trial,collection,new Map(types.map(([name],i)=>[name,icons[i]])),shelves,saveGame)
$('book').onclick=()=>{
 const entries=new Map()
 types.forEach(([name,_,rank],i)=>{
  // The guest roster uses local indices. Its slot 8 is a red hood.
  if(trial||i!==retiredId)entries.set(name,{rank,src:icons[i]})
 })
 for(const name of collection.keys())if(!entries.has(name))entries.set(name,{rank:'보관 인형',src:''})
 show('<h2>인형 도감 · '+collection.size+' / '+entries.size+'</h2><button id="displayLink">내 진열장　›</button>'+(trial?'':'<button id="dexLink">캐릭터 이름 찾기　›</button>')+'<div id="grid"></div><p>'+(window.claw?'인형 이름·수량과 포인트·기계는 계정에 저장돼요. 내 인형에서 선택한 인형만 계정에 올릴 수 있어요.':trial?'체험 기록은 새로고침하거나 체험을 끝내면 사라져요.':'이 브라우저에 저장돼요.')+'</p>','닫기')
 $('displayLink').onclick=()=>$('tray').click()
 for(const [name,{rank,src}] of entries){
  const n=collection.get(name)||0
  const card=document.createElement('div'),detail=document.createElement('small')
  if(src){
   const img=document.createElement('img');img.src=src;img.alt=''
   if(!n)img.style.filter='grayscale(.85) opacity(.55)'
   card.append(img)
  }
  detail.textContent=(name.split(' · ')[1]||rank)+' · '+n+'개';card.append(name.split(' · ')[0],detail);$('grid').append(card)
 }
}
function blur(){stop();viewTouches.clear();if(g.phase==='aim'&&!g.paused)$('pause').click()}
window.onblur=blur;document.onvisibilitychange=()=>{
 if(document.hidden)blur()
 else if(ringMode){wheelClock.reset();last=performance.now()}
}
const keyMap={ArrowUp:0,ArrowLeft:1,ArrowRight:2,ArrowDown:3,KeyW:0,KeyA:1,KeyD:2,KeyS:3}
window.onkeydown=e=>{
 if(e.target.closest?.('#roomDialog'))return
 if(g.paused||playing)return
 if((e.code==='Space'||e.code==='Enter')&&e.target.closest?.('#replayActions,#kick,#peerKick,#roomButton'))return
 if(ringMode){
  if(e.code==='Space'||e.code==='Enter'){
   if(e.target instanceof HTMLButtonElement&&e.target!==$('ringPush')&&e.target!==$('coin')&&e.target.matches(':focus-visible'))return
   e.preventDefault();if(!e.repeat){if(ringArmed)pressRing();else insert()}
  }
  return
 }
 if(e.code in keyMap){e.preventDefault();if(!e.repeat&&g.phase==='aim')keys.add(keyMap[e.code]);if(!e.repeat&&g.phase==='idle')toast('코인을 넣고 시작하세요')}
 if(e.code==='Space'||e.code==='Enter'){
 if(e.target.matches('button:focus-visible')&&e.code==='Enter')return
 e.preventDefault();if(!e.repeat)g.phase==='idle'?insert():drop()
 }
 if(e.code==='Escape'&&g.phase==='aim')$('pause').click()
}
window.onkeyup=e=>{keys.delete(keyMap[e.code])}
for(const surface of document.querySelectorAll('header,main'))protectGameSurface(surface)
let pointer=null,stickOrigin
function steer(e){
 if(pointer!==e.pointerId||g.phase!=='aim'||g.paused)return
 touch.set(pointer,direction(stickOrigin,e.clientX,e.clientY))
}
const stickZone=$('stickZone')
const controlPanel=/** @type {HTMLElement} */(stickZone.closest('.panel'))
controlPanel.addEventListener('pointerdown',e=>{
 // 일부 모바일 브라우저는 여백에 닿은 터치를 조작판으로 보낸다.
 // 버튼과 겹치지 않게 화면에서 실제 조이스틱 영역만 받는다.
 if(e.target instanceof Element&&e.target.closest('button'))return
 const zone=stickZone.getBoundingClientRect()
 if(e.clientX<zone.left||e.clientX>zone.right||e.clientY<zone.top||e.clientY>zone.bottom)return
 if(!canStartStick(e,pointer,viewTouches))return
 if(g.phase==='idle')return toast('코인을 넣고 시작하세요.')
 if(g.paused||playing)return
 if(g.phase!=='aim')return toast('집게가 돌아오면 움직일 수 있어요.')
 e.preventDefault()
 // 조이스틱을 잡기 전에 기계 화면에 닿은 손가락은 떼어도 뽑기나 시점 변경을 실행하지 않는다.
 viewTouches.clear()
 stickOrigin=startStick(pad.getBoundingClientRect(),e.clientX,e.clientY,e.pointerType==='touch')
 pointer=e.pointerId
 stickZone.setPointerCapture?.(pointer)
 steer(e)
})
function releaseStick(e){
 if(e.pointerId===pointer){touch.delete(pointer);pointer=null}
}
window.addEventListener('pointermove',steer)
window.addEventListener('pointerup',releaseStick)
window.addEventListener('pointercancel',releaseStick)
stickZone.addEventListener('lostpointercapture',releaseStick)
const viewTouches=new Map(),ray=new T.Raycaster()
function pinch(){const [a,b]=[...viewTouches.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{
 if(ringMode)return
 if(e.button!==0||pointer!==null||viewTouches.size>=2)return
 if(e.pointerType==='touch')e.preventDefault()
 const [first]=viewTouches.values()
 if(first){
  // Only two camera touches can start a pinch. The second finger
  // must never activate the 3D coin slot, stick or drop switch.
  if(first.stick||!first.mobile||e.pointerType!=='touch')return
  canvas.setPointerCapture(e.pointerId)
  first.pinched=true
  viewTouches.set(e.pointerId,{x:e.clientX,y:e.clientY,mobile:true,pinched:true})
  return
 }
 if(!e.isPrimary)return
 // The cosmetic kick animates only the canvas. Aim from the fixed viewport.
 const r=$('view').getBoundingClientRect()
 ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},camera)
 const target=[stick,push,slot].find(o=>ray.intersectObject(o,true).length)
 const mobile=e.pointerType==='touch'
 const action=target===push?drop:target===slot?insert:null
 if(action&&!mobile)return action()
 if(target===stick&&g.phase==='idle')return toast('코인을 넣고 시작하세요.')
 if(target===stick&&(g.phase!=='aim'||g.paused||playing))return
 canvas.setPointerCapture(e.pointerId)
 viewTouches.set(e.pointerId,{x:e.clientX,y:e.clientY,stick:target===stick,mobile,action})
}
canvas.onpointermove=e=>{
 const a=viewTouches.get(e.pointerId);if(!a)return
 const x=e.clientX,y=e.clientY,dx=x-a.x,dy=y-a.y
 if(a.stick&&(g.phase!=='aim'||g.paused||playing))return
 if(a.stick){const v=Math.hypot(dx,dy);touch.set(e.pointerId,v<4?[0,0]:[dx/Math.max(28,v),dy/Math.max(28,v)]);return}
 if(viewTouches.size===2){
 const d=pinch();Object.assign(a,{x,y});zoom=clamp(zoom*pinch()/Math.max(1,d),.75,2.35)
 }else{
 if(a.pinched)return
 if(a.mobile&&!a.dragging){
  if(Math.hypot(dx,dy)<9)return
  a.dragging=true
 }
 yaw=clamp(yaw-dx*.008,-1.48,1.48);pitch=clamp(pitch+dy*.006,-.035,.54);Object.assign(a,{x,y})
 }
 dirty=true
}
for(const event of /** @type {const} */ (['pointerup','pointercancel','lostpointercapture'])){
 canvas.addEventListener(event,e=>{
  const a=viewTouches.get(e.pointerId)
  viewTouches.delete(e.pointerId)
  touch.delete(e.pointerId)
  // A camera drag or pinch may start over the physical push button.
  if(event==='pointerup'&&a?.action&&!a.pinched&&!a.dragging&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<9)a.action()
 })
}
canvas.onwheel=e=>{e.preventDefault();if(ringMode)return;zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.75,2.35);dirty=true}
$('reset').onclick=()=>{yaw=homeYaw;pitch=homePitch;zoom=1;dirty=true}
if(navigator.maxTouchPoints)$('zoom').textContent='두 손가락으로 확대'
// Fixed steps keep grip timing and impacts independent of rendering speed.
function aim(dt){
 let a=0,b=0
 for(let [x,z] of [...touch.values(),...[...keys].map(i=>dirs[i])]){a+=x;b+=z}
 let len=Math.max(1,Math.hypot(a,b));a/=len;b/=len
 knob.style.transform='translate('+a*50+'%,'+b*50+'%)'
 stick.rotation.z=-a*.42;stick.rotation.x=b*.42
 let vx=g.vx,vz=g.vz
 g.vx+=(a*profile().speed-vx)*dt*12;g.vz+=(b*profile().speed-vz)*dt*12
 g.x=clamp(g.x+g.vx*dt,-bounds[selected].x,bounds[selected].x);g.z=clamp(g.z+g.vz*dt,-bounds[selected].z,bounds[selected].z)
 if(Math.abs(g.x)===bounds[selected].x&&g.vx*g.x>0)g.vx=0
 if(Math.abs(g.z)===bounds[selected].z&&g.vz*g.z>0)g.vz=0
 const before=Math.ceil(g.time)
 if(!advanceAimClock(g,a,b,dt))return
 const depthEnd=g.z===bounds[selected].z&&b>0?'앞쪽 끝':g.z===-bounds[selected].z&&b<0?'뒤쪽 끝':'조준 중'
 if($('coin').textContent!==depthEnd)$('coin').textContent=depthEnd
 steerCable(g,vx,vz)
 if(g.time<=5&&before!==Math.ceil(g.time))tone(850)
 if(g.time<1e-7){g.time=0;drop()}
}
function moveTo(x,z,dt,limit=Infinity){
 const dx=x-g.x,dz=z-g.z,dist=Math.hypot(dx,dz)
 const speed=Math.min(limit,g.held?1.98:2.65,Math.sqrt(11*dist),Math.max(g.t*7,Math.hypot(g.vx,g.vz)))/Math.max(.001,dist)
 const vx=dx*speed,vz=dz*speed
 g.wx-=(vx-g.vx)*.34;g.wz-=(vz-g.vz)*.34
 g.x+=vx*dt;g.z+=vz*dt;g.vx=vx;g.vz=vz
 if(dist>.013)return false
 g.twist+=.22*(vx-vz)
 g.x=x;g.z=z;g.vx=g.vz=0;return true
}
function disposePrize(toy){
 unbind(toy)
 if(toy.id>=scanStart){
  toy.obj.geometry.dispose()
  toy.obj.material[0].map.dispose()
  toy.obj.material.forEach(m=>m.dispose())
 }
}
function award(id){
 const name=types[id][0],prior=collection.get(name)||0,reward=rewards[id]+(prior?0:10)
 collection.set(name,prior+1)
 if(!prior)putPrize(shelves,name)
 window.claw?.record('win')
 points+=reward
 rounds.prize({name,reward})
}
function winSound(){[523,659,784,1046].forEach((f,i)=>tone(f,.4,i*.11))}
function collect(toy){
 toys.splice(toys.indexOf(toy),1);machine.remove(toy.obj);retired.push(toy);saveBoard()
 award(toy.id)
 refresh()
 saveGame()
 winSound()
}
const origin=()=>headPose(g,scale())
/** @returns {number} */
const opening=()=>selected===0?openJaw:-.21
let padForce=new Float32Array(12),padBend=[0,0,0]
let jaws=angles.map(opening),hits=[],liftSpeed=0,liftStart=0
const grips=new Map()
// Keep track of the upper layer during closure. A lower cushion may
// slide away before pickup. Membership alone never creates a grip.
let upperLayer=[]
function upperPrizes(){
 const p=origin(),s=scale()
 return toys.filter(t=>!t.chute&&Math.abs(t.x-p.x)<s+t.size&&Math.abs(t.z-p.z)<s+t.size&&pickupBases(t,toys).length)
}
function engage(dt){
 const p=origin(),s=scale()
 const previous=[...jaws],twist=g.twist,priorHits=hits
 jaws=jaws.map((angle,i)=>{
  const closing=g.phase==='close'
  // A loaded tip slows at the seam instead of sweeping through the
  // entire ankle before the other fingers have closed.
  const prior=hits[i]
  const caught=closing&&prior?.joint&&prior.seat>.38
  // Independent motor travel slows as each loaded pad approaches stall.
  const resistance=prior?.limitN?prior.squeezeN/prior.limitN:0
  const rate=g.pivot?.arm===i?0:caught?.16:1.12
  const wanted=closing?Math.min(.185,angle+dt*rate*(1-.46*resistance))
   :feelJaw(g,i,opening(),angle,prior,dt)
  return rimAngle(i,angle,limitJaw(i,wanted,p,s,toys,angle),p,s)
 })
 const closing=g.phase==='close'
 const raw=jaws.map((a,i)=>{
  const h=contact(i,a,p,s,toys,false,true)
  jawDrive(motors[selected],priorHits[i],h,dt,s)
  return h
 })
 // All prizes constrain motor travel. Only an actual grip on the top
 // prize can take precedence over a deeper collision underneath.
 const upper=closing&&upperLayer.length?topGrip(upperLayer,raw,jaws,p,s,motors[selected],dt,priorHits):null
 hits=raw.map((nearest,i)=>{
  const hit=upper?.[i]??nearest
  if(!hit)return null
  pressRim(hit.t,hit,dt,lipY)
  if(hit.upperOnly){
   const force=pressure(hit,s)*.4
   pressJaw(hit,force)
   if(!closing&&hit.ny<0){
    const t=hit.t,dv=force*dt/(metre*referenceKg*t.mass)
    tipTorque(hit,dv*.42,0,-1,0)
    t.vy-=dv*.45
   }
   return null
  }
  const {t,nx,ny,nz,depth}=hit
  const force=hit.squeezeN
  pressJaw(hit,force)
  if(hit.upper)pressJaw(hit.upper,pressure(hit.upper,s)*.4)
  if(!closing)swingContact(g,hit,force,dt,s)
  const seated=closing&&hit.joint&&hit.seat>.38
  const dv=force*dt/(metre*referenceKg*t.mass)
  tipTorque(hit,dv*.07/t.rig.inertia)
  const push=seated?.04:.24
  t.vy+=Math.min(0,ny)*dv
  // Tangential travel of the rotating jaw drags a caught seam.
  const rx=hit.x-p.x,rz=hit.z-p.z
  const grip=Math.min(1,depth/(compressionLimit*t.size))*t.friction
  const drag=twist*grip*dt*3
  jawPush(g,p,hit,nx*dv*push*s+rz*drag,nz*dv*push*s-rx*drag,s,motors[selected],Math.min(0,ny)*dv)
  t.squeeze=Math.max(t.squeeze||0,Math.min(.16,depth/t.size))
  return hit
 })
 if(g.phase==='close')hits.forEach((h,i)=>{
  if(!h)return
  const travel=rakeTravel(h,priorHits[i],i,previous[i],jaws[i],p,s)
  if(!travel)return
  const alone=!hits.some((other,j)=>j!==i&&other?.t===h.t)
  const lip=g.pivot?.lip&&g.pivot.arm!==i
  if(lip||alone)rollPrize(h,p,travel,dt,lip)
  if(alone)tug(h,p,travel,dt)
 })
}
function grab(dt){
 const p=origin(),s=scale()
 const tops=new Set([...upperLayer,...upperPrizes()])
 upperLayer=[]
 hits=topGrip(tops,hits,jaws,p,s,motors[selected],dt)??hits
 const touched=[...new Set(hits.filter(Boolean).map(h=>h.t))]
 const candidates=touched.map(t=>{
  const partner=touched.find(b=>braced(t,b,hits))
  return {t,force:gripFor(t,hits,p.x,p.z,false,scale(),partner)}
 }).filter(c=>c.force>0).sort((a,b)=>b.force-a.force)
 grips.clear()
 for(const {t,force} of candidates.slice(0,2)){
  const anchors=hits.filter(h=>h?.t===t)
  const joint=hangingJoint(anchors)
  const supports=joint?anchors.filter(h=>h.joint===joint.joint):anchors
  grips.set(t,{dragMass:0,caught:new Set(anchors.filter(h=>h.joint).map(h=>h.p)),bases:pickupBases(t,toys),assist:distanceAssist(t.x,t.z),joint:joint?.joint,parts:supports.map(h=>h.p),initialCount:anchors.length,x:t.x-p.x,z:t.z-p.z,y:t.y-p.y,start:t.y,force,slip:0,speed:0})
  t.vx=t.vy=t.vz=0
  t.rig.pivot=new T.Vector3()
  for(const h of supports)t.rig.pivot.add(new T.Vector3(h.x-t.x,h.y-t.y,h.z-t.z))
  t.rig.pivot.multiplyScalar(1/supports.length)
  t.rig.start=t.rig.pivot.clone()
  t.rig.pivot.applyQuaternion(t.rig.q.clone().invert())
  t.rig.angle=t.obj.rotation.z
  t.rig.pitch=t.obj.rotation.x
  t.rig.rollK=t.rig.pitchK=0
  t.rig.omega=0;t.rig.tilt=0;t.pitchSpeed=0
 }
 g.held=grips.keys().next().value||null
 liftSpeed=0;liftStart=g.y;g.haul=Math.hypot(g.x-hole.x,g.z-hole.z)
}
function releaseToy(t){
 const hold=grips.get(t)
 if(!hold)return
 grips.delete(t)
 g.held=grips.keys().next().value||null
 loss=lossLabel(g.phase,t.y-hold.start,t.size)
 if(loss){
  lossTime=frames.length*.02
  $('coin').textContent=loss
 }
 // Use the measured travel of the fabric, including rotation about the
 // grip point. Falling off a stationary tip must not inherit motor speed.
 letGo(t,hold)
 t.falling=true
}
function physics(dt){
 const p=origin()
 if(g.phase==='lower'||g.phase==='close')engage(dt)
 for(const t of toys.slice()){
  const hold=grips.get(t)
  relax(t,dt,hold)
  if(hold){
   const oldX=t.x,oldY=t.y,oldZ=t.z
   const r=t.rig
   const contacts=hits.filter(h=>h?.t===t)
   const hinge=hold.joint&&contacts.some(h=>hold.parts.includes(h.p)&&h.ny>0)?hold.joint:null
   const stuck=contacts.filter(h=>!h.sliding)
   if(!hinge&&stuck.length&&stuck.length<contacts.length)trackSupport(t,stuck,dt)
   else if(contacts.length<hold.initialCount&&!hinge)trackSupport(t,contacts,dt)
   const pivot=r.pivot.clone().applyQuaternion(r.q)
   const lever=r.com.clone().sub(pivot)
   if(t.burden>0){
    lever.x+=t.balanceX-r.com.x
    lever.z+=t.balanceZ-r.com.z
   }
   turnHeld(t,lever,contacts.length,grips.size===2,hinge,g,scale(),dt,contacts)
   if(hinge&&t.y<=t.rest+.02){
    // The deck supports the torso until the winch has taken up the slack.
    r.omega*=.48;r.tilt*=.48
   }
   if(hinge){
    // The caught panel stretches towards the finger and recovers on release.
    for(const part of hold.parts)pressJaw({t,p:part,nx:0,ny:1,nz:0},Math.min(1.25,hold.force/hold.parts.length))
   }
   pivot.copy(r.pivot).applyQuaternion(t.obj.quaternion)
   t.x=p.x+hold.x+r.start.x-pivot.x;t.z=p.z+hold.z+r.start.z-pivot.z
   t.y=Math.max(pickupFloor(t,hold),p.y+hold.y+r.start.y-pivot.y-hold.slip)
   // A caught limb can snag on the acrylic while the cable rises.
   // Resolve the wall before deriving velocity from the constrained pose.
   t.previousY=oldY
   flex(t,dt,true)
   pose(t)
   drape(t,floor,dt)
   t.rest=floor+deckHeight(t)
   t.y=Math.max(t.rest,t.y)
   const wantedX=t.x,wantedZ=t.z
   clearChuteWall(t)
   containPads(t)
   // Keep the wall correction in the hanging constraint. Otherwise the
   // same finger tries to push the prize back through the acrylic.
   hold.x+=t.x-wantedX;hold.z+=t.z-wantedZ
   t.vx=(t.x-oldX)/dt;t.vy=(t.y-oldY)/dt;t.vz=(t.z-oldZ)/dt
   const v=hold.motion??={vx:0,vy:0,vz:0}
   const follow=1-Math.exp(-dt/.045)
   v.vx+=follow*(clamp(t.vx,-4,4)-v.vx)
   v.vy+=follow*(clamp(t.vy,-6,4)-v.vy)
   v.vz+=follow*(clamp(t.vz,-4,4)-v.vz)
   if(t.x!==wantedX&&v.vx*(t.x-wantedX)<0)v.vx=0
   if(t.z!==wantedZ&&v.vz*(t.z-wantedZ)<0)v.vz=0
   t.falling=false
   t.squeeze=clamp(hold.force*.032,.035,.145)
   continue
  }
  settleOnDeck(t,dt)
  flex(t,dt,false)
  const drag=Math.exp(-dt*(t.y<=t.rest+.02?14:.24))
  t.x+=t.vx*dt;t.z+=t.vz*dt;t.vx*=drag;t.vz*=drag
  t.previousY=t.y;t.vy-=gravity*dt;t.y+=t.vy*dt
  t.roll+=t.spin*dt
  // A free toy turns immediately. Dampen the pose only on a support.
  if(t.y>t.rest+.02&&!t.bearing)t.obj.rotation.z=t.roll
  else t.obj.rotation.z+=(t.roll-t.obj.rotation.z)*dt*7
  if(t.yawSpeed){
   t.obj.rotation.y+=t.yawSpeed*dt
   t.yawSpeed*=Math.exp(-dt*(t.y<=t.rest+.02||t.bearing?8:.7))
   if(Math.abs(t.yawSpeed)<.01)t.yawSpeed=0
  }
  if(t.pitchSpeed){
   t.obj.rotation.x+=t.pitchSpeed*dt
   t.pitchSpeed*=Math.exp(-dt*(t.y<=t.rest+.02||t.bearing?12:.55))
   if(Math.abs(t.pitchSpeed)<.01)t.pitchSpeed=0
  }
  if(t.y<=t.rest+.01)t.spin*=Math.exp(-dt*5)
  else t.spin*=Math.exp(-dt*.4)
  t.squeeze=(t.squeeze||0)*Math.exp(-dt*10/t.friction)
  pose(t)
  drape(t,floor,dt)
  t.rest=floor+deckHeight(t)
  if(delivered(t,floor))collect(t)
 }
 const levels=pileLoads(toys,g.held,grips.size===2?[...grips.keys()][1]:null)
 settleStack(levels,grips,dt)
 const free=g.held?toys.filter(t=>!grips.has(t)):toys
 for(let pass=0;pass<3;pass++){
  for(let i=0;i<toys.length;i++)for(let j=i+1;j<toys.length;j++){
   const a=toys[i],b=toys[j]
   if(a.chute||b.chute)continue
   // Reject distant pairs before evaluating support, friction and the
   // nested panel contacts. Recheck each pass as the pile can move.
   const span=a.size+b.size
   const dx=a.x-b.x,dy=a.y-b.y,dz=a.z-b.z
   if(dx*dx+dy*dy+dz*dz>span*span&&a.bearing!==b&&b.bearing!==a){
    // A trailing ear or tail can reach past both body envelopes.
    if(!pass&&(a.rig.extended||b.rig.extended))brushNeighbours(a,b,grips.has(a)||grips.has(b))
    continue
   }
   if(!pass)brushNeighbours(a,b,grips.has(a)||grips.has(b))
   if(!grips.has(a)&&!grips.has(b)){
    // Vertical load and tangential slip are already resolved by the
    // support solver. A second oblique impact would scatter the bases.
    if(!pass&&a.bearing!==b&&a.second!==b&&a.third!==b&&
       b.bearing!==a&&b.second!==a&&b.third!==a)fabricContact(a,b,dt)
    separate(a,b);separateCores(a,b)
   }
   else if(g.phase==='raise'||g.phase==='carry'){
    if(grips.has(a)&&grips.has(b)){separateHeld(a,b,grips.get(a),grips.get(b));continue}
    const h=grips.has(a)?a:b,other=h===a?b:a
    if(!other.second&&other.bearing===h&&ride(other,h,pass===0?dt:0,gravity))continue
    if(!pass&&g.phase==='raise')grips.get(h).dragMass+=pullAlong(h,other,dt,gravity)
    const dx=other.x-h.x,dz=other.z-h.z,dy=other.y-h.y
    const d=Math.hypot(dx,dy,dz),gap=.62*(other.size+h.size)-d
    const overlap=gap>0?Math.min(gap,coreDepth(other,h,dx,dy,dz)):0
    if(d>.001&&overlap>0){
     compress(h,dx/d,dy/d,dz/d,overlap/h.size)
     compress(other,dx/d,dy/d,dz/d,overlap/other.size)
     // A prize sliding out first compresses the adjoining fabric.
     // Its neighbour moves only when the available give is used up.
     const give=.065*(h.size+other.size)/(h.rig.density+other.rig.density)
     const travel=Math.max(0,overlap-give)
     const impulse=travel*.18/d
     other.x+=dx*impulse;other.z+=dz*impulse
     if(!pass){
      // Push along the contact normal only while the carried toy closes
      // the gap. A retreating plush should never drag its neighbour.
      const approach=((h.vx-other.vx)*dx+(h.vz-other.vz)*dz)/d
      if(approach>0){
       const kick=Math.min(approach,travel/dt)*.74*h.mass/(h.mass+other.mass+other.burden)
       other.vx+=kick*dx/d;other.vz+=kick*dz/d
       g.wx-=kick*dx/d*other.mass/(2.4*scale()**2+h.mass)
       g.wz-=kick*dz/d*other.mass/(2.4*scale()**2+h.mass)
      }
     }
     other.vy+=Math.max(0,dy)*impulse*liftSpeed
     other.squeeze=Math.max(other.squeeze||0,Math.min(.1,overlap))
     if(other.bearing!==h){
      // A wedged toy must also overcome friction on its sides. The
      // reaction vanishes when the neighbouring cloth stops touching.
      grips.get(h).speed+=Math.max(0,dy/d)*8*overlap*dt
     }
    }
   }
  }
  if(g.phase!=='idle'&&g.phase!=='aim')resolveJaws(p,scale(),jaws,free)
  for(const t of toys){
   if(grips.has(t))continue
   if(t.bearing)t.falling=false
   clearChuteWall(t)
   containPads(t)
   if(organizing&&t.x<lipX&&t.z>lipZ&&t.y<lipY+.66*t.size&&!t.chute){
    if(lipX-t.x<t.z-lipZ)t.x=lipX+.002
    else t.z=lipZ-.002
   }else rim(t,pass===0?dt:0,lipY)
   if(t.chute){guideChute(t);continue}
   if(t.y<t.rest){
    if(t.falling&&t.vy< -2)landingRoll(t,0,0,-t.vy)
    t.falling=false
    impact(t,-t.vy)
    t.squeeze=Math.max(t.squeeze,Math.min(.15,-t.vy*.006))
    t.y=t.rest;t.vy=t.vy< -2?-t.vy*.12:Math.max(0,t.vy)
   }
  }
 }
}
const settleSteps=85
let organizing=false,stepsLeft=0
function settle(spreadWork=false){
 organizing=true;stepsLeft=settleSteps
 if(!spreadWork)settleSlice(Infinity)
}
function settleSlice(deadline){
 do{
  physics(.01)
  stepsLeft--
 }while(stepsLeft&&performance.now()<deadline)
 if(stepsLeft)return
 organizing=false
 guardCloth(g,scale(),jaws,toys,grips,opening(),floor)
}
const resting=pileRest()
let pileQuiet=false
// The ring never reads the pile. An empty, played-out board is still
// initialized and must not refill on subsequent machine switches.
let boardReady=!startOnRing
if(boardReady)loadBoard()
function tick(dt){
 g.t+=dt
 let suspended=0,offsetInertia=0
 for(const [t,h] of grips){
  const mass=t.mass+(t.burden||0)+h.dragMass
  suspended+=mass
  offsetInertia+=mass*((h.x+t.balanceX)**2+(h.z+t.balanceZ)**2)
 }
 const motor=motors[selected]
 // Give the rubber time to seat before the winch takes the full load.
 const pickup=g.phase==='raise'&&g.held?1-T.MathUtils.smoothstep(g.t,.12,.48):0
 const from=clawStep(g,scale(),jaws)
 windCable(g,motor,suspended,dt,offsetInertia)
 if(g.phase==='aim')aim(dt)
 checkPivot(g,scale(),jaws,floor)
 if(g.phase!=='lower'&&!g.pivot){
  const unwind=Math.exp(-dt*(g.phase==='close'?2:6-5.2*pickup))
  g.leanX*=unwind;g.leanZ*=unwind
 }
 impactDrive.cableStep(g,dt,scale())
 const omega2=swingStep(g,dt,scale(),bounds[selected],grips)
 if(g.phase!=='aim')guardStep(g,scale(),jaws,from,floor)
 let motorStart=clawStep(g,scale(),jaws)
 if((g.phase==='raise'||g.phase==='carry')&&!g.held){
  const p=origin(),s=scale()
  // Heavy prizes can push a loaded finger past the normal resting
  // opening, up to the mechanical stop. Free fingers still wind shut.
  jaws=jaws.map((a,i)=>returnJaw(i,a,p,s,toys,dt,s>1?openJaw:opening()))
 }
 const lastLift=g.slack>0?0:liftSpeed
 if(g.phase==='raise'){
  // A jammed upper link loads the winch until the obstruction yields.
  let drag=0
  if(g.t<.5)for(let i=0;i<3;i++){
   const h=contact(i,jaws[i],origin(),scale(),toys.filter(t=>!grips.has(t)),true)
   if(h&&h.ny>.15)drag+=h.depth/h.t.size*h.ny
  }
  const takeup=g.held?.32+.68*T.MathUtils.smoothstep(g.t,0,.22):1
  const a=14*profile().power*motor.winch/(1+.083*suspended)*(1-.58*pickup)*takeup
  liftSpeed=Math.min(2.43*motor.winch/(1+drag*7+.027*suspended),liftSpeed+a*dt,Math.sqrt(2*a*Math.max(0,6.03-g.y)))
 }
 else liftSpeed=0
 const riseStep=takeUpCable(g,liftSpeed*dt)
 if(g.held&&(g.phase==='carry'||g.phase==='raise')){
  const carry=g.phase==='carry'?g.t:-1
  const rise=(g.y-liftStart)/Math.max(.001,6.03-liftStart)
  const remaining=Math.hypot(g.x-hole.x,g.z-hole.z)
  const carried=[...grips.keys()],p=origin(),s=scale()
  const reach=grips.get(g.held).assist
  for(const t of carried)pose(t)
  // Keep winding a joint-bearing finger as compressed fabric gives way.
  // The same collision limit still stops the motor at the padded surface.
  jaws=jaws.map((angle,i)=>{
   const joint=hits[i]?.joint
   const follow=joint&&grips.get(hits[i].t)?.joint===joint
   const speed=follow?.84:.48+.25*reach
   // When the prize starts slipping, the unloaded finger closes faster
   // than one blocked by cloth. Collision limits still take precedence.
   const takeup=hits[i]?1.12:1.54
   return rimAngle(i,angle,limitJaw(i,Math.min(.185,angle+dt*(speed+(takeup-speed)*pickup)),p,s,toys,angle),p,s)
  })
  hits=jaws.map((angle,i)=>{
   const h=contact(i,angle,p,s,carried,false,true)
   if(h?.upperOnly){pressJaw(h,pressure(h,s)*.4);return null}
   jawDrive(motor,hits[i],h,dt,s)
   if(h)pressJaw(h,h.squeezeN)
   return h
  })
  const lateral=omega2*metre*Math.hypot(g.sx,g.sz)
  for(const [t,hold] of grips){
   const other=carried.find(b=>b!==t&&grips.has(b))
   const support=gripPower(g.attempt,rise,carry,motor.loss,t,hits)*(1+.19*pickup)*motor.retention*profile().power*carryPreload(hold.assist,carry,Math.max(0,g.haul-remaining),t.size)*haulSupport(g.haul,remaining,rise,carry,hold.slip/t.size,braced(t,other,hits),motor.carryRatio)
   const eccentric=Math.hypot(hold.x+t.balanceX,hold.z+t.balanceZ)
   const spinLoad=metre*g.twist*g.twist*eccentric
   const mass=t.mass+(t.burden||0)+hold.dragMass,accelY=Math.min(14,riseStep/dt/dt-lastLift/dt)*metre+cableRebound(carry)
   hold.dragMass=0
   const side=Math.hypot(lateral,spinLoad)
   // Transfer the weight as the underlying stuffing rebounds. The
   // base cannot provide support once the actual gap exceeds the nap.
   const base=pickupFloor(t,hold)
   const supported=pickup*(1-T.MathUtils.smoothstep(t.y-base,0,.07*t.size))
   const loadMass=mass*(1-.7*supported)
   const load=referenceKg*loadMass*Math.hypot(Math.max(0,9.81+accelY),side)
   const perUnit=referenceKg*loadMass/Math.max(.01,support)
   fingerFriction(t,hits,hold,load/Math.max(.01,support),perUnit*omega2*metre*g.sx,perUnit*omega2*metre*g.sz)
   catchSeam(t,hits,hold,dt)
   const moving=hold.speed>0
   const grip=gripFor(t,hits,p.x,p.z,moving,s,other)
   hold.force=pickupForce(t,hits,grip,s,pickup)
   const accel=slipRate(hold.force*support,loadMass,accelY,side,moving)
   const damping=8+napDamping(t,hits,grip,pickup)
   hold.speed=Math.max(0,hold.speed+dt*accel)/(1+dt*damping)
   const clearance=Math.max(0,g.y+hold.y-base+riseStep)
   if(hold.slip+hold.speed*dt>clearance)hold.speed=Math.min(hold.speed,riseStep/dt)
   hold.slip=Math.min(clearance,hold.slip+dt*hold.speed)
   if(!hits.some(h=>h?.t===t)||hold.slip>.32*t.size)releaseToy(t)
  }
 }
 switch(g.phase){
 case 'lower':{
 const p=origin(),s=scale()
 const stopY=hubStop(p,s,toys,floor)
 if(seatClaw(g,s,jaws,toys,floor,stopY,dt)){tone(155);change('close','집는 중')}
 motorStart=clawStep(g,s,jaws)
 break
 }
 case 'close':
 settleClose(g,scale(),jaws,toys,hits,floor,dt)
 g.close=Math.min(1,g.t/drive.dig)
 // Let a free finger finish its stroke against a single loaded side.
 // engage() still enforces the glass, rail and cloth travel limits.
 if(g.close===1&&g.t<drive.dig+.14&&finishStroke(hits,jaws))break
 if(g.close===1){for(const t of toys)pose(t);engage(dt);grab(dt);change('raise','들어 올리는 중')}
 break
 case 'raise':
 g.y=Math.min(6.03,g.y+riseStep)
 // Start drawing the trolley back once a distant prize actually lifts.
 // A slip keeps the velocity of the toy, never an artificial teleport.
 if(g.held){
  const hold=grips.get(g.held)
  const clear=clamp((g.held.y-hold.start)/g.held.size-.15,0,1)
  if(hold.assist>0&&clear>0)moveTo(hole.x,hole.z,dt,1.15*hold.assist*clear)
 }
 if(g.y>=6.029){g.y=6.03;change('carry','배출구로 이동 중')}
 break
 case 'carry':
 if(moveTo(hole.x,hole.z,dt))change('release','집게 여는 중')
 break
 case 'release':
 g.close=Math.max(0,1-g.t*3);jaws=jaws.map(a=>Math.max(opening(),a-dt*1.18))
 if(grips.size){
  const head=origin(),s=scale()
  hits=openingContacts(grips,hits,jaws,head,s)
  const open=jaws.every(a=>a<=opening()+1e-6)
  for(const t of grips.keys())if(open||!retainsPrize(t,hits,head,s))releaseToy(t)
 }
 if(g.t>1.1){
  if(toys.some(t=>t.chute))break
  if(!toys.length)fill()
  g.time=40;g.wx=g.wz=g.sx=g.sz=0
  change('idle');finishRound(loss)
  if(!resultCard?.won){tone(330);tone(247,.21,.15)}
 }
 break
 }
 pileQuiet=resting(toys,dt,g.phase==='aim'&&!grips.size)
 if(!pileQuiet)physics(dt)
 guardStep(g,scale(),jaws,motorStart,floor)
 // Tall piles can reach the open rubber tips even at travel height.
 guardCloth(g,scale(),jaws,toys,grips,opening(),floor,dt)
 if(g.phase==='idle')saveBoard()
 const head=origin(),ease=1-Math.exp(-dt/.04)
 for(let i=0;i<3;i++){
  const h=hits[i]
  const live=h&&(g.phase==='lower'||g.phase==='close'||grips.has(h.t))
  const stress=stepTread(padForce,i,live?h:null,scale(),dt)
  padBend[i]+=(bendPad(h,i,jaws[i],head,stress)-padBend[i])*ease
 }
 if(g.phase!=='idle'&&g.phase!=='aim'&&++sample%2===0)recordFrame()
}
function flexTread(pad,arm,bend){
 const prev=pad.userData.profile??=new Float32Array(4)
 let moved=Math.abs(bend-(pad.userData.bend||0))>=.00005
 const start=4*arm
 for(let k=0;k<4;k++)if(Math.abs(prev[k]-padForce[start+k])>=.0005)moved=true
 if(!moved)return
 pad.userData.bend=bend
 for(let k=0;k<4;k++)prev[k]=padForce[start+k]
 const src=tread.attributes.position,dst=pad.geometry.attributes.position
 // Keep the mounting collar fixed. The rubber widens beside the dent,
 // including the ridges, and the steel inside retains its thickness.
 for(let i=0;i<src.count;i++){
  const z=src.getZ(i),u=clamp((.106-z)/.232,0,1)
  const load=treadAt(padForce,arm,(.101-z)/.202)*clamp((.092-z)/.035,0,1)
  dst.setX(i,src.getX(i)*(1+.09*load))
  dst.setY(i,(src.getY(i)+bend*u*u*(1.5-.5*u))*(1-.26*load))
 }
 dst.needsUpdate=true
 pad.geometry.computeVertexNormals()
}
function draw(){
 const head=origin()
 claw.rotation.set(head.pitch,g.turn,head.bank,'XZY')
 rail.position.z=g.z;cart.position.x=g.x;claw.position.set(g.x+g.sx,g.y,g.z+g.sz)
 suspend(scale())
 claw.scale.setScalar(scale());fingers.forEach((a,i)=>{
  a.rotation.x=jaws[i]
  flexTread(pads[i],i,padBend[i])
 })
 push.position.y=g.phase==='lower'&&g.t<.26?.29:.4
 token.visible=g.phase==='idle'||(g.phase==='aim'&&g.t<.22)
 token.position.y=g.phase==='idle'?.33:.33-g.t*1.47
 guide.visible=mark.visible=g.phase==='aim';guide.position.set(g.x+g.sx,1.61*(1-scale()),g.z+g.sz);mark.position.set(g.x,2.088,g.z)
 clothStops(toys)
 for(let toy of toys){
 if(g.phase==='aim'){
  toy.drawnQ??=new T.Quaternion()
  toy.drawnQ.copy(toy.obj.quaternion)
  if(toy.rig.awake)for(const pad of toy.rig.parts){
   pad.drawn??=new T.Vector3()
   pad.drawn.copy(pad.delta)
  }
 }
 placePlush(toy)
 toy.drawnFill??=new T.Vector3()
 toy.drawnFill.copy(toy.fill)
 }
 updateShadows()
 updateClock()
 frame()
}
function updateClock(){
 const seconds=Math.ceil(g.time),s='00:'+String(seconds).padStart(2,'0')
 if($('time').textContent!==s){$('time').textContent=s;$('time').style.color=seconds<=5?'#ff774d':''}
}
// Compare against the last submitted frame, not the previous solver
// tick. Small displacements accumulate until they are visible.
function aimMoved(){
 if(g.t<.23||token.visible||Math.abs(g.x-cart.position.x)>.0015||Math.abs(g.z-rail.position.z)>.0015||
    Math.abs(g.turn-claw.rotation.y)>.0005||Math.abs(g.x+g.sx-claw.position.x)>.0015||
    Math.abs(g.z+g.sz-claw.position.z)>.0015)return true
 for(const t of toys){
  const o=t.obj
  // Compressed stuffing may stay awake indefinitely under a pile.
  // Redraw only if it deforms, including the final return to rest.
  if(!t.rig.deferred){
   if(!samePressure(t.rig.lastSurface,t.rig.surface,t.rig.coarse?.0025:.0015))return true
   if(t.rig.awake){
    if(!t.rig.skins)return true
    for(const pad of t.rig.parts)if(!pad.drawn||pad.delta.distanceToSquared(pad.drawn)>.000009)return true
   }else if(t.rig.skins&&!t.rig.surface&&!t.rig.deckPlane)return true
  }
  if(!t.drawnQ||Math.abs(o.position.x-t.x)>.0015||
     Math.abs(o.position.y-t.y)>.0015||Math.abs(o.position.z-t.z)>.0015||
     !t.drawnFill||t.drawnFill.distanceToSquared(t.fill)>.00000225||
     1-Math.abs(o.quaternion.dot(t.drawnQ))>2e-7)return true
 }
 return false
}
$('modal').oncancel=e=>{if(organizing)e.preventDefault()}
let last=performance.now(),acc=0,submitted=false
function loop(now){
 if(document.hidden){
  last=now;submitted=false;budget(quality,0,ringMode);requestAnimationFrame(loop);return
 }
 // A manual refill uses the same fixed solver steps as initial stock,
 // yielding between batches. Never save or render a half-filled board.
 if(organizing){
  settleSlice(performance.now()+8)
  $('stockProgress').setAttribute('value',String(settleSteps-stepsLeft))
  if(!organizing){
   saveBoard()
   $('close').toggleAttribute('disabled',false);$('modal').close();dirty=true
  }
  last=now;submitted=false;requestAnimationFrame(loop);return
 }
 let dt=Math.max(0,(now-last)/1000);last=Math.max(now,last)
 if(submitted&&!g.paused&&!capture&&!playing&&(ringArmed||g.phase!=='idle')){
  const next=budget(quality,dt,ringMode)
  if(next!==quality){quality=next;resize()}
 }else budget(quality,0,ringMode)
 if(playing){
  submitted=!g.paused
  if(submitted)playFrame(dt)
  requestAnimationFrame(loop);return
 }
 // Never push in a second time on a drop. Stop the lens at the last
 // displayed view when a player fires during the initial transition.
 const canZoom=!roundView.held&&(ringMode?ringArmed:g.phase==='aim')
 const movingLens=!g.paused&&canZoom&&focus!==Number(inside)
 if(movingLens){
  focus=lensStep(focus,inside,dt,reducedMotion.matches,coinGlide)
 }
 if(ringMode){
  submitted=dirty||movingLens||!g.paused&&ringArmed
  if(!g.paused&&ringArmed){
   const elapsed=Math.min(dt,.12)
   stepRing(carousel.shot?elapsed:impactDrive.wheelStep(wheelClock.step(elapsed)))
  }
  if(submitted)drawRing(carousel,focus)
  dirty=false;requestAnimationFrame(loop);return
 }
 // Wait for actual rest before sleeping. Freezing a moving pile makes
 // its remaining deformation restart all at once during the drop.
 const waiting=g.phase==='aim'&&!g.clockRunning&&pileQuiet&&g.t>=.24&&!keys.size&&!touch.size
 if(waiting)acc=0
 if(!g.paused&&!waiting&&g.phase!=='idle'){
 if(dt>1&&g.phase==='aim'&&g.clockRunning)g.time=Math.max(.01,g.time-(dt-1))
 acc+=Math.min(dt,1)
 // Keep the 10 ms solver step. Yield to input and drawing on overloaded
 // devices instead of blocking for up to 100 consecutive physics ticks.
 const until=performance.now()+10
 let steps=0
 while(acc>=.01&&g.phase!=='idle'){
  tick(.01);acc-=.01
  if(++steps%4===0&&performance.now()>until)break
 }
 if(g.phase==='idle')acc=0
 if(acc>.24){
  if(g.phase==='aim'&&g.clockRunning)g.time=Math.max(.01,g.time-(acc-.24))
  acc=.24
 }
 if(g.phase!=='aim'||dirty||aimMoved())dirty=true
 else updateClock()
 }
 if(volume){
 const winding=['lower','raise'].includes(g.phase)
 wire.gain.setTargetAtTime(winding&&!mute&&!g.paused?.009:0,ac.currentTime,.04)
 winch.frequency.setTargetAtTime((g.phase==='lower'?218:280+liftSpeed*24)+6*sin(76*g.t),ac.currentTime,.04)
 const speed=Math.hypot(g.vx,g.vz)
 let active=!mute&&!g.paused&&(speed>.05||['lower','raise','carry'].includes(g.phase))
 volume.gain.setTargetAtTime(active?.032:0,ac.currentTime,.035)
 motor.frequency.setTargetAtTime(76+profile().speed*5+speed*31+(g.phase==='raise'?(g.held?34:54):g.phase==='lower'?28:0)+2*sin(39*g.t),ac.currentTime,.045)
 }
 submitted=dirty||movingLens
 if(dirty)draw()
 else if(movingLens)frame(true)
 requestAnimationFrame(loop)
}
document.fonts.ready.then(()=>{if(!ringMode)dirty=true})
if(startOnRing){
 switchRing(true)
 if(renderRing)drawRing(carousel,focus)
 dirty=false
}else draw()
requestAnimationFrame(loop)
const setupRooms=trial?trialRooms:window.claw?.rooms
if(setupRooms&&$('roomButton')){
 // Tint only the illuminated strips in the outgoing copy. The cabinet,
 // fabric colours and the player's own lighting stay untouched.
 const light=new T.Vector3()
 function visitorLights(ctx,w,h){
  const lens=ringMode?renderRing.camera:camera
  const point=(x,y,z)=>{
   light.set(x,y,z)
   if(!ringMode)light.applyMatrix4(shell.matrixWorld)
   light.project(lens)
   return [(light.x+1)*w/2,(1-light.y)*h/2]
  }
  const edge=3.33,front=2.31
  ctx.save()
  ctx.globalCompositeOperation='source-atop'
  ctx.beginPath()
  function strip(x,y,z,u,v,d){
   const a=point(x,y,z),b=point(u,v,d)
   ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1])
  }
  if(ringMode){
   // Front columns and marquee of the pink clip cabinet. The plushes
   // between them keep their colours. Only the outgoing copy is tinted.
   for(const side of [-1,1]){
    strip(side*3.28,-2.46,4.094,side*3.28,4.41,4.094)
    strip(side*2.98,-2.37,3.605,side*2.98,4.34,3.605)
   }
   strip(-3.43,4.414,4.15,3.43,4.414,4.15)
   // Leave a break behind the protruding red button and its white base.
   strip(-3.42,-2.65,4.14,-3.02,-2.65,4.14)
   strip(-1.15,-2.65,4.14,3.42,-2.65,4.14)
  }else if(camera.position.z>front*depthFactor){
   for(const x of [-edge,edge])strip(x,2.1,front,x,7.4,front)
   strip(-edge,7.43,2.4,edge,7.43,2.4)
  }
  if(!ringMode&&Math.abs(camera.position.x)>3.5*widthFactor){
   const side=Math.sign(camera.position.x)*3.45
   for(const z of [-2,2.29])strip(side,2.1,z,side,7.4,z)
  }
  const depth=ringMode?lens.position.z-4.1:lens.position.distanceTo(machine.position)
  const unit=h*lens.projectionMatrix.elements[5]/(2*depth)
  const glow=ringMode?[[.41,'#16467188'],[.19,'#12bdf5'],[.07,'#cdffff']]:
   [[.33,'#ff4fa444'],[.17,'#ff62b9bb'],[.067,'#ffe1fb']]
  for(const [width,color] of glow){
   ctx.lineWidth=Math.max(1,unit*Number(width));ctx.strokeStyle=String(color);ctx.stroke()
  }
  ctx.restore()
 }
 shareFrame=setupRooms(canvas,()=>{dirty=true},(w,h,blend,id)=>
  id===ringRoomId?ringSlope(w/h,blend)*32:cabinetHeight(w,h,blend),visitorLights,roomNames,roomImpact)
}
const loading=$(trial?'trialStatus':'gameStatus')
if(loading){
 loading.remove()
 document.querySelector('main').inert=false
 document.querySelector('header').inert=false
}
}
