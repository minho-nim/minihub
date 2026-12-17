import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Keep detail work in the rest space of the part it is sewn to. The compact
// cut reduces the ring count but uses the same centres and endpoints.
export function sewing(compact,emit){
 const smooth=(v,p)=>Math.sign(v)*Math.abs(v)**p
 function place(name,col,g,x,y,z,angle=0,pitch=0,yaw=0,shade=null){
  g.rotateZ(angle);g.rotateX(pitch);g.rotateY(yaw);g.translate(x,y,z)
  emit(name,g,col,shade)
 }
 function puff(name,col,x,y,z,w,h,d,angle=0,pitch=0,power=1,yaw=0){
  const n=compact?(w<.065?10:w<.22?16:24):40
  const geo=new T.SphereGeometry(1,n,Math.ceil(n*.7))
  if(power!==1){
   const p=geo.attributes.position
   for(let i=0;i<p.count;i++)p.setXYZ(i,smooth(p.getX(i),power),smooth(p.getY(i),power),smooth(p.getZ(i),power))
   geo.computeVertexNormals()
  }
  geo.scale(w,h,d)
  place(name,col,geo,x,y,z,angle,pitch,yaw)
 }
 function seam(name,col,pts,r=.01,closed=false){
  const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),closed)
  const n=compact?Math.max(6,pts.length*2):Math.max(15,pts.length*5)
  emit(name,new T.TubeGeometry(curve,n,r,compact?5:9,closed),col)
  if(!closed&&!compact)for(const p of [pts[0],pts.at(-1)])puff(name,col,p[0],p[1],p[2],r,r,r)
 }
 // Continuous horizontal sections, bottom to top. Shift the centre of
 // each section to turn a shoulder into a bent sleeve or a seated thigh.
 function sections(name,col,rows,warp=null,sides=compact?22:52,shade=null){
  const pos=[],index=[]
  for(const [j,[y,w,d,x=0,z=0]] of rows.entries()){
   for(let i=0;i<sides;i++){
    const t=2*Math.PI*i/sides
    const point=[x+w*Math.sin(t),y,z+d*Math.cos(t)]
    pos.push(...(warp?warp(point,t,j):point))
    if(!j)continue
    const a=(j-1)*sides+i,b=(j-1)*sides+(i+1)%sides
    index.push(a,b,b+sides,a,b+sides,a+sides)
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(index);geo.computeVertexNormals()
  emit(name,geo,col,shade)
 }
 function box(name,col,x,y,z,w,h,d,r,tilt=0,yaw=0){
  const geo=new RoundedBoxGeometry(w,h,d,compact?1:3,r)
  const shape=mergeVertices(geo)
  geo.dispose()
  place(name,col,shape,x,y,z,tilt,0,yaw)
 }
 function badge(name,col,style,x,y,z,w,h,d,tilt=0,yaw=0){
  const shape=new T.Shape()
  if(style==='heart'){
   shape.moveTo(0,.54)
   for(const s of [1,-1]){
    if(s>0){
     shape.bezierCurveTo(.4,1.25,1,1.02,1,.35)
     shape.bezierCurveTo(1,-.15,.39,-.63,0,-.96)
    }else{
     shape.bezierCurveTo(-.39,-.63,-1,-.15,-1,.35)
     shape.bezierCurveTo(-1,1.02,-.4,1.25,0,.54)
    }
   }
  }else{
   const pts=Array.from({length:10},(_,i)=>{
    const a=i*Math.PI/5,r=i%2?.59:1.13
    return new T.Vector2(Math.sin(a)*r,Math.cos(a)*r)
   })
   for(const [i,p]of pts.entries()){
    const q=pts[(i+1)%10],a=p.clone().lerp(q,.24),b=p.clone().lerp(q,.76)
    if(i===0)shape.moveTo(a.x,a.y)
    const next=q.clone().lerp(pts[(i+2)%10],.24)
    shape.lineTo(b.x,b.y);shape.quadraticCurveTo(q.x,q.y,next.x,next.y)
   }
  }
  const geo=new T.ExtrudeGeometry(shape,{depth:.76,curveSegments:compact?3:7,bevelSegments:compact?1:3,bevelSize:.052,bevelThickness:.12})
  geo.translate(0,0,-.38);geo.scale(w,h,d)
  const piece=mergeVertices(geo)
  geo.dispose()
  place(name,col,piece,x,y,z,tilt,0,yaw)
 }
 return {puff,seam,sections,place,box,badge}
}
