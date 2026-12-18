import {compress,cushionImpact} from './stuffing.js'
import {nest,separateCores} from './soft-body.js'
import {gravity,hole,lipX,lipZ,wallX,wallZ,frontRail,originalLip,lipY,frontTop,lipTop} from './cabinet.js'

// The same rotated pads determine what touches the floor and the next
// layer. A toy lying on its back rests lower than one on its feet.
export function deckHeight(t){
 // The deck is solid even under soft extremities that cannot carry
 // another prize. Scans keep a bulk fallback in addition to their pads.
 const pads=t.rig.parts
 let height=t.rig.supports.length?0:t.size*(.9-.09*Math.abs(Math.sin(t.roll)))
 const scale=t.size*(t.fill?.y??1)
 for(const p of pads)height=Math.max(height,(p.vertical??p.r*scale)-p.world.y)
 return height
}

// Tangential reaction at the patch carrying the weight. The cotton
// resists small offsets. A single cheek cannot hold both feet aloft.
// Use a damped change in orientation, without imparting launch velocity.
export function settleOnDeck(t,dt){
 if(t.bearing||t.falling||t.chute||t.y>t.rest+.012*t.size||t.vy>.12||!t.rig.supports.length)return
 // When wedged against another toy, the side contact carries a
 // counter-moment. Leave rotation to the pile and collision solver.
 if(t.burden||t.rig.marks?.length)return
 const size=t.size
 let bottom=-Infinity
 for(const p of t.rig.supports)bottom=Math.max(bottom,(p.vertical??p.r*size*t.fill.y)-p.world.y)
 let x=0,z=0,sum=0
 for(const p of t.rig.supports){
  const gap=bottom+p.world.y-(p.vertical??p.r*size*t.fill.y)
  const weight=Math.max(0,1-gap/(.14*size))*p.r
  x+=weight*p.world.x;z+=weight*p.world.z;sum+=weight
 }
 if(!sum)return
 const rot=t.obj.rotation
 x=(x/sum-t.rig.com.x)/size;z=(z/sum-t.rig.com.z)/size
 const arm=Math.hypot(x,z)
 if(arm<.155)return
 const step=Math.min(1.15,4.1*(arm-.155))*dt/arm
 const c=Math.cos(rot.y),s=Math.sin(rot.y)
 const roll=(x*c-z*s)*Math.cos(rot.x)*step
 t.roll+=roll;rot.z+=roll
 rot.x-=(x*s+z*c)*step
}

// Leave a loose pile toward the glass with clearance over the chute.
// Each stock rotation has a repeatable arrangement for saves and replays.
export function scatter(t,index,cycle,upper,front){
 const phase=index*2.37+cycle*.83
 const side=Math.sin(phase+.81)
 const lying=front||upper&&index%3!==0||index%4===1
 // Prizes tipped in from above settle on a broad flank. Avoid a
 // vertical two-foot stance balanced on one tiny patch of a round head.
 const pitch=lying?-.89-.47*Math.cos(phase):upper?-.84+.24*Math.cos(phase):-.2-.18*Math.sin(phase)
 const roll=lying?side*1.45:side*(upper?1.14:.44)
 t.obj.rotation.set(pitch,1.43*Math.sin(phase*1.31),roll)
 t.roll=roll
 t.x+=.22*t.size*side
 t.z+=.24*t.size*Math.cos(phase)
}

// Minimum vertical separation for a given footprint. Solve the vertical
// component of each overlapping pair of rotated pads. Feet compress
// more than the torso. Scanned silhouettes retain the bulk estimate.
export function stackHeight(top,base,sloped=false){
 const dx=top.x-base.x,dz=top.z-base.z
 const ta=top.fill?.y??1,ba=base.fill?.y??1
 // Solve in the common deformed footprint. A squashed cushion gets
 // shallower, but gains support area across its shoulders.
 const sx=2/((top.fill?.x??1)+(base.fill?.x??1))
 const sz=2/((top.fill?.z??1)+(base.fill?.z??1))
 const radius=.635*(top.size+base.size)
 let height=sloped?Math.sqrt(Math.max(0,radius*radius-(dx*sx)**2-(dz*sz)**2)):1.27*Math.sqrt(top.size*base.size*ta*ba)
 if(sloped)height*=Math.sqrt(ta*ba)
 const up=top.rig?.supports,down=base.rig?.supports
 if(!up?.length||!down?.length)return height
 // A fixed centre distance leaves daylight under small or sideways
 // plush. With a known cut only a real supporting patch sets the height.
 height=0
 for(const p of up)for(const q of down){
  const span=(p.r*top.size+q.r*base.size)*(p.kind==='foot'||q.kind==='foot'?.84:.93)
  const y=q.world.y-p.world.y
  const verticalScale=((p.vertical??p.r*top.size*ta)+(q.vertical??q.r*base.size*ba))/(p.r*top.size+q.r*base.size)
  if(y+span*verticalScale<=height)continue
  const x=dx+p.world.x-q.world.x,z=dz+p.world.z-q.world.z
  const vertical=span*span-(x*sx)**2-(z*sz)**2
  if(vertical>0)height=Math.max(height,y+verticalScale*Math.sqrt(vertical))
 }
 // Fabric caught between two bodies adds only its compressed thickness.
 if(top.bearing===base||top.lastBearing===base)height+=top.loft||0
 return height
}

// Project the centre of mass onto the line between two supports.
// The moment about either support determines its neighbour's share.
function bridge(top,near){
 let best=.28*top.size
 for(let i=0;i<near.length;i++)for(let j=i+1;j<near.length;j++){
  const a=near[i],b=near[j],x=b.x-a.x,z=b.z-a.z,len=x*x+z*z
  if(len<top.size**2||Math.abs(a.y-b.y)>.3*top.size)continue
  const dx=top.x+top.balanceX-a.x,dz=top.z+top.balanceZ-a.z
  const ratio=(dx*x+dz*z)/len
  if(ratio<.1||ratio>.9)continue
  const side=Math.hypot(dx-ratio*x,dz-ratio*z)
  if(side>=best)continue
  const level=base=>base.y+stackHeight(top,base,true)
  const left=level(a),right=level(b)
  if(Math.abs(left-right)>.18*top.size||Math.abs(top.y-Math.max(left,right))>.1*top.size)continue
  best=side;top.bearing=a;top.second=b;top.share=ratio
  // The reaction follows the loaded centre. A heavy end settles closer
  // to its own support instead of hovering at the midpoint.
  top.bridgeY=left*(1-ratio)+right*ratio-.015*top.size
 }
}
// A stable triangle carries the vertical reaction at three contact points.
// Barycentric weights conserve total load and both horizontal moments.
function tripod(top,near){
 const x=top.x+top.balanceX,z=top.z+top.balanceZ
 const height=b=>b.y+stackHeight(top,b,true)
 let margin=.025
 for(let i=0;i<near.length-2;i++)for(let j=i+1;j<near.length-1;j++)for(let k=j+1;k<near.length;k++){
  const a=near[i],b=near[j],c=near[k]
  const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z
  const area=bx*cz-bz*cx
  if(Math.abs(area)<.32*top.size**2)continue
  const u=((x-a.x)*cz-(z-a.z)*cx)/area
  const v=(bx*(z-a.z)-bz*(x-a.x))/area
  const score=Math.min(u,v,1-u-v)
  if(score<=margin)continue
  const ha=height(a),hb=height(b),hc=height(c)
  if(Math.max(Math.abs(top.y-ha),Math.abs(top.y-hb),Math.abs(top.y-hc))>.095*top.size)continue
  margin=score
  top.bearing=a;top.second=b;top.third=c;top.share=u;top.thirdShare=v
  top.bridgeY=ha*(1-u-v)+hb*u+hc*v-.015*top.size
 }
}
function distribute(top,b,load){
 b.burden+=load
 const fraction=load/(b.mass+b.burden)
 b.balanceX+=(top.x+top.balanceX-b.x-b.balanceX)*fraction
 b.balanceZ+=(top.z+top.balanceZ-b.z-b.balanceZ)*fraction
}
// As the lower cushion flattens, its contact patch can sustain a larger
// moment. Use the same footprint at impact and at rest. This only widens
// the balance test; stackHeight still requires a touching head, belly or foot.
function supportWidth(top,base){
 if(!top.rig?.supports?.length||!base.rig?.supports?.length||!base.fill)return .44
 const strain=Math.max(0,1-base.fill.y)
 return .44+Math.min(.09,.28*Math.sqrt(strain/(base.rig.density||1)))
}
// A descending cushion can settle on a stable centre even when it is
// moving too fast for the resting-contact solver. Catch the first crossing
// of the support plane, then let the usual balance checks decide stability.
// A cushion resting on the deck transmits part of a landing impulse
// to the floor. Bound friction by the incoming normal momentum. Never
// use this brake on an airborne pair or to cancel pre-existing motion.
function deckBrake(base,down,speed){
 if(!(base.y<=base.rest+.01*base.size)||base.vy>.1||base.bearing||speed<=0)return 0
 return Math.min(1,.32*(base.friction??1)*down/speed)
}
export function cushionLanding(top,base){
 if(!top.falling||base.falling||base.chute||top.vy>=base.vy)return false
 const height=stackHeight(top,base),dy=top.y-base.y
 if(dy>height||dy<height*.84||top.previousY<base.y+height-.025*top.size)return false
 const dx=top.x+(top.rig?.com.x||0)-base.x,dz=top.z+(top.rig?.com.z||0)-base.z
 const margin=supportWidth(top,base)*Math.min(top.size,base.size)-Math.hypot(dx,dz)
 const vx=top.vx-base.vx,vz=top.vz-base.vz
 const speed=Math.hypot(vx,vz),down=base.vy-top.vy
 // The remaining flat patch must be wide enough to stop sliding.
 if(margin<=0||speed>down*.66||speed*speed>2*margin*32*(top.friction??1))return false
 // The lower cushion carries any existing load. Absorb the impact
 // before applying the residual tangential momentum to the whole base.
 const transfer=top.mass/(top.mass+base.mass+(base.burden||0))
 const carried=transfer*(1-deckBrake(base,down,speed))
 top.vx=base.vx+=vx*carried
 top.vz=base.vz+=vz*carried
 top.y=base.y+height-.02*top.size
 top.vy=base.vy
 top.spin*=.35
 top.pitchSpeed=(top.pitchSpeed||0)*.35
 top.falling=false
 cushionImpact(base,down*.022*transfer)
 cushionImpact(top,down*.022*(1-transfer))
 base.squeeze=Math.max(base.squeeze||0,Math.min(.12,down*.01))
 return true
}
// A fast drop crosses the support plane between ticks. Resolve the whole
// footprint before an individual sloping flank can kick the pile apart.
function landAcross(top,levels,index,held,partner){
 if(!top.falling||top.vy>=-1.5||!(top.previousY>top.y))return false
 const near=[],size=top.size
 let highest=-Infinity
 for(let j=index+1;j<levels.length;j++){
  const b=levels[j],r=Math.min(size,b.size)
  if(b===held||b===partner||b.falling||b.chute||top.vy>=b.vy-1.5||
   top.y-b.y<.68*r||top.y-b.y>size+b.size)continue
  const x=top.x+top.balanceX-b.x,z=top.z+top.balanceZ-b.z
  if(x*x+z*z>(1.04*r)**2)continue
  const h=b.y+stackHeight(top,b,true)
  if(h<top.y-.16*size||h>top.previousY+.04*size)continue
  near.push(b)
  highest=Math.max(highest,h)
 }
 if(near.length<2||highest<top.y)return false
 // Test the swept pose, even if the end of the step is below both pads.
 const plane={...top,y:highest}
 if(near.length>=3)tripod(plane,near)
 if(!plane.bearing)bridge(plane,near)
 if(!plane.second||plane.bridgeY<top.y-.065*size)return false
 const u=plane.share,v=plane.thirdShare||0
 const supports=[[plane.bearing,1-u-v],[plane.second,u]]
 if(plane.third)supports.push([plane.third,v])
 let vx=0,vy=0,vz=0,inverse=1/top.mass
 for(const [b,f] of supports){
  vx+=b.vx*f;vy+=b.vy*f;vz+=b.vz*f
  inverse+=f*f/b.mass
 }
 const speed=Math.hypot(top.vx-vx,top.vz-vz),down=vy-top.vy
 // Fast sideways throws roll off, as do landings outside the support area.
 const nap=top.friction??1
 if(down<=0||speed>Math.min(.7*down,Math.sqrt(.28*gravity*size*nap)))return false
 const brake=Math.min(1,.55*nap*down/Math.max(speed,.001))
 // Include only the mobile share of each support in the closing speed.
 const drag=supports.map(([b])=>deckBrake(b,down,speed))
 const mobility=supports.reduce((sum,[b,f],i)=>sum-drag[i]*f*f/b.mass,inverse)
 const ix=(top.vx-vx)*brake/mobility,iz=(top.vz-vz)*brake/mobility
 for(const [i,[b,f]] of supports.entries()){
  const gain=(1-drag[i])*f/b.mass
  b.vx+=ix*gain;b.vz+=iz*gain
  cushionImpact(b,down*.022*f*top.mass/(b.mass+top.mass*f))
 }
 cushionImpact(top,down*.013)
 top.vx-=ix/top.mass;top.vz-=iz/top.mass
 top.vy=vy;top.y=Math.min(top.previousY,plane.bridgeY)
 top.spin*=.32;top.pitchSpeed=(top.pitchSpeed||0)*.32
 top.falling=false
 top.bearing=plane.bearing;top.second=plane.second;top.third=plane.third
 top.share=u;top.thirdShare=v;top.bridgeY=plane.bridgeY
 return true
}
export function pileLoads(toys,held,partner=null){
 const levels=toys.filter(t=>!t.chute).sort((a,b)=>b.y-a.y)
 for(const t of levels){
  t.lastShare=t.share;t.lastThirdShare=t.thirdShare
  t.lastSecond=t.second;t.lastThird=t.third
  t.burden=0;t.supportY=null;t.lastBearing=t.bearing;t.bearing=null;t.second=null;t.share=0;t.third=null;t.thirdShare=0
  t.balanceX=t.rig?.com.x||0;t.balanceZ=t.rig?.com.z||0
 }
 for(let i=0;i<levels.length;i++){
  const top=levels[i]
  if(top===held||top===partner)continue
  const landed=landAcross(top,levels,i,held,partner)
  const near=[]
  let best=Infinity
  for(let j=i+1;!landed&&j<levels.length;j++){
   const base=levels[j],dy=top.y-base.y,r=Math.min(top.size,base.size)
   if(dy<.58*r||dy>top.size+base.size)continue
   if(Math.abs(top.x-base.x)>1.5*r||Math.abs(top.z-base.z)>1.5*r)continue
   const x=top.x+top.balanceX-base.x,z=top.z+top.balanceZ-base.z
   const d=(x*x+z*z)/(r*r)
   // Reject outside the widest bridge before the expensive pad pairs.
   // Fast landings still exchange momentum at the unloaded centre.
   const landing=Math.abs(top.vy-base.vy)>1.5
   if(!landing&&d>1.04**2)continue
   const height=stackHeight(top,base)
   if(dy>height+.005)continue
   if(landing&&!cushionLanding(top,base))continue
   if(d<=1.04**2)near.push(base)
   if(d<best&&d<=supportWidth(top,base)**2){best=d;top.bearing=base;top.supportY=height}
  }
  if(near.length>=3)tripod(top,near)
  if(!top.bearing&&near.length>1)bridge(top,near)
  const b=top.bearing
  if(!b){
   // The last contact is a pivot only while the fabric is still touching.
   if(!top.lastBearing)continue
   top.falling=true
   // A bridge can lose either end. Pick the surviving contact nearest
   // the loaded centre, independent of which toy was listed first.
   let pivot=null,bestArm=Infinity
   for(const support of [top.lastBearing,top.lastSecond,top.lastThird]){
    if(!support||support.chute||!near.includes(support))continue
    const arm=Math.hypot(top.x+top.balanceX-support.x,top.z+top.balanceZ-support.z)
    if(arm<bestArm){pivot=support;bestArm=arm}
   }
   if(pivot){
    const x=top.x-pivot.x,z=top.z-pivot.z,y=top.y-pivot.y
    const r=Math.min(top.size,pivot.size)
    const lever=x+top.balanceX,depth=z+top.balanceZ
    if(y>.7*r&&y<stackHeight(top,pivot)+.03*r&&Math.hypot(x,z)<.85*r&&Math.hypot(lever,depth)>.44*r){
     // The displaced centre of mass accelerates about the last
     // support edge. Apply the impulse once, including diagonal falls.
     const arm=Math.hypot(lever,depth)
     const nx=lever/arm,nz=depth/arm
     const speed=Math.min(2,Math.sqrt(2*gravity*(arm-.44*r))*.42)
     const share=(pivot.mass+pivot.burden)/(pivot.mass+pivot.burden+top.mass+top.burden)
     const dv=speed*share
     top.vx+=nx*dv;top.vz+=nz*dv
     if(pivot!==held&&pivot!==partner){
      pivot.vx-=nx*(speed-dv);pivot.vz-=nz*(speed-dv)
     }
     top.pitchSpeed=(top.pitchSpeed||0)+nz*dv/(.64*r)
     top.spin-=nx*dv/(.64*r)
    }
   }
   continue
  }
  const load=top.mass+top.burden
  distribute(top,b,load*(1-top.share-top.thirdShare))
  if(top.third)distribute(top,top.third,load*top.thirdShare)
  if(top.second)distribute(top,top.second,load*top.share)
 }
 return levels
}

// Keep only the cushions directly under this prize. A support can
// slide out during pickup. Never turn the old height into a floating floor.
export function pickupBases(t,toys){
 return toys.filter(b=>b!==t&&!b.chute&&(t.bearing===b||t.second===b||t.third===b||
  (t.y-b.y>.65*Math.min(t.size,b.size)&&t.y-b.y<t.size+b.size&&
   Math.hypot(t.x-b.x,t.z-b.z)<.46*(t.size+b.size)&&t.y-b.y<=stackHeight(t,b,true)+.035*t.size)))
}
export function pickupFloor(t,hold){
 let floor=t.rest
 for(const base of hold.bases){
  if(base.chute||base.y>=t.y)continue
  const height=stackHeight(t,base,true)
  if(height<=0)continue
  const y=base.y+height-.055*Math.min(t.size,base.size)
  floor=Math.max(floor,Math.min(hold.start,y))
 }
 return floor
}

// A stack that moves with the lifted prize resists acceleration. When the
// upper cushion loses support, keep its actual velocity and let it fall.
export function ride(top,base,dt,gravity){
 const r=Math.min(top.size,base.size)
 const height=(top.supportY??stackHeight(top,base))-r*Math.min(.065,.024*base.burden/base.mass)
 if(top.y>base.y+height+.01||top.vy>base.vy+.1)return false
 top.y=base.y+height
 top.vy=base.vy
 const dx=base.vx-top.vx,dz=base.vz-top.vz
 const nap=Math.sqrt((top.friction??1)*(base.friction??1))
 const friction=Math.min(1,.62*nap*gravity*dt/Math.max(.001,Math.hypot(dx,dz)))
 top.vx+=dx*friction;top.vz+=dz*friction
 return true
}

export function lossLabel(phase,rise,size){
 if(phase==='carry')return '이동 중 놓침'
 if(phase==='raise')return rise>.15*size?'상승 중 놓침':'집게가 미끄러짐'
 return ''
}

// A compressed seam has a flat contact patch. Outside it, gravity acts
// along the sloping contact normal in separate() and the pile rolls off.
export function supported(a,b,x,y,z){
 const top=y>0?a:b,base=y>0?b:a
 if(Math.abs(top.vy-base.vy)>1.5)return false
 const radius=Math.min(top.size,base.size)
 const sign=y>0?1:-1
 const known=top.rig?.supports?.length&&base.rig?.supports?.length
 if(Math.abs(y)<(known ? .58 : .85)*radius)return false
 if(top.second&&(base===top.bearing||base===top.second||base===top.third)){
  const u=top.share,v=top.thirdShare||0
  const velocity=k=>top.bearing[k]*(1-u-v)+top.second[k]*u+(top.third?.[k]??0)*v
  top.y+=Math.max(-.05*radius,Math.min(.05*radius,top.bridgeY-top.y))
  top.vy=Math.max(top.vy,velocity('vy'))
  base.squeeze=Math.max(base.squeeze||0,Math.min(.08,base.burden/base.mass*.024))
  return true
 }
 if(top.bearing&&top.bearing!==base)return false
 const dx=x*sign+(top.balanceX??top.rig?.com.x??0),dz=z*sign+(top.balanceZ??top.rig?.com.z??0)
 if(Math.hypot(dx,dz)>supportWidth(top,base)*radius)return false
 const height=(top.bearing===base?top.supportY:null)??stackHeight(top,base)
 if(Math.abs(y)>height+.005)return false
 const load=Math.min(.065,.024*(top.mass+(top.burden||0))/base.mass)
 // A deep overlap is relieved in short increments, never by teleporting
 // an entire layer to full height in a single solver pass.
 const target=base.y+height-load*radius
 top.y+=Math.max(-.045*radius,Math.min(.045*radius,target-top.y))
 const speed=top.vy-base.vy
 if(speed<0){
  const transfer=Math.min(.45,top.mass/(base.mass+top.mass))
  if(base.y>base.rest+.01)base.vy+=speed*transfer
  top.vy=base.vy
 }
 base.squeeze=Math.max(base.squeeze||0,load)
 return true
}

// The tip follows a closing arc. Transfer only its inward travel to a
// snagged seam, never an automatic displacement towards the prize chute.
export function tug(hit,origin,travel,dt){
 if(!hit||hit.upperOnly||travel<=0||hit.ny<-.28)return
 const t=hit.t,dx=origin.x-hit.x,dz=origin.z-hit.z
 const d=Math.hypot(dx,dz)
 if(d<.01)return
 const inward=(dx*hit.nx+dz*hit.nz)/d
 if(!hit.hook&&inward<.4)return
 const limb=hit.p?.kind==='foot'||hit.p?.kind==='arm'
 const grip=Math.min(1,hit.depth/(.065*t.size))*(hit.joint?1:hit.hook?.86:limb?.68:.58)
 const pull=Math.max(0,travel/dt-(t.vx*dx+t.vz*dz)/d)*grip/Math.max(1,t.mass+(t.burden||0))
 const lever=(hit.y-t.y)/t.size
 // Off-axis contacts roll the toy. The side of the pivot sets the sign.
 t.pitchSpeed=Math.max(-5,Math.min(5,(t.pitchSpeed||0)+lever*pull*dz/(d*t.size)))
 t.vx+=pull*dx/d;t.vz+=pull*dz/d
 t.spin+=Math.max(-.25,Math.min(.25,(t.y-hit.y)*pull*dx/(d*t.size**2)))
}

// A high push and a low scoop rotate in opposite directions. The rim
// supports only cloth actually crossing its edge, not a nearby prize.
// Resolve the moment about that edge, or about the loaded centre on a pile.
export function rollPrize(h,origin,travel,dt,lip){
 const t=h.t,s=t.size
 if(!t.rig||t.chute||h.segment<4||travel<=0||dt<=0||h.depth<=0)return
 const cx=t.x+(t.balanceX??t.rig.com.x),cz=t.z+(t.balanceZ??t.rig.com.z)
 const cy=t.y+t.rig.com.y
 const onX=lipX-t.x<t.z-lipZ
 const edge=onX?lipX-t.x:t.z-lipZ
 const perched=lip&&Math.abs(edge)<.82*s&&t.rig.parts.some(p=>{
  const x=t.x+p.world.x,z=t.z+p.world.z
  if(onX?z<lipZ:x>lipX)return false
  return Math.hypot(onX?x-lipX:z-lipZ,t.y+p.world.y-lipTop)<=p.r*s+.04*s
 })
 if(!perched&&!t.bearing&&t.y>t.rest+.1*s)return
 const x=perched&&onX?lipX:cx,z=perched&&!onX?lipZ:cz
 const y=perched?lipTop:cy
 const dx=origin.x-h.x,dz=origin.z-h.z,d=Math.hypot(dx,dz)
 if(d<.01)return
 // Only the inward component sticks. A retreating tip cannot drag the cloth.
 const inward=(dx*h.nx+dz*h.nz)/d
 if(!h.hook&&inward<=.18)return
 const grip=Math.min(1,h.depth/(.065*s))*Math.min(1,t.friction??1)
 const speed=Math.max(0,travel/dt-(dx*t.vx+dz*t.vz)/d)
 const push=Math.min(1.8,speed)*grip*(perched?42:18)*dt/(t.mass+(t.burden||0))
 const lift=h.ny*push,arm=h.y-y
 const moment=t.rig.inertia*s*s+(cx-x)**2+(cy-y)**2+(cz-z)**2
 const roll=((h.x-x)*lift-arm*push*dx/d)/moment
 const pitch=(arm*push*dz/d-(h.z-z)*lift)/moment
 t.spin=Math.max(-6,Math.min(6,t.spin+roll))
 t.pitchSpeed=Math.max(-6,Math.min(6,(t.pitchSpeed||0)+pitch))
 // A pinch on the lip can lift the near edge as it rolls. The normal
 // chute test still requires the centre of mass to cross the opening.
 if(perched){
  t.vx-=(cy-y)*roll;t.vz+=(cy-y)*pitch
  t.vy+=Math.min(Math.max(0,1.8-t.vy),Math.max(0,roll*(cx-x)-pitch*(cz-z)))
 }
}

export function rim(t,dt=0,rail=originalLip){
 if(t.chute)return
 const x=lipX-t.x,z=t.z-lipZ,over=Math.min(x,z)
 const ledge=rail+.66*t.size
 if(over<0||t.y>=ledge)return
 const axis=x<z?'x':'z',dir=x<z?-1:1
 if((t.previousY>=ledge||t.y>=ledge-.12*t.size)&&t.vy<=0){
  // Both edges must clear the loaded centre at the corner. A nudge
  // overcomes rolling resistance on the acrylic and rotates the plush
  // about the lip, even after the pushing finger has moved away.
  const cx=x-(t.balanceX??t.rig?.com.x??0),cz=z+(t.balanceZ??t.rig?.com.z??0)
  const center=Math.min(cx,cz)
  if(center>.14*t.size){t.chute=true;return}
  if(dt>0&&t.rig){
   // Share the moment between both edges over the contact width.
   // A tiny change of the loaded centre must not switch the axis by 90°.
   const mix=Math.max(0,Math.min(1,.5+(cz-cx)/(.16*t.size)))
   const height=Math.max(.18*t.size,ledge-(rail+.014)+t.rig.com.y)
   const inertia=t.rig.inertia*t.size**2+center**2+height**2
   const speed=mix*(-t.vx+(t.spin||0)*height)+(1-mix)*(t.vz+(t.pitchSpeed||0)*height)
   const resistance=(Math.abs(speed)>.1?.038:.095)*t.size*(t.friction??1)
   const lever=Math.sign(center)*Math.max(0,Math.abs(center)-resistance)
   const turn=gravity*lever*dt/inertia
   t.spin=(t.spin||0)+mix*turn
   t.pitchSpeed=(t.pitchSpeed||0)+(1-mix)*turn
   t.vx-=mix*height*turn;t.vz+=(1-mix)*height*turn
  }
  t.y=ledge;t.vy=0
  if(dt>0){
   const damping=Math.pow(.88,dt/.01)
   t.spin*=damping;t.pitchSpeed=(t.pitchSpeed||0)*damping
   const drag=Math.pow(1-.06*(t.friction??1),dt/.01)
   t.vx*=drag;t.vz*=drag
  }
 }else{
  t[axis]=(axis==='x'?lipX:lipZ)-dir*.001
  if(t['v'+axis]*dir>0)t['v'+axis]=0
 }
}

// After entry the inside faces constrain only the pads below the rim.
// A wider plush compresses against both faces instead of bouncing between them.
// A thin tail may curl past the torso. Include its entire compressed
// cross section even when its individual samples are smaller than trim.
function acrylicRadius(t,p){
 const scale=t.fill?Math.max(t.fill.x,t.fill.y,t.fill.z):1
 return t.size*p.r*scale+.018
}
export function guideChute(t){
 let left=hole.x-.45,right=hole.x+.45,back=hole.z-.41,front=hole.z+.41
 for(const p of t.rig.parts){
  if(p.r<.065&&p.kind!=='tail')continue
  const up=Math.max(0,t.y+p.world.y-lipTop)
  const radius=acrylicRadius(t,p)
  if(up>=radius)continue
  const reach=Math.sqrt(radius*radius-up*up)
  left=Math.max(left,hole.x-.82+reach-p.world.x)
  right=Math.min(right,lipX-reach-p.world.x)
  back=Math.max(back,lipZ+reach-p.world.z)
  front=Math.min(front,-lipZ+2*hole.z-reach-p.world.z)
 }
 const x=left>right?(left+right)/2:Math.max(left,Math.min(right,t.x))
 const z=back>front?(back+front)/2:Math.max(back,Math.min(front,t.z))
 if((x-t.x)*t.vx<0)t.vx=0
 if((z-t.z)*t.vz<0)t.vz=0
 compress(t,1,0,0,(left-right)/t.size)
 compress(t,0,0,1,(back-front)/t.size)
 t.squeeze=Math.max(t.squeeze||0,Math.min(.15,Math.max(left-right,back-front)/t.size))
 t.x=x;t.z=z
}

export function layout(toys){
 return toys.filter(t=>!t.chute).map(t=>({
  id:t.id,index:t.index,size:t.size,x:t.x,y:t.y,z:t.z,
  roll:t.obj.rotation.z,yaw:t.obj.rotation.y,pitch:t.obj.rotation.x,
  bulk:t.fill?[t.fill.x,t.fill.y,t.fill.z]:undefined
 }))
}
// Keep the old upper bound for regular and large cabinets, including legacy saves.
export const cabinetLimit=(size,version=5)=>version<=4?31:
 version===5?(size===.55?50:size===.69?40:31):Math.max(31,stockCount(size))
export const stockCount=size=>size===.55?60:size===.69?48:size===1.18?18:30
export const oldStockCount=size=>size===.55?50:size===.69?40:size===1.18?16:25
export function validLayout(rows,size,count,version=5){
 return Array.isArray(rows)&&rows.length>0&&rows.length<=cabinetLimit(size,version)&&rows.every(t=>t&&
  [t.x,t.y,t.z,t.size,t.pitch,t.roll,t.yaw].every(Number.isFinite)&&
  (t.bulk===undefined||Array.isArray(t.bulk)&&t.bulk.length===3&&
    t.bulk.every(s=>Number.isFinite(s)&&s>=.81&&s<=1.11))&&
  Number.isInteger(t.id)&&t.id>=0&&t.id<count&&Number.isInteger(t.index)&&
  Math.abs(t.x)<wallX&&Math.abs(t.z)<wallZ&&t.y>=2&&t.y<7&&
  (Math.abs(t.size-size)<.1*size||size===.93&&t.size===.62))
}
// Keep the padded head and body outside the two vertical faces. A toy
// descending from above can still balance on the rim or enter the chute.
export function clearChuteWall(t){
 if(t.chute||!t.rig||t.x>lipX+1.65*t.size||t.z<lipZ-1.65*t.size)return
 const ledge=lipY+.66*t.size
 // Only allow entry over the lip from above. A pad outside the
 // opening can hang below the centre even when the centre clears it.
 if(t.x<=lipX&&t.z>=lipZ&&(t.y>=ledge-.12*t.size||t.previousY>=ledge))return
 for(const p of t.rig.parts){
  if(p.r<.065&&p.kind!=='tail')continue
  const dx=t.x+p.world.x-lipX,dz=lipZ-t.z-p.world.z
  const up=Math.max(0,t.y+p.world.y-lipTop)
  const radius=acrylicRadius(t,p)
  if(up>=radius)continue
  const margin=Math.sqrt(radius*radius-up*up)
  const x=Math.max(0,dx),z=Math.max(0,dz),dist=Math.hypot(x,z)
  if(dist>=margin)continue
  // A pad may have crossed the wall before this solver ran (old save).
  const alongX=dx>dz
  const nx=dist?x/dist:alongX?1:0,nz=dist?-z/dist:alongX?0:-1
  const depth=margin-(dist||(alongX?dx:dz))
  t.x+=depth*nx;t.z+=depth*nz
  const inbound=Math.min(0,t.vx*nx+t.vz*nz)
  t.vx-=nx*inbound;t.vz-=nz*inbound
 }
}

// Bound the rotated pads on each side independently. The glass is
// rigid, while loose trim smaller than a fingertip may fold flat.
export function containPads(t){
 if(t.chute)return
 const s=t.size
 if(Math.abs(t.x)<wallX-1.65*s&&Math.abs(t.z)<wallZ-1.65*s)return
 const sx=Math.sign(t.x),sz=Math.sign(t.z)
 let w=.57*s,d=.54*s
 for(const p of t.rig.parts){
  if(p.r<.065&&p.kind!=='tail')continue
  const r=p.r*s
  w=Math.max(w,sx*p.world.x+r*(t.fill?.x??1))
  const front=sz>0&&t.y+p.world.y-r*(t.fill?.y??1)<frontTop
  d=Math.max(d,sz*p.world.z+r*(t.fill?.z??1)+(front?wallZ-frontRail+.011:0))
 }
 glass(t,'x',wallX-w)
 glass(t,'z',wallZ-d)
}

// At the glass the plush compresses and loses energy. A tangential
// component survives so the player can use the wall as a guide.
export function glass(t,axis,limit){
 const side=Math.sign(t[axis])
 if(Math.abs(t[axis])<=limit)return
 compress(t,axis==='x'?1:0,0,axis==='z'?1:0,(Math.abs(t[axis])-limit)/t.size)
 t[axis]=side*limit
 const v='v'+axis,speed=t[v]*side
 if(speed<=0)return
 const friction=t.friction??1
 t[v]=-side*Math.max(0,speed-.35)*.18
 const tangent=axis==='x'?'vz':'vx'
 t[tangent]*=1-Math.min(.24,speed*.07*friction)
 t.squeeze=Math.max(t.squeeze||0,Math.min(.135,speed*.027))
 if(speed>.45){
  const torque=side*Math.min(2,speed*.31)*(t.vy<0?1:-1)
  if(axis==='x')t.spin-=torque
  else t.pitchSpeed=(t.pitchSpeed||0)+torque
 }
}

// Resolve a real downward jaw force about the nearer edge of the chute.
// A push on the outside must not award a prize.
export function pressRim(t,h,dt,rail=originalLip){
 const x=lipX-t.x,z=t.z-lipZ
 if(t.chute||Math.min(x,z)<0||Math.abs(t.y-rail-.66*t.size)>.1*t.size||h.ny>=0)return
 const side=x<z,lever=side?lipX-h.x:h.z-lipZ
 if(lever<=0)return
 const push=Math.min(1,h.depth/(.08*t.size))*(-h.ny)*Math.min(1,lever/t.size)
 const dv=push*dt*19/(t.mass+(t.burden||0))
 if(side){t.vx-=dv;t.spin+=dv/t.size}
 else{t.vz+=dv;t.pitchSpeed=(t.pitchSpeed||0)+dv/t.size}
}

// A flat patch of cloth resists slip at its contact point. Opposite
// motions under a bridge can cancel linear force but still turn the toy.
export function slideStack(top,grips,dt){
 const a=top.bearing,b=top.second,c=top.third
 if(!a||grips.has(top)||(!b&&grips.has(a))||dt<=0)return
 const u=top.share||0,v=top.thirdShare||0
 const size=top.size||1,inv=1/top.mass
 const inertia=inv/(.55*size*size)
 const spin=top.spin||0,pitch=top.pitchSpeed||0,yaw=top.yawSpeed||0
 let px=0,pz=0,twist=0
 function patch(base,weight){
  if(!base||base.chute||weight<=0)return
  const fixed=grips.has(base)
  const free=fixed?0:1/base.mass
  const x=b?((base.x??0)-(top.x??0))*.66:0,z=b?((base.z??0)-(top.z??0))*.66:0
  const h=.42*(base.size||size)
  // Include the rolling motion of the fabric above the support centre.
  const dx=base.vx-(base.spin||0)*h-top.vx-spin*.4*size-yaw*z
  const dz=base.vz+(base.pitchSpeed||0)*h-top.vz+pitch*.4*size+yaw*x
  const speed=Math.hypot(dx,dz)
  if(speed<1e-5)return
  const nap=Math.sqrt((top.friction??1)*(base.friction??1))
  const normal=gravity*dt*(top.mass+(top.burden||0))
  const lever=(z*dx-x*dz)/speed
  const stop=speed/(inv+weight*free+lever*lever*inertia)
  // Stuffing between two contacts shears before the upper patch moves.
  // Apply equal and opposite impulses, with a longer lag for soft fill.
  const lag=base.bearing ? 1-Math.exp(-dt*Math.sqrt(base.rig?.density||1)/.044) : 1
  const force=lag*(stop<=.67*nap*normal?stop:.51*nap*normal)
  const fx=dx*weight*force/speed,fz=dz*weight*force/speed
  px+=fx;pz+=fz;twist+=z*fx-x*fz
  if(free){base.vx-=fx*free;base.vz-=fz*free}
 }
 patch(a,1-u-v);patch(b,u);patch(c,v)
 top.vx+=px*inv;top.vz+=pz*inv
 if(twist)top.yawSpeed=Math.max(-3,Math.min(3,yaw+twist*inertia))
 // Rolling losses depend on time in contact, not solver iteration count.
 if(spin)top.spin*=Math.exp(-dt*18)
}

// A bridge losing one support rolls towards the vacated spot, even
// when the extracted prize has already swung across to the far side.
export function rockStack(top,dt=0){
 const count=top.third?3:top.second?2:1
 const prior=top.lastThird?3:top.lastSecond?2:1
 if(!top.bearing||count>prior)top.unload=null
 if(!top.bearing)return
 if(count<prior){
  const u=top.lastShare||0,v=top.lastThirdShare||0
  let dx=0,dz=0
  const points=top.footprint
  for(const [pad,weight,i] of [[top.lastBearing,1-u-v,0],[top.lastSecond,u,2],[top.lastThird,v,4]]){
   if(!pad||pad===top.bearing||pad===top.second||pad===top.third)continue
   dx+=(points?.[i]??(pad.x-top.x))*weight
   dz+=(points?.[i+1]??(pad.z-top.z))*weight
  }
  const arm=Math.hypot(dx,dz)
  if(arm>=.02*top.size){
   const tilt=Math.min(1.4,Math.sqrt(gravity/top.size)*arm/top.size*.48)/arm
   top.unload={x:dx*tilt,z:dz*tilt}
  }
 }
 if(count>=2){
  const points=top.footprint??=[]
  points[0]=top.bearing.x-top.x;points[1]=top.bearing.z-top.z
  points[2]=top.second.x-top.x;points[3]=top.second.z-top.z
  if(top.third){points[4]=top.third.x-top.x;points[5]=top.third.z-top.z}
 }
 // Transfer the released torque over the rebound of the remaining pad.
 // Never hold a falling prize up to wait for the layer below.
 const moment=top.unload
 if(!moment)return
 const fraction=dt>0?1-Math.exp(-dt*Math.sqrt(top.rig?.density||1)/.058):1
 top.spin-=moment.x*fraction
 top.pitchSpeed=(top.pitchSpeed||0)+moment.z*fraction
 moment.x*=1-fraction;moment.z*=1-fraction
 if(Math.abs(moment.x)+Math.abs(moment.z)<.001)top.unload=null
}
// A single soft support yields under an off-centre load. Integrate the
// change in lean, not a perpetual torque that would rock a settled pile.
function leanOnSupport(t,dt){
 if(!t.obj?.rotation||!t.rig)return
 const base=t.bearing,r=Math.min(t.size,base.size)
 const x=(t.x+t.balanceX-base.x)/r,z=(t.z+t.balanceZ-base.z)/r
 const arm=Math.hypot(x,z)
 const gain=t.second||arm<=.17?0:Math.min(.11,(arm-.17)*.42)/arm
 const ease=1-Math.exp(-dt*Math.sqrt(t.rig.density||1)/.21)
 const dx=(x*gain-(t.leanX||0))*ease,dz=(z*gain-(t.leanZ||0))*ease
 t.leanX=(t.leanX||0)+dx;t.leanZ=(t.leanZ||0)+dz
 t.roll-=dx;t.obj.rotation.x+=dz
}
export function settleStack(levels,grips,dt){
 for(let i=levels.length-1;i>=0;i--){
  const top=levels[i]
  if(!top.bearing||grips.has(top)){
   top.unload=null;top.leanX=top.leanZ=top.loft=top.trapped=0
   continue
  }
  if(dt<=0)continue
  const loft=top.loft||0
  top.loft=top.bearing===top.lastBearing?loft+((top.trapped||0)-loft)*(1-Math.exp(-dt/.09)):0
  top.trapped=0
  leanOnSupport(top,dt)
  rockStack(top,dt)
  slideStack(top,grips,dt)
  // Exactly once per tick, outside the repeated separation passes.
  const weight=top.mass+(top.burden||0)
  const u=top.share||0,v=top.thirdShare||0
  nest(top,top.bearing,weight*(1-u-v))
  if(top.second)nest(top,top.second,weight*u)
  if(top.third)nest(top,top.third,weight*v)
 }
}

// The prize must clear the deck with its whole silhouette. Keep it
// sliding down the shaft until it reaches the bottom of the return bin.
export function delivered(t,deck){
 if(!t.chute||t.y>deck-3.5)return false
 return t.rig.parts.every(p=>t.y+p.world.y+p.r*t.size<deck)
}

// Only suspend the pile during aiming, after a continuous quiet window.
// The claw and its collision guard still run every tick. A displacement
// by the guard, a new support or any velocity wakes the whole pile.
export function pileRest(){
 let elapsed=0
 const samples=[]
 return (toys,dt,aiming)=>{
  if(!aiming){elapsed=0;samples.length=0;return false}
  const asleep=elapsed>=.32
  let quiet=samples.length===toys.length&&elapsed>0
  samples.length=toys.length
  for(let i=0;i<toys.length;i++){
   const t=toys[i],p=samples[i]??={}
   const limit=(asleep?1e-6:.016)*t.size
   if(t.chute||t.falling||Math.abs(t.spin)+Math.abs(t.pitchSpeed||0)+Math.abs(t.yawSpeed||0)>.025||
      Math.abs(t.vx)+Math.abs(t.vy)+Math.abs(t.vz)>.02){
    elapsed=0;return false
   }
   if(p.t!==t||t.bearing!==p.base||t.second!==p.second||t.third!==p.third||
      Math.abs(t.x-p.x)+Math.abs(t.y-p.y)+Math.abs(t.z-p.z)>limit||
      Math.abs(t.roll-p.roll)+Math.abs(t.obj.rotation.x-p.pitch)>(asleep?1e-6:.012))quiet=false
  }
  if(!quiet||!asleep&&elapsed+dt>=.32)for(let i=0;i<toys.length;i++){
   const t=toys[i],p=samples[i]
   p.t=t;p.base=t.bearing;p.second=t.second;p.third=t.third
   p.x=t.x;p.y=t.y;p.z=t.z;p.roll=t.roll;p.pitch=t.obj.rotation.x
  }
  elapsed=quiet?elapsed+dt:dt
  return elapsed>=.32
 }
}

// Two prizes can hang from separate fingers. Separate their actual
// cushions and carry the correction into both constraints. A lower
// cushion can slide down, but neither anchor can pull a toy up the wire.
export function separateHeld(a,b,ha,hb){
 const ax=a.x,ay=a.y,az=a.z,bx=b.x,by=b.y,bz=b.z
 separateCores(a,b)
 function constrain(t,h,x,y,z){
  const drop=Math.min(Math.max(0,y-t.rest),Math.max(0,y-t.y))
  t.y=y-drop;h.slip+=drop
  clearChuteWall(t)
  containPads(t)
  h.x+=t.x-x;h.z+=t.z-z
 }
 constrain(a,ha,ax,ay,az);constrain(b,hb,bx,by,bz)
}
