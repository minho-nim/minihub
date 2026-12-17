// Shared cabinet and studio pattern. The drawing uses a common vertical guide (ear 145, sole 635).
// Work in those coordinates until the last step, with depth towards the viewer.
import * as T from 'three'
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {MarchingCubes} from 'three/examples/jsm/objects/MarchingCubes.js'


const tip=new T.Color(0x684532)
const yellow=0xffdd75, cocoa=0x633825, ink=0x44211c
const unit=1.935/490
const bell=x=>Math.exp(-x*x), clamp=x=>Math.max(0,Math.min(1,x))
const round=(v,n)=>Math.max(0,1-Math.abs(v)**n)**(1/n)

// Embroidery and head use the same cloth surface, including the cheek bulge.
function headSection(y){
 const v=(y-340.5)/106.5, r=round(v,v<0?2.05:2.61)
 return [121*r*(1+.049*v),111*r,3+6*v]
}
function muzzle(x,y){
 return 8*bell(x/46)*bell((y-369)/39)+3*bell((Math.abs(x)-83)/28)*bell((y-386)/29)
        -1.3*bell(x/2.5)-1.9*bell((Math.abs(x)-61)/19)*bell((y-337)/21)
}
function faceZ(x,y){
 const [w,d,c]=headSection(y)
 const r=round(x/w,2)
 return c+r*(d+muzzle(x,y))
}

function torsoSection(y){
 const t=(y-538)/88, r=round(t<0?t*88/135:t,t<0?2.12:3.1)
 return [(127+10*t)*r,(112+5*t)*r,-4+8*t]
}

// A single padded zigzag. Round the seam in all three dimensions, including
// concave corners, and taper into the rump instead of layering separate bars.
function tailShell(compact){
 const edge=[[-4,603],[-21,529],[-7,486],[-39,424],[-35,411],[133,306],
  [146,306],[157,386],[154,399],[51,441],[67,481],[46,541],[42,566],[7,602]]
 const res=compact?42:128,span=380,field=new MarchingCubes(res,new T.MeshBasicMaterial(),false,false,compact?7000:100000)
 field.isolation=0
 for(let j=0;j<res;j++)for(let i=0;i<res;i++){
  const x=span*(i/res-.5)+55,y=span*(.5-j/res)+450
  let dist=Infinity,inside=false
  for(let k=0;k<edge.length;k++){
   const [a,b]=edge[k],[c,d]=edge[(k+1)%edge.length]
   const u=c-a,v=d-b,t=clamp(((x-a)*u+(y-b)*v)/(u*u+v*v))
   dist=Math.min(dist,(x-a-t*u)**2+(y-b-t*v)**2)
   if((y>b)!==(y>d)&&x<a+u*(y-b)/v)inside=!inside
  }
  const depth=(inside?1:-1)*Math.sqrt(dist)
  const center=159-15*bell((y-342)/50)-39*bell((y-449)/35)-70*clamp((y-527)/83)
  const half=35-12*clamp((y-405)/95)
  const bevel=Math.max(0,1-depth/24)**2
  for(let k=0;k<res;k++){
   const z=span*(k/res-.5)-140
   field.field[i+res*(j+res*k)]=1-bevel-((z+center)/half)**2
  }
 }
 field.update()
 const geo=new T.BufferGeometry()
 for(const attr of ['position','normal']){
  geo.setAttribute(attr,new T.BufferAttribute(field.geometry.attributes[attr].array.slice(0,field.count*3),3))
 }
 field.geometry.dispose();field.material.dispose()
 geo.scale(span/2,span/2,span/2);geo.translate(55,-450,-140)
 // The surface extractor duplicates vertices for each triangle. Weld them
 // before computing the skin so adjacent faces fold as a single cloth.
 if(!compact)return geo
 const indexed=mergeVertices(geo)
 geo.dispose()
 return indexed
}

export function cutPikachu(add,compact=false){
 // All pieces, including stitches, use the same coordinate transform.
 function sew(name,geometry,tint=yellow,shade=null,nap=.008){
  geometry.translate(0,390,0);geometry.scale(unit,unit,unit)
  const paint=shade&&((x,y,z,dye)=>shade(x/unit,390-y/unit,z/unit,dye.setHex(tint)))
  add(name,geometry,tint,paint,nap)
 }
 function form(name,point,tint,shade,nap,cols=96,rows=72){
  if(compact){
   const main=name==='head'||name==='body'
   cols=main?32:name==='embroidery'?14:18
   rows=main?22:name==='embroidery'?10:14
  }
  const geo=new T.SphereGeometry(1,cols,rows),a=geo.attributes.position
  for(let i=0;i<a.count;i++){
   const [x,y,z]=point(a.getX(i),-a.getY(i),a.getZ(i))
   a.setXYZ(i,x,-y,z)
  }
  geo.computeVertexNormals()
  sew(name,geo,tint,shade,nap)
 }
 function ring(name,y0,h,section,offset,shade){
  form(name,(u,v,w)=>{
   const y=y0+h*v,[rx,rz,center]=section(y),r=Math.hypot(u,w)||1
   const x=rx*u/r
   const chin=name==='head'?8*bell(x/66)*bell((y-441)/17)*clamp(w*3):0
   return [x,y+chin,center+(rz+offset(x,y,w))*w/r]
  },yellow,shade,.008,192,140)
 }
 ring('head',340.5,106.5,headSection,(x,y,w)=>w>0?muzzle(x,y):-1.5*bell(x/2),
  (x,y,z)=>1-.127*bell(x/2.6)-.17*bell((y-444)/14)-.21*bell((Math.abs(x)-92)/26)*bell((y-258)/18)*bell(z/42)
   -(z<0?.25*bell((x-60+(y-360)*1.24)/56)*bell((y-362)/61):0))
 ring('body',514.5,111.5,torsoSection,x=>-1.8*bell(x/2.6),(x,y,z)=>{
  const neck=.5*bell((y-442)/16)
  const arm=.51*bell((Math.abs(x)-71+(y-500)*.32)/31)*bell((y-516)/36)
  const leg=.4*bell((Math.abs(x)-88)/36)*bell((y-588)/41)
  return 1-neck-(z>0?arm+leg:.27*bell((x-16)/51))-.1*bell(x/2)
 })
 for(const h of [484,542]){
  form('stripe',(u,v,w)=>{
   const x=81*u,y=h+14*v-5*u*u
   const [rx,rz,c]=torsoSection(y)
   return [x,y,c-(rz-1.8*bell(x/2.6))*round(x/rx,2)-1.65+2.7*w]
  },0x8a4a2a,(x,y,z)=>1-.27*bell((x-16)/51),false)
 }
 for(const s of [-1,1]){
  form('ear',(u,v,w)=>{
   const width=32*(1+.18*v)
   return [s*(137-61*v)+u*width*.743,216+71*v+s*u*width*.67,
    4+s*11-10*v+w*width*.92]
  },yellow,(x,y,z,dye)=>{
   const edge=((Math.abs(x)-137)*.67+(216-y)*.743-46)
   dye.lerp(tip,clamp(.5+edge/3))
   return 1-.24*bell((y-271)/22)
  })
  // The shoulder is tucked underneath the chin. The whole section turns
  // forward to meet the chest, then curves inwards at the fingertips.
  form('paw',(u,v,w)=>{
   const radius=33.5*(1-.09*v+.09*v*v)
   const x=81-13*v-7*v*v
   const groove=(bell((u-.26)/.055)+bell((u+.26)/.055))*bell((v-.72)/.24)
   return [s*x+radius*u,483+49*v-23*w+s*2*u-3*groove,66+43*v+31*w-3.3*groove]
  },yellow,(x,y,z)=>1-.29*bell((y-435)/23)-.23*bell((z-75)/24)*bell((y-505)/25)-.19*bell((y-535)/9))
  form('foot',(u,v,w)=>{
   const x=s*104+42*u-s*22*v,y=591+21*s*u+38*v
   const crease=(bell((u-.25)/.066)+bell((u+.25)/.066))*bell((v+.68)/.34)
   return [x,y+3*crease,71+w*(51-4.7*crease)-v*16]
  },yellow,(x,y,z)=>1-.24*bell((Math.abs(x)-66)/22)*bell((z-75)/30)-.12*bell((y-632)/12))
 }
 sew('tail',tailShell(compact),yellow,(x,y,z,dye)=>{
  const t=y-529-8*Math.sin(x*.21)
  if(t>0)dye.setHex(cocoa)
  return 1-.16*bell((x-118)/33)*bell((y-360)/70)-.19*bell((y-440)/11)-.09*bell(t/3)-.1*bell((y-484)/12)
 })
 const loop=new T.TorusGeometry(1,.24,compact?6:16,compact?16:60)
 loop.scale(8.1,16,10);loop.translate(0,-226,0)
 sew('loop',loop,0xffdf68,null,0)
 embroider(form,sew,compact)
}

function embroider(form,sew,compact){
 function oval(color,cx,cy,rx,ry,lift,tilt=0){
  form('embroidery',(u,v,w)=>{
   const x=cx+rx*u+tilt*ry*v,y=cy+ry*v
   return [x,y,faceZ(x,y)+lift+2.2*w]
  },color,null,false,60,40)
 }
 for(const s of [-1,1]){
  oval(ink,s*60.5,337,19.3,23.8,1.9,-s*.085)
  oval(0x683b27,s*60.5,337,17.4,21.9,2.5,-s*.085)
  oval(0xfffdf6,s*55,328,7.4,8.7,5)
  oval(0xc95d59,s*89.5,386,18.6,29.6,2,-s*.17)
  oval(0xf08780,s*89.5,386,16.5,27.5,2.9,-s*.17)
 }
 oval(ink,0,359,5.6,3.3,1)
 // Fill the mouth up to a curved border. Each column touches the cloth.
 const lip=t=>375+5*Math.sin(Math.PI*Math.abs(t))
 function patch(color,width,top,bottom,lift){
  const geo=new T.PlaneGeometry(2,2,compact?18:60,compact?5:16),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
   const t=p.getX(i),x=width*t,y=top(t)+(1-p.getY(i))*.5*(bottom(t)-top(t))
   p.setXYZ(i,x,-y,faceZ(x,y)+lift)
  }
  geo.computeVertexNormals()
  sew('mouth',geo,color,null,false)
 }
 patch(ink,25,t=>lip(t*.77),t=>415-35*t*t,2)
 patch(0x8f2931,23,t=>lip(t*.71),t=>413-32*t*t,2.6)
 patch(0xf18d96,17,t=>391+6*t*t,t=>413-16*t*t,3)
 const curve=Array.from({length:49},(_,i)=>{
  const t=i/24-1,x=32*t,y=lip(t)
  return new T.Vector3(x,-y,faceZ(x,y)+3.1)
 })
 for(const x of [-32,32])oval(ink,x,375,2.25,2.25,3)
 sew('smile',new T.TubeGeometry(new T.CatmullRomCurve3(curve),compact?24:70,2.3,compact?6:10,false),ink,null,false)
}
