import {Vector3,Quaternion} from 'three'
const offset=new Vector3(),orientation=new Quaternion()
// A contact lives on a piece of cloth, in its unrotated, unscaled rest
// frame. Opposing fingers can load the same panel without cancelling out.
const capacity=5
export const stride=8
export function indent(rig,p,inward,force,reach,jaw=false){
 if(force<=0||reach<=0||inward.lengthSq()<.5)return
 const cushion=!jaw&&(p.kind==='head'||p.kind==='body')
 const width=cushion?Math.min(.65,p.r*1.23+.065):Math.min(jaw ? .38 : .54,p.r*(jaw ? .65 : 1.1)+.068)
 const strength=force/(force+(jaw ? .72 : .51)*rig.density*p.k)
 const goal=Math.min(reach,width*.23*strength,p.r*(cushion?.27:.24))
 if(goal<.0006)return
 const marks=rig.marks??=[]
 let match,weakest,best=.87
 for(const m of marks){
  const alignment=m.normal.dot(inward)
  if(m.p===p&&m.jaw===jaw&&alignment>best){match=m;best=alignment}
  if(!weakest||Math.max(m.target,m.depth)<Math.max(weakest.target,weakest.depth))weakest=m
 }
 if(!match){
  if(marks.length===capacity){
   if(goal<=Math.max(weakest.target,weakest.depth))return
   marks.splice(marks.indexOf(weakest),1)
  }
  match={p,jaw,width,normal:inward.clone().normalize(),next:inward.clone(),depth:0,target:0,memory:0}
  marks.push(match)
 }
 // Several collision passes can see the same patch in one step.
 if(goal<=match.target)return
 match.target=goal
 match.next.copy(inward).normalize()
}

// The outer nap gives quickly. Sustained pressure slowly expels air from
// the stuffing and takes longer to recover than a brief brush.
export function stepPressure(rig,dt){
 const marks=rig.marks
 if(!marks?.length)return
 for(let i=marks.length-1;i>=0;i--){
  const m=marks[i]
  if(m.target)m.normal.lerp(m.next,.62).normalize()
  const hold=m.target/(m.width*.23)
  m.memory+=(hold-m.memory)*(1-Math.exp(-dt/(hold>m.memory ? .18 : .35)))
  const goal=m.target*(m.jaw?.78+.22*m.memory:.91+.09*m.memory)
  const time=goal>m.depth ? .026 : (.070+.235*m.memory)/Math.sqrt(rig.density)
  m.depth+=(goal-m.depth)*(1-Math.exp(-dt/time))
  if(!m.target&&m.depth<.00045)marks.splice(i,1)
  m.target=0
 }
 if(!marks.length){rig.surface=null;return}
 const count=marks.length*stride
 if(rig.pressureBuffer?.length!==count)rig.pressureBuffer=new Float32Array(count)
 const out=rig.surface=rig.pressureBuffer
 for(let i=0;i<marks.length;i++){
  const {p,width,normal:n,depth}=marks[i],j=i*stride
  // A rotated ellipsoid touches along its support vector, which
  // generally isn't parallel to the pressure normal. Use the same
  // axes as contactRadius, expressed here in the rest pose.
  offset.copy(n)
  if(p.axes){
   offset.applyQuaternion(p.local).multiply(p.axes).normalize()
    .multiply(p.axes).applyQuaternion(orientation.copy(p.local).invert())
  }else offset.multiplyScalar(p.r)
  out[j]=p.rest.x-offset.x;out[j+1]=p.rest.y-offset.y;out[j+2]=p.rest.z-offset.z
  // A shallow touch only flattens the nap. As the filling compresses
  // the footprint grows with the square root of indentation, then
  // shrinks with the recovered depth. Keep the force model independent.
  const jaw=marks[i].jaw
  const spread=Math.sqrt(Math.min(1,depth/(width*(jaw?.15:.12))))
  out[j+3]=width*(jaw?.55+.45*spread:.78+.22*spread)
  out[j+4]=n.x;out[j+5]=n.y;out[j+6]=n.z;out[j+7]=depth
 }
}

export function samePressure(a,b,epsilon=0){
 if(a===b||(!a&&!b))return true
 if(!a||!b||a.length!==b.length)return false
 for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>epsilon)return false
 return true
}

// Evaluate a smooth depression and a shallow rim of displaced stuffing.
// The compact polynomial and its slope vanish at the edge of the patch.
// Use the rest coordinates for both the fabric and the sewn-on details.
export const dentProfile=u=>u>=1?0:(1-u)**2*(1-2.55*u)
// Neighbouring vertices on a sewn panel are close in memory. Index
// small runs once on the original cut, shared by identical prizes.
const blocks=new WeakMap()
export const blockSize=32
function panelBounds(source){
 let boxes=blocks.get(source)
 if(boxes)return boxes
 boxes=surfaceBounds(source.array)
 blocks.set(source,boxes)
 return boxes
}
export function surfaceBounds(a,boxes=null){
 const length=6*Math.ceil(a.length/(3*blockSize))
 if(!boxes||boxes.length<length)boxes=new Float32Array(length)
 for(let start=0,j=0;start<a.length;start+=3*blockSize,j+=6){
  let x=a[start],y=a[start+1],z=a[start+2],X=x,Y=y,Z=z
  const end=Math.min(a.length,start+3*blockSize)
  for(let k=start+3;k<end;k+=3){
   x=Math.min(x,a[k]);y=Math.min(y,a[k+1]);z=Math.min(z,a[k+2])
   X=Math.max(X,a[k]);Y=Math.max(Y,a[k+1]);Z=Math.max(Z,a[k+2])
  }
  boxes[j]=x;boxes[j+1]=y;boxes[j+2]=z;boxes[j+3]=X;boxes[j+4]=Y;boxes[j+5]=Z
 }
 return boxes
}
// One depth budget per vertex. Two nearby pressure samples describe
// the same stuffing, so they must not excavate the same patch twice.
let pressed=new Float64Array(0)
export function shapeSurface(skin,surface){
 const {source,original,mesh,inverse}=skin
 const {position,normal,color}=mesh.geometry.attributes
 if(skin.shaded&&color){
  color.array.set(original.attributes.color.array)
 }
 skin.shaded=false
 if(skin.bent&&normal){
  normal.array.set(original.attributes.normal.array)
 }
 skin.bent=false
 if(!surface)return
 if(pressed.length<source.count)pressed=new Float64Array(source.count)
 else pressed.fill(0,0,source.count)
 const src=source.array,dst=position.array,boxes=panelBounds(source)
 const e=inverse.elements
 const scale=skin.scale
 for(let j=0;j<surface.length;j+=stride){
  const x=surface[j],y=surface[j+1],z=surface[j+2]
  const cx=e[0]*x+e[4]*y+e[8]*z+e[12],cy=e[1]*x+e[5]*y+e[9]*z+e[13],cz=e[2]*x+e[6]*y+e[10]*z+e[14]
  const r=surface[j+3],nx=surface[j+4],ny=surface[j+5],nz=surface[j+6],depth=surface[j+7]
  // A broad fabric contact flattens into a patch. The smaller rubber
  // fingertips keep their narrow profile and the same seating depth.
  const flat=.72*Math.max(0,Math.min(1,(r-.38)/.14))
  const tx=e[0]*nx+e[4]*ny+e[8]*nz
  const ty=e[1]*nx+e[5]*ny+e[9]*nz
  const tz=e[2]*nx+e[6]*ny+e[10]*nz
  // The core under a broad patch is firmer than the narrow nap on
  // ears or paws. Keep the first few millimetres compliant.
  const travel=depth/(1+.38*flat*depth/r)
  const dx=tx*travel,dy=ty*travel,dz=tz*travel
  const ax=scale.x**2/(r*r),ay=scale.y**2/(r*r),az=scale.z**2/(r*r)
  // Let the nap and its lining bend together across small differences
  // between the collision pad and the cut of the fabric.
  const extent=r*Math.SQRT2,box=original.boundingBox
  if(box&&(cx+extent/scale.x<box.min.x||cx-extent/scale.x>box.max.x||
    cy+extent/scale.y<box.min.y||cy-extent/scale.y>box.max.y||
    cz+extent/scale.z<box.min.z||cz-extent/scale.z>box.max.z))continue
  const ex=extent/scale.x,ey=extent/scale.y,ez=extent/scale.z
  for(let first=0,block=0;first<source.count;first+=blockSize,block+=6){
   if(cx+ex<boxes[block]||cy+ey<boxes[block+1]||cz+ez<boxes[block+2]||
      cx-ex>boxes[block+3]||cy-ey>boxes[block+4]||cz-ez>boxes[block+5])continue
   const end=Math.min(first+blockSize,source.count)
   for(let i=first,k=i*3;i<end;i++,k+=3){
    const a=src[k]-cx,b=src[k+1]-cy,c=src[k+2]-cz
    const radial=ax*a*a+ay*b*b+az*c*c
    if(radial>=2)continue
    const axial=(ax*a*tx+ay*b*ty+az*c*tz)*r*r
    const u=radial-.5*axial*axial/(r*r)
    if(u>=1)continue
    const edge=1-u,v=u*(1-flat*edge),w=dentProfile(v)
    // Stuffing spreads beside the indentation. The centre and the seam
    // outside the contact patch stay fixed in the tangential plane.
    const amount=travel*edge*edge
    const share=amount?Math.max(0,1-pressed[i]/amount):1
    pressed[i]=Math.max(pressed[i],amount)
    const spread=(.46+.31*flat)*travel/r*edge*edge
    dst[k]+=share*(dx*w+(a-axial*tx)*spread)
    dst[k+1]+=share*(dy*w+(b-axial*ty)*spread)
    dst[k+2]+=share*(dz*w+(c-axial*tz)*spread)
    // Reuse the local indentation for the contact shadow. Overlapping
    // samples use the darkest contribution, never a darkening multiplier.
    if(color){
     const gain=1-.24*Math.min(1,depth/(.14*r))*edge*edge
     const base=original.attributes.color
     color.setXYZ(i,Math.min(color.getX(i),base.getX(i)*gain),
      Math.min(color.getY(i),base.getY(i)*gain),Math.min(color.getZ(i),base.getZ(i)*gain))
     skin.shaded=true
    }
    if(!normal||!share)continue
    // Inverse transpose of the local deformation gradient. The fabric
    // highlight should follow the indentation, including during recovery.
    const slope=share*2*(1-v)*(7.65*v-4.55)*(1+flat*(2*u-1))
    const gx=(a-.5*axial*tx)*ax*slope,gy=(b-.5*axial*ty)*ay*slope,gz=(c-.5*axial*tz)*az*slope
    const vx=normal.getX(i),vy=normal.getY(i),vz=normal.getZ(i)
    const f=(vx*dx+vy*dy+vz*dz)/Math.max(.35,1+gx*dx+gy*dy+gz*dz)
    const ox=vx-gx*f,oy=vy-gy*f,oz=vz-gz*f
    const len=Math.sqrt(ox*ox+oy*oy+oz*oz)||1
    normal.setXYZ(i,ox/len,oy/len,oz/len)
    skin.bent=true
   }
  }
 }
}
