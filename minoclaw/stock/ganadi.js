// Studio cuts in the same (Y up, front +Z) space as the machine.
// Both the portrait renderer and the cabinet emit the same sewing pattern.
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {postalOutfit} from './postman.js'
import * as T from 'three'
import {MarchingCubes} from 'three/examples/jsm/objects/MarchingCubes.js'

import {ganadiDesigns as designs} from '../lineup.js'
export {designs}
const V=T.Vector3,pi=Math.PI
const white=0xfffcf6,red=0xc61732,sky=0x8fc9f1
const sat=x=>Math.max(0,Math.min(1,x))
const bell=x=>Math.exp(-x*x)
const smooth=(a,b,k)=>Math.min(a,b)-Math.max(0,k-Math.abs(a-b))**2/(4*k)
const oval=(x,y,z,a,b,c)=>(Math.sqrt((x/a)**2+(y/b)**2+(z/c)**2)-1)*Math.min(a,b,c)
const templates=new Map()
// The limbs and belly share a single surface. The blend radius is widest
// at the shoulder and groin, leaving a crease at the free end of a paw.
function bodyShell(compact){
 const res=compact?32:92
 if(templates.has(res))return templates.get(res).clone()
 const field=new MarchingCubes(res,new T.MeshBasicMaterial(),false,false,compact?10000:85000)
 field.isolation=0
 let n=0
 for(let iz=0;iz<res;iz++)for(let iy=0;iy<res;iy++)for(let ix=0;ix<res;ix++){
  const x=Math.abs(ix*2/res-1)*.72,y=(iy*2/res-1)*.72-.49,z=(iz*2/res-1)*.72
  const chest=oval(x,y+.473,z,.315-.083*(y+.473),.345,.29)
  const neck=oval(x,y+.182,z-.004,.267,.221,.245)
  const u=x-.383,v=y+.413
  const arm=oval(.854*u+.52*v,-.52*u+.854*v,z-.032,.108,.218,.124)
  const foot=oval(x-.184,y+.749,z-.052,.148,.201,.176)
  const torso=smooth(chest,neck,.132)
  const lower=smooth(torso,foot,.081)
  field.field[n++]=-smooth(lower,arm,.021+.052*sat((y+.53)/.31))
 }
 field.update()
 const geo=new T.BufferGeometry()
 for(const name of ['position','normal']){
  const arr=field.geometry.attributes[name].array.slice(0,field.count*3)
  geo.setAttribute(name,new T.BufferAttribute(arr,3))
 }
 field.geometry.dispose();field.material.dispose()
 geo.normalizeNormals();geo.scale(.72,.72,.72);geo.translate(0,-.49,0)
 const a=geo.attributes.position
 for(let i=0;i<a.count;i++){
  const y=a.getY(i),z=a.getZ(i),x=a.getX(i)
  if(y<-.89)a.setY(i,-.89+(y+.89)*.67)
  if(z<0)a.setZ(i,z+.005*bell(x/.014)*sat(-z*6))
 }
 const body=compact?mergeVertices(geo):geo
 if(compact)geo.dispose()
 templates.set(res,body)
 return body.clone()
}

const cache=new Map()
function clothTexture(){
 if(cache.has('pile'))return cache.get('pile')
 const side=256,map=new Uint8Array(side*side*4)
 let seed=31643
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 for(let j=0;j<map.length;j+=4){
  const v=187+68*rand()
  map[j]=map[j+1]=map[j+2]=v;map[j+3]=255
 }
 const tex=new T.DataTexture(map,side,side)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true
 cache.set('pile',tex);return tex
}
const clothes=new T.MeshStandardMaterial({vertexColors:true,roughness:1,map:clothTexture(),side:T.DoubleSide})
const thread=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.DoubleSide})
const metal=new T.MeshStandardMaterial({color:0xdedede,metalness:.52,roughness:.28})
const fleece=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
/** @param {boolean|number} nap */
export function panel(parent,geo,tint,shade=null,nap=true){
 const a=geo.attributes.position,n=geo.attributes.normal
 const colors=[],uv=[],tufts=[],tones=[]
 const dye=new T.Color(tint)
 let seed=271
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
 const fuzz=nap===true?.009:nap||0
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
  const factor=shade?shade(x,y,z,dye,i):1
  const k=(nap?1.06+.16*rand():1)*factor
  colors.push(dye.r*k,dye.g*k,dye.b*k)
  uv.push(1.41*x+.63*z,1.47*y-.59*z)
  if(!fuzz||rand()>(geo.index ? .76 : .125))continue
  const h=fuzz*(.22+rand()),u=n.getX(i)*h,v=n.getY(i)*h,w=n.getZ(i)*h
  const dx=fuzz*(rand()-.5),dz=fuzz*(rand()-.5)
  tufts.push(x,y,z,x+dx*.77,y+.002,z+dz*.77,x+u+dx,y+v-.004,z+w+dz)
  const light=.59+.23*n.getY(i)+.12*n.getZ(i)+.35*rand()
  for(let j=0;j<3;j++)tones.push(dye.r*k*light,dye.g*k*light,dye.b*k*light)
 }
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const mesh=new T.Mesh(geo,nap?clothes:thread)
 parent.add(mesh)
 if(tufts.length){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(tufts,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  mesh.add(new T.Mesh(g,fleece))
 }
 return mesh
}

export function buildGanadi(root,id,emit=null){
 const compact=!!emit
 let part='body'
 /** @param {boolean|number} nap */
 const add=(parent,geo,tint,paint=null,nap=true)=>compact?
  emit(part,geo,tint,paint,nap):panel(parent,geo,tint,paint,nap)
 if(id==='post'){
  root.name='우편배달부'
  return postalOutfit(compact,(name,geo,tint,paint=null)=>{
   part=name
   add(root,geo,tint,paint,tint===white)
  })
 }
 const [,name,fur=white]=designs.find(a=>a[0]===id)
 root.name=name
 const hood=id==='potato'
 const scarf=['white','brown','pink','yellow','black','tears','blue'].includes(id)
 const blue=id==='blue',black=id==='black',tears=id==='tears'
 const ink=black?0xfffcf6:id==='brown'?0x301d1c:0x2b2226
 const Y=.351,R=.532,H=.571,D=.482
 function puff(color,x,y,z,w,h,d,angle=0,nap=.009,shade=null){
  const geo=new T.SphereGeometry(1,compact?(w<.06?7:12):44,compact?(w<.06?5:9):32)
  geo.scale(w,h,d);geo.rotateZ(angle);geo.translate(x,y,z)
  return add(root,geo,color,shade,nap)
 }
 function seam(color,pts,r=.012,nap=false){
  const curve=new T.CatmullRomCurve3(pts.map(p=>new V(...p)))
  const geo=new T.TubeGeometry(curve,compact?Math.max(6,pts.length):Math.max(15,pts.length*4),r,compact?5:9,false)
  add(root,geo,color,null,nap)
  for(const p of [pts[0],pts.at(-1)])puff(color,...p,r,r,r,0,0)
 }
 add(root,bodyShell(compact),fur,(x,y,z)=>{
  const headShadow=.3*bell((y+.188)/.138),crotch=.17*bell(x/.065)*bell((y+.8)/.092)
  const joint=.29*bell((Math.abs(x)-.307)/.054)*bell((y+.451)/.166)*bell(z/.17)
  return 1-headShadow-crotch-joint-.14*bell((z+.26)/.08)*bell((y+.63)/.12)
 })
 part='tail'
 puff(fur,0,-.646,-.28,.117,.112,.127,0,.014)
 part='face'
 const face=new T.SphereGeometry(1,compact?42:156,compact?30:116)
 const pos=face.attributes.position
 const profile=v=>1-.052*v+.034*bell((v+.51)/.37)
 const muzzle=(x,v)=>.034*bell((v+.53)/.35)*bell(x/.25)
 const front=(x,y)=>{
  const v=(y-Y)/H
  return D*Math.sqrt(Math.max(0,1-v*v-(x/(R*profile(v)))**2))+muzzle(x,v)
 }
 for(let i=0;i<pos.count;i++){
  const v=pos.getY(i),a=pos.getX(i)*R*profile(v),b=pos.getZ(i)
  const stitch=.007*bell(a/.012)*sat(-b*4)
  pos.setXYZ(i,a,Y+v*H,D*b+(b>0?muzzle(a,v):stitch))
 }
 face.computeVertexNormals()
 add(root,face,fur,(x,y,z)=>{
  const joint=.26*bell((Math.abs(x)-.46)/.081)*bell((y-.66)/.178)*bell(z/.24)
  const line=.17*bell(x/.012)*sat(-z*5)
  const dip=.08*bell((y+.171)/.075)
  return 1-joint-line-dip
 })
 for(const s of [-1,1]){
  part='ear'
  const ear=new T.SphereGeometry(1,compact?16:56,compact?12:44)
  const a=ear.attributes.position
  for(let i=0;i<a.count;i++){
   const t=a.getY(i),u=a.getX(i),v=a.getZ(i)
   const x=.535-.18*t+.024*(1-t*t)+u*.111*(1-.135*t)
   const y=.634+.18*t+.068*u-.012*bell(v/.27)
   a.setXYZ(i,s*x,y,.031+v*.168*(1-.2*t)+.015*t)
  }
  if(s<0){const index=ear.index;for(let i=0;i<index.count;i+=3){const a=index.getX(i+1);index.setX(i+1,index.getX(i+2));index.setX(i+2,a)}}
  ear.computeVertexNormals()
  add(root,ear,fur,(x,y,z)=>1-.15*bell((Math.abs(x)-.435)/.088)-.046*bell(z/.022))
 }
 part='face'
 function stitch(points,r,c=ink){
  const pts=[]
  for(let j=1;j<points.length;j++){
   const [x,y]=points[j-1],[u,v]=points[j]
   for(let i=0;i<6;i++){
    const a=x+(u-x)*i/6,b=y+(v-y)*i/6
    pts.push([a,b,front(a,b)+.006])
   }
  }
  const [x,y]=points.at(-1)
  pts.push([x,y,front(x,y)+.006]);seam(c,pts,r)
 }
 for(const s of [-1,1]){
  const x=s*.253,y=.438
  function eye(a,b,r,h,c,z=0){
   const geo=new T.SphereGeometry(1,compact?12:36,compact?9:28)
   geo.scale(r,h,.019)
   geo.rotateX(-Math.asin((b-Y)/H))
   geo.rotateY(Math.asin(a/R))
   geo.translate(a,b,front(a,b)+.005+z)
   add(root,geo,c,null,false)
  }
  if(tears){
   for(const offset of [-.013,.013]){
    stitch([[x+offset,.366],[x+offset,.27],[x+offset*.95,.165],[x*.93+offset,.066],[x*.84+offset,-.021]],.019,offset<0?0x6ab6d9:0x98d8f7)
   }
   eye(x*.84,-.02,.032,.038,0x81c5e8)
   eye(x,y,.091,.103,ink)
   for(const [u,v,r] of [[-.022,.041,.038],[.04,-.025,.021],[-.025,-.041,.018]])eye(x+s*u,y+v,r,r,white,.023)
   stitch([[s*.179,.634],[s*.218,.606],[s*.278,.589],[s*.318,.59]],.014)
  }else{
   eye(x,y,.046,.057,ink)
   if(['white','potato','blue','tube'].includes(id))stitch([[s*.192,.56],[s*.282,.597]],.022)
  }
  stitch([[0,.052],[0,.021],[s*.028,-.01],[s*.061,-.02],[s*.096,.001]],.012)
 }
 puff(ink,0,.06,front(0,.06)+.004,.046,.029,.021,0,0)
 part='outfit'
 addOutfit({id,root,scarf,blue,hood,fur,puff,seam,add,compact,select:name=>{part=name}})
}

function addOutfit({id,root,scarf,blue,hood,fur,puff,seam,add,compact,select}){
 const stripe=blue?sky:red
 function band(radius,width,height,y,zScale,count,one,two){
  const n=count*(compact?3:26)
  const geo=new T.TorusGeometry(radius,width,compact?9:40,n)
  geo.rotateX(pi/2)
  geo.scale(1,height/width,zScale)
  geo.translate(0,y,0)
  add(root,geo,one,(x,h,z,color,i)=>{
   const u=(i%(n+1))*count/n
   color.setHex(Math.floor(u+.5)%2?two:one)
   return 1-.075*Math.cos(2*pi*u+pi)**8
  })
 }
 if(scarf){
  band(.32,.088,.108,-.212,.88,22,stripe,blue?sky:white)
  for(const points of [
   [[.25,-.23,.17],[.315,-.289,.217],[.402,-.427,.217],[.477,-.546,.209]],
   [[.183,-.206,.292],[.214,-.322,.325],[.16,-.46,.356],[.154,-.656,.345]]
  ]){
   const curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)))
   const rows=compact?20:90,segments=compact?8:20
   const geo=new T.TubeGeometry(curve,rows,.089,segments,false)
   add(root,geo,stripe,(x,y,z,color,i)=>{
    const row=Math.floor(i/(segments+1))
    color.setHex(blue||Math.floor(row*5/rows)%2===0?stripe:white)
    return .98-.07*Math.cos(row*pi*5/rows)**8
   })
   puff(white,...points.at(-1),.14,.14,.138,0,.021)
  }
 }
 if(blue){
  select('face')
  puff(sky,0,.86,0,.339,.229,.306,0,.017)
  band(.316,.055,.054,.834,.937,36,white,white)
  puff(white,0,1.107,0,.101,.105,.097,0,.024)
 }
 if(id==='tube')band(.463,.152,.141,-.616,.9,10,0xf8df75,0x89ceef)
 if(hood){
  // Roll the lining into the cheeks around a real face opening.
  select('face')
  const start=.86,n=compact?36:128
  const geo=new T.SphereGeometry(1,n,compact?24:96,0,2*pi,start,pi-start)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
   // Swapping Y and Z reverses winding. Mirror X to keep the hood facing outward.
   const x=-pos.getX(i),v=pos.getZ(i),z=pos.getY(i)
   const rim=Math.exp(-Math.floor(i/(n+1))/(compact?.65:2.6))
   const taper=Math.max(0,v)**2
   pos.setXYZ(i,.627*x*(1-.27*taper-.092*rim),.352+.65*v*(1+.344*taper-.089*rim),-.039+.565*z*(1-.32*taper)-.082*rim)
  }
  geo.computeVertexNormals()
  add(root,geo,0x883465,(x,y,z,c)=>{
   c.setHex(y>.851+.038*Math.sin(12*x+3*z)+.024*Math.sin(17*z)?0xffcf5f:0x873563)
   if(z>0&&Math.abs(Math.abs(x)-.13)<.046&&Math.abs(y-1.071+.49*Math.abs(x))<.015)c.setHex(0x965322)
   return 1-.12*bell(x/.012)*sat(-z*4)
  })
  for(const s of [-1,1]){
   select('outfit')
   seam(red,[[0,-.275,.203],[s*.156,-.338,.255],[s*.138,-.393,.267],[s*.02,-.284,.256],[s*.073,-.441,.304]],.023,true)

  }
  puff(red,0,-.282,.25,.07,.063,.061)
 }else if(!blue){
  select('face')
  function linkMesh(mesh){
   if(!compact){root.add(mesh);return}
   mesh.updateMatrix()
   add(root,mesh.geometry.applyMatrix4(mesh.matrix),0xcdc9c1,null,false)
  }
  const ring=new T.Mesh(new T.TorusGeometry(.054,.014,compact?5:12,compact?16:48),metal)
  ring.position.y=.951
  linkMesh(ring)
  puff(fur,0,.912,0,.053,.03,.047)
  if(['white','tube','tears','brown','black'].includes(id)){
   const link=new T.Mesh(new T.TorusGeometry(.062,.012,compact?5:12,compact?16:48),metal)
   link.position.set(.075,.989,0)
   link.rotation.set(.87,.52,.28)
   linkMesh(link)
  }
 }
}
