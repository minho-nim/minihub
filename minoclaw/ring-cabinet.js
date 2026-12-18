import {lensEase,lensHeight,ringSlope} from './round.js'
import {hangingFabric} from './ganadi-fleece.js'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {buildPlush} from './plush.js'
import {clipCount as slots,clipPitch as pitch,touch,unlock,railHeight,chuteFloor,chuteHalf,axis,halfWidth,bevel,clipTop,pivotY,pivotZ,preload,noseRise,length,tipSection,probePose,hangerY,clipAngle,prizePose} from './slot-drive.js'

// Combine fixed trim once. Leave the plate, plunger and hanging prizes independent.
function batch(root,glass=false,paint=null){
 const groups=new Map()
 root.updateMatrixWorld()
 const inverse=root.matrixWorld.clone().invert()
 root.traverse(o=>{
  if(!o.isMesh||o.material.transparent&&!glass)return
  const m=o.material
  const key=paint&&m.isMeshPhongMaterial&&!m.envMap&&!m.map?paint:m
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(o)
 })
 for(const [material,parts] of groups){
  if(parts.length<2)continue
  const pieces=parts.map(part=>{
   const geo=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone()
   if(material===paint){
    const colors=new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)part.material.color.toArray(colors,i)
    geo.setAttribute('color',new T.BufferAttribute(colors,3))
   }
   geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,part.matrixWorld))
   part.removeFromParent()
   return geo
  })
  root.add(new T.Mesh(mergeGeometries(pieces),material))
  pieces.forEach(g=>g.dispose())
 }
}

// Each of the 16 stations has identical hardware. Keep a single copy of
// each part on the GPU. The three sets move about different pivots.
function aroundWheel(wheel,template){
 batch(template)
 const pieces=[]
 template.updateMatrixWorld()
 template.traverse(part=>{
  if(!part.isMesh)return
  const copies=new T.InstancedMesh(part.geometry,part.material,slots)
  copies.frustumCulled=false
  wheel.add(copies)
  pieces.push({copies,local:part.matrixWorld})
 })
 const transform=new T.Matrix4(),m=new T.Matrix4()
 const placement=Array.from({length:slots},(_,i)=>new T.Matrix4().makeRotationY(i*pitch))
 return (i,pose)=>{
  transform.multiplyMatrices(placement[i],pose)
  for(const {copies,local} of pieces){
   copies.setMatrixAt(i,m.multiplyMatrices(transform,local))
   copies.instanceMatrix.needsUpdate=true
  }
 }
}

export function ringCabinet(stock,{put,group,mesh,box,cyl,ball,bar,texture,chrome,studio,lights}){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1,.1,48)
 const shell=group(scene),wheel=group(scene,0,railHeight,0)
 const pi=Math.PI
 const light=color=>new T.MeshBasicMaterial({color})
 const pink=light(0xff438b),ice=light(0xfff6ff),peach=light(0xffafcd)
 const gold=new T.MeshPhongMaterial({color:0xffb33c,specular:0xffe8a8,shininess:32,envMap:studio,reflectivity:.29,combine:T.MixOperation})
 const litGold=gold.clone()
 const steel=0x39435c,night=0x171528,enamel=0xfef2fa
 const acrylic=new T.MeshPhongMaterial({color:0xd4eaff,specular:0xffffff,shininess:66,
  transparent:true,opacity:.43,depthWrite:false,envMap:studio,reflectivity:.48,combine:T.MixOperation})
 lights(scene)
 put(scene,new T.PointLight(0xff518f,8,5,1.6),0,1.9,.7)
 put(scene,new T.PointLight(0xfff9ea,5,7,1.6),-1,3.8,3.1)
 put(scene,new T.PointLight(0xac72ff,6,6,1.5),2.4,.1,-2)
 const ring=(p,c,y,r,t)=>{const m=mesh(p,new T.TorusGeometry(r,t,8,80),c,0,y,0);m.rotation.x=pi/2;return m}
 function decal(p,w,h,x,y,z,paint){
  const map=texture(512,256,paint)
  return mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),x,y,z)
 }
 // A softly backlit, perforated liner, stainless corners and paired vertical LEDs.
 const liner=texture(1024,1024,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h)
  for(const [at,col] of [[0,'#161127'],[.27,'#623452'],[.48,'#aa6084'],[.67,'#604476'],[1,'#211f45']])g.addColorStop(at,col)
  c.fillStyle=g;c.fillRect(0,0,w,h)
  for(let i=0;i<w;i+=16)for(let j=0;j<h;j+=16){
   c.fillStyle='#180e243f';c.beginPath();c.arc(i,j,3,0,2*pi);c.fill()
  }
  for(const x of [85,w-85]){
   const band=c.createLinearGradient(x-90,0,x+90,0)
   band.addColorStop(0,'#fd449900');band.addColorStop(.5,'#ff519fcc');band.addColorStop(1,'#fd449900')
   c.fillStyle=band;c.fillRect(x-90,0,180,h)
  }
 })
 const back=new T.MeshBasicMaterial({map:liner})
 mesh(shell,new T.PlaneGeometry(7,8),back,0,1.3,-3.38)
 for(const s of [-1,1]){
  mesh(shell,new T.PlaneGeometry(7.5,8),back,s*3.41,1.3,.35).rotation.y=-s*pi/2
  for(const [x,z] of [[2.92,-3.23],[3.31,.32],[3.12,3.45]]){
   box(shell,steel,s*x,1.2,z,.21,7.5,.19)
   box(shell,chrome,s*(x-.063),1.2,z+.086,.128,7.5,.09)
   box(shell,pink,s*(x-.136),1.2,z+.13,.083,7.5,.04)
   box(shell,ice,s*(x-.14),1.2,z+.155,.026,7.5,.014,0)
  }
  for(let j=0;j<17;j++)box(shell,peach,s*2.57,-1.83+j*.32,-3.22,.066,.134,.04)
 }
 // Open chute. The front panel occludes the prize once it passes the lip.
 const deck=chuteFloor
 const floorMap=texture(1024,1024,(c,w,h)=>{
  c.scale(w/6.94,h/7.36);c.translate(3.47,3.48)
  const pool=c.createRadialGradient(0,-.3,.6,0,0,4.75)
  for(const [at,col] of [[0,'#855883'],[.45,'#ab91af'],[.63,'#d7b8cf'],[.88,'#9e91b7'],[1,'#6a6288']])pool.addColorStop(at,col)
  c.fillStyle=pool;c.fillRect(-3.47,-3.48,6.94,7.36)
  const rim=c.createRadialGradient(0,0,1.1,0,0,3.3)
  rim.addColorStop(0,'#20193700');rim.addColorStop(.53,'#32162e50');rim.addColorStop(1,'#391b3100')
  c.fillStyle=rim;c.fillRect(-3.47,-3.48,6.94,7.36)
  for(const side of [-1,1]){
   c.save();c.scale(side,1)
   for(const x of [1.34,2.84,3.28]){
    const band=c.createLinearGradient(x-.32,0,x+.32,0)
    band.addColorStop(0,'#ff3d9700');band.addColorStop(.38,'#ff64af8c');band.addColorStop(.5,'#ffebffcc');band.addColorStop(.62,'#ff64af8c');band.addColorStop(1,'#ff3d9700')
    c.fillStyle=band;c.fillRect(x-.32,x===1.34?1.42:-3.48,.64,7.36)
   }
   c.strokeStyle='#ffebff';c.lineWidth=.045
   for(const x of [1.82,2.04,2.26]){
    c.beginPath();c.moveTo(x+.16,2.41);c.lineTo(x,2.66);c.lineTo(x+.16,2.91);c.stroke()
   }
   c.fillStyle='#624a66'
   for(let i=0;i<11;i++)c.fillRect(2.43,.02+.085*i,.43,.039)
   c.restore()
  }
  c.clearRect(-chuteHalf,1.42,2*chuteHalf,2.48)
 })
 const floor=mesh(shell,new T.PlaneGeometry(6.94,7.36),new T.MeshBasicMaterial({map:floorMap,alphaTest:.5}),0,deck,.2)
 floor.rotation.x=-pi/2
 box(shell,night,0,deck-1.66,2.66,2.9,.09,2.45)
 const shaft=texture(128,256,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h)
  g.addColorStop(0,'#fe76af');g.addColorStop(.1,'#9a417e');g.addColorStop(.62,'#281933');g.addColorStop(1,'#110d1c')
  c.fillStyle=g;c.fillRect(0,0,w,h)
 })
 box(shell,new T.MeshBasicMaterial({map:shaft}),0,deck-.85,1.39,2.85,1.68,.06)
 for(const s of [-1,1]){
  box(shell,steel,s*1.42,deck-.85,2.63,.08,1.68,2.46)
  box(shell,chrome,s*chuteHalf,deck,2.63,.15,.09,2.49)
  box(shell,pink,s*1.36,deck-.032,2.63,.04,.12,2.46)
  box(shell,peach,s*1.371,deck-.4,2.63,.025,.042,2.43)
 }
 for(const z of [1.42,3.86]){
  box(shell,chrome,0,deck,z,2.94,.09,.12)
  box(shell,pink,0,deck+.047,z,2.73,.018,.055)
 }
 box(shell,night,0,deck-.99,3.89,7,1.94,.18)
 box(shell,chrome,0,deck-.18,3.96,7,.13,.13)
 box(shell,pink,0,deck-.3,4,7,.043,.06)
 box(shell,steel,0,4.62,0,7,.25,8)
 for(const s of [-1,1]){
  box(shell,chrome,s*3.22,.91,3.63,.14,7,.13)
  box(shell,steel,s*3.4,.91,3.68,.26,7,.17)
  box(shell,ice,s*3.17,1,3.71,.024,6.93,.024)
  box(shell,chrome,s*3.24,1.12,-1.48,.095,7,.12)
  for(let j=0;j<10;j++)box(shell,ice,s*2.28,4.46,3.5-j*.64,.29,.04,.43,.018)
 }
 box(shell,steel,0,4.55,3.64,7,.32,.19)
 box(shell,chrome,0,4.39,3.7,6.52,.097,.12)
 box(shell,peach,0,4.3,3.64,6.3,.036,.05)
 // Outside trim, marquee, coin return and prize hatch. Keep the opening
 // below the deck unobstructed all the way down to the catch bin.
 const casing=0xe3dfe5
 box(shell,casing,0,4.86,.29,7.19,.93,7.59,.12)
 box(shell,steel,0,4.88,4.12,6.95,.76,.09,.04)
 const marquee=texture(1024,128,c=>{
  c.fillStyle='#15192a';c.fillRect(0,0,1024,128)
  c.font='italic 900 94px Arial';c.textAlign='center';c.fillStyle='#fffbf6'
  c.fillText('MINOCLAW',512,96)
  for(const start of [34,878])for(let n=0;n<3;n++){
   c.fillStyle=n===1?'#ffdcef':'#ff4f9f'
   c.save();c.translate(start+n*41,64);c.rotate(.34);c.fillRect(-12,-40,24,80);c.restore()
  }
 })
 mesh(shell,new T.PlaneGeometry(6.83,.69),new T.MeshBasicMaterial({map:marquee}),0,4.88,4.175)
 box(shell,pink,0,4.414,4.095,7.07,.075,.1)
 box(shell,ice,0,4.418,4.15,6.89,.02,.02,0)
 box(shell,steel,0,-4.38,.29,6.97,.28,7.56,.07)
 box(shell,casing,0,-3.45,3.98,7.12,2.14,.14,.05)
 box(shell,night,0,-3.49,4.06,6.87,1.84,.06,.03)
 box(shell,chrome,0,-2.54,4.08,7.01,.1,.08)
 box(shell,pink,0,-2.65,4.115,6.87,.043,.04,0)
 for(const side of [-1,1]){
  box(shell,casing,side*3.44,.98,3.97,.24,6.99,.24)
  box(shell,pink,side*3.28,.98,4.03,.07,6.91,.1)
  box(shell,peach,side*3.274,.98,4.094,.022,6.85,.03,0)
  box(shell,chrome,side*3.472,-3.49,4.08,.065,1.95,.085)
  box(shell,steel,side*2.81,-4.59,3.58,.51,.21,.45)
  for(const y of [-2.82,-4.12])ball(shell,chrome,side*3.24,y,4.106,.045,.045,.026)
 }
 box(shell,chrome,0,-3.59,4.127,3.28,1.19,.11)
 box(shell,steel,0,-3.59,4.195,3.145,1.06,.058)
 box(shell,night,0,-3.58,4.23,3.03,.94,.04)
 box(shell,0x28273c,0,-3.82,4.26,2.93,.39,.045)
 box(shell,ice,0,-3.62,4.286,2.88,.026,.016,0)
 decal(shell,1.58,.72,0,-3.37,4.27,c=>{
  c.font='italic 900 108px Arial';c.fillStyle='#fff3ff';c.textAlign='center';c.fillText('PRIZE',256,173)
 })
 for(let i=0;i<6;i++)box(shell,steel,-2.41,-3.35-i*.105,4.113,.79,.039,.024,0)
 box(shell,chrome,2.45,-3.43,4.127,.73,1.07,.104)
 box(shell,steel,2.45,-3.43,4.197,.6,.93,.05)
 box(shell,night,2.45,-3.32,4.233,.114,.43,.039)
 box(shell,pink,2.45,-3.763,4.228,.38,.063,.061)
 box(shell,casing,-2.02,-2.55,4.28,1.61,.24,.71,.08)
 cyl(shell,steel,-2.02,-2.39,4.39,.36,.11)
 cyl(shell,0xe32c57,-2.02,-2.3,4.39,.301,.15)
 // Pink diffuser and flared central motor cover.
 const glow=texture(128,512,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h)
  for(const [at,col] of [[0,'#ffcddf'],[.15,'#ff679c'],[.48,'#ff397d'],[.62,'#ff94b0'],[.88,'#ffe7e8'],[1,'#fc7aa2']])g.addColorStop(at,col)
  c.fillStyle=g;c.fillRect(0,0,w,h)
 })
 const cover=new T.MeshPhongMaterial({map:glow,emissiveMap:glow,emissive:0xffffff,emissiveIntensity:.43,shininess:42,specular:0x281621})
 const profile=[[1.23,.98],[1.23,1.27],[1.21,1.39],[1.16,1.51],[1.07,1.6],[.88,1.69],[.67,1.75],[.56,1.85],[.54,2],[.54,3.43]]
 mesh(shell,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),72),cover)
 for(const [y,r,h,c] of [[3.99,.91,1.2,enamel],[3.42,.94,.11,chrome],[3.32,.77,.11,steel],[3.2,.68,.14,chrome],[3.11,.62,.05,ice],[1.07,1.26,.1,chrome],[.91,1.22,.21,steel],[.78,1.03,.1,ice],[.66,.91,.14,chrome]])cyl(shell,c,0,y,0,r,h)
 ring(shell,ice,1.22,1.23,.024)
 ring(shell,peach,.87,1.23,.032)
 // A cantilever over the rim holds the fixed vertical cylinder.
 box(shell,chrome,0,2.95,axis/2,.49,.32,axis)
 const blue=0x2779c2
 // The arrow housing stays on the crossbar. Only the rod and silicone
 // should move vertically past the lower guide.
 const arrow=new T.Shape()
 arrow.moveTo(-.36,.46)
 for(const [x,y] of [[.36,.46],[.36,-.06],[.52,-.06],[0,-.63],[-.52,-.06],[-.36,-.06]])arrow.lineTo(x,y)
 arrow.closePath()
 mesh(shell,new T.ExtrudeGeometry(arrow,{depth:.46,bevelSegments:3,bevelSize:.026,bevelThickness:.026}),blue,0,2.965,axis-.23)
 for(const side of [-1,1])ball(shell,chrome,.28*side,3.3,axis+.264,.043,.043,.02)
 for(const y of [2.68,2.81])ball(shell,steel,0,y,axis+.262,.036,.036,.017)
 cyl(shell,chrome,0,2.46,axis,.164,.11)
 const signal=light(0x401633)
 box(shell,signal,0,2.975,axis+.27,.635,.32,.022)
 const signs=['aim','hit','miss'].map(kind=>decal(shell,.58,.27,0,2.975,axis+.285,c=>{
  c.lineWidth=42;c.strokeStyle='#fff8e4';c.lineJoin='round';c.lineCap='round'
  c.beginPath()
  if(kind==='aim'){
   c.textAlign='center';c.fillStyle='#faf4e8';c.font='bold 64px Arial'
   c.fillText('BEST STOP',256,110);c.fillText('POINT',256,187)
  }
  if(kind==='hit'){c.moveTo(151,130);c.lineTo(226,202);c.lineTo(372,50)}
  if(kind==='miss'){c.moveTo(177,49);c.lineTo(335,207);c.moveTo(335,49);c.lineTo(177,207)}
  c.stroke()
 }))
 const indicator=light(0xffdd7a)
 const rod=group(scene,0,0,axis)
 cyl(rod,chrome,0,.488,0,.077,.93)
 cyl(rod,steel,0,.066,0,.124,.119)
 cyl(rod,chrome,0,.098,0,.135,.044)
 cyl(rod,indicator,0,.037,0,.129,.021)
 // Each row is one circular material section, including the end caps.
 // Use unit radii so updating the squash does not mutate the rest shape.
 const rubber=new T.MeshPhongMaterial({color:0xff5488,emissive:0x9e123b,
  shininess:18,specular:0xffd4cb,
  envMap:studio,reflectivity:.105,combine:T.MixOperation})
 const tip=mesh(scene,new T.CylinderGeometry(1,1,length,20,24),rubber,0,0,axis)
 const positions=tip.geometry.attributes.position
 const rest=positions.array.slice()
 cyl(rod,chrome,0,.008,0,.136,.034)
 cyl(rod,night,0,-.011,0,.127,.012)
 tip.frustumCulled=false
 function drive(table){
  const pose=probePose(table)
  const {y,compression}=pose
  tip.position.y=y;rod.position.y=y+length-compression
  // Vertical travel changes the mount alone. Rebuild the silicone
  // only when the strain or its sideways bend actually changes.
  const last=tip.userData.pose
  if(last&&last.compression===compression&&last.offsetX===pose.offsetX&&last.offsetZ===pose.offsetZ)return pose
  tip.userData.pose=pose
  let row,section
  for(let i=0;i<positions.count;i++){
   if(row!==rest[i*3+1]){
    row=rest[i*3+1]
    section=tipSection(pose,T.MathUtils.clamp(row+length/2,0,length))
   }
   const {radius,height,x,z}=section
   positions.setXYZ(i,x+rest[i*3]*radius,height,z+rest[i*3+2]*radius)
  }
  positions.needsUpdate=true
  tip.geometry.computeVertexNormals()
  return pose
 }
 // Like a clothespin, one long top arm pivots over the fixed lower arm.
 // The spring, shaft and the lower pad stay in the wheel's rest frame.
 const station=new T.Group(),lever=new T.Group(),pad=new T.Group()
 const resin=new T.MeshPhongMaterial({color:0xecebec,specular:0xfff7ee,shininess:39,
  envMap:studio,reflectivity:.1,combine:T.MixOperation})
 const silicone=0xaa705a,ivory=0xf6f2ea
 const seat=hangerY-railHeight
 const width=halfWidth*2
 const platter=acrylic.clone()
 platter.opacity=.60
 cyl(wheel,platter,0,-.028,0,2.47,.155)
 ring(wheel,ice,.046,2.455,.013)
 ring(wheel,platter,-.079,2.456,.035)
 ring(wheel,pink,-.105,1.92,.018)
 {
  box(station,resin,0,.096,2.116,width-.012,.09,1.21,.016)
  box(station,ivory,0,.164,pivotZ,width-.084,.20,.245,.018)
  box(station,silicone,0,seat-.034,2.616,width-.022,.068,.212,.014)
  bar(station,steel,[-halfWidth-.025,pivotY,pivotZ],[halfWidth+.025,pivotY,pivotZ],.048)
  for(const side of [-1,1]){
   const x=side*(halfWidth+.001)
   ball(station,chrome,side*(halfWidth+.025),pivotY,pivotZ,.019,.039,.039)
   const coil=mesh(station,new T.TorusGeometry(.074,.012,5,14),chrome,x,pivotY,pivotZ)
   coil.rotation.y=pi/2
   bar(station,steel,[x,pivotY,pivotZ-.075],[x,.124,pivotZ-.255],.011)
  }
 }
 batch(shell);batch(wheel,true)
 {
  box(lever,resin,0,clipTop-pivotY-.062,2.07-pivotZ,width,.124,1.31,bevel)
  // The inlay spans exactly the flat area that can support the foot.
  box(lever,0x67d8ce,0,clipTop-pivotY,axis-pivotZ,2*(halfWidth-bevel),.002,.32,0)
  for(const side of [-1,1]){
   box(lever,ivory,side*(halfWidth-.034),.067,0,.055,.226,.17,.023)
   box(lever,0x777984,side*(halfWidth-.047),clipTop-pivotY-.003,.049,.022,.006,.392,0)
   box(lever,chrome,side*(halfWidth-.047),clipTop-pivotY,.053,.011,.005,.343,0)
   bar(lever,steel,[side*(halfWidth+.001),.008,.075],[side*(halfWidth+.001),.119,.27],.011)
  }
  box(lever,resin,0,.093,.428,width-.016,.099,.214,.02)
  for(let j=-2;j<=2;j++)box(lever,ivory,.035*j,.11,.542,.019,.085,.014,0)
  box(pad,silicone,0,-.048,0,width-.022,.096,.212,.012)
 }
 const fixed=aroundWheel(wheel,station),arm=aroundWheel(wheel,lever),jaw=aroundWheel(wheel,pad)
 const hinge=new T.Matrix4(),nose=new T.Matrix4(),rubberBase=new T.Matrix4()
 function setClip(i,a){
  hinge.makeRotationX(-a).setPosition(0,pivotY,pivotZ)
  arm(i,hinge)
  rubberBase.makeScale(1,1+Math.min(preload,noseRise(a))/.096,1).setPosition(0,.05,.436)
  jaw(i,nose.multiplyMatrices(hinge,rubberBase))
 }
 const origin=new T.Matrix4()
 for(let i=0;i<slots;i++){
  fixed(i,origin)
  setClip(i,0)
 }
 let moving=-1,lastAngle=0
 const prizes=new Map(),cloth=new Map()
 const paint=new T.MeshPhongMaterial({vertexColors:true,specular:0x393147,shininess:32})
 for(const s of [-1,1])for(let j=0;j<4;j++)box(shell,indicator,s*(.43+j*.20),deck+.066,1.428,.128,.025,.04,0)
 // All prizes share one set of strings and labels. Instance the
 // rigid parts, leaving the individual cloth and lit hoops independent.
 const trim=new T.Group(),tag=new T.Group()
 for(const side of [-1,1]){
  bar(trim,0x73553d,[side*.030,0,0],[side*.053,-.385,0],.014)
 }
 bar(trim,0x73553d,[-.03,0,0],[.03,0,0],.014)
 box(tag,0x9f91d4,0,-.157,0,.243,.342,.015,0)
 ball(tag,chrome,0,-.019,.011,.019,.019,.007)
 box(tag,ice,0,-.135,.01,.172,.116,.003,0)
 for(let j=0;j<11;j++)box(tag,steel,-.071+.014*j,-.134,.013,j%3?.005:.01,.085,.003,0)
 box(tag,peach,0,-.246,.01,.158,.026,.005,0)
 batch(tag,false,paint)
 ball(trim,gold,0,-.465,0,.038)
 const stem=cyl(trim,chrome,0,0,0,.02,1)
 const tab=box(trim,0xf87998,0,0,0,.078,.102,.048)
 const rack=group(scene),hardware=[],mounted=[]
 const inverseRack=new T.Matrix4(),relative=new T.Matrix4()
 let releasing=false,swinging=false
 for(const root of [trim,tag])for(const part of root.children){
  const copies=new T.InstancedMesh(part.geometry,part.material,slots)
  copies.frustumCulled=false
  rack.add(copies)
  part.updateMatrix()
  hardware.push({copies,part,label:root===tag})
 }
 const labelPose=new T.Matrix4(),local=new T.Matrix4(),world=new T.Matrix4()
 function drawTrim(mount,id,top){
  mount.updateMatrix()
  relative.multiplyMatrices(inverseRack,mount.matrix)
  labelPose.makeRotationZ(id%2?.57:-.54).setPosition(.028,-.403,.055)
  stem.matrix.makeScale(1,top-.413,1).setPosition(0,-(top+.443)/2,0)
  tab.matrix.makeTranslation(0,-top+.025,0)
  for(const {copies,part,label} of hardware){
   const transform=label?local.multiplyMatrices(labelPose,part.matrix):part.matrix
   copies.setMatrixAt(copies.count++,world.multiplyMatrices(relative,transform))
  }
 }
 function hanger(id){
  if(prizes.has(id))return prizes.get(id)
  const mount=group(scene)
  const hoop=mesh(mount,new T.TorusGeometry(.066,.015,6,16),gold,0,-.403,0)
  const toy=group(mount)
  buildPlush(toy,stock[id].patternId)
  // Use the fabric textures, without the claw cabinet's floor, jaw and pile shader.
  toy.traverse(o=>{
   if(!o.isMesh)return
   if(!cloth.has(o.material))cloth.set(o.material,hangingFabric(o.material))
   o.material=cloth.get(o.material)
  })
  const bounds=new T.Box3().setFromObject(toy,true),size=bounds.getSize(new T.Vector3())
  const k=Math.min(1.72/size.y,.99/size.x,1.04/size.z)
  toy.scale.setScalar(k)
  toy.position.y=-.544-bounds.max.y*k
  toy.updateMatrixWorld(true)
  const ray=new T.Raycaster(new T.Vector3(0,0,0),new T.Vector3(0,-1,0))
  const top=ray.intersectObject(toy)[0]?.distance??.64
  const prize={mount,hoop,top}
  prizes.set(id,prize)
  return prize
 }
 function draw(renderer,table,aspect,zoom){
  const shot=table.shot
  const decided=shot&&shot.time>=shot.decision
  const color=shot?.clears?0x44ffcb:shot?.seated?0xffba48:0xff4735
  const sign=!decided?0:shot.seated?1:2
  signs.forEach((m,i)=>{m.visible=i===sign})
  indicator.color.setHex(decided?color:shot?0xffffff:0xffe9b4)
  pink.color.setHex(decided?color:0xff438b)
  signal.color.setHex(!decided?0x401633:shot.clears?0x006246:shot.seated?0x864715:0xb11a1e)
  litGold.emissive.setHex(decided?color:0xff9e18)
  litGold.emissiveIntensity=decided?.58:.24
  wheel.rotation.y=table.angle
  drive(table)
  const active=shot?.index??-1
  const angle=active<0?0:clipAngle(table,active)
  if(moving!==active&&moving>=0&&lastAngle)setClip(moving,0)
  if(active>=0&&(moving!==active||lastAngle!==angle))setClip(active,angle)
  moving=active;lastAngle=angle
  for(const {mount} of prizes.values())mount.visible=false
  // During ordinary rotation all hardware moves together. Refresh
  // instance data only for changed stock and an independently falling toy.
  rack.rotation.y=table.angle
  const falling=!!shot?.clears&&shot.time>=unlock
  const changed=falling||releasing||swinging||table.swingTime!=null||mounted.length!==table.ids.length||
   table.ids.some((id,i)=>mounted[i]!==(table.empty.has(i)?null:id))
  releasing=falling;swinging=table.swingTime!=null
  if(changed){
   inverseRack.makeRotationY(-table.angle)
   for(const {copies} of hardware)copies.count=0
  }
  table.ids.forEach((id,i)=>{
   const selected=shot?.index===i&&shot.time>=touch
   if(changed)mounted[i]=table.empty.has(i)?null:id
   if(id==null||table.empty.has(i))return
   const {mount,hoop,top}=hanger(id)
   hoop.material=selected?litGold:gold
   const {x,y,z,angle,tilt}=prizePose(table,i)
   mount.visible=true;mount.position.set(x,y,z)
   mount.rotation.set(0,angle,tilt,'YXZ')
   if(changed)drawTrim(mount,id,top)
  })
  if(changed)for(const {copies} of hardware)copies.instanceMatrix.needsUpdate=true
  // The wheel and plunger move under a fixed lens once the shot starts.
  const inside=lensEase(zoom)
  const mix=(a,b)=>T.MathUtils.lerp(a,b,inside)
  camera.position.set(0,mix(2.65,4.55),lensHeight(18,11.48,inside))
  camera.lookAt(0,mix(.34,.15),mix(3.7,1.85))
  camera.aspect=aspect
  const slope=ringSlope(aspect,inside)
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(slope))
  camera.updateProjectionMatrix()
  renderer.render(scene,camera)
 }
 // The outgoing preview can project the lamp positions using the same
 // camera that just drew the wheel, including replay and zoom.
 draw.camera=camera
 return draw
}
