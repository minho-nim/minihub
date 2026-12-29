import {ringPivot} from './stock/barley.js'
import {barleyMaterial} from './stock/barley-cloth.js'
import {panelGrid} from './render-budget.js'
import {applyGrain} from './cloth-grain.js'
import {brushedGanadi} from './ganadi-fleece.js'
import {cutOutfit} from './stock/collection.js'
import {ganadiKey,outfitKey,isOutfit} from './lineup.js'
import {buildGanadi} from './stock/ganadi.js'
import {cutPikachu} from './stock/pikachu.js'
import {lipX,lipZ,frontRail,frontTop,lipTop,wallX,wallZ,deckY,hole} from './cabinet.js'
import {referenceIds,prizeStitches} from './prize-patterns.js'
import {pattern as cut,embroider,hasCut,sections,station} from './sewn-patterns.js'
import {sizes,headX} from './panel-sizes.js'
import {embroidery,photoStyles} from './photo-plush.js'
import * as T from 'three'

// Surface coordinates follow the darts on a sewn plush. The front is at u=.25.
const pi=Math.PI
// Static studio renders retain full detail. The game uses these meshes only inside the cabinet.
const cabinet=typeof document!=='undefined'&&!!document.getElementById('scene')
const fabrics=['#fffaf0','#fffaf0','#ffe59d',...photoStyles.map(r=>'#'+r[1].toString(16).padStart(6,'0'))]
const faceIndex=id=>referenceIds.includes(id)?24+referenceIds.indexOf(id):id<6?id%3:id-3
// Sample the supplied pile and stitching only on the forward head panel.
// UV coordinates follow the actual sewn head, so there is no mirrored face on the back.
const swatches=new Map()
let velour
function brushedFabric(){
 if(!velour){
  // A seamless, unlit patch of real pile from below the eyes. Reuse across the suits.
  const pixels=swatches.get(16),tile=new Uint8Array(64*64*4)
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
   const k=(y*64+x)*4
   const grain=pixels[((123+y)*512+227+x)*4+1]
   tile[k]=tile[k+1]=tile[k+2]=Math.max(120,Math.min(255,231+(grain-223)*1.5))
   tile[k+3]=255
  }
  const map=new T.DataTexture(tile,64,64)
  map.wrapS=map.wrapT=T.MirroredRepeatWrapping
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.needsUpdate=true
  velour=details.clone();velour.map=map;velour.onBeforeCompile=details.onBeforeCompile
  velour.emissive.setRGB(.009,.008,.006)
 }
 return velour
}
export async function loadStitches(id,src){
 if(id!==16&&id!==20)return
 const photo=new Image()
 photo.src=src
 await photo.decode()
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const c=canvas.getContext('2d',{willReadFrequently:true})
 c.drawImage(photo,0,0,512,512)
 swatches.set(id,c.getImageData(0,0,512,512).data)
}
// Only the natural fleece is neutral. Keep dark stitching and coloured clothing.
const whiteFleece=id=>(id>=16&&id<=21)||id===24||id===25
const makeSkin=(kind,belly=false)=>{
 const canvas=document.createElement('canvas')
 // A mobile face generally covers fewer than 150 CSS pixels. Bake on the
 // same 512 x 256 weave as its body, keeping the studio panels full size.
 const small=typeof matchMedia==='function'&&matchMedia('(max-width:760px)').matches
 const factor=cabinet?(belly||small ? .5 : 1):1.5
 canvas.width=1024*factor;canvas.height=512*factor
 const c=canvas.getContext('2d',{willReadFrequently:true})
 c.scale(factor,factor)
 c.fillStyle=fabrics[kind]
 c.fillRect(0,0,1024,512)
 const ellipse=(x,y,w,h,color,turn=0)=>{
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,turn,0,pi*2);c.fill()
 }
 const line=(color,width,draw)=>{
  c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();draw();c.stroke()
 }
 if(kind>=24)prizeStitches(referenceIds[kind-24],c,ellipse,belly)
 else if(belly&&kind===23){
  c.fillStyle='#f4a7b7'
  c.fillRect(0,0,1024,144)
  c.fill(new Path2D('M86 100H426L321 274L256 180L191 274Z'))
 }else if(belly&&(kind===19||kind===20)){
  const navy=kind===19?'#073f9e':'#233858'
  c.fillStyle=navy;c.fillRect(0,0,1024,512)
  const seam=(x,y,a,b)=>line('#0c162f',4,()=>{c.moveTo(x,y);c.lineTo(a,b)})
  if(kind===20){
   for(const y of [144,200,260,320,388])seam(0,y,1024,y)
   for(const s of [-1,1])seam(256+s*66,339,256+s*132,294)
  }else{
   c.font='bold 99px serif';c.strokeStyle='#10132a';c.lineWidth=13
   c.strokeText('K',307,287);c.fillStyle='#ffd446';c.fillText('K',307,287)
  }
  seam(228,0,228,400);seam(277,0,277,400)
  for(let j=0;j<4;j++)ellipse(253,156+j*64,11,11,kind===19?'#fffbef':'#101f33')
  c.fillStyle=kind===19?'#172641':'#fff9e9';c.fillRect(0,kind===19?344:377,1024,168)
  if(kind===19){
   c.fillRect(0,0,1024,116)
   c.setLineDash([12,4])
   line('#fcf7ed',3,()=>{c.moveTo(0,369);c.lineTo(1024,369)})
   c.setLineDash([])
   line('#11172c',5,()=>{c.moveTo(257,344);c.lineTo(257,512)})
  }
 }else if(kind>=12)embroider(kind+3,c,ellipse,line)
 else if(belly){
  const k=kind-3
  const shades=['#fff9ee','#b9d580','#fff5dd','#ffea95','#f9dda1','#195291','#fff9f5','#ffca34','#ab8ade']
  const bib=new Path2D([
   'M192 0 Q106 240 146 372 Q256 524 366 372 Q406 240 320 0Z',
   'M30 0H482L256 255Z',
   'M143 0H369Q433 346 256 407Q79 346 143 0Z',
   'M256 119C395 119 411 302 381 389Q350 446 256 454Q162 446 131 389C101 302 117 119 256 119Z',
   'M37 0H475V512H37Z',
   'M0 0H1024V512H0Z'
  ][k]??'M0 0H1024V512H0Z')
  c.fillStyle=shades[k];c.fill(bib)
  c.strokeStyle='#58281242';c.lineWidth=3;c.stroke(bib)
  c.setLineDash([3,4]);c.strokeStyle='#fffbdfab';c.lineWidth=1.6;c.stroke(bib);c.setLineDash([])
  if(k===4){
   for(const y of [194,288,378]){
    const seam=()=>{c.moveTo(38,y-46);c.quadraticCurveTo(256,y+46,474,y-46)}
    line('#6c351c44',10,seam);line('#895532',4,seam)
   }
   line('#74421d',4,()=>{c.moveTo(256,50);c.lineTo(256,467)})
  }
  if(k===7){
   c.fillStyle='#eaa42f';c.fillRect(0,335,1024,12)
   c.fillStyle='#fffdfa';c.font='bold 38px sans-serif';c.textAlign='center'
   c.fillText('Pochacco',256,268)
   c.fillStyle='#fffdfa';c.fillRect(0,348,1024,164)
  }
  if(k===5){
   c.fillStyle='#ec3544';c.fillRect(0,0,1024,208)
   c.fillStyle='#ffffff';for(const v of [105,166])c.fillRect(0,v,1024,31)
   c.fillStyle=shades[k];for(const x of [121,341])c.fillRect(x,0,50,230)
  }
 }else{
 if(kind===1){
  c.fillStyle='#81b4df'
  c.beginPath();c.moveTo(0,0);c.lineTo(1024,0);c.lineTo(1024,210);c.lineTo(512,210)
  c.bezierCurveTo(420,250,340,135,256,110)
  c.bezierCurveTo(172,135,92,250,0,210)
  c.closePath();c.fill()
 }
 // Fold shadows along the side and rear panels.
 for(const x of [0,512,768,1024]){
  const seam=c.createLinearGradient(x-7,0,x+7,0)
  for(const [v,a] of [[0,0],[.4,.07],[.5,.26],[.6,.07],[1,0]])seam.addColorStop(v,'rgba(96,59,38,'+a+')')
  c.fillStyle=seam;c.fillRect(x-7,0,14,512)
  c.setLineDash([3,4]);line('#fff7dc94',1,()=>{c.moveTo(x+2,45);c.lineTo(x+2,467)});c.setLineDash([])
 }
 // Curved crown darts pull the sides in where the ears meet the panel.
 for(const side of [-1,1]){
  const dart=()=>{
   c.moveTo(256+side*216,38)
   c.bezierCurveTo(256+side*162,99,256+side*158,140,256+side*191,189)
  }
  line('#5935280a',14,dart);line('#59352815',6,dart);line('#53332836',1.8,dart)
  c.save();c.translate(side*2,0);c.setLineDash([4,3])
  line('#fff7e493',1.3,dart);c.restore()
 }
 if(kind>=3)embroidery(kind-3,c,ellipse,line)
 else{
 const ink='#462d30'
 for(const side of [-1,1]){
  const x=256+side*65,y=269
  const blush=256+side*97
  ellipse(blush,298,34,20,'#ff9ba332')
  ellipse(blush,298,30,17,'#ffa4ae')
  for(let j=-1;j<2;j++){
   const sx=blush+12*j
   line(ink,4.7,()=>{c.moveTo(sx-1,292);c.lineTo(sx+1,303)})
  }
  if(kind===3){
   line(ink,7,()=>{c.moveTo(x-15,y);c.quadraticCurveTo(x,y+14,x+15,y)})
   continue
  }
  if(kind===4){
   ellipse(x,y,10,15,ink);ellipse(x-2,y-5,3,4,'#fff')
   continue
  }
  ellipse(x,y+1,17,22,'#7b494932')
  ellipse(x,y,15,20,ink)
  ellipse(x-3,y-8,6,5,'#fff')
  line('#fff3e9',3,()=>{c.moveTo(x-5,y+11);c.quadraticCurveTo(x,y+15,x+5,y+11)})
  const brow=256+side*59
  line(ink,5.4,()=>{c.moveTo(brow-13,217+side*2);c.quadraticCurveTo(brow,213,brow+12,218-side*2)})
 }
 if(kind===5)ellipse(256,279,10,7,ink)
 if(kind===2||kind===4){
  ellipse(256,306,10,13,ink);ellipse(256,309,7.3,8,'#f18583')
 }
 if(kind===3)ellipse(256,294,7,5,ink)
 else if(kind!==4)line(ink,5.7,()=>{
  c.moveTo(231,285);c.bezierCurveTo(234,301,248,298,256,287)
  c.bezierCurveTo(262,298,277,301,281,285)
 })
 }
 }
 // The seam runs over the crown and below the smile. It fades before
 // crossing the embroidery, like a centre panel joined with a hidden stitch.
 if(kind>=3){
  const join=(x,from,to)=>{
   const trace=()=>{c.moveTo(x,from);c.bezierCurveTo(x+2,from+14,x-2,to-19,x,to)}
   line('#693f2311',10,trace);line('#59352830',3,trace)
   c.save();c.translate(2,0);c.setLineDash([3,2]);line('#fffcec91',1.8,trace);c.restore()
  }
  if(kind===6&&!belly){join(256,0,512);join(768,0,512)}
  else if(!belly&&kind<8){
   join(256,0,kind===5?123:kind===7?182:155)
   join(256,kind===6?391:360,512)
  }
  if(belly)for(const x of [69,443])join(x,0,512)
 }
 // Bake the comb direction and embroidery relief once. Mipmaps keep the
 // short fibres from shimmering when the camera pulls back.
 const w=canvas.width,h=canvas.height
 const pix=c.getImageData(0,0,w,h),data=pix.data
 const sample=kind>=13&&kind<=18?swatches.get(kind===17?20:16):null
 if(kind>=13&&kind<=18&&!sample)throw Error('가나디 자수 원본을 불러오지 못했어요.')
 if(sample){
  for(let row=0;row<h;row++){
   const t=Math.PI*row/h,y=Math.cos(t),width=Math.sin(t)*(1-.06*y+.08*y*y)
   // Align the eyes, nose and mouth independently with the turn sheet.
   const v=y*(1.05-.05*y*y)
   const sy=Math.round(v>.3?86-(v-.3)*86:v>0?130-v*147:v>-.438?130-v*217:225-(v+.438)*121)
   for(let col=0;col<w/2;col++){
    const x=-Math.cos(2*Math.PI*col/w)*width
    // Only transfer the face. The photo includes a dark ear fold just
    // outside each eye, but the 3D ears already cast their own shadows.
    const temple=kind===17?.588:.551
    const weight=1-T.MathUtils.smoothstep(x*x+y*y,.56,.85)
    const mask=1-T.MathUtils.smoothstep(Math.abs(x),temple,temple+.075)
    if(weight<=0)continue
    const sx=Math.round(259+x*(v>0?136:127)-Math.sign(x)*Math.exp(-((Math.abs(x)-.5)**2)*130)*((Math.abs(x)-.5)*34)),from=(sy*512+sx)*4,to=(row*w+col)*4
    if(sample[from+3]<245||data[to+1]<100)continue
    // Continue the same nap past the mask with an unmarked cheek swatch.
    const clean=((123+Math.round(Math.abs((sy%116)-58)))*512+218+Math.abs((sx%144)-72))*4
    const fiber=T.MathUtils.smoothstep(sample[from+1],97,185)
    for(let k=0;k<3;k++){
     const fur=sample[clean+k]
     const shade=fur+(sample[from+k]-fur)*mask
     // The reference includes the illumination of the original muzzle.
     // Retain the dark embroidery, remove the second shadow on light pile.
     const thread=shade*(k===0?1.047:k===1?1.094:1.109)
     const neutral=249+(shade-217)*.36
     data[to+k]+=(T.MathUtils.lerp(thread,neutral,fiber)-data[to+k])*weight
    }
   }
  }
 }
 const relief=applyGrain(data,w,h,whiteFleece(kind+3))
 c.putImageData(pix,0,0)
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 const bumpMap=new T.DataTexture(relief,w,h,T.RedFormat)
 bumpMap.flipY=true;bumpMap.generateMipmaps=true
 bumpMap.magFilter=T.LinearFilter;bumpMap.minFilter=T.LinearMipmapLinearFilter
 bumpMap.needsUpdate=true
 return {map:texture,bumpMap,bumpScale:.54}
}

function panel(head,cut='',profile=-1){
 const cols=cabinet?(head?26:18):56,rows=cabinet?(head?18:12):36
 const geo=new T.SphereGeometry(1,cols,rows)
 if(cabinet)geo.userData.grids=[panelGrid(geo)]
 const pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  if(cut){
   const [level,w,d,,forward]=station(cut,Math.acos(T.MathUtils.clamp(y,-1,1))/pi)
   const r=Math.hypot(x,z)||1
   const fold=1-.026*Math.exp(-((z/r)**2)*100)
   pos.setXYZ(i,x/r*w*fold,level,z/r*d*(z>0?1:.96)+forward)
   continue
  }
  if(profile>=0){
   // Broader neck seam and lower cheeks. Keep the polar UVs of the embroidery.
   const n=y<0?(profile===27?2.64:2.6):(profile===27?2.39:2.16)
   const r=Math.hypot(x,z)||1
   const section=Math.pow(Math.max(0,1-Math.pow(Math.abs(y),n)),1/n)
   const fold=1-.014*Math.exp(-((z/r)**2)*105)
   pos.setXYZ(i,x/r*section*fold*(1-.039*y),y,z/r*section*(1-.02*y))
   continue
  }
  // Slight puckering along the joined panels, strongest near the side seam.
  const gather=.5+.5*Math.cos(y*38+2*x)
  const seam=Math.exp(-(z*z)*200)*(.021+.009*gather)
  const dart=head&&z>0&&y>.25?.016*Math.exp(-((Math.abs(x)-.78+.35*(y-.63))**2)*145-((y-.66)**2)*12):0
  const width=1-(head?.12:.145)*y+.065*y*y-seam
  const cheek=head&&z>0?.048*Math.exp(-((Math.abs(x)-.5)**2+(y+.22)**2)*13):0
  const eye=head&&z>0?.029*Math.exp(-((Math.abs(x)-.382)**2+(y+.08)**2)*72):0
  pos.setXYZ(i,x*width,y*(1.05-.05*y*y),z*(1-.068*y-seam+cheek-eye-dart))
 }
 geo.computeVertexNormals()
 // Weld the normal at the UV seam without wrapping the embroidery across it.
 const normals=geo.attributes.normal
 for(let j=0;j<=rows;j++){
  const i=j*(cols+1),u=i+cols
  const n=new T.Vector3().fromBufferAttribute(normals,i).add(new T.Vector3().fromBufferAttribute(normals,u)).normalize()
  for(const k of [i,u])normals.setXYZ(k,n.x,n.y,n.z)
 }
 const colors=[]
 for(let i=0;i<pos.count;i++){
  const x=Math.abs(pos.getX(i)),y=pos.getY(i),z=pos.getZ(i)
  const contact=(cx,cy,cz,r)=>Math.exp(-((x-cx)**2+(y-cy)**2+(z-cz)**2)/r)
  const cotton=cut==='plushChest'||cut==='cuddleBody'||cut==='roundBelly'||cut==='pearBody'
  const shade=cotton?1-.1*contact(.76,.07,.62,.15)-.08*contact(.5,-.7,.56,.12)-.07*Math.max(0,y):head?1-.24*contact(.64,.72,0,.066)-.18*contact(.48,-.86,.41,.09):
    1-.52*contact(.78,-.08,.67,.19)-.55*contact(.49,-.69,.56,.16)-.36*contact(.04,.19,1,.21)-.38*Math.max(0,y)
  colors.push(shade,shade**1.08,shade**1.15)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 return geo
}
const head=panel(true),body=panel(false,'seatedBody'),torsoPanels=new Map()
const baseFabrics=fabrics.length
const faces=[],torsos=[]
const cloth=new T.MeshPhongMaterial({color:0xfffaf3,vertexColors:true,shininess:5,specular:0x100f0e})
// A face costs half a million fibre samples. Bake a panel only when a
// prize on this board actually wears it. Late materials share the same
// cabinet shader as the patches initialized by shadePlush.
function preparePanels(kind,body){
 if(kind>=baseFabrics)return
 if(!faces[kind]){
  faces[kind]=new T.MeshPhongMaterial({...makeSkin(kind),vertexColors:true,shininess:6,specular:0x151010})
  faces[kind].onBeforeCompile=details.onBeforeCompile
 }
 if(body&&!torsos[kind]){
  torsos[kind]=kind>=3?new T.MeshPhongMaterial({...makeSkin(kind,true),vertexColors:true,shininess:5,specular:0x100f0e}):
   Object.assign(cloth.clone(),{color:new T.Color(fabrics[kind])})
  torsos[kind].onBeforeCompile=details.onBeforeCompile
 }
}
// Rounded crown and a fuller lower cheek, matched to the six plush portraits.
const puppy=head.clone()
const points=puppy.attributes.position
for(let i=0;i<points.count;i++){
 const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
 points.setXYZ(i,x*(1+.055*y+.106*y*y),y,z*(1+.12*y*y))
}
puppy.computeVertexNormals()
// Use the studio cut with fewer rings and without individual strands.
// Three shared meshes preserve the core axes and the limb weights used by soft-body.
const cabinetCuts=new Map()
function sewStudioCut(parent,id){
 const {head,headZ,body}=cut(id)
 const key=ganadiKey(id)
 const barley=outfitKey(id)?.startsWith("barley")
 const frames=[head,body,[1,1,1,0]]
 if(outfitKey(id)==='barleyMiffy')frames.push([1,1,1,0])
 if(!cabinetCuts.has(id)){
  const groups=frames.map(()=>({positions:[],normals:[],colors:[],indices:[],seams:[],napRest:[],grids:[],tex:[],lenses:null}))
  function panel(name,geo,tint,paint,nap=false){
   const seam=({ear:1,tail:2,paw:3,foot:4})[name]||0
   const group=groups[name==='charm'?3:seam?2:['body','stripe','outfit'].includes(name)?1:0]
   const offset=group.seams.length
   if(barley&&name==='eye')(group.lenses??=[]).push([offset,geo.attributes.position.count])
   const grid=!seam&&panelGrid(geo,offset)
   if(grid)group.grids.push(grid)
   const {position,normal}=geo.attributes
   const color=new T.Color(tint)
   // Shared cuts carry embroidery and fabric in one mesh. Leave small
   // appliqués, eyes and thin stitched lines smooth. Keep the coloured
   // hood and the main panels brushed, with a shorter nap on uniforms.
   let pile=nap?1:0
   if(!key){
    geo.computeBoundingBox()
    const size=geo.boundingBox.getSize(new T.Vector3())
    const area=Math.max(size.x*size.y,size.x*size.z,size.y*size.z)
    if(area>.016&&Math.max(color.r,color.g,color.b)>.045){
     pile=name==='outfit'||name==='stripe' ? .48 : 1
    }
   }
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const factor=paint?paint(x,y,z,color,i):1
    if(barley){
     group.tex.push(geo.attributes.uv.getX(i),geo.attributes.uv.getY(i))
     const rest=geo.attributes.napRest
     group.napRest.push(rest.getX(i),rest.getY(i),rest.getZ(i),rest.getW(i))
    }else group.napRest.push(x,y,z,pile)
    group.positions.push(x,y,z)
    group.normals.push(normal.getX(i),normal.getY(i),normal.getZ(i))
    group.colors.push(factor*color.r,factor*color.g,factor*color.b)
    // The paws and belly share one surface. Keep the seam anchored
    // at the shoulder while letting the end of the paw follow the arm.
    const limb=key&&name==='body'&&key!=='post'
    group.seams.push(limb&&y<-.69?4:limb&&Math.abs(x)>.32?3:seam)
   }
   if(geo.index)for(const i of geo.index.array)group.indices.push(offset+i)
   else for(let i=0;i<position.count;i++)group.indices.push(offset+i)
   geo.dispose()
  }
  if(key)buildGanadi(parent,key,panel)
  else if(isOutfit(id))cutOutfit(outfitKey(id),true,panel)
  else cutPikachu(panel,true)
  cabinetCuts.set(id,groups.map(({positions,normals,colors,indices,seams,napRest,grids,tex,lenses},i)=>{
   const [w,h,d,y]=frames[i],geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   geo.setIndex(indices)
   geo.translate(0,-y,i===0?-headZ:0).scale(1/w,1/h,1/d)
   if(i===3)geo.translate(-ringPivot[0],-ringPivot[1],-ringPivot[2])
   if(barley)geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
   geo.setAttribute('napRest',new T.Float32BufferAttribute(napRest,4))
   geo.userData.seams=Uint8Array.from(seams)
   geo.userData.grids=grids
   if(lenses)geo.userData.lenses=lenses
   return geo
  }))
 }
 cabinetCuts.get(id).forEach((geo,i)=>{
  const mesh=new T.Mesh(geo,barley?barleyMaterial(details):brushedGanadi(details,true)),[w,h,d,y]=frames[i]
  mesh.scale.set(w,h,d)
  mesh.position.set(0,y,i===0?headZ:0)
  if(i===3){
   mesh.position.fromArray(ringPivot)
   mesh.userData.charm=true
  }
  parent.add(mesh)
 })
}

export function sewExtra(parent,id){
 if(id===29||ganadiKey(id)||isOutfit(id))return sewStudioCut(parent,id)
 const {head:h,headZ,body:b,fur,suit,pieces,torsoCut}=cut(id)
 const kind=faceIndex(id)
 const shared=[17,18,21].includes(id)?16:id===25?24:id
 const key=faceIndex(shared)
 preparePanels(key,false)
 if(!faces[key]){
  fabrics[key]=whiteFleece(id)?'#ffffff':'#'+fur.toString(16).padStart(6,'0')
  faces[key]=new T.MeshPhongMaterial({...makeSkin(key),vertexColors:true,shininess:5,specular:0x151010})
  faces[key].onBeforeCompile=details.onBeforeCompile
 }
 fabrics[kind]=fabrics[key];faces[kind]=faces[key]
 const updated=referenceIds.includes(id)
 const profile=id===27?'wideJaw':'roundJaw'
 if(updated&&!torsoPanels.has(profile))torsoPanels.set(profile,panel(true,'',id))
 const face=new T.Mesh(updated?torsoPanels.get(profile):id>=16&&id<=21?puppy:head,faces[kind])
 face.scale.set(...h.slice(0,3));face.position.set(0,h[3],headZ)
 const jacket=id<=2||id===28||id===22||id===23||id===7||id===9||id===26
 preparePanels(kind,jacket)
 if(jacket&&!torsos[kind]){
  torsos[kind]=id===1&&torsos[24]?torsos[24]:new T.MeshPhongMaterial({...makeSkin(kind,true),vertexColors:true,shininess:4,specular:0x131112})
  torsos[kind].onBeforeCompile=details.onBeforeCompile
 }
 if(!torsoPanels.has(torsoCut))torsoPanels.set(torsoCut,panel(false,torsoCut))
 const torso=new T.Mesh(torsoPanels.get(torsoCut),jacket?torsos[kind]:details)
 torso.userData.tint=new T.Color(suit)
 torso.scale.set(...b.slice(0,3));torso.position.y=b[3]
 parent.add(face,torso)
 if(!decor.has(id)){
  if(id===7||id===26){
   for(const s of [-1,1]){
    const x=s*(id===7?.208:.211),z=id===7?.218:.204
    const arc=[[-.06,-.858,-.011],[-.041,-.867,-.004],[0,-.869,0],[.041,-.867,-.004],[.06,-.858,-.011]]
    sweep(parent,0x30212a,arc.map(([u,v,w])=>[x+u,v,z+w,.0065]))
    sweep(parent,0x30212a,[[x,-.87,z,.006],[x,-.85,z+.005,.006],[x,-.836,z+.008,.005]])
   }
  }
  if(id===9){
   sweep(parent,fur,[[0,-.433,-.12,0],[0,-.517,-.418,.149],[0,-.61,-.683,.118],
    [.047,-.537,-.86,.096],[.075,-.368,-.947,.069],[.086,-.26,-.957,0]],1,2,0xffe69a)
  }
  // Follow the surface of the stuffed tail with one continuous embroidered curl.
  if(id===23||id===24||id===25){
   const large=id===23
   for(const side of large?[-1,1]:[-1]){
    const path=Array.from({length:24},(_,i)=>{
     const t=i*.385,r=.1+.029*i
     if(large)return [.055+side*.215*Math.sqrt(1-r*r),
      -.27+.351*r*Math.cos(t),-.612+.344*r*Math.sin(t),i===0||i===23?0:.033]
     return [.185*r*Math.sin(t),
      -.55+.185*r*Math.cos(t),
      -.299+side*.162*Math.sqrt(1-r*r),
      i===0||i===23?0:.022]
    })
    sweep(parent,large?0xd1af71:0xe6dacc,path,.65,2)
   }
  }
  for(const p of pieces){
   const part=stuffed(parent,p.color,p.x,p.y,p.z,p.w,p.h,p.d,p.shape)
   part.rotation.z=p.angle
   if(p.kind==='ear'||p.kind==='earTip'||p.shape.startsWith('earPatch')||
      (id===22&&p.color===0xff822b))part.userData.seam=1
   else if(p.kind==='tail'||(id===9&&p.shape==='cat'&&p.z<-.9)){
    part.userData.seam=2
    // The tips and lining of the flame share one sewn attachment.
    if(id===9)part.userData.centres=[.086,-.214,-.948]
   }
   else if(p.kind==='arm'||p.shape==='cuff')part.userData.seam=3
   else if(p.kind==='foot')part.userData.seam=4
   if(p.shape==='claw')part.rotation.x=-.79
   if(p.shape==='sleevedPaw'||p.shape==='rabbitEar'){
    // Use one unbroken surface from shoulder through cuff to paw.
    part.geometry=part.geometry.clone()
    const {position,color}=part.geometry.attributes
    const trim=new T.Color(p.shape==='rabbitEar'?0xf4ab9e:id===14?0xb599db:0xfa9cba)
    for(let i=0;i<position.count;i++){
     const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
     const accent=p.shape==='rabbitEar'?z>0&&x*x/.35+(y-.05)**2/.62<1:y>=.02
     const tint=accent?trim:part.userData.tint
     color.setXYZ(i,color.getX(i)*tint.r,color.getY(i)*tint.g,color.getZ(i)*tint.b)
    }
    part.userData.tint.setHex(0xffffff)
   }
   if(p.shape==='cuff'&&!cabinet){
    for(let j=0;j<22;j++){
     const angle=2*pi*j/22
     const thread=stuffed(parent,0xe2dfda,0,0,0,.012,.0024,.0024,'bead')
     thread.position.set(.118*Math.sin(angle),0,.122*Math.cos(angle)).applyEuler(part.rotation).add(part.position)
     thread.rotation.set(0,angle,p.angle,'ZYX')
     thread.userData.thread=true
     thread.userData.seam=3
    }
   }
   if(p.shape==='sock'||p.shape==='plume'||p.shape==='ankle'){
    // Sew the colour break into the surface so no second shell can poke through.
    const geometry=part.geometry=part.geometry.clone()
    const {color,uv}=geometry.attributes
    const tip=new T.Color(p.shape==='plume'?0xffedbc:id===7?0xc0dc8c:id===22?0xfffdf6:id===23?0xffdc85:0xf4aaba)
    for(let i=0;i<color.count;i++){
     const row=1-uv.getY(i)
     const accent=p.shape==='plume'?row<=.45:p.shape==='ankle'?row>.68:row>=.65
     const tint=accent?tip:part.userData.tint
     color.setXYZ(i,tint.r*color.getX(i),tint.g*color.getY(i),tint.b*color.getZ(i))
    }
    part.userData.tint.setHex(0xffffff)
   }
   if(p.shape.startsWith('earPatch'))part.userData.patch=true
  }
 }
 finish(parent,id)
}
export function sew(parent,id){
 const kind=faceIndex(id)
 preparePanels(kind,true)
 const face=new T.Mesh(head,faces[kind])
 face.position.y=.214;face.scale.set(.711,.613,.616)
 const torso=new T.Mesh(body,torsos[kind])
 torso.position.y=-.38;torso.scale.set(.49,.482,.443)
 if(id>=6){
  const [w,h,y,tw,th,ty]=sizes[id-6]
  face.scale.set(w,h,w*.905);face.position.y=y
  face.rotation.z=[-.073,-.121,.108,-.105,.065,-.045,.05,-.052,.032][id-6]
  face.position.z=.102
  if(id<=11){
   face.position.x=headX[id-6]
   face.rotation.x=[-.036,.02,-.049,-.047,.123,.071][id-6]
  }
  torso.scale.set(tw,th,tw*.98);torso.position.y=ty
 }
 parent.add(face,torso)
}
export function shadePlush(centers,jawShadows,jawSpan,treadSpan,jawElbows,jawRoots,jawBases,treadLoads){
 // Use the same contact field for sewn prizes and photo meshes. These
 // uniforms come from the current pose, including recorded replay poses.
 function links(shader){
   shader.uniforms.jaws={value:jawShadows}
   shader.uniforms.jawSpan={value:jawSpan}
   shader.uniforms.treadSpan={value:treadSpan}
   shader.uniforms.treadLoad={value:treadLoads}
   shader.uniforms.jawElbows={value:jawElbows}
   shader.uniforms.jawRoots={value:jawRoots}
   shader.uniforms.jawBases={value:jawBases}
   shader.vertexShader=`
    uniform vec4 jaws[3],treadSpan[3],treadLoad[3];
    uniform vec3 jawSpan[3],jawElbows[3],jawRoots[3],jawBases[3];
    // Project only the last layer of fabric after the joint and contact
    // deformations. The real deck is open over the rectangular prize shaft.
    vec3 cabinetSkin(vec3 p){
     vec2 bounds=vec2(${wallX.toFixed(6)},${wallZ.toFixed(6)});
     if(p.y<${frontTop.toFixed(6)})bounds.y=${(frontRail-.011).toFixed(6)};
     p.xz=clamp(p.xz,vec2(-${wallX.toFixed(6)},-${wallZ.toFixed(6)}),bounds);
     if(p.y>=${lipTop.toFixed(6)})return p;
     vec2 edge=vec2(${lipX.toFixed(6)},${lipZ.toFixed(6)});
     vec2 shaft=vec2(${hole.x.toFixed(6)},${hole.z.toFixed(6)});
     vec3 center=modelMatrix[3].xyz;
     bool inside=center.x<edge.x && center.z>edge.y;
     if(p.y<${deckY.toFixed(6)}){
      if(inside){
       p.xz=clamp(p.xz,shaft-vec2(.78,.74),shaft+vec2(.78,.74));
       return p;
      }
      p.y=${deckY.toFixed(6)};
     }
     if(p.x>edge.x+.018 || p.z<edge.y-.015)return p;
     if(inside){
      p.xz=clamp(p.xz,shaft-vec2(.8,.772),shaft+vec2(.8,.772));
     }else if(center.y>=${lipTop.toFixed(6)} && p.y>${(lipTop-.084).toFixed(6)}){
      p.y=${lipTop.toFixed(6)};
     }else if(center.x-edge.x>edge.y-center.z){
      p.x=edge.x+.018;
     }else{
      p.z=edge.y-.015;
     }
     return p;
    }
    // Closest point on a metal link, relative to the fabric vertex.
    // Push into the stuffing opposite the outward normal, including when
    // the visible cloth was already slightly outside its collision pad.
    float linkDent(vec3 a,vec3 b,vec3 n,float width){
     vec3 v=b-a;
     vec3 q=a+v*clamp(-dot(a,v)/max(.00001,dot(v,v)),0.,1.);
     float gap=dot(q,n);
     vec3 tangent=q-gap*n;
     float weight=1.-smoothstep(.0016,.0225,dot(tangent,tangent));
     return weight*smoothstep(-.18,-.09,gap)*clamp(width-gap,0.,.12);
    }
    // The segment starts at the toe. Sample the same four pressures
    // used to deform the rubber mesh in the opposite direction.
    float padLoad(int i,float t){
     vec4 v=treadLoad[i];
     float u=(1.-t)*3.;
     if(u<1.)return mix(v.x,v.y,u);
     if(u<2.)return mix(v.y,v.z,u-1.);
     return mix(v.z,v.w,u-2.);
    }
    float jawDent(int i,vec3 p,vec3 n){
     float k=jaws[i].w;
     vec3 tip=(jaws[i].xyz-p)/k;
     if(dot(tip,tip)>2.9)return 0.;
     vec3 heel=tip+treadSpan[i].xyz/k;
     vec3 elbow=tip+jawElbows[i]/k;
     vec3 shoulder=tip+jawSpan[i]/k;
     vec3 root=tip+jawRoots[i]/k;
     vec3 base=tip+jawBases[i]/k;
     float sink=linkDent(base,root,n,.046);
     sink=max(sink,linkDent(root,shoulder,n,.046));
     sink=max(sink,linkDent(shoulder,elbow,n,.046));
     sink=max(sink,linkDent(elbow,heel,n,.046));
     if(treadSpan[i].w<=.001)return k*max(sink,linkDent(heel,tip,n,.065));
     vec3 pad=heel-tip;
     float at=clamp(-dot(tip,pad)/max(.0001,dot(pad,pad)),0.,1.);
     return k*max(sink,linkDent(heel,tip,n,.065-.016*padLoad(i,at)));
    }
   `+shader.vertexShader
 }
 for(const material of new Set([...faces,...torsos,details].filter(Boolean))){
  material.onBeforeCompile=shader=>{
   shader.uniforms.centers={value:centers}
   links(shader)
   shader.vertexShader=`
    uniform vec4 centers[${centers.length}];
    varying float occlusion;
    varying vec3 thread;
   `+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    thread=position;
    vec3 p=(modelMatrix*vec4(position,1.)).xyz;
    vec3 n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    occlusion=1.;
    vec3 dent=vec3(0.);
    for(int i=0;i<${centers.length};i++){
     if(centers[i].w<=0.)break;
     vec3 delta=centers[i].xyz-p;
     float range=centers[i].w+.86;
     float d2=dot(delta,delta);
     if(d2>range*range)continue;
     float d=sqrt(d2);
     float f=max(0.,dot(delta/max(.001,d),n));
     float gap=d-centers[i].w;
     float overhead=max(0.,delta.y/max(d,.001));
     occlusion*=1.-.78*f*(1.-smoothstep(-.04,.56,gap));
     occlusion*=1.-.36*overhead*f*(1.-smoothstep(.0,.86,gap));
     // Round off the contact patch where the nap meets another cushion.
     float press=f*(1.-smoothstep(-.06,.045,gap/centers[i].w));
     dent-=delta/max(.001,d)*(.038*centers[i].w*press);
    }
    // Penumbra around each moving jaw, wider near the hinge.
    for(int i=0;i<3;i++){
     vec3 toTip=jaws[i].xyz-p;
     float along=clamp(dot(-toTip,jawSpan[i])/max(.0001,dot(jawSpan[i],jawSpan[i])),0.,1.);
     vec3 delta=toTip+along*jawSpan[i];
     float d=length(delta)/jaws[i].w;
     float facing=max(0.,dot(normalize(delta+vec3(.00001)),n));
     occlusion*=1.-(.22+.42*facing)*(1.-smoothstep(.025,.255+.085*along,d));
     float sink=jawDent(i,p+dent,n);
     dent-=n*sink;
     occlusion*=1.-.23*smoothstep(0.,.065,sink);
     // Only the final rubber segment bears a groove. The mesh and
     // embroidery move together. Keep the far side at rest.
     if(treadSpan[i].w>.001){
      vec3 pad=treadSpan[i].xyz;
      float t=clamp(-dot(toTip,pad)/max(.0001,dot(pad,pad)),0.,1.);
      vec3 contact=toTip-dent+t*pad;
      float radius=length(contact);
      float load=padLoad(i,t);
      // A retreating pad cannot pull the cloth out with it.
      vec3 toward=contact/max(.025*jaws[i].w,radius);
      float gap=radius/jaws[i].w-(.062-.016*load);
      float pressure=clamp(gap,-.035,0.)*load;
      dent+=toward*jaws[i].w*pressure*step(.0,dot(n,toward));
      occlusion*=1.-.22*load;
     }
    }
    vec3 skin=p+dent;
    if(skin.y<3.09){
     vec2 gap=(skin.xz-vec2(${lipX.toFixed(6)},${lipZ.toFixed(6)}))*vec2(1.,-1.);
     float side=max(abs(gap.x)-.018,gap.y);
     float back=max(abs(gap.y)-.015,gap.x);
     float lip=max(min(side,back),skin.y-${lipTop.toFixed(6)});
     occlusion*=.66+.34*smoothstep(0.,.078,lip);
     if(skin.y<${frontTop.toFixed(6)})occlusion*=.72+.28*smoothstep(0.,.1,${(frontRail-.011).toFixed(6)}-skin.z);
    }
    dent=cabinetSkin(skin)-p;
    if(dot(dent,dent)>1e-9)transformed+=inverse(mat3(modelMatrix))*dent;
   `)
   shader.fragmentShader='varying float occlusion;varying vec3 thread;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
    // Keep the broad soft highlight. Skip individual fibres once the
    // footprint covers the whole tuft, including on a small phone.
    float visiblePile=1.-smoothstep(.012,.04,length(fwidth(thread)));
    float tuft=0.,sheen=0.;
    if(visiblePile>0.){
     vec3 nap=fract(floor(thread*vec3(231.,171.,218.)+vec3(thread.y*17.,0.,thread.x*9.))*.1031);
     nap+=dot(nap,nap.yzx+33.33);
     tuft=fract((nap.x+nap.y)*nap.z)-.5;
     float brushed=sin(34.*thread.y+8.*sin(thread.x*15.+thread.z*31.)+tuft*6.);
     sheen=brushed*visiblePile*grazing*.028;
    }
    float pile=pow(clamp(grazing,0.,1.),2.3)*(.125+.08*tuft*visiblePile);
    vec3 bounce=vec3(1.,.94,.85)*(pile+sheen);
    outgoingLight=(outgoingLight*(.97+.135*tuft*visiblePile)+bounce)*max(.16,occlusion);
    #include <opaque_fragment>
   `)
  }
  material.needsUpdate=true
 }
 const configured=new WeakSet()
 return materials=>{
  for(const material of Array.isArray(materials)?materials:[materials]){
   if(configured.has(material))continue
   configured.add(material)
   const prepare=material.onBeforeCompile.bind(material)
   material.onBeforeCompile=(shader,renderer)=>{
    prepare(shader,renderer)
    links(shader)
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec3 point=(modelMatrix*vec4(position,1.)).xyz;
     vec3 outward=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
     float depth=0.;
     for(int i=0;i<3;i++)depth=max(depth,jawDent(i,point,outward));
     vec3 dent=cabinetSkin(point-outward*depth)-point;
     if(dot(dent,dent)>1e-9)transformed+=inverse(mat3(modelMatrix))*dent;
    `)
   }
   material.needsUpdate=true
  }
 }

}

// Each stuffed part is made from a single, continuous panel. Colour changes are
// sewn onto its surface so the inner ear cannot stick out in a profile view.
const details=new T.MeshPhongMaterial({vertexColors:true,shininess:4,specular:0x0a0908})
// Local occlusion is baked once per pattern. A socket is darkest where
// another stuffed piece presses against it and fades towards the cut edge.
const panels=new Map()
function shadeJoins(objects,id){
 const ref=referenceIds.includes(id)
 const pads=objects.filter(o=>!o.userData.temporary&&!o.userData.patch&&o.scale.x>.077).map(o=>({
  mesh:o,inverse:o.matrix.clone().invert(),radius:Math.min(o.scale.x,o.scale.y,o.scale.z)
 }))
 const point=new T.Vector3(),local=new T.Vector3()
 for(const mesh of objects){
  const geo=mesh.geometry.clone(),{position,color}=geo.attributes
  mesh.geometry=geo
  const tint=mesh.userData.tint
  const white=whiteFleece(id)&&(mesh===objects[0]||tint?.getHex()===0xfffcf4||tint?.getHex()===0xfffdf6)
  if(white&&tint)mesh.userData.tint=new T.Color(0xffffff)
  if(mesh===objects[0]){
   // Stuffing swells behind the embroidered muzzle, with a small dart under the chin.
   const kind=faces.indexOf(mesh.material)
   const depth=kind>=13&&kind<=18?.136:[.084,.104,.249,.236,.144,.01,.046,.052,.054][kind-3]??.056
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    if(z<=0)continue
    const muzzle=Math.exp(-x*x*3-((y+.356)**2)*12)
    const chin=Math.exp(-x*x*286-((y+.77)**2)*33)
    const join=Math.exp(-x*x*255)*Math.max(0,Math.abs(y)-.46)
    const dimple=Math.exp(-((Math.abs(x)-.498)**2+(y+.054)**2)*67)
    position.setZ(i,z*(1+depth*muzzle-.042*chin-.048*join-.035*dimple))
   }
   geo.computeVertexNormals()
  }
  // Creases converge into high pressure areas at the hip and shoulder.
  if(mesh===objects[1]||(!mesh.userData.temporary&&!mesh.userData.patch&&mesh!==objects[0]&&mesh.scale.x>.127)){
   const bib=mesh===objects[1]
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const crease=bib?Math.abs(x)-.5+.52*(y+.59):z+.16*x+.06*Math.sin(3*y)
    const tension=bib?Math.exp(-((y+.46)**2)*12):.54+.46*Math.abs(y)
    const dent=Math.exp(-crease*crease*145)*.061+.025*Math.exp(-((crease-.16)**2)*201)
    const gain=1-tension*dent+.012*Math.sin(y*11+x*8)*Math.sin(z*7-x)
    const flatten=bib||(!Object.hasOwn(sections,mesh.userData.cut)&&mesh.userData.cut!=='earEnd'&&mesh.userData.cut!=='ruff')
    position.setXYZ(i,x*gain,flatten?Math.max(-.924,y*gain):y*gain,z*gain)
   }
   geo.computeVertexNormals()
  }
  for(let i=0;i<position.count;i++){
   point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrix)
   let light=1
   for(const pad of pads){
    if(pad.mesh===mesh)continue
    local.copy(point).applyMatrix4(pad.inverse)
    const d=local.lengthSq()
    if(d>4)continue
    const gap=Math.max(0,Math.sqrt(d)-1)*pad.radius
    light*=1-(white?.19:ref?.29:.43)*Math.exp(-gap*(white?35:ref?26:17))
   }
   if(white){
    // The generic bear pattern darkens both hips, the sternum and
    // shoulder sockets before they even touch a neighbouring piece.
    const grain=1+(color.getX(i)-1)*(mesh===objects[1]?.09:.31)
    const value=Math.max(.76,light)*grain*(mesh===objects[0]?1.025:1.105)
    color.setXYZ(i,value,value,value*1.035)
    continue
   }
   const gain=Math.max(ref?.47:.29,light)
   color.setXYZ(i,color.getX(i)*gain,color.getY(i)*gain,color.getZ(i)*gain)
  }
 }
}
const patterns=new Map(), decor=new Map(), fibers=new Map()
function pattern(part,side=1){
 if(part==='rabbitEar')part='roundEar'
 const key=side<0?part+'Left':part
 if(patterns.has(key))return patterns.get(key)
 const n=part==='pleats'?(cabinet?48:96):part==='foxEar'?(cabinet?20:56):part==='ruff'?(cabinet?24:48):part==='plume'?(cabinet?16:48):Object.hasOwn(sections,part)?(cabinet?14:32):part==='star'||part==='heart'||part==='patch'||part==='muzzle'?(cabinet?20:60):part==='bead'?(cabinet?6:12):(cabinet?12:32)
 // Sample each flexible span at least twice. With only seven latitude
 // rings a whole bend could land between rows and split the embroidery.
 const rows=part==='flop'&&cabinet?22:part==='pleats'?(cabinet?12:40):part==='earEnd'?(cabinet?18:48):part==='plume'||part==='sock'?(cabinet?10:30):n/2+(cabinet?1:4)
 if(part==='loop'){
  const ring=new T.TorusGeometry(.78,.18,6,20)
  ring.setAttribute('color',new T.Float32BufferAttribute(new Array(ring.attributes.position.count*3).fill(1),3))
  patterns.set(key,ring)
  return ring
 }
 const geo=new T.SphereGeometry(1,part==='earEnd'?(cabinet?12:24):n,rows),p=geo.attributes.position
 if(part.startsWith('earPatch-'))geo.scale(-1,1,1)
 const colors=[]
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  let width=1,depth=1,tint=1
  if(part==='pleats'){
   const angle=Math.atan2(x,z)
   const fold=Math.cos(12*angle)
   const r=Math.hypot(x,z)||1
   const panel=Math.min(1,Math.sqrt(Math.max(0,1-y*y))*2.35)
   const width=panel*(.82-.19*y+.056*fold)
   const shade=(.92+.11*fold)*(y>-.88?1:.85)
   const check=Math.abs(Math.sin(12*angle))<.23||Math.abs(Math.sin(5.8*y))<.21
   p.setXYZ(i,x/r*width,y+.076*fold,z/r*width)
   colors.push(shade*(check?1.43:1),shade*(check?1.53:1),shade*(check?1.24:1))
   continue
  }
  if(part==='joker'||part==='pointEar'||part==='bolt'){
   const r=Math.hypot(x,z)||1
   const square=v=>Math.sign(v)*Math.pow(Math.abs(v),.46)
   const w=part==='joker'?Math.pow(1-Math.abs(y),.72):part==='bolt'?Math.min(1,2.9*(1-Math.abs(y))):Math.pow(r,1.4)*(1-.2*y)
   p.setXYZ(i,square(x/r)*w,y,z/r*Math.pow(w,.62))
   if(part==='pointEar'&&y>.46)colors.push(.166,.084,.081)
   else colors.push(.98,.96,.94)
   continue
  }
  if(part==='earEnd'){
   // Run the rings across the ear. Each section has one shared crown
   // and a scalloped lower edge, with the middle lobe hanging lowest.
   const u=Math.asin(y)*2/pi,r=Math.hypot(x,z)||1
   const lobe=Math.max(-1,Math.min(1,Math.round(u*1.5)))
   const foot=Math.sqrt(Math.max(0,1-(3*u-2*lobe)**2))
   const cap=Math.pow(Math.max(0,1-u*u),.35)
   const top=.91*cap,base=-.53*cap-foot*(lobe?.39:.51)
   const down=.5+.5*z/r
   const pinch=(1-foot)*down**2
   p.setXYZ(i,x/r*cap*(1-.42*pinch),top+(base-top)*down,u)
   const shade=1-.34*pinch-.2*(1-down)**4
   colors.push(shade,shade,shade)
   continue
  }
  if(Object.hasOwn(sections,part)){
   const fraction=Math.acos(T.MathUtils.clamp(y,-1,1))/pi
   // Stagger the tip seam around the circumference. The adjacent
   // rows follow it, keeping the colour transition sharp at both LODs.
   const zig=part==='plume'?.136*(1-2*Math.acos(Math.cos(8*Math.atan2(x,-z)))/pi)*Math.max(0,1-Math.abs(fraction-.45)/.33):0
   const [level,w,d,bend,forward]=station(part,fraction+zig)
   const r=Math.hypot(x,z)||1
   const seam=Math.exp(-((z/r)**2)*85)
   p.setXYZ(i,x/r*w*(1-.036*seam)+side*bend,level,z/r*d+forward)
   // Short darts pull the toe fabric in above the flattened sole.
   const toe=(part==='sole'||part==='ankle'||part==='instep'||part==='seatedPaw')&&z>0?
    Math.exp(-((Math.abs(x)-.31)**2)*70-((level+.36)**2)*3):0
   if(toe>0)p.setZ(i,p.getZ(i)-.059*toe)
   if(part==='foreleg'&&z>0){
    const tuck=Math.exp(-((Math.abs(p.getX(i))-.39)**2)*89-((level+.83)**2)*97)
    p.setZ(i,p.getZ(i)-.103*tuck)
    tint-=.28*tuck
   }
   if(part==='folded'||part==='spaniel'||part==='tailPuff'){
    const dart=Math.exp(-x*x*126)*(.58+.42*Math.abs(y))
    p.setZ(i,p.getZ(i)*(1-.049*dart))
   }
   if(part==='instep'){
    const groove=Math.exp(-((level+.46)**2)*72)
    p.setX(i,p.getX(i)*(1-.035*groove))
    p.setZ(i,p.getZ(i)*(1-.035*groove))
   }
   if(part==='forepaw'||part==='embrace'){
    const line=Math.exp(-((Math.abs(p.getX(i)-side*bend)-.29)**2)*141)
    const dart=line*Math.max(0,-level-.38)*Math.max(0,z/r)
    p.setZ(i,p.getZ(i)-.16*dart);tint-=.31*dart
   }
   const light=tint-.19*toe-.13*seam-.19*Math.max(0,level)-.12*Math.exp(-((level+.36)**2)*72)
   colors.push(light,light,light)
   continue
  }
  if(part.startsWith('earPatch')){
   // Map the embroidery around the outer meridian of the hanging ear.
   const side=Number(part.slice(8)),v=Math.abs(side)===1?-.126:-.41
   const u=v+y*.088
   const radius=Math.sqrt(1-u*u)
   const angle=z*.785
   const thickness=.044+.048*x
   p.setXYZ(i,Math.sign(side)*(radius*(1-.29*u+.18*u*u)+thickness)*Math.cos(angle),u-v,
    (radius*(1-.22*u+.15*u*u)+thickness)*Math.sin(angle))
   colors.push(1,1,1)
   continue
  }
  if(part==='ruff'){
   // A padded collar drapes over the shoulders. Its front scallop
   // extends below the shorter lobes at the back of the neck.
   const a=Math.atan2(x,z),r=Math.hypot(x,z)
   const lobe=(.5+.5*Math.cos(4*a))**2
   const edge=lobe*(.37+.48*Math.max(0,z))
   const drop=(.4+edge)*r*r+.56*Math.max(0,z)**3*Math.exp(-x*x*6)
   p.setXYZ(i,x*(.91+.12*lobe),y*.83-drop,z*(.97+.09*lobe))
   const shade=1-.16*(1-lobe)*r-.13*Math.max(0,y)
   colors.push(shade,shade,shade)
   continue
  }
  if(part==='foxEar'){
   // Recess the lining into the front panel. A separate stretched
   // ellipsoid either floats above the edge or intersects the ear.
   const inset=(x/.686)**2+((y-.025)/.799)**2
   const inner=z>0?1-T.MathUtils.smoothstep(inset,.83,1.12):0
   const rim=z>0?Math.exp(-((inset-1)**2)*61):0
   p.setXYZ(i,x*(1-.14*y),y,z*(1-.08*y-.28*inner-.064*rim))
   colors.push(1-.87*inner-.13*rim,1-.92*inner-.12*rim,1-.79*inner-.18*rim)
   continue
  }
  if(part==='cuff'){
   const flat=t=>Math.sign(t)*Math.pow(Math.abs(t),.44)
   p.setXYZ(i,x*(1+.26*y*y),flat(y),z*(1+.26*y*y))
   colors.push(1,1,1)
   continue
  }
  if(part==='claw'){
   p.setXYZ(i,x*(1+.53*y),y,z*(1+.41*y))
   colors.push(1,1,1)
   continue
  }
  if(part==='mintEar'){
   const square=t=>Math.sign(t)*Math.pow(Math.abs(t),.69)
   p.setXYZ(i,square(x),square(y),square(z))
   const fade=T.MathUtils.smoothstep(square(y),.51,.87)
   colors.push(.175+.82*fade,.635+.35*fade,.604+.396*fade)
   continue
  }else if(part==='flatFoot'){
   const flat=t=>Math.sign(t)*Math.pow(Math.abs(t),.67)
   p.setXYZ(i,flat(x),flat(y),flat(z))
   colors.push(1,1,1)
   continue
  }else if(part==='bib'){
   width=1-.67*y
   depth=1-.44*y
  }else if(part==='cap'){
   const flat=t=>Math.sign(t)*Math.pow(Math.abs(t),.24)
   p.setXYZ(i,flat(x),flat(y),flat(z))
   colors.push(1,1,1)
   continue
  }else if(part==='berry'){
   width=depth=1+.29*y
  }else if(part==='heart'){
   const notch=Math.exp(-x*x*15)*Math.max(0,y)
   width=1+.43*y
   p.setY(i,y-.55*notch+.17*Math.abs(x))
   depth=1+.24*y-.19*notch
  }else if(part==='star'||part==='patch'){
   const edge=Math.cos(5*Math.atan2(x,y))
   const strength=part==='star'?.245:.072
   const gain=1+strength*(edge+.215*edge*edge)*(x*x+y*y)
   p.setX(i,x*gain);p.setY(i,y*gain)
   const seam=1-.17*Math.exp(-z*z*58)
   colors.push(seam,seam,seam)
   continue
  }else if(part==='pouch'){
   const square=t=>Math.sign(t)*Math.pow(Math.abs(t),.57)
   p.setXYZ(i,square(x),square(y),z)
   colors.push(1,1,1)
   continue
  }
  if(part==='apple'){
   width=1+.18*y
   depth=1+.12*y
   const hollow=Math.exp(-18*(x*x+z*z))
   p.setY(i,y*(1-.2*hollow))
   p.setX(i,x*width)
   p.setZ(i,z*depth)
   colors.push(1,1,1)
   continue
  }
  if(part==='taper'){
   width=1-.6*y
   depth=1-.48*y
  }else if(part==='earfall'){
   width=1-.31*y+.19*y*y;depth=1-.28*y
  }else if(part==='cat'){
   width=1-.44*y-.08*y*y
   depth=1-.21*y
  }else if(part==='bunny'){
   width=1-.12*y
   depth=1-.08*y
  }else if(part==='bow'){
   width=1+.09*y
   depth=1-.34*Math.exp(-((y-.08)**2)*35)*(1-Math.abs(x))+.045*Math.sin(y*13+x*4)*(1-x*x)
  }else if(part==='flop'){
   // The top edge curls into the temple instead of ending in a spike.
   const fold=T.MathUtils.smoothstep(y,.54,.995)
   p.setX(i,x-side*.72*fold)
   p.setY(i,y-.092*fold)
   p.setZ(i,z+.2*fold)
   // Gather the ear at its upper seam and leave the lower half full.
   width=1-.29*y+.18*y*y
   depth=1-.22*y+.15*y*y
   const dart=Math.exp(-x*x*145)
   depth-=.045*dart;tint-=.16*dart
  }else if(part==='paw'){
   width=1-.11*y
   tint-=.20*Math.max(0,y)
  }
  if(part!=='bead'&&part!=='muzzle'){
   const seam=Math.exp(-((z+.02)**2)*180)
   width-=.022*seam;tint-=.14*seam
   if(part==='cat'||part==='bunny')tint-=.26*Math.max(0,.45-y)
  }
  p.setXYZ(i,p.getX(i)*width,p.getY(i),p.getZ(i)*depth)
  const inner=part==='bunny'&&z>0?1-T.MathUtils.smoothstep((x/.49)**2+((y-.21)/.63)**2,.75,1.18):0
  colors.push(tint,tint*(1-.38*inner),tint*(1-.54*inner))
 }
 geo.computeVertexNormals()
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 patterns.set(key,geo)
 return geo
}

export function stuffed(parent,color,x,y,z,w,h=w,d=w,part='plain'){
 if(part==='foot')part='sole'
 if(part==='paw'&&w>.1)part='shortArm'
 const side=x<0&&(Object.hasOwn(sections,part)||part==='flop')?-1:1
 const item=new T.Mesh(pattern(w<.12&&part==='plain'?'bead':part,side),details)
 item.position.set(x,y,z);item.scale.set(w,h,d)
 item.userData.cut=part
 item.userData.tint=new T.Color(part==='mintEar'?0xffffff:color)
 parent.add(item)
 return item
}

// A reusable layer of short, combed fibers breaks up the silhouette without
// changing the collision shapes. Sample the panel, not its bounding sphere.
const strands=new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.22,depthWrite:false})
// Follow the nap when a toy rolls, so the underside never sparkles white.
strands.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
  #include <color_vertex>
  vec3 napDirection=normalize(mat3(modelMatrix)*normal);
  float topLight=dot(napDirection,vec3(-.21,.91,.34));
  vColor.rgb*=.18+.79*smoothstep(-.65,.74,topLight);
 `)
}
function pile(parts,kind){
 const points=[],colors=[],directions=[]
 let seed=8401
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 for(const o of parts){
  const {position,normal}=o.geometry.attributes,index=o.geometry.index
  if(o.userData.patch||o.userData.thread)continue
  const count=o.material===faces[kind]?12500:o.material===torsos[kind]?2600:o.scale.x>.12?620:0
  const n=new T.Vector3(),v=new T.Vector3(),tmp=new T.Vector3()
  const matrix=new T.Matrix3().getNormalMatrix(o.matrix)
  for(let j=0;j<count;j++){
   const i=Math.floor(rand()*index.count/3)*3
   let u=rand(),w=rand()
   if(u+w>1){u=1-u;w=1-w}
   v.set(0,0,0);n.set(0,0,0)
   for(let k=0;k<3;k++){
    const t=k===0?u:k===1?w:1-u-w
    const q=index.getX(i+k)
    v.addScaledVector(tmp.fromBufferAttribute(position,q),t)
    n.addScaledVector(tmp.fromBufferAttribute(normal,q),t)
   }
   const headPart=o.material===faces[kind]
   if(headPart&&v.z>.42&&v.y<.4&&v.y>-.48)continue
   if(headPart&&[27,28,30].includes(kind)&&v.z>0&&v.y<.42)continue
   if(headPart&&(kind===9||kind===11)&&v.z>0&&v.y<.45)continue
   if(headPart&&(kind===3||kind===5)&&v.z>0&&v.y<0)continue
   const blue=kind===25&&headPart&&v.y>.4||kind===1&&v.y>(v.z>.1?.78-.43*Math.abs(v.x):.28)
   const belly=kind===30&&o===parts[1]&&v.z>0&&Math.abs(v.x)<.79&&v.y>-.67
   const tint=belly?new T.Color(0xfff1d6):headPart?new T.Color(blue?0x9cc7ee:fabrics[kind]):o.userData.tint||o.material.color
   v.applyMatrix4(o.matrix);n.applyMatrix3(matrix).normalize()
   directions.push(n.x,n.y,n.z,n.x,n.y,n.z)
   const len=(.006+.012*rand())*(o.scale.x<.16?.45:1)
   points.push(v.x,v.y,v.z,v.x+n.x*len+.004*(rand()-.5),v.y+n.y*len-.005,v.z+n.z*len)
   const gain=.64+rand()*.45
   for(const f of [gain*.74,gain])colors.push(tint.r*f,tint.g*f,tint.b*f)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(directions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 return geo
}
// A folded fabric care label at the side seam. Bake it into the details
// mesh so a full machine needs no extra draw calls or texture lookups.
function careLabel(vertices,normals,colors,indices,side,small=false,tag=false){
 const rows=cabinet?12:32,cols=cabinet?4:10
 for(const face of [-1,1]){
  const offset=vertices.length/3
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,t=j/rows,bend=t*1.18
   const x=(small?.323:.393)+.32*Math.sin(bend)+.038*(u-.5)
   const y=-.58-.195*(1-Math.cos(bend))+(small?.107:.036)*(u-.5)
   const z=(small?.045:.095)+(small?.117:.154)*(u-.5)+.04*t
   if(tag)vertices.push(.337+.102*u-.066*t,-.483-.207*t-.029*u,.008+.031*t)
   else vertices.push(side*x,y,z)
   const tilt=.195/.32*Math.tan(bend)
   const gain=face/Math.hypot(1,tilt,.24)
   if(tag)normals.push(0,0,-face)
   else normals.push(gain*side*tilt,gain,-.24*gain)
   const printed=tag?i>0&&i<cols&&j%3===1:i>1&&i<cols-1&&((j>13&&j<23&&j%3===0)||(j===10&&i<7))
   const shade=printed?.14:j===26?.61:.93
   colors.push(shade,shade*.975,shade*.91)
   if(i===cols||j===rows)continue
   const a=offset+j*(cols+1)+i,b=a+cols+1
   if(face===side)indices.push(a,a+1,b,b,a+1,b+1)
   else indices.push(a,b,a+1,b,b+1,a+1)
  }
 }
}
export function finish(parent,id){
 const parts=parent.children.filter(item=>item.material===details)
 if(!decor.has(id)){
  const vertices=[],normals=[],colors=[],indices=[],uv=[],seams=[],sections=[]
  parent.children.forEach(o=>o.updateMatrix())
  {
   const meshes=parent.children.filter(o=>o.isMesh)
   shadeJoins(meshes,id)
   if(!cabinet)fibers.set(id,pile(meshes,faceIndex(id)))
   panels.set(id,meshes.slice(0,2).map(o=>o.geometry))
  }
  for(const o of parts){
   const geo=o.geometry.clone().applyMatrix4(o.matrix)
   const offset=vertices.length/3,c=o.userData.tint
   const centres=o.userData.centres
   if(centres){
    const stride=geo.attributes.position.count*3/centres.length
    const cols=centres.length===3?o.geometry.parameters.widthSegments+1:0
    sections.push({start:offset,stride,centres,cols})
   }
   if(o.userData.seam)seams.push([offset,geo.attributes.position.count,o.userData.seam])
   if(hasCut(id)){
    const source=o.geometry.attributes.uv
    for(let i=0;i<source.count;i++)uv.push(source.getX(i)*o.scale.x*18,source.getY(i)*o.scale.y*10)
   }
   vertices.push(...geo.attributes.position.array)
   normals.push(...geo.attributes.normal.array)
   for(const i of geo.index.array)indices.push(offset+i)
   const rgb=geo.attributes.color
   for(let i=0;i<rgb.count;i++)colors.push(rgb.getX(i)*c.r,rgb.getY(i)*c.g,rgb.getZ(i)*c.b)
   geo.dispose()
  }
  if(id>=16&&id<=21)careLabel(vertices,normals,colors,indices,1,true,true)
  else if(id<6&&!hasCut(id))careLabel(vertices,normals,colors,indices,id%2?1:-1)
  else if(id<=11&&!hasCut(id))careLabel(vertices,normals,colors,indices,id===11?1:-1,true)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  if(hasCut(id))while(uv.length<vertices.length/3*2)uv.push(0,0)
  if(hasCut(id))geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  if(sections.length)geo.userData.sections=sections
  if(seams.length){
   const ranges=geo.userData.seams=new Uint8Array(vertices.length/3)
   for(const [start,count,kind] of seams)ranges.fill(kind,start,start+count)
  }
  decor.set(id,geo)
 }
 panels.get(id).forEach((geometry,i)=>parent.children.filter(o=>o.isMesh)[i].geometry=geometry)
 for(const o of parts)if(o.userData.temporary)o.geometry.dispose()
 parent.remove(...parts)
 parent.add(new T.Mesh(decor.get(id),hasCut(id)&&swatches.has(16)?brushedFabric():details))
 // Match plain velour on pale faces, paws and tails to the sewn outfits.
 // The face texture masks dark embroidery in the shared material.
 if(cabinet||id>=16&&id<=21)for(const mesh of parent.children){
  if(mesh.isMesh)mesh.material=brushedGanadi(mesh.material,false)
 }
 if(!cabinet)parent.add(new T.LineSegments(fibers.get(id),strands))
}

// Shape a closed panel around a curved centreline with varying cross sections.
export function sweep(parent,color,points,depth=1,seam=0,lining=0){
 const rear=points.every(p=>Math.abs(p[0])<.1)||points.every(p=>p[2]<-.25)
 const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)),false,'catmullrom')
 const radii=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p[3],0,0)),false,'catmullrom')
 const item=stuffed(parent,color,0,0,0,1)
 // A contrast panel is stitched into the same tube. A second, narrower
 // tube can emerge through the outside of a bend and disappear again.
 const cloth=item.userData.tint,trim=lining?new T.Color(lining):null
 if(trim)item.userData.tint=new T.Color(0xffffff)
 const tube=seam===2&&points.some(p=>p[3]>.04)
 if(tube)item.userData.centres=[]
 const geo=lining?new T.SphereGeometry(1,cabinet?14:32,cabinet?12:24):points.length>6?new T.SphereGeometry(1,cabinet?7:20,points.length*(cabinet?2:5)):item.geometry.clone(),pos=geo.attributes.position
 if(!geo.attributes.color)geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(pos.count*3).fill(1),3))
 for(let i=0;i<pos.count;i++){
  const t=Math.acos(-pos.getY(i))/Math.PI
  const center=curve.getPoint(t),axis=curve.getTangent(t)
  // A rear-facing tail bends in the YZ plane. Keep its cross section
  // continuous at the lowest point where the tangent is parallel to Z.
  const across=rear?new T.Vector3(0,axis.z,-axis.y).normalize():new T.Vector3(axis.y,-axis.x,0).normalize()
  const out=new T.Vector3().crossVectors(across,axis)
  const angle=Math.atan2(pos.getZ(i),pos.getX(i)),r=radii.getPoint(t).x
  if(tube&&i%(geo.parameters.widthSegments+1)===0)item.userData.centres.push(center.x,center.y,center.z)
  if(trim){
   const u=T.MathUtils.smoothstep(Math.cos(angle),.64,.9)*T.MathUtils.smoothstep(t,.14,.38)*(1-T.MathUtils.smoothstep(t,.75,.91))
   geo.attributes.color.setXYZ(i,cloth.r+(trim.r-cloth.r)*u,cloth.g+(trim.g-cloth.g)*u,cloth.b+(trim.b-cloth.b)*u)
  }
  center.addScaledVector(across,r*Math.cos(angle)).addScaledVector(out,depth*r*Math.sin(angle))
  pos.setXYZ(i,center.x,center.y,center.z)
 }
 geo.computeVertexNormals()
 item.geometry=geo
 item.userData.temporary=true
 item.userData.seam=seam
 item.userData.thread=points.every(p=>p[3]<.016)
}
