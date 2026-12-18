import {compress,radiusAlong} from './stuffing.js'
import {stackHeight,supported,containPads,clearChuteWall,pickupFloor} from './pile.js'
import {armContact,contactRadius,latches,padding,rubberSeat,coreDepth} from './soft-body.js'
// 6.7 cabinet units ≈ 98 cm. Mass units ≈ 150 g. Fixed step 10 ms.
// See docs/grip-calibration.md for measured proxies and model assumptions.
import {metre,gravity,wallX,wallZ,lipX,lipZ,frontRail,frontTop,lipTop,travel} from "./cabinet.js"
export {metre,gravity}
export const referenceKg=.15
// Cromptons X-Factor, manual p. 11. These are controller units, not newtons.
export const drive=Object.freeze({dig:4/8,pickup:8/8,strong:70,retain:50,step:2*.005})
export function powerRatio(seconds){
 const steps=Math.max(0,Math.floor((seconds-drive.pickup+1e-9)/drive.step))
 return Math.max(drive.retain,drive.strong-steps)/drive.strong
}
// Polyester jersey on a friction tester; micro-polyester on itself.
export const cloth=Object.freeze({static:.74,kinetic:.66})
// Game estimates for dry elastomer on short-pile fabric.
export const rubberPad=Object.freeze({static:.94,kinetic:.76})
export const jaw=Object.freeze({static:.27,kinetic:.24})
// Estimate the peak normal force for a symmetric, friction-only 150 g grasp.
// The rated drive is reached at 8.7% indentation of the size parameter.
export const peakN=referenceKg*9.81/(3*jaw.static)
export const compressionLimit=padding(null)
export const normalForce=(strain,scale=1)=>peakN*scale**2*Math.min(1,Math.max(0,strain/compressionLimit))
export const angles=[0,1,2].map(i=>Math.PI/2+i*2*Math.PI/3+.25)
export const armPath=[[0,0],[.32,-.25],[.47,-.55],[.45,-.92],[.275,-1.21],[.105,-1.32]]
export function fingerPoint(index,angle,part,turn=0,pose=null){
 const [r,y]=armPath[part],a=angles[index]+turn
 const d=.27+r*Math.cos(angle)+y*Math.sin(angle)
 const u=d*Math.sin(a),v=-.3+y*Math.cos(angle)-r*Math.sin(angle),w=d*Math.cos(a)
 if(!pose?.bank&&!pose?.pitch)return [u,v,w]
 // Same XZY rotation as the rendered claw, yaw already applied.
 const c=Math.cos(pose.bank),s=Math.sin(pose.bank),h=u*s+v*c
 const co=Math.cos(pose.pitch),si=Math.sin(pose.pitch)
 return [u*c-v*s,h*co-w*si,h*si+w*co]
}
export function separate(a,b){
 const x=a.x-b.x,z=a.z-b.z,y=a.y-b.y
 if(supported(a,b,x,y,z))return
 const d2=x*x+y*y+z*z
 if(d2>=(.71*(a.size+b.size))**2)return
 const d=Math.sqrt(d2)
 const nx=d?x/d:1,ny=d?y/d:0,nz=d?z/d:0
 let limit=.635*(a.size*radiusAlong(a,nx,ny,nz)+b.size*radiusAlong(b,nx,ny,nz))
 if(d>=limit)return
 // Do not prop a cushion up on an invisible bounding sphere. For a
 // vertical approach let the contacting panels catch the falling prize.
 if(Math.abs(ny)>.48&&Math.abs(y)>.56*Math.min(a.size,b.size)&&a.rig?.supports?.length&&b.rig?.supports?.length){
  const height=y>0?stackHeight(a,b,true):stackHeight(b,a,true)
  if(height<=Math.abs(y))return
  limit=Math.min(limit,height/Math.abs(ny))
 }
 // The broad cushion is a backstop, not a hard ball. Reserve room for
 // both layers of stuffing before moving the centres laterally. A fast
 // landing still needs vertical support even on the first contact.
 const soft=a.fill&&b.fill
 if(soft&&a.rig.supports?.length&&b.rig.supports?.length&&Math.abs(ny)<.48){
  const patches=coreDepth(a,b,x,y,z)
  if(!patches)return
  limit=Math.min(limit,d+patches)
 }
 const depth=limit-d
 const give=soft?limit*(1-ny*ny)*Math.min(.145,.232/(a.rig.density+b.rig.density)):0
 const excess=Math.max(0,depth-give)
 const push=excess*(.12+.36*Math.min(1,excess/(limit*.095))),ratio=b.mass/(a.mass+b.mass)
 const vx=a.vx-b.vx,vy=(a.vy??0)-(b.vy??0),vz=a.vz-b.vz
 const speed=vx*nx+vy*ny+vz*nz
 // The impact direction supplies the rolling moment. Near the centre
 // the soft filling dissipates the impact before the next support pass.
 const top=ny>0?a:b,base=top===a?b:a
 const landed=top.falling&&Math.abs(ny)>.45&&speed< -1.5
 if(landed){
  const sign=ny>0?1:-1
  landingRoll(top,nx*sign,nz*sign,-speed,base)
  top.falling=false
 }
 // In the soft range the foam dissipates approach gradually without
 // bouncing off. Ramp to a full stop when the travel is exhausted.
 const coupling=give>0?Math.min(1,.09+.91*(depth/give)**2):1
 const impulse=Math.max(0,-(landed?1.01:soft?coupling:1.08)*speed)
 // When a landing misses the support area, the filling absorbs most
 // of the vertical impact. Only the downhill component rolls off.
 const yielding=landed?Math.min(1,(Math.abs(ny)-.45)/.38):0
 const tangent=Math.hypot(vx-speed*nx,vy-speed*ny,vz-speed*nz)
 const nap=Math.sqrt((a.friction??1)*(b.friction??1))
 const friction=tangent<=cloth.static*nap*impulse?1:cloth.kinetic*nap*impulse/tangent
 function resolve(k,n){
  const v='v'+k
  const dv=n*impulse-((a[v]??0)-(b[v]??0)-n*speed)*friction
  const lateral=k==='y'?1:1-.78*yielding
  a[k]+=lateral*n*ratio*push;b[k]-=lateral*n*(1-ratio)*push
  a[v]=(a[v]??0)+lateral*dv*ratio;b[v]=(b[v]??0)-lateral*dv*(1-ratio)
 }
 resolve('x',nx);resolve('y',ny);resolve('z',nz)
 const spin=((a.vx-b.vx)*nz-(a.vz-b.vz)*nx)*.032*Math.min(1,impulse*5)
 a.spin+=spin;b.spin-=spin
 const strain=Math.min(.16,(excess+.42*Math.min(give,depth))/limit+Math.max(0,-speed)*.012)
 compress(a,nx,ny,nz,strain)
 compress(b,nx,ny,nz,strain)
 a.squeeze=Math.max(a.squeeze||0,strain);b.squeeze=Math.max(b.squeeze||0,strain)
}
function armPoints(arm,angle,origin,scale){
 return armPath.map((_,j)=>{
  const [x,y,z]=fingerPoint(arm,angle,j,origin.turn,origin)
  return [origin.x+x*scale,origin.y+y*scale,origin.z+z*scale]
 })
}

// Each arm has its own travel limit. Test the curved jaw against the padded
// head and body. The deepest contact limits the motor, including bystanders.
/** @returns {import('./soft-body.js').JawHit|null} */
export function contact(arm,angle,origin,scale,toys,deepest=false,loaded=false){
 let best=null,upper=null,depth=0
 const points=armPoints(arm,angle,origin,scale)
 for(const t of toys){
  if(!t.rig||t.chute||Math.abs(t.x-origin.x)>1.5*t.size+scale||Math.abs(t.z-origin.z)>1.5*t.size+scale)continue
  const candidate=armContact(t,points,scale,deepest,false,loaded)
  if(candidate?.upperOnly){if(!upper||candidate.depth>upper.depth)upper=candidate;continue}
  if(candidate&&(deepest?(!best||candidate.excess>best.excess):candidate.depth>depth)){best=candidate;depth=candidate.depth}
 }
 if(toys.every(t=>t.rig))return best||upper
 for(let j=2;j<armPath.length;j++){
  const [u,v,w]=fingerPoint(arm,angle,j,origin.turn,origin)
  const x=origin.x+u*scale,y=origin.y+v*scale,z=origin.z+w*scale
  for(const t of toys){
   if(t.rig)continue
   const dx=t.x-x,dz=t.z-z
   if(Math.abs(dx)>.8*t.size||Math.abs(dz)>.8*t.size)continue
   for(const head of [true,false]){
    const dy=t.y+(head?.19:-.35)*t.size-y
    const d=Math.hypot(dx,dy,dz),over=(head?.66:.46)*t.size+.037*scale-d
    if(over<=depth||d<1e-6)continue
    depth=over;best={t,p:null,x,y,z,hook:false,segment:j,depth,nx:dx/d,ny:dy/d,nz:dz/d}
   }
  }
 }
 return best
}
export function pressure(h,scale){
 const stiffness=h.p?h.p.k*h.t.rig.density:1
 return normalForce(h.depth*stiffness/h.t.size,scale)
}
// Two light prizes can brace one another between opposing tips. A lone
// side contact can never support a prize once its neighbour falls away.
export function braced(t,other,hits){
 if(!other||other===t||Math.hypot(t.x-other.x,t.y-other.y,t.z-other.z)>.69*(t.size+other.size))return false
 return hits.some(a=>a?.t===t&&a.ny>.2&&hits.some(b=>b?.t===other&&b.ny>.2&&(a.nx*b.nx+a.nz*b.nz<-.12||Math.min(a.ny,b.ny)>.62)))
}
export function finishStroke(hits,jaws){
 if(!jaws.some((a,i)=>!hits[i]&&a<.18))return false
 let contact=false
 for(const h of hits){
  if(!h)continue
  if(h.hook||hits.some(b=>b&&b!==h&&(b.t===h.t||braced(h.t,b.t,hits))))return false
  contact=true
 }
 return contact
}
// Only the moving rubber can rake a loose toy. A higher link still
// transmits normal pressure but cannot borrow the tip's entire stroke.
export function rakeTravel(hit,prior,arm,before,after,origin,s){
 if(!hit?.rubber||hit.depth<=0||after<=before||!prior?.rubber||prior.t!==hit.t)return 0
 if(hit.traction===false||prior.traction===false)return 0
 const heel=fingerPoint(arm,before,4,origin.turn,origin)
 const toe=fingerPoint(arm,before,5,origin.turn,origin)
 const x=hit.x-origin.x,z=hit.z-origin.z
 const dx=(heel[0]+(toe[0]-heel[0])*hit.along)*s-x
 const dz=(heel[2]+(toe[2]-heel[2])*hit.along)*s-z
 return Math.max(0,(x*dx+z*dz)/Math.max(.01,Math.hypot(x,z)))
}

// Each loaded pad has its own stick/slip state. A rotating toy can slide
// past one finger while the opposite patch is stationary. Compression and
// the normal direction set the static limit. Use a lower threshold to stick
// again, and discard the history when the finger leaves this panel.
export function fingerFriction(t,hits,hold,load,sideX=0,sideZ=0){
 const massX=t.x+t.balanceX,massZ=t.z+t.balanceZ
 const pads=hold.pads??=[null,null,null]
 let total=0
 for(const h of hits)if(h?.t===t&&!h.upperOnly&&h.traction!==false){
  const dx=(h.x-massX)/t.size,dz=(h.z-massZ)/t.size
  total+=1/(.24+dx*dx+dz*dz)
 }
 for(let i=0;i<hits.length;i++){
  const h=hits[i],last=pads[i]
  if(h?.t!==t||h.upperOnly||h.traction===false){pads[i]=null;continue}
  const x=h.x-massX,z=h.z-massZ
  const share=1/((.24+(x*x+z*z)/(t.size*t.size))*total)
  const normal=h.squeezeN||0,mu=h.rubber?rubberPad:jaw
  const radial=Math.sqrt(Math.max(0,1-h.ny*h.ny))
  // Sideways acceleration consumes part of the friction cone. Only
  // the component tangent to this pad competes with vertical support.
  const across=radial>1e-6?(sideX*h.nz-sideZ*h.nx)/radial:0
  const vertical=Math.max(0,load*share-normal*h.ny)
  const needed=across?Math.hypot(vertical,across*share*radial):vertical
  const friction=normal*radial*surfaceGrip(t,h)
  const speed=hold.speed-t.rig.omega*x+t.rig.tilt*z
  const sliding=last?.p===h.p&&last.rubber===h.rubber&&last.sliding
  h.sliding=sliding?speed>.035*t.size||needed>mu.kinetic*friction
    :speed>.055*t.size||needed>mu.static*friction
  pads[i]=h
 }
}
function surfaceGrip(t,h){
 return (h.p?.kind==='bow'?.86:h.p?.kind==='collar'?.92:1)*(t.friction??1)*(1+.08*(t.rig?.down.y||0))*(1+.22*rubberSeat(t,h))
}

// Re-seat only on a new, load-bearing undercut, never on proximity. Keep
// the same world height as the origin of slip moves to the caught seam.
// The fabric must arrest the remaining speed over its available travel.
export function catchSeam(t,hits,hold,dt){
 if(hold.slip>.018*t.size&&hold.speed>0){
  const bite=hits.find(h=>h?.t===t&&h.hook&&h.ny>.38&&h.seat>=.42&&
   (h.joint==='arm'||h.joint==='foot')&&!hold.caught.has(h.p))
  if(bite){
   hold.caught.add(bite.p)
   hold.joint=bite.joint;hold.parts=[bite.p]
   hold.y-=hold.slip;hold.slip=0
   hold.snag=bite.p
   t.rig.angle=t.obj.rotation.z;t.rig.pitch=t.obj.rotation.x
   t.rig.rollK=t.rig.pitchK=0
  }
 }
 if(!hold.snag)return
 const seat=hits.find(h=>h?.t===t&&h.p===hold.snag&&h.joint===hold.joint&&h.hook&&h.ny>0)
 if(!seat){hold.snag=null;return}
 trackSupport(t,[seat],dt)
 const travel=Math.min(1,hold.slip/(seat.p.r*t.size*.34))
 const resistance=seat.limitN*seat.ny*seat.seat*travel
 const dv=resistance*dt/(referenceKg*metre*(t.mass+(t.burden||0)))
 hold.speed=Math.max(0,hold.speed-dv)
}

export function gripFor(t,hits,x,z,sliding=false,scale=1,other=null){
 let capacity=0,count=0,balanceX=0,balanceZ=0
 if(hits.some(h=>h?.traction===false))hits=hits.map(h=>h?.traction===false?null:h)
 const pair=braced(t,other,hits)
 for(const h of hits){
  if(!h||h.upperOnly||h.t!==t)continue
  count++
  // Shoulder of a curved tip can support compressed fabric from below
  // even after the side contact has stopped squeezing it.
  const seat=pair&&h.ny>.45?normalForce(h.depth/t.size+.055*h.ny,scale):0
  const attachment=h.wrap?normalForce(.055*h.wrap,scale):0
  const joint=h.joint?normalForce(.087*h.seat,scale):0
  const force=Math.min(h.limitN??Infinity,Math.max(seat,h.squeezeN??pressure(h,scale),attachment,joint))
  // Fabric pile resists motion against its local nap more than with it.
  const surface=h.rubber?rubberPad:jaw
  const mu=(h.sliding??sliding)?surface.kinetic:surface.static
  const drag=mu*surfaceGrip(t,h)
  // Upward normal support plus the vertical component of Coulomb friction.
  capacity+=force*(h.ny+drag*Math.sqrt(Math.max(0,1-h.ny*h.ny)))
  // The return bend holds the far side of the joint as the finger rises.
  if(h.joint)capacity+=joint*h.seat*(h.joint==='foot'?.46:h.joint==='arm'?.32:.18)
  balanceX+=h.nx;balanceZ+=h.nz
 }
 if(count<2&&!latches(t,hits)&&!pair)return 0
 const [cx,cy]=t.center||[0,.1]
 const offset=t.rig?Math.hypot(t.x-x+t.rig.com.x,t.z-z+t.rig.com.z)/t.size:Math.hypot(t.x-x+t.size*(cx*Math.cos(t.roll??0)-cy*Math.sin(t.roll??0)),t.z-z)/t.size
 return Math.max(0,capacity)/(1+offset*.85+Math.hypot(balanceX,balanceZ)*.19)
}
// During take-up a loaded bend can bear on the fabric from below.
// Taper to normal force as the cable tightens. A brush from above or a
// lone, unhooked finger cannot create a grip.
export function pickupForce(t,hits,force,scale,load){
 if(!load||force<=0)return force
 let cradle=0
 for(const h of hits){
  if(h?.t!==t||h.traction===false||h.upperOnly||h.segment<4||h.ny<=0)continue
  const seated=Math.min(1,h.depth/(.032*t.size))
  const spare=Math.max(0,(h.limitN??peakN*scale*scale)-(h.squeezeN||0))
  cradle+=Math.min(spare,peakN*scale*scale*seated*(h.rubber?.56:.28))*h.ny
 }
 return force+load*cradle
}

// While closing, a lower bystander may compress the same finger
// more deeply. Recheck the upper prize on its own, without changing any
// motor limit. Only a real opposing grip or a hooked seam can win.
export function topGrip(tops,hits,jaws,p,s,motor,dt,prior=[]){
 let highest=-Infinity,selected=null
 for(const t of tops){
  if(t.y<=highest||t.chute||Math.hypot(t.x-p.x,t.z-p.z)>.7*t.size+.38*s)continue
  const local=jaws.map((angle,i)=>{
   if(hits[i]?.t===t&&!hits[i].upperOnly&&hits[i].traction!==false)return hits[i]
   const h=contact(i,angle,p,s,[t],false,true)
   if(!h||h.upperOnly)return null
   jawDrive(motor,prior[i],h,dt,s)
   return h
  })
  if(!local.some(h=>h&&(h.hook||h.depth>.012*t.size)))continue
  if(gripFor(t,local,p.x,p.z,false,s)>0){selected=local;highest=t.y}
 }
 return selected
}

// Compression of the nap damps relative motion as the pads take up the
// load. A single brush or a lost contact cannot keep the prize hanging.
export function napDamping(t,hits,grip,pickup){
 if(!pickup||grip<=0)return 0
 let normal=0,count=0
 for(const h of hits){
  if(h?.t!==t||h.upperOnly||!h.limitN||h.squeezeN<=0)continue
  count++
  if(h.rubber)normal+=Math.min(1,h.squeezeN/h.limitN)
 }
 return count>=2?16*pickup*Math.min(1,normal):0
}
export function slipRate(capacity,mass,accelY,lateral,moving=false){
 const load=referenceKg*mass*Math.hypot(Math.max(0,9.81+accelY),lateral)
 return (moving?load-capacity:Math.max(0,load-capacity))/(referenceKg*mass*metre)
}

// A grip can be supported at the tip while another part of the same
// finger is buried deeper. Use the actual deepest overlap for travel.
export const openJaw=-.35
export function limitJaw(i,angle,origin,scale,toys,previous=angle){
 const excess=a=>{
  const hit=contact(i,a,origin,scale,toys,true)
  return hit?(hit.excess??hit.depth-compressionLimit*hit.t.size):0
 }
 // Walk from the previous opening to avoid skipping a thin protrusion.
 if(angle>previous){
  const steps=Math.ceil((angle-previous)/.024)
  for(let k=1;k<steps;k++){
   const probe=previous+(angle-previous)*k/steps
   if(excess(probe)>0){angle=probe;break}
  }
 }
 let depth=excess(angle)
 if(depth<=0)return angle
 // A neighbour may obstruct the fully open pose. Stop at the first clear
 // position, not at a later angle on the other side of that neighbour.
 let hi=angle
 while(hi>openJaw){
  let lo=Math.max(openJaw,hi-.035)
  const next=excess(lo)
  if(next<=0){
   for(let k=0;k<5;k++){
    const mid=(lo+hi)/2
    if(excess(mid)>0)hi=mid
    else lo=mid
   }
   return lo
  }
  if(next>=depth)return hi
  depth=next;hi=lo
 }
 return hi
}

// Keep the winding motor engaged after a miss or slip. A blocked finger
// resumes closing when clear. Only the release phase commands opening.
export function returnJaw(i,angle,origin,scale,toys,dt,minimum=openJaw){
 // A lost prize can still rest on the fingers. Backdrive only the
 // loaded joint while the fabric slides off, never scoop it up again.
 const wanted=Math.min(.185,angle+dt*1.12)
 const min=Math.max(minimum,angle-3.4*dt)
 const probe=a=>contact(i,a,origin,scale,toys,true)
 const h=probe(wanted)
 if(!h)return rimAngle(i,angle,wanted,origin,scale)
 if(h.ny>0&&h.segment>=3){
  // Find the unloaded edge rather than chattering between an overlap
  // and a gap. Do not backdrive into the neighbouring prize.
  let lo=min,hi=wanted
  const outer=probe(lo)
  if(!outer){
   for(let j=0;j<6;j++){
    const mid=(lo+hi)/2
    if(probe(mid))hi=mid
    else lo=mid
   }
   return rimAngle(i,angle,lo,origin,scale)
  }
  if(outer.depth<h.depth&&outer.t===h.t)return rimAngle(i,angle,min,origin,scale)
 }
 const safe=limitJaw(i,wanted,origin,scale,toys,angle)
 return rimAngle(i,angle,Math.max(min,safe),origin,scale)
}

// Remove only the overlap beyond the compressible fabric. A resting prize
// slides along the floor instead of being forced down through it.
export function separateJaw(hit,aiming=false){
 const {t,nx,ny,nz}=hit
 const gap=hit.excess??hit.depth-compressionLimit*t.size
 if(gap<=0)return
 const horizontal=nx*nx+nz*nz
 if(ny<0&&(t.y<=t.rest+.02||aiming&&t.bearing&&horizontal>.08)){
  const k=Math.min(.045*t.size/Math.max(.01,Math.sqrt(horizontal)),gap/Math.max(.04,horizontal))
  t.x+=nx*k;t.z+=nz*k
 }else{
  t.x+=nx*gap;t.y+=ny*gap;t.z+=nz*gap
 }
 const into=Math.min(0,nx*t.vx+ny*t.vy+nz*t.vz)
 t.vx-=nx*into;t.vy-=ny*into;t.vz-=nz*into
}

// Arcade difficulty follows actual travel, so a short lift from a high
// pile still reaches the same holding current at the top.
export function arcadePower(rise,carrySeconds=-1){
 if(carrySeconds<0)return .90-.30*Math.max(0,Math.min(1,rise))
 return .60-.06*Math.min(1,carrySeconds/.25)
}
export function cableRebound(seconds){
 return seconds>=0&&seconds<.12?1.8*Math.sin(Math.PI*seconds/.12):0
}

// Effective transfer from the motor to the padded jaws. Opposing tips
// under a pair share a mechanical cradle while both stay in contact.
export function arcadeSupport(current,slipFraction,cradled){
 const transfer=cradled?.80:.62
 return transfer*current*(1-.45*Math.min(1,Math.max(0,slipFraction)))
}

// The initial squeeze is strongest while the cable takes up the load.
// Fade it before the carriage travels. With no grip the lift remains zero.
export function pickupSupport(current,slipFraction,cradled,rise){
 const u=Math.min(1,Math.max(0,(rise-.32)/.38))
 const fade=u*u*(3-2*u)
 const retain=arcadeSupport(current,slipFraction,cradled)
 const pickup=1.18*(1-.25*slipFraction)
 return pickup*(1-fade)+retain*fade
}

// Horizontal displacement from the carriage, in cabinet units. The line
// length changes every step as the winch pays out. Damping is a game fit.
export function brakeForDrop(g){
 g.wx+=g.vx*.73
 g.wz+=g.vz*.73
 g.vx=g.vz=0
}
// The winch reels in paid-out line before the carriage can lift a load.
export function takeUpCable(g,distance){
 const loose=Math.min(g.slack||0,distance)
 g.slack=(g.slack||0)-loose
 return distance-loose
}
export function swingStep(g,dt,scale,bounds,grips=null){
 // The suspended mass lengthens the pendulum. An off-axis load pulls
 // the combined centre of mass back underneath the carriage.
 // Damped compliance of the universal joint under a one-sided push.
 g.pitchRate=((g.pitchRate||0)-64*(g.tipPitch||0)*dt)/(1+dt*9)
 g.bankRate=((g.bankRate||0)-64*(g.tipBank||0)*dt)/(1+dt*9)
 g.tipPitch=Math.max(-.16,Math.min(.16,(g.tipPitch||0)+g.pitchRate*dt))
 g.tipBank=Math.max(-.16,Math.min(.16,(g.tipBank||0)+g.bankRate*dt))
 const length=6.66-g.y+1.04*scale
 let mass=2.4*scale*scale,drop=0,dx=0,dz=0
 if(grips?.size)for(const [t,hold] of grips){
  const load=t.mass+(t.burden||0)
  mass+=load
  drop+=load*Math.max(0,-hold.y+hold.slip-1.04*scale)
  dx+=load*(hold.x+(t.balanceX??t.rig.com.x))
  dz+=load*(hold.z+(t.balanceZ??t.rig.com.z))
 }
 const omega2=gravity/(length+drop/mass)
 const descending=g.phase==='lower'||g.phase==='close'
 // A loaded pad resists lateral cable pull until it starts sliding.
 if(descending&&g.pivot){
  const friction=Math.exp(-dt*32)
  g.wx*=friction;g.wz*=friction;g.twist*=friction
 }else{
  // 짐을 든 채 줄이 짧아져도 감쇠비를 유지한다. 빈 집게 조작은 그대로 둔다.
  const damping=grips?.size?1.45*Math.sqrt(omega2):descending?1.05:g.phase==='aim'?2.1:3.1
  g.wx-=(omega2*(g.sx+dx/mass)+damping*g.wx)*dt
  g.wz-=(omega2*(g.sz+dz/mass)+damping*g.wz)*dt
 }
 g.sx+=g.wx*dt;g.sz+=g.wz*dt
 if(descending||g.phase==='aim'){
  // The open fingers have only the remaining travel to swing into.
  const x=Math.max(-bounds.x,Math.min(bounds.x,g.x+g.sx))
  const z=Math.max(-bounds.z,Math.min(bounds.z,g.z+g.sz))
  if(x!==g.x+g.sx){g.sx=x-g.x;g.wx*=-.12}
  if(z!==g.z+g.sz){g.sz=z-g.z;g.wz*=-.12}
 }
 return omega2
}

// Transfer the approaching component only. A retreating finger cannot pull
// through empty space. The impulse slows the suspended claw in return.
export function swingContact(g,hit,force,dt,scale){
 const {t,nx,nz}=hit
 const toward=g.wx*nx+g.wz*nz
 if(toward<=0||force<=0)return
 const speed=toward-t.vx*nx-t.vz*nz
 if(speed<=0)return
 const ratio=t.mass/(2.4*scale*scale)
 const dv=Math.min(speed/(1+ratio),force*dt/(metre*referenceKg*t.mass)*.35)
 t.vx+=nx*dv;t.vz+=nz*dv
 g.wx-=nx*dv*ratio;g.wz-=nz*dv*ratio
}

// The cable takes the vertical force. Return the horizontal impulse
// and its moment about the hanging head, including tangential drag.
export function jawPush(g,origin,hit,dvx,dvz,scale,motor,dvy=0){
 const {t}=hit
 const ratio=t.mass/(2.4*scale*scale)
 t.vx+=dvx;t.vz+=dvz
 g.wx-=ratio*dvx;g.wz-=ratio*dvz
 const torque=(hit.x-origin.x)*dvz-(hit.z-origin.z)*dvx
 const k=ratio/(motor.inertia*scale*scale)
 g.twist+=k*torque
 const height=hit.y-origin.y
 g.pitchRate=(g.pitchRate||0)+k*((hit.z-origin.z)*dvy-height*dvz)*.36
 g.bankRate=(g.bankRate||0)+k*(height*dvx-(hit.x-origin.x)*dvy)*.36
}

// Relative velocity changes wind the suspension. Cross product preserves
// the direction of a circular gesture even as the stick passes through centre.
export function steerCable(g,vx,vz){
 const dx=g.vx-vx,dz=g.vz-vz
 g.twist+=dx*.48-dz*.27+.27*(vz*dx-vx*dz)
 g.wx-=dx*.73;g.wz-=dz*.73
}
export function headPose(g,scale){
 const length=6.66-g.y+1.04*scale
 return {turn:g.turn,x:g.x+g.sx,y:g.y,z:g.z+g.sz,
  pitch:(g.tipPitch||0)+(g.leanX||0)-Math.atan2(g.sz,length)*.63,bank:(g.tipBank||0)+(g.leanZ||0)+Math.atan2(g.sx,length)*.63}
}

// Re-sample the unloaded rubber at the new jaw angles. Opening the
// actuator can only remove squeeze, never create a new carrying contact.
export function openingContacts(held,previous,angles,origin,scale){
 return angles.map((angle,i)=>{
  const old=previous[i]
  if(!old||!held.has(old.t))return null
  const h=contact(i,angle,origin,scale,[old.t],false,true)
  if(!h||h.upperOnly||h.traction===false)return null
  h.limitN=old.limitN
  h.squeezeN=Math.min(old.squeezeN??0,pressure(h,scale))
  return h
 })
}

export function retainsPrize(t,contacts,origin,scale){
 const capacity=gripFor(t,contacts,origin.x,origin.z,false,scale)
 return capacity>=referenceKg*9.81*(t.mass+(t.burden||0))
}

// Use the actual last motion of the fabric. Only the part of downward
// slip redirected along an off-centre contact can become lateral speed.
export function letGo(t,hold){
 // The position solver can project a trapped prize several centimetres
 // in a single tick. Use the filtered free motion for a real release.
 if(hold.motion)Object.assign(t,hold.motion)
 const r=t.rig,pivot=r.pivot.clone().applyQuaternion(t.obj.quaternion)
 const dx=r.com.x-pivot.x,dz=r.com.z-pivot.z
 const arm=Math.hypot(dx,dz)
 const speed=Math.min(Math.max(0,-t.vy),hold.speed)
 const angle=Math.min(.64,arm/t.size)
 if(arm>1e-6&&speed>0){
  const side=speed*Math.sin(angle)/arm
  t.vx+=side*dx;t.vz+=side*dz
  t.vy+=speed*(1-Math.cos(angle))
 }
 // Angular impulse about the last contact, with the parallel-axis
 // contribution limiting rotation when only a distant ear is held.
 const moment=r.inertia*t.size*t.size+arm*arm
 t.spin=Math.max(-6,Math.min(6,r.omega-dx*speed/moment))
 t.pitchSpeed=Math.max(-5,Math.min(5,r.tilt+dz*speed/moment))
 t.roll=t.obj.rotation.z
}

// Roll and pitch from the two horizontal components of r × impulse.
export function tipTorque(hit,impulse,nx=hit.nx,ny=hit.ny,nz=hit.nz){
 const {t}=hit,c=t.rig.com
 const x=hit.x-t.x-c.x,y=hit.y-t.y-c.y,z=hit.z-t.z-c.z
 const k=impulse/(t.size*t.size)
 t.spin=Math.max(-3,Math.min(3,t.spin+(x*ny-y*nx)*k))
 t.pitchSpeed=Math.max(-3,Math.min(3,(t.pitchSpeed||0)+(y*nz-z*ny)*k))
}

// When a finger slips, transfer load to the remaining contacts gradually.
// Move both ends of the constraint equally, preserving the current pose.
export function trackSupport(t,contacts,dt){
 const r=t.rig,target=r.com.clone().set(0,0,0)
 let total=0
 for(const h of contacts){
  const weight=h.squeezeN??0
  if(weight<=0)continue
  target.x+=weight*(h.x-t.x)
  target.y+=weight*(h.y-t.y)
  target.z+=weight*(h.z-t.z)
  total+=weight
 }
 if(!total)return
 const delta=target.multiplyScalar(1/total).sub(r.pivot.clone().applyQuaternion(r.q))
 // 미끄러지는 발이 번갈아 바뀌어도 솜 안의 하중은 서서히 옮겨 간다.
 delta.multiplyScalar(1-Math.exp(-dt*3))
 r.start.add(delta)
 r.pivot.add(delta.applyQuaternion(r.q.clone().invert()))
}

// A single supporting joint acts as a hinge. Other fingers resting on
// top of the plush should not pin its centre to the original posture.
export function hangingJoint(anchors){
 const seats=anchors.filter(h=>h.joint&&h.seat>=.32)
 if(!seats.length||anchors.some(h=>!h.joint&&h.ny>.48&&h.depth>.032*h.t.size))return null
 return seats.sort((a,b)=>b.seat-a.seat)[0]
}

// Two pads spread across the shoulders resist roll more than pitch.
// Slipping pads provide less rotational stiffness about either axis.
export function turnHeld(t,lever,count,pair,hinge,g,scale,dt,contacts=null){
 const r=t.rig,moment=r.inertia*t.size*t.size+lever.lengthSq()
 const loose=hinge&&!pair
 const stiffness=pair?720:loose?(hinge==='neck'?12:1.6):count>=3?360:count===2?95:20
 let rollK=stiffness,pitchK=stiffness
 if(!loose&&!pair&&contacts?.length===2){
  const [a,b]=contacts
  const grip=(a.sliding||b.sliding) ? .62 : 1
  const spread=d=>Math.min(1,(d/(.72*t.size))**2)
  rollK=28+67*grip*spread(a.x-b.x)
  pitchK=28+67*grip*spread(a.z-b.z)
 }
 // 새 지지는 지금 자세에서 변형이 0이다. 강성이 늘어도 기존 접점의
 // 복원 토크 K * (각도 - 기준각)는 연속이어야 한다.
 const rotation=t.obj.rotation
 if(r.rollK>0&&rollK>r.rollK)r.angle+=(rotation.z-r.angle)*(1-r.rollK/rollK)
 if(r.pitchK>0&&pitchK>r.pitchK)r.pitch+=(rotation.x-r.pitch)*(1-r.pitchK/pitchK)
 r.rollK=rollK;r.pitchK=pitchK
 // 단단히 감쌀수록 임계 감쇠에 맞추고 한쪽이 걸리면 회전을 허용한다.
 const drag=loose?9:Math.max(18,2*Math.sqrt(Math.max(rollK,pitchK)))
 const restoring=gravity/(6.66-g.y+1.04*scale)
 r.omega+=dt*((-gravity*lever.x-restoring*g.sx*lever.y)/moment-rollK*(rotation.z-r.angle)-drag*r.omega)
 r.tilt+=dt*((gravity*lever.z+restoring*g.sz*lever.y)/moment-pitchK*(rotation.x-r.pitch)-drag*r.tilt)
 const rollLimit=loose?Math.PI:.97,pitchLimit=loose?Math.PI:.69
 rotation.z=Math.max(r.angle-rollLimit,Math.min(r.angle+rollLimit,rotation.z+dt*r.omega))
 rotation.x=Math.max(r.pitch-pitchLimit,Math.min(r.pitch+pitchLimit,rotation.x+dt*r.tilt))
}

// Relative drive estimates for the four gear sets. The linkage resists
// closing most at the tip, where the moment arm is longest.
export const motors=[
 {retention:1.44,loss:.44,response:.045,torque:1,winch:1,inertia:1},
 {retention:1.10,carryRatio:.90,response:.032,torque:1.07,winch:1.05,inertia:.84},
 {retention:1.35,loss:.46,response:.071,torque:1.12,winch:.92,inertia:1.38},
 {retention:1.27,carryRatio:.905,response:.019,torque:1.12,winch:.91,inertia:.73}
]
export function jawDrive(motor,prior,hit,dt,scale){
 if(!hit||hit.upperOnly)return
 const arm=Math.max(.48,(hit.segment??5)/5)
 const lever=arm*(1+.09*Math.abs(hit.ny))
 const limit=peakN*scale**2*motor.torque/lever
 const target=Math.min(limit,pressure(hit,scale))
 // Keep the motor preload across a stitched boundary if the same pad
 // stays in contact. An air gap or a different prize resets it.
 const continuous=prior?.t===hit.t&&prior.rubber===hit.rubber&&
  Math.hypot(prior.x-hit.x,prior.y-hit.y,prior.z-hit.z)<.09*scale
 const old=prior?.t!==hit.t?0:prior.p===hit.p?prior.squeezeN??0:
  continuous?Math.min(target,prior.squeezeN??0):0
 // A broken contact cannot contribute residual pressure to the next toy.
 hit.squeezeN=Math.min(limit,target+(old-target)*Math.exp(-dt/motor.response))
 hit.limitN=limit
}
// Local +Y is the face of the ridged sleeve. Project the cloth reaction
// onto it. The far end flexes most, the heel is fixed to the steel strip.
export function bendPad(h,arm,angle,head,stress){
 if(!h?.rubber||!stress)return 0
 const a=angles[arm]+head.turn,b=angle-Math.atan2(.11,.17)
 const u=Math.sin(a)*Math.sin(b),v=Math.cos(b),w=Math.cos(a)*Math.sin(b)
 const c=Math.cos(head.bank),s=Math.sin(head.bank),y=s*u+c*v
 const co=Math.cos(head.pitch),si=Math.sin(head.pitch)
 const normal=h.nx*(c*u-s*v)+h.ny*(co*y-si*w)+h.nz*(si*y+co*w)
 return -.014*stress*normal*(h.along??.5)
}
// Four pressure samples along each rubber sleeve, from heel to toe.
// The cap of the collision capsule is a travel stop, not a rubber pad.
// Only a loaded contact compresses the rubber. The foam can then rebound
// independently of the contact force used for gripping.
export function stepTread(profile,arm,hit,scale,dt){
 const i=4*arm
 const live=hit?.rubber&&!hit.upperOnly&&hit.traction!==false&&hit.depth>0&&hit.squeezeN>0&&hit.limitN>0
 // armContact allocates 44% of the initial overlap to the cloth. Rubber
 // takes the rest until the rigid core stops it at .031 cabinet units.
 const force=live?Math.min(1,hit.squeezeN/hit.limitN,hit.depth*(.56/.44)/(.031*scale)):0
 const centre=hit?.along??.5
 const width=.36+.24*force
 const press=1-Math.exp(-dt/.025),restore=1-Math.exp(-dt/.055)
 for(let k=0;k<4;k++){
  const d=(k/3-centre)/width
  const target=force*Math.max(0,1-d*d)**2
  const x=profile[i+k]
  const next=x+(target-x)*(target>x?press:restore)
  profile[i+k]=next<.0001?0:next
 }
 return force
}

export function treadAt(profile,arm,u){
 const x=Math.min(3,Math.max(0,u*3)),k=Math.min(2,Math.floor(x)),i=arm*4+k
 return profile[i]+(profile[i+1]-profile[i])*(x-k)
}

export function windCable(g,motor,load,dt,offsetInertia=0){
 const length=Math.max(.64,6.66-g.y)
 const inertia=motor.inertia+.31*load+offsetInertia
 const spring=7.2/Math.sqrt(length)
 const drag=1.7+.24*load
 g.twist-=(spring*g.turn+drag*g.twist)*dt/inertia
 g.turn+=g.twist*dt
 if(Math.abs(g.turn)>.85){
  g.turn=Math.sign(g.turn)*.85
  if(g.turn*g.twist>0)g.twist*=-.14
 }
}

// The pickup pulse covers the lift and the carriage taking up slack.
// Return travel then unloads the coil. Long hauls keep a little more
// current, but pressure still comes entirely from live jaw contacts.
export function haulSupport(distance,remaining,rise,carry,slip,pair,carryRatio=1){
 const reach=Math.min(1,distance/6.4)
 const travel=Math.max(0,distance-remaining)
 const fade=Math.min(1,travel/(.32+.29*distance))
 const pickup=1.54*(1-.25*slip)
 const retain=carryRatio*(.64*pickupSupport(arcadePower(rise,carry),slip,pair,1)+.035+.11*reach)
 return pickup+(retain-pickup)*fade*fade*(3-2*fade)
}

function panelOverlap(t,points,origin,scale){
 const reach=1.55*t.size+scale
 if(t.chute||!t.rig||Math.abs(t.x-origin.x)>reach||Math.abs(t.z-origin.z)>reach)return null
 return armContact(t,points,scale,true)
}

// Motor travel is limited by one obstacle, but every neighbouring toy
// must stay outside the metal once the stuffing is fully compressed.
export function resolveJaws(origin,scale,jaws,toys){
 for(let i=0;i<jaws.length;i++){
  const points=armPoints(i,jaws[i],origin,scale)
  for(const t of toys){
   const hit=panelOverlap(t,points,origin,scale)
   if(hit?.excess>0)separateJaw(hit)
  }
 }
}

// If the head is wedged, the motor can yield. A yielding pad must not
// drive the back of the jaw into the glass, rim or a second prize.
function unloadJaw(i,h,origin,s,jaws,arms,toys,minimum,deck){
 const angle=jaws[i]
 if(angle<=minimum)return false
 const padding=.113*s+.02
 const target=Math.max(minimum,angle-Math.min(.035,h.excess/s+.002))
 const points=armPoints(i,target,origin,s)
 const hit=armContact(h.t,points,s,true)
 if(hit&&hit.excess>=h.excess-.0001*s)return false
 for(let j=1;j<points.length;j++){
  const a=points[j-1],b=points[j]
  if(Math.abs(b[0])>wallX-padding||Math.abs(b[2])>wallZ-padding||b[1]<deck+padding)return false
  if(rimLift(a,b,i,j,origin,s,padding)>1e-6)return false
 }
 for(const other of toys){
  if(other===h.t||other.chute||other.y+other.rig.ceiling<origin.y-1.92*s)continue
  const after=panelOverlap(other,points,origin,s)
  if(after?.excess>0&&after.excess>(panelOverlap(other,arms[i],origin,s)?.excess??0))return false
 }
 jaws[i]=target;arms[i]=points
 return true
}
// The rotating cylinder, the wide hinge flange and the cable above it.
// Keep the spaces beside the narrower sections clear.
// Dimensions match the steel and chrome parts drawn in app.js.
const housing=[
 [-.309,.33,.226],[-.0965,.0085,.301],[.303,.343,.265],[.33,Infinity,.121]
]
export function housingContact(t,origin,s){
 if(t.chute||!t.rig?.panels||t.y+t.rig.ceiling<origin.y-.45*s)return null
 const ax=-Math.sin(origin.bank||0),c=Math.cos(origin.bank||0)
 const ay=c*Math.cos(origin.pitch||0),az=c*Math.sin(origin.pitch||0)
 let best=null
 for(const p of t.rig.parts){
  const x=t.x+p.world.x-origin.x,y=t.y+p.world.y-origin.y,z=t.z+p.world.z-origin.z
  const h=ax*x+ay*y+az*z,bound=(p.reach??p.r)*t.size*1.11
  if(h+bound<-.309*s)continue
  const dx=x-h*ax,dy=y-h*ay,dz=z-h*az
  const d2=dx*dx+dy*dy+dz*dz
  if(d2>(bound+.301*s)**2)continue
  const d=Math.sqrt(d2)
  for(const [low,high,radius] of housing){
   const radial=d-radius*s,base=low*s-h,top=h-high*s
   if(Math.max(radial,base,top)>=bound)continue
   // Signed distance to the closest face, or to a rounded contact
   // around the rim. A pad in the metal separates through the near side.
   let u=0,v=0,gap
   if(radial>0&&(base>0||top>0)){
    const vertical=top>0?top:-base
    gap=Math.hypot(radial,vertical);u=radial/gap;v=vertical/gap
   }else if(base>=radial&&base>=top){gap=base;v=-1}
   else if(top>radial){gap=top;v=1}
   else {gap=radial;u=1}
   const nx=ax*v+(d?dx/d:1)*u,ny=ay*v+(d?dy/d:0)*u,nz=az*v+(d?dz/d:0)*u
   const depth=contactRadius(t,p,nx,ny,nz)-gap
   const excess=depth-Math.min(.046,p.r*.23)*t.size
   if(excess>(best?.excess??0))best={t,p,nx,ny,nz,depth,excess}
  }
 }
 return best
}

// A loose prize on the back of a rising link slides down its slope.
// Gravity along the link must overcome metal friction. Apply once per
// tick, even when several pads, iterations or neighbouring arms touch.
function slideOffLink(hit,arm,dt){
 const {t,segment:index}=hit
 const a=arm[index-1],b=arm[index]
 const dx=b[0]-a[0],dz=b[2]-a[2],drop=a[1]-b[1]
 const run=Math.hypot(dx,dz)
 if(run<.001||drop<=jaw.static*run)return
 const slope=(drop-jaw.kinetic*run)/(run*run+drop*drop)
 const speed=Math.max(0,(t.vx*dx+t.vz*dz)/run)
 const dv=Math.min(Math.max(0,1.65-speed),gravity*dt*slope*run)
 t.vx+=dv*dx/run;t.vz+=dv*dz/run
 // Weight acting off-centre rolls the plush around the supporting link.
 // The cloth can also be supported by the pile during take-up.
 if(!t.bearing&&t.y>t.rest+.02)tipTorque(hit,gravity*dt*hit.ny,0,1,0)
}

// A motor limit alone cannot stop a rotating head from swinging into
// a stationary finger. Solve against the final cable pose, including the
// held prizes, after the wall, stack and soft seam constraints have moved.
// Preserve the correction relative to the claw so it is not undone on the
// next tick. A positional correction never becomes a launch velocity.
export function guardCloth(g,scale,jaws,toys,grips,minimum=openJaw,deck=-Infinity,dt=0){
 const aiming=g.phase==='aim'||g.phase==='idle'
 const budget=.05*scale
 const sliding=g.phase==='raise'||g.phase==='carry'||g.phase==='release'
 let remaining=budget
 for(let step=0;step<4;step++){
  const origin=headPose(g,scale)
  const blocked=projectCloth(origin,scale,jaws,toys,grips,minimum,deck,step>0,aiming,step===0&&sliding?dt:0)
  if(!blocked||step===3||remaining<.0001)return
  // At a wall the prize may have no room to move. Deflect the hanging
  // head against the contact normal, without raising it over the lip.
  const {nx,nz,excess}=blocked,side=Math.hypot(nx,nz)
  if(side<.05)return
  const move=Math.min(remaining,excess/side)/side
  const {sx,sz,y,wx,wz}=g
  g.sx-=nx*move;g.sz-=nz*move
  guardJaws(g,scale,jaws,null,deck)
  const dx=g.sx-sx,dz=g.sz-sz,length=Math.hypot(dx,dz)
  if(g.y>y||length>remaining+.00001||dx*nx+dz*nz>=0){
   Object.assign(g,{sx,sz,y,wx,wz})
   return
  }
  remaining-=length
  const speed=Math.max(0,(g.wx*nx+g.wz*nz)/(side*side))
  g.wx-=nx*speed;g.wz-=nz*speed
  for(const hold of grips.values()){hold.x-=dx;hold.z-=dz}
 }
}
function projectCloth(origin,scale,jaws,toys,grips,minimum,deck,repeat,aiming,dt){
 let blocked=null
 const arms=jaws.map((a,i)=>armPoints(i,a,origin,scale))
 let yielded=repeat?7:0
 let low=origin.y
 for(const arm of arms)for(const point of arm)low=Math.min(low,point[1])
 for(const t of toys){
  if(t.chute||!t.rig||t.y+t.rig.ceiling+.094*scale<low)continue
  const reach=1.55*t.size+scale
  if(Math.abs(t.x-origin.x)>reach||Math.abs(t.z-origin.z)>reach)continue
  const hold=grips.get(t)
  const x=t.x,y=t.y,z=t.z
  let slide=null
  for(let pass=0;pass<10;pass++){
   let changed=false
   for(let i=0;i<arms.length;i++){
    const h=armContact(t,arms[i],scale,true,aiming)
    if(dt&&!hold&&h&&h.segment<=2&&h.ny>.15&&h.depth>(slide?.hit.depth??0))slide={hit:h,arm:arms[i]}
    if(!h||h.excess<.0005*t.size)continue
    changed=true
    if(pass>=2&&h.excess>.003*t.size&&!(yielded&(1<<i))&&unloadJaw(i,h,origin,scale,jaws,arms,toys,minimum,deck)){
     yielded|=1<<i
     continue
    }
    separateJaw(h,aiming)
   }
   const hub=housingContact(t,origin,scale)
   if(hub&&hub.excess>.0005*t.size){
    separateJaw(hub,aiming)
    changed=true
   }
   if(!changed)break
   t.y=Math.max(hold?pickupFloor(t,hold):t.rest,t.y)
   clearChuteWall(t)
   containPads(t)
   if(pass===9){
    for(const arm of arms){
     const h=armContact(t,arm,scale,true,aiming)
     if(h&&h.excess>Math.max(.001*t.size,blocked?.excess??0))blocked=h
    }
    const stuck=housingContact(t,origin,scale)
    if(stuck&&stuck.excess>Math.max(.001*t.size,blocked?.excess??0))blocked=stuck
   }
  }
  if(slide)slideOffLink(slide.hit,slide.arm,dt)
  if(hold){
   hold.x+=t.x-x;hold.y+=t.y-y;hold.z+=t.z-z
  }
 }
 return blocked
}

// Probe both sides of each descending finger. Keeping only its deepest
// hit would let one side of a narrow gap mask the opposite cushion.
export function probeDescent(origin,scale,jaws,toys,dt,seats=null,supports=null){
 let blocked=false
 for(let i=0;i<jaws.length;i++){
  const points=armPoints(i,jaws[i],origin,scale)
  for(const t of toys){
   const hit=panelOverlap(t,points,origin,scale)
   if(!hit||hit.ny>=-.12)continue
   if(hit.excess>0){
    blocked=true
    if(seats)seats[i]=true
    if(supports&&hit.excess>supports[i].depth&&!supports[i].hard)
     supports[i]={arm:i,segment:hit.segment,along:hit.along,depth:hit.excess,t,normal:-hit.ny}
   }
   // Glancing pressure starts before the padding bottoms out.
   if(dt>0)easeBlock(hit,dt*Math.min(1,hit.depth/(.09*t.size)))
  }
 }
 return blocked
}

export function easeBlock(hit,dt){
 const t=hit.t,side=Math.hypot(hit.nx,hit.nz)
 const force=Math.min(.32,side)*dt*56/((t.mass+(t.burden||0))*(t.friction??1))
 t.vx+=hit.nx*force;t.vz+=hit.nz*force
 t.spin-=hit.nx*force*.6/t.size
 t.pitchSpeed=(t.pitchSpeed||0)+hit.nz*force*.6/t.size
 t.squeeze=Math.max(t.squeeze||0,Math.min(.11,hit.depth/t.size))
}

// Friction at a landing converts tangential translation into rotation.
// Apply once on impact, not on every iteration of the overlap solver.
export function landingRoll(t,normalX,normalZ,speed,base=null){
 const radius=.64*t.size
 const grip=Math.min(.35,(t.friction??1)*speed*.048)
 const fraction=base?base.mass/(base.mass+t.mass):1
 const vx=(t.vx-(base?.vx||0)+radius*t.spin)*grip*fraction
 const vz=(t.vz-(base?.vz||0)-radius*(t.pitchSpeed||0))*grip*fraction
 if(base){
  base.vx+=vx*t.mass/base.mass
  base.vz+=vz*t.mass/base.mass
 }
 t.vx-=vx;t.vz-=vz
 t.spin-=vx/radius
 t.pitchSpeed=(t.pitchSpeed||0)+vz/radius
 const tip=Math.min(3,speed*.35)
 t.spin-=normalX*tip;t.pitchSpeed+=normalZ*tip
}

// The curved fingers are .14 wide. Expand the acrylic by half that
// width plus the small bow between control points of the metal strip.
function railClearance(a,b,minX,maxX,minZ,maxZ,top,support,segment,lip=false){
 let lo=0,hi=1
 for(const axis of [0,2]){
  const min=axis===0?minX:minZ,max=axis===0?maxX:maxZ
  const d=b[axis]-a[axis]
  if(Math.abs(d)<1e-9){
   if(a[axis]<min||a[axis]>max)return 0
   continue
  }
  const u=(min-a[axis])/d,v=(max-a[axis])/d
  lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v))
  if(lo>hi)return 0
 }
 const dy=b[1]-a[1]
 const along=dy<0?hi:lo,height=top-a[1]-dy*along
 if(support&&height>support.depth)
  Object.assign(support,{depth:height,segment,along,hard:true,lip,normal:1})
 return height
}
// Project the rounded pad and the metal strip on the vertical axis.
// The glass needs lateral clearance, not the same gap above its rim.
export function jawHeight(a,b,arm,origin,rubber){
 const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
 const tilt=Math.abs(dy)/Math.max(1e-9,Math.sqrt(dx*dx+dy*dy+dz*dz))
 const az=angles[arm]+origin.turn
 const side=Math.abs(Math.cos(az)*Math.sin(origin.bank)*Math.cos(origin.pitch)+Math.sin(az)*Math.sin(origin.pitch))
 const normal=Math.sqrt(Math.max(0,1-tilt*tilt-side*side))
 return rubber?.092*side+.055*normal+.025*tilt:.07*side+.024*normal+.008
}
// Save only the degrees of freedom which can sweep a low finger across
// the thin edge. The trolley and the winch are free to keep moving.
export function clawStep(g,s,jaws){
 if(g.y>3+2.1*s)return null
 return {pose:headPose(g,s),jaws:[...jaws],tipPitch:g.tipPitch||0,tipBank:g.tipBank||0}
}

// Stop the individual motor at the first side contact. A pad sliding
// on top can still ride up slightly as its angle changes.
export function rimAngle(i,previous,wanted,origin,s){
 if(previous===wanted||origin.y>3+2.1*s)return wanted
 const pad=.113*s+.02
 const lift=angle=>{
  const points=armPoints(i,angle,origin,s)
  let height=0
  for(let j=1;j<points.length;j++)
   height=Math.max(height,rimLift(points[j-1],points[j],i,j,origin,s,pad))
  return height
 }
 const allowance=.009*s
 if(lift(wanted)<=allowance)return wanted
 let lo=previous,hi=wanted
 for(let pass=0;pass<8;pass++){
  const mid=(lo+hi)*.5
  if(lift(mid)>allowance)hi=mid
  else lo=mid
 }
 return lo
}
function rimLift(a,b,arm,i,origin,scale,pad,support=null){
 if(Math.min(a[1],b[1])>lipTop+pad)return 0
 const front=Math.max(a[2],b[2])>=frontRail-pad
 const lip=Math.min(a[0],b[0])<=lipX+pad&&Math.max(a[2],b[2])>=lipZ-pad
 if(!front&&!lip)return 0
 const h=i===1?pad:jawHeight(a,b,arm,origin,i===5)*scale
 const rail=front?railClearance(a,b,-wallX,wallX,frontRail-pad,frontRail+pad,frontTop+h,support,i):0
 return !lip?rail:Math.max(rail,
  railClearance(a,b,lipX-pad,lipX+pad,lipZ-pad,wallZ,lipTop+h,support,i,true),
  railClearance(a,b,-wallX,lipX+pad,lipZ-pad,lipZ+pad,lipTop+h,support,i,true))
}
export function guardJaws(g,scale,jaws,seats=null,deck=-Infinity,depths=null,supports=null){
 const pad=.113*scale+.02,outerX=wallX-pad,outerZ=wallZ-pad
 let stopped=false
 // Correcting swing changes the pitch of the head too.
 for(let pass=0;pass<4;pass++){
  const origin=headPose(g,scale)
  let dx=0,dz=0,lift=0
  for(let arm=0;arm<jaws.length;arm++){
   const points=armPoints(arm,jaws[arm],origin,scale)
   const support=supports?.[arm]
   let height=0
   for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    if(Math.abs(b[0]+dx)>outerX)dx=Math.sign(b[0])*outerX-b[0]
    if(Math.abs(b[2]+dz)>outerZ)dz=Math.sign(b[2])*outerZ-b[2]
    if(Math.min(a[1],b[1])>Math.max(lipTop,deck)+pad)continue
    height=Math.max(height,rimLift(a,b,arm,i,origin,scale,pad,support))
    if(b[1]<deck+pad){
     const h=i===1?pad:jawHeight(a,b,arm,origin,i===5)*scale
     if(support&&deck+h-b[1]>support.depth)
      Object.assign(support,{depth:deck+h-b[1],segment:i,along:1,hard:true,lip:false,normal:1})
     height=Math.max(height,deck+h-b[1])
    }
   }
   if(seats&&height>1e-6)seats[arm]=true
   if(depths)depths[arm]=Math.max(depths[arm],height)
   lift=Math.max(lift,height)
  }
  if(Math.max(Math.abs(dx),Math.abs(dz),lift)<1e-6)break
  g.sx+=dx;g.sz+=dz
  if(dx*g.wx<0)g.wx=Math.abs(g.wx)<.18*scale?0:-.11*g.wx
  if(dz*g.wz<0)g.wz=Math.abs(g.wz)<.18*scale?0:-.11*g.wz
  if(lift>0){g.y+=lift;stopped=true}
 }
 return stopped
}

// Resolve a sideways collision along the real pendulum path. Projecting
// a finger below the lip straight up to its top would pop the entire head
// up by as much as the height of the acrylic, then let it fall again.
export function guardStep(g,s,jaws,from,deck){
 if(!from||g.y>3+2.1*s)return guardJaws(g,s,jaws,null,deck)
 const to=clawStep(g,s,jaws)
 const y=to.pose.y,wx=g.wx,wz=g.wz
 // Paying out the line cannot lift the head. During closure, let the
 // motor roll a pad up the top face by a fraction of its thickness.
 const ceiling=y+(g.phase==='lower'?1e-6:.009*s)
 if(!guardJaws(g,s,jaws,null,deck)||g.y<=ceiling)return
 // Keep the winch free to lift a trapped arm. Cable length also affects
 // pitch, so interpolate the actual head pose, not just the joint angles.
 const mix=(a,b,f)=>a+(b-a)*f
 const move=f=>{
  g.y=y
  g.wx=wx;g.wz=wz
  g.sx=mix(from.pose.x,to.pose.x,f)-g.x
  g.sz=mix(from.pose.z,to.pose.z,f)-g.z
  g.turn=mix(from.pose.turn,to.pose.turn,f)
  g.tipPitch=mix(from.tipPitch,to.tipPitch,f);g.tipBank=mix(from.tipBank,to.tipBank,f)
  g.leanX=g.leanZ=0
  const cable=headPose(g,s)
  g.leanX=mix(from.pose.pitch,to.pose.pitch,f)-cable.pitch
  g.leanZ=mix(from.pose.bank,to.pose.bank,f)-cable.bank
  for(let i=0;i<jaws.length;i++)jaws[i]=mix(from.jaws[i],to.jaws[i],f)
  guardJaws(g,s,jaws,null,deck)
 }
 let lo=0,hi=1
 for(let pass=0;pass<8;pass++){
  const mid=(lo+hi)*.5
  move(mid)
  if(g.y>ceiling)hi=mid
  else lo=mid
 }
 move(lo)
 // Dissipate the blocked part of the swing without a rebound impulse.
 const damping=lo<.06?0:lo
 g.wx*=damping;g.wz*=damping;g.twist*=damping;g.pitchRate*=damping;g.bankRate*=damping
}

// Clearance from the two inner edges, not distance from the chute centre.
// A long carry gets modest extra motor current, never a contact-free grab.
// Keep motor preload through the first part of a long return. A toy
// with no live opposing contact still has zero capacity.
export function carryPreload(assist,carry,travel,size){
 const fade=Math.max(0,1-travel/(1.6*size))
 return 1+assist*(carry<0?.58:.44+.35*fade*fade)
}
export function distanceAssist(x,z){
 const gap=Math.hypot(Math.max(0,x-lipX),Math.max(0,lipZ-z))
 const u=Math.min(1,Math.max(0,(gap-1.75)/3.25))
 return u*u*(3-2*u)
}

// A contact may land partway along the rubber or on the bent link.
function bearingPoint({arm,segment,along},jaws,pose){
 const a=fingerPoint(arm,jaws[arm],segment-1,pose.turn,pose)
 const b=fingerPoint(arm,jaws[arm],segment,pose.turn,pose)
 return a.map((v,k)=>v+(b[k]-v)*along)
}

// Let the free jaws curl in first, only while the original foot is loaded.
// Never carry an anchor into pickup or keep a moving prize glued to the pad.
export function checkPivot(g,s,jaws,deck){
 const foot=g.pivot
 if(!foot||g.phase!=='close')return
 const {arm,t}=foot
 if(g.t>=.12){g.pivot=null;return}
 const p=headPose(g,s)
 p.y-=.01*s
 const points=armPoints(arm,jaws[arm],p,s)
 if(t){
  const hit=panelOverlap(t,points,p,s)
  if(!hit||hit.segment<4||hit.ny>-.32)g.pivot=null
 }else{
  const pad=.113*s+.02
  for(let i=4;i<=5;i++){
   const a=points[i-1],b=points[i]
   if(rimLift(a,b,arm,i,p,s,pad)>0||b[1]<=deck+jawHeight(a,b,arm,p,i===5)*s)return
  }
  g.pivot=null
 }
}

// Once the cable goes slack a free finger can fold a little further
// down its arc. Hold a loaded pad still and ease back if contact is lost.
// The caller still applies the normal cloth and acrylic travel limits.
export function feelJaw(g,i,open,angle,hit,dt){
 if(!g.seated)return Math.max(open,angle-dt*.82)
 if((g.seated&(1<<i))||g.blocked<.025||hit?.ny<-.12)return angle
 return Math.min(open+.105,angle+dt*.62)
}

export function hubStop(p,s,toys,floor){
 let stopY=floor+.38*s
 // Only the narrow hub imposes a central stop. The fingers find
 // their own depth around the actual rotated panels, including gaps.
 for(const t of toys){
  if(t.chute||Math.hypot(t.x-p.x,t.z-p.z)>1.4*t.size)continue
  for(const pad of t.rig.panels){
   const r=pad.r*t.size
   const dx=t.x+pad.world.x-p.x,dz=t.z+pad.world.z-p.z
   const d=Math.hypot(dx,dz),gap=Math.max(0,d-.22*s)
   // Match the visible, compressed ellipsoid under the central hub.
   const lateral=gap?gap/d*Math.hypot(dx/t.fill.x,dz/t.fill.z):0
   if(lateral<r)stopY=Math.max(stopY,t.y+pad.world.y+t.fill.y*Math.sqrt(r*r-lateral*lateral)+.27*s-.06*t.size)
  }
 }
 return stopY
}

// The winch leaves a short length of slack when the fingers start to
// close. If the first support slips away, follow gravity into the gap.
// A captured seam, opposing grip, glass or real support ends the descent.
export function settleClose(g,s,jaws,toys,hits,deck,dt){
 const seated=h=>h&&!h.upperOnly&&h.traction!==false&&!(h.depth<.003*s)
 if(g.pivot||g.t>.31||hits.some(h=>seated(h)&&(h.hook||hits.some(k=>seated(k)&&k!==h&&k.t===h.t))))return
 const pose=headPose(g,s)
 const y=Math.max(hubStop(pose,s,toys,deck),g.y-dt*s*Math.min(.72,gravity*g.t))
 if(y>=g.y)return
 const next={...g,y}
 if(guardJaws(next,s,jaws,null,deck)||next.sx!==g.sx||next.sz!==g.sz)return
 if(!probeDescent(headPose(next,s),s,jaws,toys,0))g.y=y
}

// Lower the suspended head about its loaded fingers. One arm defines a
// pivot, two define a hinge, three carry the full load. The tilt is separate
// from cable swing so a held contact does not spring back every tick.
export function seatClaw(g,s,jaws,toys,deck,hubLimit,dt){
 const seats=[false,false,false],depths=[0,0,0]
 const supports=jaws.map((_,arm)=>({arm,depth:0}))
 const start=g.y,startX=g.sx,startZ=g.sz
 g.y=Math.min(start,Math.max(hubLimit,start-2.65*dt))
 guardJaws(g,s,jaws,seats,deck,depths,supports)
 // Paying out cable slightly changes the angle. If this would push a tip
 // into the side of the rail, keep its last supported position.
 if(g.y>start){g.y=start;g.sx=startX;g.sz=startZ}
 if(probeDescent(headPose(g,s),s,jaws,toys,dt,seats,supports))g.y=start
 // Measure the pivot after the rejected downward step. Its cable angle
 // differs from the trial pose, even when the motor has stalled.
 const p=headPose(g,s)
 // A grazing second support only carries part of the load. Switching it
 // straight to full support flips the tilt direction on alternate ticks.
 const deepest=Math.max(...depths,1e-6)
 let x=0,z=0,count=0
 const loaded=[]
 for(let i=0;i<3;i++)if(seats[i]){
  const a=angles[i]+g.turn
  const load=depths[i]>1e-6?depths[i]/deepest:1
  x+=Math.sin(a)*load;z+=Math.cos(a)*load;count++
  const foot=supports[i]
  loaded.push({foot,load,before:bearingPoint(foot,jaws,p),stable:foot.segment>=4&&foot.normal>=.32})
 }
 // Absorb small lateral vibrations at a loaded rubber/acrylic contact.
 // Leave the free side and the winch free to continue the descent.
 if(loaded.some(l=>l.foot.hard&&l.stable)){
  const stick=Math.exp(-dt*24)
  if(Math.hypot(g.wx,g.wz)<.35*s){g.wx*=stick;g.wz*=stick}
  if(Math.abs(g.twist)<.35)g.twist*=stick
 }
 const previous=loaded.find(({foot,stable})=>stable&&foot.arm===g.pivot?.arm)
 // With two simultaneous first contacts there is no leading jaw.
 g.pivot=previous?.foot??(count===1&&loaded[0].stable?loaded[0].foot:null)

 g.seated=(seats[0]?1:0)|(seats[1]?2:0)|(seats[2]?4:0)
 if(count===3||g.y<=hubLimit+1e-5||g.t>=2.7)return true
 if(!count){g.blocked=0;g.slack=Math.max(0,(g.slack||0)-2.65*dt);return false}
 // Roll the unloaded side down without driving the perched tip through a
 // prize or the rim. Cable slack is finite if no further travel is possible.
 const baseY=g.y,sx=g.sx,sz=g.sz,wx=g.wx,wz=g.wz
 // Two loaded pads pivot about the line through their actual contact
 // points. Unequal contact depths must not rock the head between them.
 if(count===2&&loaded[0].stable&&loaded[1].stable){
  const a=loaded[0].before,b=loaded[1].before
  const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)
  if(length>.1){
   const sign=x*dz>=z*dx?1:-1
   x=sign*dz/length;z=-sign*dx/length
  }
 }
 // Continued payout after one side stalls reduces cable tension. An
 // initially taut line resists tipping, then the free side settles.
 const slack=Math.min(.11*s,(g.slack||0)+Math.max(0,2.65*dt-(start-g.y)))
 const step=dt*(1.12+.43*slack/(.11*s))
 const rx=g.leanX||0,rz=g.leanZ||0
 const ax=rx-z*step,az=rz+x*step
 const limit=Math.max(1,Math.hypot(ax,az)/.34)
 g.leanX=ax/limit;g.leanZ=az/limit
 // Rotate about the loaded segment, not the carriage. Translating the
 // head changes cable tilt, so solve the three coordinates together.
 const bounds=travel(s)
 for(let pass=0;pass<8;pass++){
  const after=headPose(g,s)
  let drop=2.65*dt,dx=0,dz=0,weight=0
  for(const {foot,load,before,stable} of loaded){
   const v=bearingPoint(foot,jaws,after)
   drop=Math.min(drop,s*(v[1]-before[1]))
   if(!stable)continue
   dx+=load*s*(before[0]-v[0]);dz+=load*s*(before[2]-v[2]);weight+=load
  }
  g.y=Math.max(hubLimit,baseY-Math.max(0,drop))
  if(!weight)break
  g.sx=Math.max(-bounds.x-g.x,Math.min(bounds.x-g.x,sx+dx/weight))
  g.sz=Math.max(-bounds.z-g.z,Math.min(bounds.z-g.z,sz+dz/weight))
  if(Math.abs(g.x+g.sx-after.x)+Math.abs(g.z+g.sz-after.z)+Math.abs(g.y-after.y)<1e-6)break
 }
 guardJaws(g,s,jaws,null,deck)
 // A new support may oppose the proposed pivot. Do not rock back across
 // the same corner next tick, or reset the stall timer on each half-cycle.
 if(g.y>baseY+1e-6){
  g.leanX=rx;g.leanZ=rz;g.y=baseY
  g.sx=sx;g.sz=sz;g.wx=wx;g.wz=wz
 }
 g.slack=Math.min(.11*s,Math.max(0,(g.slack||0)+2.65*dt-(start-g.y)))
 g.blocked=g.y<start-.001?0:(g.blocked||0)+dt
 return g.blocked>=.22||g.y<=hubLimit+1e-5
}
