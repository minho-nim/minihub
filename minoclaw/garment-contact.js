import {surfaceBounds,blockSize} from './pressure.js'
import {Matrix4} from 'three'

// The drive angle includes spring travel. Resolve the visible lower leaf
// against the sewn surfaces after skinning. Work around the actual hinge:
// rotation preserves x and the radius in the local YZ plane.
const axes=[new Matrix4(),new Matrix4(),new Matrix4()],local=new Matrix4()
let rim
function profile(arm){
 if(rim)return rim
 const inner=new Float32Array(730).fill(2),outer=new Float32Array(730).fill(-2)
 const inv=arm.matrixWorld.clone().invert()
 const point=(x,y,z)=>{
  const r=Math.hypot(y,z),a=Math.atan2(z,-y)
  if(r<.42)return
  const j=Math.floor(r*500)
  for(let i=j-2;i<=j+2;i++){
   inner[i]=Math.min(inner[i],a)
   outer[i]=Math.max(outer[i],a)
  }
 }
 arm.traverse(o=>{
  if(!o.isMesh)return
  const m=local.multiplyMatrices(inv,o.matrixWorld).elements
  const g=o.geometry,p=g.attributes.position.array,idx=g.index?.array
  for(let i=0;i<(idx?.length??p.length/3);i++){
   const next=i%3===2?i-2:i+1
   const a=(idx?idx[i]:i)*3,b=(idx?idx[next]:next)*3
   const dx=p[b]-p[a],dy=p[b+1]-p[a+1],dz=p[b+2]-p[a+2]
   const n=Math.max(1,Math.ceil(300*Math.hypot(dx,dy,dz)))
   for(let j=0;j<n;j++){
    const x=p[a]+dx*j/n,y=p[a+1]+dy*j/n,z=p[a+2]+dz*j/n
    point(x,m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14])
   }
  }
 })
 // All fingers share a cut. Convert the angular sector to slopes
 // once, so only a new limiting witness needs an inverse trig call.
 for(let i=0;i<inner.length;i++){
  if(inner[i]===2){inner[i]=Infinity;outer[i]=-Infinity;continue}
  inner[i]=Math.tan(inner[i]-.001)
  outer[i]=Math.tan(outer[i]+.042)
 }
 return rim={inner,outer}
}
// The smallest angular correction that clears a surface. The outer
// edge admits points already compressed past the ridges during closure.
const runs=new WeakMap()
function travel(m,attr,give,inner,outer,sweep=0){
 const p=attr.array
 let entry=runs.get(attr)
 if(!entry){entry={version:-1,boxes:null};runs.set(attr,entry)}
 if(entry.version!==attr.version){
  entry.boxes=surfaceBounds(p,entry.boxes)
  entry.version=attr.version
 }
 const boxes=entry.boxes
 // Project each run's conservative box onto the narrow finger axis.
 const a=m[0],b=m[4],c=m[8],x0=a<0?3:0,y0=b<0?4:1,z0=c<0?5:2
 for(let start=0,j=0;start<p.length;start+=3*blockSize,j+=6){
  if(a*boxes[j+x0]+b*boxes[j+y0]+c*boxes[j+z0]+m[12]>.098||
     a*boxes[j+3-x0]+b*boxes[j+5-y0]+c*boxes[j+7-z0]+m[12]<-.098)continue
  const end=Math.min(p.length,start+3*blockSize)
  for(let i=start;i<end;i+=3){
   const x=p[i],y=p[i+1],z=p[i+2]
   const side=Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12])
   if(side>.098)continue
   const u=-(m[1]*x+m[5]*y+m[9]*z+m[13])
   if(u<.42||u>1.41)continue
   const v=m[2]*x+m[6]*y+m[10]*z+m[14]
   if(v<-.04||v>.6)continue
   const r=Math.floor(Math.sqrt(u*u+v*v)*500)
   if(r>=inner.length||side>(r<580?.075:.098))continue
   if(v>u*inner[r]&&v-u*outer[r]<sweep*(u+v*outer[r]))
    give=Math.max(give,(v-u*inner[r])/(u+v*inner[r]))
  }
 }
 return give
}

const travelled=new Float32Array(3)
export function seatGarments(toys,claw,fingers,jaws){
 travelled.fill(0)
 let ready=false
 const s=claw.scale.x
 for(const t of toys){
  if(t.obj.userData.patternId!==48&&t.obj.userData.patternId!==49)continue
  const dx=t.x-claw.position.x,dz=t.z-claw.position.z,dy=claw.position.y-t.y
  if(dy>1.75*s+1.15*t.size||dy<.64*s-1.15*t.size||
     dx*dx+dz*dz>(1.4*s+1.05*t.size)**2)continue
  if(!ready){
   for(let i=0;i<3;i++)fingers[i].rotation.x=jaws[i]
   claw.updateWorldMatrix(true,true)
   for(let i=0;i<3;i++)axes[i].copy(fingers[i].matrixWorld).invert()
   ready=true
  }
  const {inner,outer}=profile(fingers[0])
  let posed=false
  for(let j=0;j<3;j++){
   // Reject toys outside the whole swept strip before reading cloth.
   const inverse=axes[j],e=inverse.elements,b=1.15*t.size/s
   const side=e[0]*t.x+e[4]*t.y+e[8]*t.z+e[12]
   if(Math.abs(side)>b+.098)continue
   const u=-(e[1]*t.x+e[5]*t.y+e[9]*t.z+e[13])
   if(u<.42-b||u>1.41+b)continue
   const v=e[2]*t.x+e[6]*t.y+e[10]*t.z+e[14]
   if(v<-.04-b||v>.6+b)continue
   if(!posed){t.obj.updateWorldMatrix(true,true);posed=true}
   let give=0
   for(let h=1;h<t.obj.children.length;h++){
    const o=t.obj.children[h]
    const m=local.multiplyMatrices(inverse,o.matrixWorld).elements
    give=travel(m,o.geometry.attributes.position,give,inner,outer)
   }
   // A blocked finger can sweep into the hanging bread as it yields.
   // Test the newly swept sector only on this rigid attachment.
   if(give>.1&&t.rig?.pendant){
    const o=t.rig.pendant.mesh
    give=travel(local.multiplyMatrices(inverse,o.matrixWorld).elements,
     o.geometry.attributes.position,give,inner,outer,give)
   }
   // Under load the ridges spread. Reserve their travel gradually,
   // keeping the grazing-contact allowance at one milliradian.
   if(give>0){
    const flex=Math.atan(give)+.007*Math.min(1,Math.max(0,(give-.028)/.04))
    if(flex>travelled[j]){
     travelled[j]=Math.min(.28,flex)
     fingers[j].rotation.x=jaws[j]-travelled[j]
    }
   }
  }
 }
}
