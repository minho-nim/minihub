import {indent,stepPressure,samePressure,shapeSurface,dentProfile} from './pressure.js'
import {stuffing,compress,cushionImpact,radiusAlong} from './stuffing.js'
import {keepsakes} from './keepsakes.js'
// Positions and radii use the same local coordinates as the sewn panels.
// Mass fractions, stiffness, stretch and nap are gameplay estimates.
import {Matrix4, Vector3, Quaternion} from 'three'
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
function part(kind,x,y,z,r,m,k){
 return {kind,rest:new Vector3(x,y,z),r,m,k,delta:new Vector3(),v:new Vector3(),world:new Vector3(),load:new Vector3()}
}
import {sizes,headX} from './panel-sizes.js'
// Sample the sewn curves in photo-plush and sanrio-plush. Split mass
// among samples so a long ear does not weigh more just for having more pads.
function sewnPattern(k){
 const [w,h,y,tw,th,ty]=sizes[k]
 const parts=[part('head',headX[k],y,.102,(w+h)/2,.51,1),part('body',0,ty,0,(tw+th)/2,.31,.86)]
 const add=(kind,x,y,z,r,m=.012,stiffness=.6)=>parts.push(part(kind,x,y,z,r,m,stiffness))
 for(const s of [-1,1]){
  const ear=(x,y,z,r)=>add('ear',s*x,y,z,r)
  const tip=(x,y,z,r)=>add('earTip',s*x,y,z,r,.006,.4)
  const arm=(x,y,z,r)=>add('arm',s*x,y,z,r,.018,.69)
  if(k===0){ear(.42,.59,-.15,.18);tip(.67,.66,-.23,.15);arm(.4,-.33,.25,.16);arm(.25,-.45,.51,.139)}
  if(k===1){
   ear(.64,.25,-.08,.15);ear(.755+s*.045,-.06,s<0?.035:-.025,.18)
   tip(.787+s*.081,-.37+s*.037,s<0?.27:.076,.2)
   tip(.78+s*.105,-.56+s*.05,s<0?.55:.22,.19)
   tip(.74+s*.13,-.74+s*.06,s<0?.83:.31,.125)
   arm(.37,-.32,.22,.142);arm(.224,-.404+s*.032,s<0?.31:.5,.136)
  }
  if(k===2){
   ear(.25,.69,-.21,.135);tip(.48,.77,-.28,.103)
   arm(.46,s>0?-.2:-.32,.11,.155);arm(s>0?.655:.533,s>0?.045:-.307,.28,.19)
  }
  if(k===3||k===4){
   const raised=k===3&&s<0
   arm(.42,raised?-.18:-.24,.14,.15)
   arm(raised?.67:k===3?.59:.49,raised?-.07:-.38,.22,.15)
  }
  if(k===5){ear(.494,.693,-.012,.216);add('bow',.384+s*.157,.65-s*.055,.495,.166)}
  if(k===6){
   ear(.4,.69,-.06,.19)
   if(s<0)tip(.38,.98,-.074,.18)
   else {tip(.66,.74,.022,.18);tip(.82,.57,.11,.154);tip(.85,.39,.17,.109)}
  }
  if(k===7){ear(.62,.42,-.01,.12);ear(.76,.18,.02,.16);tip(.8,-.05,.105,.18)}
  if(k===8){ear(.463,.59,-.09,.23);tip(.663,.806,-.095,.14);tip(.798,1.012,-.083,.094)}
  if(k>=5){
   arm(.406,-.343,.14,.145);arm(k===5?.337:.284,-.45,k===5?.36:.5,.147)
   if(k===6||k===8)add('bow',s*.1,-.316,.405,.099)
  }
  const [x,fy,z,r]=[[.219,-.744,.13,.184],[.29,-.69,.24,.19],[.29+s*.025,-.69,.165,.23],
   [.374,-.715,.328,.21],[.374,-.715,.167,.21],[.227,-.725,.276,.21]][k]||[.251,-.695,.259,.22]
  add('foot',s*x,fy,z,r,.032,.78)
 }
 const tails=[
  [[.407,-.515,-.287,.09],[.56,-.41,-.28,.103],[.716,-.305,-.27,.114]],
  [],[[.387,-.268,-.298,.124],[.57,-.36,-.34,.1],[.733,-.35,-.35,.08]],
  [[.44,-.669,-.29,.139],[.63,-.64,-.3,.116],[.81,-.54,-.3,.092],[.9,-.36,-.27,.112],[.934,-.134,-.23,.157],[.97,.035,-.25,.096]],
  [[.378,-.644,-.266,.118],[.605,-.681,-.249,.143],[.835,-.485,-.229,.237]]
 ]
 for(const [x,y,z,r] of tails[k]||[])add('tail',x,y,z,r,.009,.54)
 if(k===1)add('trim',0,.76,0,.11)
 if(k===4)add('shell',0,-.245,-.269,.386,.09,1)
 const [,px,py,pz,pr,pm]=keepsakes[k]
 add('trim',px,py,pz,pr,pm,.63)
 if(k===6)add('bow',-.383,.639,.475,.148)
 return parts
}
import {referenceIds} from './prize-patterns.js'
import {pattern,hasCut,balance} from './sewn-patterns.js'
// Dressed patterns include accessory pads. Use the matching cut for plain stock toys.
export function patternFor(id,stockCut=id<6){
 if(id>=15||(stockCut&&hasCut(id))){
  const {head,headZ,body,pads}=pattern(id)
  return [part('head',0,head[3],headZ,(head[0]+head[1])/2,.51,1),
   part('body',0,body[3],0,(body[0]+body[1])/2,.31,.86),
   ...pads.map(([kind,x,y,z,r])=>part(kind,x,y,z,r,kind==='foot'?.027:.015,kind==='earTip'?.42:.64))]
 }
 if(sizes[id-6])return sewnPattern(id-6)
 const bunny=id%3===2,cat=id%3===1
 const parts=[part('head',0,.214,0,.654,.55,1),part('body',0,-.38,0,.455,.29,.86)]
 for(const side of [-1,1]){
  parts.push(part('ear',side*(bunny?.225:.435),bunny?.79:.694,-.035,bunny?.151:cat?.185:.16,.019,.62))
  if(bunny)parts.push(part('ear',side*.28,1.085,-.025,.144,.014,.47))
  parts.push(part('arm',side*.421,-.409,.249,.16,.025,.69),
   part('foot',side*.238,-.719,.203,.183,.032,.78))
 }
 if(id%2){
  for(const s of [-1,1])parts.push(part('bow',s*.135,-.31,.445,.118,.012,.48))
 }else{
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6
   parts.push(part('collar',.518*Math.sin(a),-.208-.191*Math.cos(a),.452*Math.cos(a),.087,.003,.56))
  }
 }
 return parts
}
// Fit overlapping pads to the actual selected silhouette. Empty holes remain
// empty. Raised markings get their own small pads at the fabric surface.
export function scanParts(solid,height,lift,n,volume,amount){
 const candidates=[],trim=[],parts=[]
 for(let i=0;i<n*n;i++){
  if(!solid[i])continue
  const x=((i%n+.5)/n-.5)*1.81,y=(.5-(Math.floor(i/n)+.5)/n)*1.81
  const d=Math.sqrt(Math.max(0,height[i]))*1.81/n*.7
  candidates.push({x,y,r:Math.max(.035,d)})
  if(lift[i]>.45&&amount>.005)trim.push({x,y,r:.055+lift[i]*amount*.35,z:d*volume*.57+amount*lift[i]})
 }
 candidates.sort((a,b)=>b.r-a.r)
 for(const p of candidates){
  if(p.r===.035&&parts.length&&candidates[0].r>.035)break
  if(parts.some(q=>Math.hypot(q.rest.x-p.x,q.rest.y-p.y)<Math.max(.09,q.r*.86)))continue
  const r=clamp(p.r*1.65,.065,.62)
  parts.push(part(parts.length<2?'core':'edge',p.x,p.y,-p.r*.24*volume,r,r*r*p.r,.68+.28*volume))
  if(parts.length===17)break
 }
 for(const p of trim){
  if(parts.some(q=>q.kind==='trim'&&Math.hypot(q.rest.x-p.x,q.rest.y-p.y)<.14))continue
  parts.push(part('trim',p.x,p.y,p.z,p.r,.002,.5))
  if(parts.length===24)break
 }
 return parts
}
export function rigToy(t){
 const parts=t.obj.userData.pads||patternFor(t.obj.userData.patternId??t.id,t.obj.userData.patternId!=null)
 // Estimated nap of short velour, brushed pile and smooth plush.
 t.friction=t.obj.userData.pads?1:[1,.96,1.08][t.id%3]??1
 // Infer packing density from mass and sewn volume, with a bounded
 // correction for hollow shapes and stuffing around the shoulder seams.
 const profile=t.obj.userData.pads?null:sizes[(t.obj.userData.patternId??t.id)-6]
 const cutId=t.obj.userData.patternId
 const distribution=hasCut(cutId)?balance(cutId):null
 const joined=referenceIds.includes(cutId)
 const volume=distribution?distribution.volume/.17:profile?(profile[0]**2*profile[1]*.905+profile[3]**2*profile[4]*.98)/.302:1
 const density=clamp(t.mass/(t.size/.93)**2/Math.sqrt(volume),.68,1.35)
 // A round pad is suitable for pile support. A finger passing the thin
 // side of a face or belly must reach the sewn panel itself to load it.
 for(const [i,p] of parts.slice(0,2).entries()){
  const mesh=t.obj.children?.[i]
  if(!mesh?.isMesh||!['head','body'].includes(p.kind)||mesh.position.distanceTo(p.rest)>.025)continue
  p.axes=mesh.scale.clone()
  p.local=mesh.quaternion.clone().invert()
  p.reach=Math.max(p.axes.x,p.axes.y,p.axes.z,p.r)
 }
 // Bind secondary masses to the nearest part of the core.
 for(const p of parts){
  const parent=parts.filter(q=>q!==p&&q.m>p.m&&['head','body','core'].includes(q.kind))
   .sort((a,b)=>a.rest.distanceToSquared(p.rest)-b.rest.distanceToSquared(p.rest))[0]
  p.parent=parent||null
  if(joined&&['arm','foot','tail','skirt'].includes(p.kind))p.parent=parts[1]
  if(joined&&['ear','earTip'].includes(p.kind))p.parent=parts[0]
 }
 const weight=parts.reduce((s,p)=>s+p.m,0)||1
 const center=new Vector3()
 for(const p of parts)center.addScaledVector(p.rest,p.m/weight)
 if(t.center)center.set(t.center[0],t.center[1],center.z)
 if(distribution)center.fromArray(distribution.center)
 const inertia=distribution?.inertia??parts.reduce((s,p)=>s+p.m*(p.rest.distanceToSquared(center)+.4*p.r*p.r)/weight,0)
 // Keep the central pair and substantial outer panels. Loose trim can fold.
 const panels=parts.filter((p,i)=>i<2||(p.kind==='edge'&&p.r>=.105)||p.kind==='shell'||(p.kind==='tail'||p.kind==='earTip')&&p.r>=.14)
 // Feet support a seated plush. Soft ears and bows bend under a stack.
 // Ear tips and the outer half of long ears flex about the roots.
 const ears=parts.filter(p=>p.kind==='ear'||p.kind==='earTip')
 for(const p of ears){
  const arm=p.rest.distanceTo(p.parent?.rest||center)
  p.bend=clamp((arm-.38)*1.65,0,1)
  if(p.kind==='earTip')p.bend=Math.max(.68,p.bend)
 }
 // Parts that can project outside the core, even when too soft or
 // too small to support an entire prize. Scanned edges already use panels.
 const details=parts.filter((p,i)=>i>=2&&p.kind!=='edge'&&p.kind!=='shell')
 let reach=0
 for(const p of parts)reach=Math.max(reach,p.rest.length()+(p.reach??p.r))
 const supports=parts.filter(p=>p.kind==='body'||p.kind==='head'||p.kind==='foot')
 t.fill=stuffing()
 t.rig={parts,panels,supports,ears,details,reach,joined,density,center,inertia:Math.max(.08,inertia),q:new Quaternion(),down:new Vector3(),com:new Vector3(),awake:false}
 pose(t)
}
export function pose(t){
 const {q,down,com,center,parts}=t.rig
 q.copy(t.obj.quaternion)
 down.set(0,-1,0).applyQuaternion(q)
 com.copy(center).applyQuaternion(q).multiplyScalar(t.size)
 let weight=0,ceiling=-Infinity,left=Infinity,right=-Infinity,low=Infinity,back=Infinity,front=-Infinity
 for(const p of parts){
  p.world.copy(p.rest).add(p.delta).applyQuaternion(q).multiplyScalar(t.size)
  if(t.fill)p.world.multiply(t.fill)
  // Reuse the pose pass to bound all cloth, including a dangling ear.
  // Most small parts can skip the entire neighbouring pad list.
  const r=(p.reach??p.r)*t.size*1.11
  ceiling=Math.max(ceiling,p.world.y+r);low=Math.min(low,p.world.y-r)
  left=Math.min(left,p.world.x-r);right=Math.max(right,p.world.x+r)
  back=Math.min(back,p.world.z-r);front=Math.max(front,p.world.z+r)
  weight+=p.m
 }
 t.rig.ceiling=ceiling;t.rig.low=low
 t.rig.left=left;t.rig.right=right;t.rig.front=front;t.rig.back=back
 if(t.rig.awake&&weight>0){
  tmp.set(0,0,0)
  for(const p of parts)tmp.addScaledVector(p.delta,p.m/weight)
  com.addScaledVector(tmp.applyQuaternion(q),t.size)
 }
 if(t.fill)com.multiply(t.fill)
}
const tmp=new Vector3(),tmpJoint=new Vector3(),inv=new Quaternion()
function contactRadius(t,p,x,y,z){
 if(!p.axes)return p.r*t.size*radiusAlong(t,x,y,z)
 // Transform the world-space contact normal into the axes of the cut,
 // including the current compression and the seams' rest rotation.
 tmp.set(x*t.fill.x,y*t.fill.y,z*t.fill.z)
 tmp.applyQuaternion(inv.copy(t.rig.q).invert()).applyQuaternion(p.local)
 return t.size*tmp.multiply(p.axes).length()
}
export function impact(t,speed){
 if(speed<2)return
 cushionImpact(t,Math.min(.19,speed*.023))
 const {parts,q}=t.rig
 const up=tmp.set(0,1,0).applyQuaternion(inv.copy(q).invert())
 for(const p of parts){
  const low=p.world.y-p.r*t.size
  const kick=clamp(speed*.14,0,2)
  p.v.addScaledVector(up,kick*(low<-.48*t.size?1:-.4)*(1.4-p.k))
 }
 t.rig.awake=true
}
export function press(h,force){
 const {t,p}=h
 if(!p)return
 compress(t,h.nx,h.ny,h.nz,force*.077)
 loadPatch(t,p,h.nx,h.ny,h.nz,force)
 indent(t.rig,p,tmp,force,.055)
}
// Jaw pressure makes a local dent in the contact shader. Do not feed it
// to the bulk spring, which would also inflate the opposite side.
// Sample the visible dent at the rubber contact in the panel's rest
// frame. The raised rim provides no extra purchase. Pressure must still
// be present even while the cloth retains an old indentation.
export function rubberSeat(t,h){
 if(!h.rubber||!h.p||h.t!==t||h.upperOnly||!(h.squeezeN>0)||!(h.depth>0)||!t.rig?.marks?.length)return 0
 tmp.set(h.nx,h.ny,h.nz).applyQuaternion(inv.copy(t.rig.q).invert())
 let seat=0
 for(const m of t.rig.marks){
  if(m.p!==h.p)continue
  const d=1-Math.min(1,m.normal.dot(tmp))
  const u=d*(2-.5*d)*(h.p.r/m.width)**2
  seat=Math.max(seat,dentProfile(u)*m.depth/(m.width*.16))
 }
 return Math.min(1,seat,h.depth/(.04*t.size))
}
export function pressJaw({t,p,nx,ny,nz,depth=0},force){
 if(!p)return
 const core=p.kind==='head'||p.kind==='body'||p.kind==='shell'
 loadPatch(t,p,nx,ny,nz,force*(core?.09:.68))
 // A hanging joint can tug on a seam without a pressing contact.
 if(depth>0)indent(t.rig,p,tmp,force,depth/t.size,true)
}
function loadPatch(t,p,x,y,z,force){
 tmp.set(x,y,z).applyQuaternion(inv.copy(t.rig.q).invert())
 p.load.addScaledVector(tmp,force)
 t.rig.awake=true
}

// A resting pair has no impact speed but still carries weight. Split that
// weight over touching patches, including the two feet of a seated toy.
// Bulk strain is already applied in relax(). Only bend the local seams here.
export function nest(top,base,weight){
 if(!base?.rig?.supports?.length||!top.rig?.supports?.length||weight<=0)return
 const dx=top.x-base.x,dy=top.y-base.y,dz=top.z-base.z
 const patches=[]
 let total=0
 for(const p of top.rig.supports)for(const q of base.rig.supports){
  const x=dx+p.world.x-q.world.x,y=dy+p.world.y-q.world.y,z=dz+p.world.z-q.world.z
  if(y<=0)continue
  const d2=x*x+y*y+z*z
  if(d2>(1.11*(p.r*top.size+q.r*base.size))**2)continue
  const d=Math.sqrt(d2),nx=x/d,ny=y/d,nz=z/d
  if(ny<.25)continue
  const r=p.r*top.size*radiusAlong(top,nx,ny,nz)+q.r*base.size*radiusAlong(base,nx,ny,nz)
  if(d>=r)continue
  const area=(r-d)*ny*ny*Math.min(p.r*top.size,q.r*base.size)
  patches.push({p,q,nx,ny,nz,area,overlap:r-d})
  total+=area
 }
 if(!total)return
 // Fade in at first touch. A light brush must not take the whole load.
 const size=Math.min(top.size,base.size)
 const force=Math.min(1.75,weight*2/(top.mass+base.mass),total/(.014*size*size))
 for(const {p,q,nx,ny,nz,area,overlap} of patches){
  const load=force*area/total
  // Split the available overlap in proportion to compliance. This
  // leaves the two surfaces in contact even when both yield.
  const a=p.k*top.rig.density,b=q.k*base.rig.density
  loadPatch(top,p,nx,ny,nz,load)
  indent(top.rig,p,tmp,load,overlap*b/((a+b)*top.size))
  loadPatch(base,q,-nx,-ny,-nz,load)
  indent(base.rig,q,tmp,load,overlap*a/((a+b)*base.size))
 }
}
export function flex(t,dt,lift){
 const rig=t.rig
 stepPressure(rig,dt)
 if(!rig.awake&&!lift)return
 const {parts,density}=rig
 let motion=0
 const localDown=tmp.set(0,-1,0).applyQuaternion(inv.copy(rig.q).invert())
 for(const p of parts){
  // Softer stuffing regains its volume more slowly after a deep squeeze.
  // Trapped air escapes under sustained pressure and returns more slowly
  // on release. No permanent change to the rest shape.
  const force=p.load.length()
  const strain=Math.min(1,force/1.6)
  p.settle=(p.settle||0)+(strain-(p.settle||0))*(1-Math.exp(-dt/(force?.14:.32)))
  const recovery=265/(1+3*p.delta.length()*(1.35-p.k)+.82*p.settle)
  const bend=p.bend||0
  const stiffness=(p.load.lengthSq()?420:recovery)*p.k*density*(1-.44*bend)
  const damping=Math.exp(-(1.28-.31*bend)*Math.sqrt(stiffness)*dt)
  if(p.parent){
   const spring=tmpJoint.copy(p.parent.delta).sub(p.delta).multiplyScalar((145-72*bend)*dt)
   p.v.add(spring)
   p.parent.v.addScaledVector(spring,-p.m/p.parent.m)
  }
  p.v.addScaledVector(p.delta,-stiffness*dt).addScaledVector(p.load,dt*12)
  if(lift&&p.kind!=='body')p.v.addScaledVector(localDown,dt*(1-p.k)*8)
  // Light ears and accessories lag behind changes in body rotation.
  const lag=dt*(1-p.k)*(t.spin||0)*(7+6*bend)
  p.v.x+=lag*p.rest.y;p.v.y-=lag*p.rest.x
  if(bend){
   // Rotate in the local frame so a forward tumble also bends the tips.
   const lagX=dt*bend*(t.pitchSpeed||0)*5
   p.v.y+=lagX*p.rest.z;p.v.z-=lagX*p.rest.y
  }
  p.v.multiplyScalar(damping)
  p.delta.addScaledVector(p.v,dt).clampLength(0,Math.min(.107,.55*p.r)+.086*bend)
  p.load.set(0,0,0)
  motion+=p.v.lengthSq()+p.delta.lengthSq()+.00001*p.settle*p.settle
 }
 // Bound relative travel at the neck and seams. The stuffing can still
 // compress, but a pull on the wrist cannot unseat the shoulder.
 if(rig.joined)for(const p of parts)if(p.parent){
  const max=p.kind==='body'?.039:Math.min(.058,p.r*.39)+.084*(p.bend||0)
  const d=p.delta.distanceTo(p.parent.delta)
  if(d>max){
   const retain=max/d
   p.delta.lerp(p.parent.delta,1-retain)
   p.v.lerp(p.parent.v,1-retain)
  }
 }
 rig.awake=!!lift||motion>.000003
 if(!rig.awake)for(const p of parts){p.v.set(0,0,0);p.delta.set(0,0,0);p.settle=0}
}
// An open pad or a single contact against a smooth cheek cannot latch.
// A returning tip may catch beneath a protrusion with a second contact
// on the same arm bracing its far side.
export function latches(t,hits){
 return hits.some(h=>h?.t===t&&h.hook)
}
// Thin seams run out of stuffing sooner than the torso.
export const padding=p=>p?Math.min(.087,p.r*.42):.087
/**
 * @typedef {{t:any, p:any, x:number, y:number, z:number, nx:number, ny:number, nz:number,
 * depth:number, segment:number, along?:number, hook:boolean, rubber?:boolean, traction?:boolean, excess?:number,
 * squeezeN?:number, limitN?:number, joint?:string, seat?:number, wrap?:number,
 * sliding?:boolean, upper?:JawHit, upperOnly?:boolean}} JawHit
 */
/** @returns {JawHit|null} */
export function armContact(t,points,scale,deepest=false,aiming=false){
 const {parts,ceiling}=t.rig
 const top=t.y+ceiling
 let best=null,under=null,brace=null,upper=null,limb=null
 for(let j=1;j<points.length;j++){
  const a=points[j-1],b=points[j]
  const rubber=j===5,tip=(rubber?.067:.036)*scale
  if(Math.min(a[1],b[1])>top+tip)continue
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=dx*dx+dy*dy+dz*dz
  for(const p of parts){
   const x=t.x+p.world.x-a[0],y=t.y+p.world.y-a[1],z=t.z+p.world.z-a[2]
   const u=len?clamp((x*dx+y*dy+z*dz)/len,0,1):0
   const rx=x-dx*u,ry=y-dy*u,rz=z-dz*u
   const r=p.r*t.size,d2=rx*rx+ry*ry+rz*rz
   if(d2>=(1.11*(p.reach??p.r)*t.size+tip)**2)continue
   const d=Math.max(1e-8,Math.sqrt(d2))
   // The outer rubber yields first. Once flattened, the metal core
   // limits further travel against the thickest part of the fabric.
   const cloth=d===1e-8?r:contactRadius(t,p,rx/d,ry/d,rz/d)
   const overlap=cloth+tip-d
   const depth=rubber?Math.max(overlap*.44,overlap-.031*scale):overlap
   if(depth<=0)continue
   const hit={t,p,depth,rubber,along:u,nx:rx/d,ny:d===1e-8?-1:ry/d,nz:rz/d,x:a[0]+dx*u,y:a[1]+dy*u,z:a[2]+dz*u,hook:false,segment:j}
   if(deepest){
    hit.excess=aiming?overlap-.014*t.size:depth-padding(p)*t.size
    if(!best||hit.excess>best.excess)best=hit
    continue
   }
   // The collision capsule protects the ends of the jaw. Its round caps
   // extend past the 0.252 sleeve and cannot drag fabric across a gap.
   if(rubber&&len){
    const length=Math.sqrt(len)
    const end=Math.max(0,Math.abs((x*dx+y*dy+z*dz)/length-length/2)-.126*scale)
    hit.traction=end<cloth
   }
   // Loads along the proximal link deform the top, but only contact
   // below the joint can close a cradle under the prize.
   if(j<=2&&hit.ny<0){
    if(!upper||depth>upper.depth)upper=hit
    continue
   }
   if(!best||depth>best.depth)best=hit
   if(j>=points.length-2&&hit.ny>.23&&(!under||hit.ny*depth>under.ny*under.depth))under=hit
   // A bent tip can sit behind a small ankle without also touching
   // the torso. A glancing hit on the outside of the toe still slips.
   const loose=p.kind==='ear'||p.kind==='earTip'||p.kind==='tail'
   if(j===points.length-1&&p.parent&&(loose||p.kind==='foot'||p.kind==='arm')&&hit.ny>(loose?.52:.38)&&depth>(loose?.19:.14)*p.r*t.size){
    const reach=p.world.clone().sub(p.parent.world).normalize()
    const inside=reach.x*hit.nx+reach.y*hit.ny+reach.z*hit.nz
    if(inside>-.2&&(!limb||hit.ny*depth>limb.ny*limb.depth)){
     limb=hit
     limb.hook=true;limb.joint=p.kind==='earTip'?'ear':p.kind
     limb.seat=clamp(depth/(p.r*t.size)*2.6+.25*inside,0,loose?.78:1)
    }
   }
   if(j<points.length-1&&(!brace||depth>brace.depth))brace=hit
  }
 }
 // A shallow brush against a raised print should slide past the tip.
 if(under?.p.kind==='trim'&&(under.ny<.42||under.depth<.024*scale))under=null
 if(under&&under.p.kind!=='body'&&under.p.kind!=='core'&&brace&&under.p!==brace.p&&brace.y>under.y+.075*scale&&under.depth>.012*scale){
  // A ribbon or raised trim folds out of a shallow grip. A curved
  // fingertip seated beneath it can carry load up to its attachment.
  under.hook=true
  // Measure the actual seat before borrowing pressure from the brace.
  const kind=under.p.kind
  if(kind==='foot'||kind==='arm'||(kind==='head'&&brace.p.kind==='body')){
   const bite=under.depth/(under.p.r*t.size)
   const minimum=kind==='head'?.038:.1
   if(bite>=minimum&&under.ny>.38){
    under.joint=kind==='head'?'neck':kind
    under.seat=clamp((bite-minimum)*3+under.ny*.52,0,1)
   }
  }
  if(['collar','bow','trim'].includes(under.p.kind)){
   under.wrap=clamp(under.depth/(under.p.r*t.size)*under.ny,0,1)
  }
  // A neck cradle shares the load with the outer contact.
  under.depth=Math.max(under.depth,.68*brace.depth)
  best=under
 }
 if(under&&under.depth>.55*best.depth)best=under
 if(limb&&limb.depth>=.65*best.depth)best=limb
 if(best)best.upper=upper
 else if(upper)return {...upper,upperOnly:true}
 return best
}

// Precompute two nearest panel weights once per shared geometry. Only moving
// toys need private buffers; their original geometry is restored at rest.
const bindings=new WeakMap()
function bind(mesh,t){
 const original=mesh.geometry,source=original.attributes.position
 let weights=bindings.get(original)
 if(!weights)bindings.set(original,weights=new Map())
 const key=mesh===t.obj?'scan':t.id
 if(!weights.has(key)){
  const index=new Uint8Array(source.count*2),blend=new Float32Array(source.count)
  const point=new Vector3()
  mesh.updateMatrix()
  for(let i=0;i<source.count;i++){
   point.fromBufferAttribute(source,i)
   if(mesh!==t.obj)point.applyMatrix4(mesh.matrix)
   if(t.rig.joined){
    // Skin the two sides of a seam in the same rest space. The neck
    // interpolates head and torso. Distal cloth follows its parent at the root.
    const parts=t.rig.parts
    let distal=0,weight=0
    for(let j=2;j<parts.length;j++){
     const part=parts[j]
     const d=point.distanceTo(part.rest)/(part.r+.055)
     const w=clamp(1.46-d,0,1)
     if(w>weight){weight=w;distal=j}
    }
    if(distal){
     index[i*2]=parts[distal].parent===parts[0]?0:1
     index[i*2+1]=distal
     blend[i]=weight*weight*(3-2*weight)
    }else{
     index[i*2]=0;index[i*2+1]=1
     const f=clamp((parts[0].rest.y-parts[0].r+.158-point.y)/.31,0,1)
     blend[i]=f*f*(3-2*f)
    }
    continue
   }
   let first=Infinity,second=Infinity
   for(let j=0;j<t.rig.parts.length;j++){
    const p=t.rig.parts[j]
    const d=Math.abs(point.distanceTo(p.rest)-p.r)
    if(d<first){
     second=first;index[2*i+1]=index[2*i];first=d;index[2*i]=j
    }else if(d<second){second=d;index[2*i+1]=j}
   }
   blend[i]=(first+.006)/(first+second+.012)
  }
  // Store a shared normalised offset from the two seam anchors in toy
  // space. Adjacent panels use the same field, even on a rotated plush.
  const offset=new Int8Array(source.count*3)
  for(let i=0;i<source.count;i++){
   point.fromBufferAttribute(source,i)
   if(mesh!==t.obj)point.applyMatrix4(mesh.matrix)
   const a=t.rig.parts[index[2*i]],b=t.rig.parts[index[2*i+1]],w=blend[i]
   point.addScaledVector(a.rest,w-1).addScaledVector(b.rest,-w)
   const scale=127/Math.max(point.length(),a.r+(b.r-a.r)*w)
   offset[3*i]=Math.round(point.x*scale)
   offset[3*i+1]=Math.round(point.y*scale)
   offset[3*i+2]=Math.round(point.z*scale)
  }
  weights.set(key,{index,blend,offset})
 }
 // Child meshes use their own rest axes. Undo both rotation and scale
 // when transferring panel displacements from the shared toy frame.
 const inverse=new Matrix4(),scale=new Vector3(1,1,1)
 if(mesh!==t.obj){
  mesh.updateMatrix()
  inverse.copy(mesh.matrix).invert()
  scale.setFromMatrixScale(mesh.matrix)
 }
 if(!original.boundingBox)original.computeBoundingBox()
 mesh.geometry=original.clone()
 return {mesh,original,source,inverse,scale,bent:false,...weights.get(key)}
}
export function unbind(t){
 for(const {mesh,original} of t.rig?.skins||[]){
  mesh.geometry.dispose();mesh.geometry=original
 }
 if(t.rig){t.rig.skins=null;t.rig.lastSkin=null;t.rig.lastSurface=null}
}
export function deform(t){
 const rig=t.rig
 if(!rig.awake&&!rig.surface){if(rig.skins)unbind(t);return}
 // Resting stacks stay under pressure. Skip vertex uploads until the
 // accumulated seam displacement is visible, including during replay.
 const last=rig.lastSkin
 if(last&&samePressure(rig.lastSurface,rig.surface,.00045)&&rig.parts.every((p,i)=>p.delta.distanceToSquared(last[i])<.00000025))return
 if(last)rig.parts.forEach((p,i)=>last[i].copy(p.delta))
 else rig.lastSkin=rig.parts.map(p=>p.delta.clone())
 if(!rig.surface)rig.lastSurface=null
 else if(rig.lastSurface?.length===rig.surface.length)rig.lastSurface.set(rig.surface)
 else rig.lastSurface=rig.surface.slice()
 rig.skins??=(t.obj.isMesh?[t.obj]:t.obj.children).map(mesh=>bind(mesh,t))
 for(const skin of rig.skins){
  const {mesh,source,index,blend,offset,inverse}=skin
  const attr=mesh.geometry.attributes.position
  const e=inverse.elements
  for(let i=0;i<attr.count;i++){
   const a=rig.parts[index[2*i]].delta,b=rig.parts[index[2*i+1]].delta,w=blend[i]
   const dx=a.x+(b.x-a.x)*w,dy=a.y+(b.y-a.y)*w,dz=a.z+(b.z-a.z)*w
   // The contact side indents while the opposite face yields less.
   // Cap the difference to preserve embroidery and stitched joints.
   const dot=offset[3*i]*dx+offset[3*i+1]*dy+offset[3*i+2]*dz
   const yieldScale=1-clamp(dot*(10/127),-.34,.54)
   attr.setXYZ(i,source.getX(i)+(e[0]*dx+e[4]*dy+e[8]*dz)*yieldScale,
    source.getY(i)+(e[1]*dx+e[5]*dy+e[9]*dz)*yieldScale,
    source.getZ(i)+(e[2]*dx+e[6]*dy+e[10]*dz)*yieldScale)
  }
  if(rig.surface||skin.bent)shapeSurface(skin,rig.surface)
  attr.needsUpdate=true
 }
}

// Retain the ear-only entry point for a simple panel obstacle.
export function brushEars(t,other){
 brushDetails(t,other,t.rig.ears)
}

// Resolve each flexible part against its closest loaded neighbour once
// per step, never once per overlapping scan sample. The opposite pass
// supplies the matching reaction for two soft extremities.
function brushDetails(t,other,parts,space=null,side=1){
 if(!parts?.length)return
 const x=t.x-other.x,y=t.y-other.y,z=t.z-other.z
 const sum=t.size+other.size
 if(x*x+y*y+z*z>sum*sum)return
 const neighbours=other.rig.parts??other.rig.panels
 const bounds=other.rig
 const broad=((bounds.reach??1)*1.11+.18)*other.size
 for(const p of parts){
  const ax=x+p.world.x,ay=y+p.world.y,az=z+p.world.z,r=p.r*t.size
  if(ax*ax+ay*ay+az*az>(broad+r)**2)continue
  const margin=r*1.11
  if(ax+margin<bounds.left||ax-margin>bounds.right||
     ay+margin<bounds.low||ay-margin>bounds.ceiling||
     az+margin<bounds.back||az-margin>bounds.front)continue
  let best=.008*t.size,nx=0,ny=0,nz=0,pad
  for(const q of neighbours){
   const dx=ax-q.world.x,dy=ay-q.world.y,dz=az-q.world.z
   const d2=dx*dx+dy*dy+dz*dz
   const limit=r*1.11+(q.reach??q.r)*other.size*1.11
   if(limit<=best||d2>=(limit-best)**2)continue
   const d=Math.sqrt(d2)
   // At coincident centres use the line between toys, never a random kick.
   const mag=d?0:Math.sqrt(x*x+y*y+z*z)
   const u=d?dx/d:mag?x/mag:1,v=d?dy/d:mag?y/mag:0,w=d?dz/d:mag?z/mag:0
   const reach=r*radiusAlong(t,u,v,w)+(other.fill?contactRadius(other,q,u,v,w):q.r*other.size)
   if(reach-d<=best)continue
   best=reach-d;nx=u;ny=v;nz=w;pad=q
  }
  if(!pad)continue
  // Leave room for the nap and the bending seam. Only residual
  // interpenetration can shift a free pair. Ignore nearly vertical
  // normals so a foot on a head cannot scatter the supporting toys.
  if(space&&Math.abs(ny)<.78){
   const residual=best-.44*Math.min(r,pad.r*other.size)
   if(residual>space.depth){
    space.depth=residual
    space.x=side*nx;space.z=side*nz
   }
  }
  const speed=Math.max(0,(other.vx-t.vx)*nx+(other.vy-t.vy)*ny+(other.vz-t.vz)*nz)||0
  const force=Math.min(2.45,best/t.size*(12+5*(p.bend||0))+.12*speed)
  // Fold at the seam without swelling the back of the toy. A foot on
  // someone's face should dent that spot, not push the whole stack away.
  loadPatch(t,p,nx,ny,nz,force)
  indent(t.rig,p,tmp,force,best*.65/t.size)
  if(other.rig.parts&&!other.rig.details?.includes(pad)){
   tmp.set(-nx,-ny,-nz).applyQuaternion(inv.copy(other.rig.q).invert())
   indent(other.rig,pad,tmp,force,best*.35/other.size)
  }
 }
}
const clearance={depth:0,x:0,z:0}
export function brushNeighbours(a,b,held=false){
 if(a.chute||b.chute)return
 const stacked=a.bearing===b||a.second===b||a.third===b||b.bearing===a||b.second===a||b.third===a
 const space=stacked||held?null:clearance
 if(space)space.depth=0
 brushDetails(a,b,a.rig.details,space)
 brushDetails(b,a,b.rig.details,space,-1)
 if(!space||!space.depth)return
 // One small mass-weighted correction per pair, independent of the
 // number of samples along a tail. Do not inject velocity or move the deck.
 const share=b.mass/(a.mass+b.mass)
 const gap=Math.min(.006*Math.min(a.size,b.size),space.depth*.15)
 a.x+=space.x*gap*share;b.x-=space.x*gap*(1-share)
 a.z+=space.z*gap*share;b.z-=space.z*gap*(1-share)
}

function clothPatch(a,b,x,y,z,span){
 let best=.018*span,padA,padB,nx,ny,nz
 for(const p of a.rig.parts){
  if(p.r<.13)continue
  for(const q of b.rig.parts){
   if(q.r<.13)continue
   const r=p.r*a.size+q.r*b.size
   const dx=x+p.world.x-q.world.x,dy=y+p.world.y-q.world.y,dz=z+p.world.z-q.world.z
   const d2=dx*dx+dy*dy+dz*dz
   if(d2>=(r-best)**2||d2<1e-6)continue
   const d=Math.sqrt(d2)
   if(r-d<=best)continue
   best=r-d;padA=p;padB=q;nx=dx/d;ny=dy/d;nz=dz/d
  }
 }
 if(padA)return {best,padA,padB,nx,ny,nz}
}

// During extraction two compressed flanks can slide together briefly.
// Return the downward reaction as equivalent mass on the cable. Vertical
// travel is capped by the fabric speed, and the grip ends with the patch.
export function pullAlong(held,other,dt,gravity){
 const speed=held.vy-other.vy
 if(dt<=0||held.vy<=0||speed<=0||other.bearing===held)return 0
 const span=held.size+other.size
 const patch=clothPatch(held,other,held.x-other.x,held.y-other.y,held.z-other.z,span)
 if(!patch||Math.abs(patch.ny)>.62)return 0
 const {best,padA,padB,nx,ny,nz}=patch
 const closing=(held.vx-other.vx)*nx+(held.vz-other.vz)*nz
 if(closing>.15*span)return 0
 const nap=Math.sqrt(held.friction*other.friction)
 const strain=Math.min(1,best/(.065*span))
 const mass=other.mass+other.burden
 // The deck initially carries the neighbour. Transfer its weight as
 // the cloth is pulled taut, not on the first millimetre of travel.
 const taut=Math.min(1,held.vy/(.85*held.size))
 const pressure=taut*strain*strain*Math.min(other.mass,held.mass)
 const dv=Math.min(speed,1.75*nap*pressure*(1-ny*ny)*gravity*dt/mass)
 other.vy+=dv
 const load=mass*dv/(gravity*dt)
 loadPatch(held,padA,0,-1,0,load)
 loadPatch(other,padB,0,1,0,load)
 return load
}

// Local pressure from a moving neighbour. The coarse core still prevents
// tunnelling when two bodies fall together between integration steps.
export function fabricContact(a,b,dt){
 const x=a.x-b.x,y=a.y-b.y,z=a.z-b.z
 const span=a.size+b.size
 if(x*x+y*y+z*z>span*span||!a.rig||!b.rig)return
 const vx=a.vx-b.vx,vy=a.vy-b.vy,vz=a.vz-b.vz
 if(vx*vx+vy*vy+vz*vz<.08&&Math.abs(a.spin-b.spin)<.4)return
 const patch=clothPatch(a,b,x,y,z,span)
 if(!patch)return
 const {best,padA,padB,nx,ny,nz}=patch
 const speed=Math.max(0,-(nx*vx+ny*vy+nz*vz))
 if(speed<.05)return
 const force=Math.min(2.6,best*9/span+speed*.14)
 press({t:a,p:padA,nx,ny,nz},force)
 press({t:b,p:padB,nx:-nx,ny:-ny,nz:-nz},force)
 const impulse=Math.min(speed*.65,force*dt*22)
 const kick=(t,p,sign)=>{
  const dv=sign*impulse/(t.mass*(1/a.mass+1/b.mass))
  t.vx+=nx*dv;t.vy+=ny*dv;t.vz+=nz*dv
  const x=p.world.x-t.rig.com.x,y=p.world.y-t.rig.com.y,z=p.world.z-t.rig.com.z
  const k=dv*.38/(t.rig.inertia*t.size**2)
  t.spin=clamp(t.spin+(x*ny-y*nx)*k,-4,4)
  t.pitchSpeed=clamp((t.pitchSpeed||0)+(y*nz-z*ny)*k,-4,4)
 }
 kick(a,padA,1);kick(b,padB,-1)
 return [padA.kind,padB.kind]
}
// Centred spheres miss a head that leans away from the torso. Resolve
// persistent core overlap even after both toys stop moving.
export function separateCores(a,b){
 if(!a.rig||!b.rig||a.bearing===b||b.bearing===a||a.second===b||b.second===a||a.third===b||b.third===a)return
 const range=a.size+b.size
 const dx=a.x-b.x,dy=a.y-b.y,dz=a.z-b.z
 if(dx*dx+dy*dy+dz*dz>range*range)return
 let deepest=0,outer
 for(let i=0;i<a.rig.panels.length;i++)for(let j=0;j<b.rig.panels.length;j++){
  const p=a.rig.panels[i],q=b.rig.panels[j]
  // Neighbouring scan samples overlap. Resolve only the deepest outer
  // contact once per pair so a dense silhouette cannot fling the toy.
  if(i>=2||j>=2){
   const x=dx+p.world.x-q.world.x,y=dy+p.world.y-q.world.y,z=dz+p.world.z-q.world.z
   const limit=.86*(p.r*a.size+q.r*b.size)
   const d2=x*x+y*y+z*z
   if(limit<=deepest||d2>=(limit-deepest)**2)continue
   deepest=limit-Math.sqrt(d2);outer={p,q,x,y,z}
   continue
  }
  if(!p||!q)continue
  const x=a.x-b.x+p.world.x-q.world.x,y=a.y-b.y+p.world.y-q.world.y,z=a.z-b.z+p.world.z-q.world.z
  const d2=x*x+y*y+z*z,r=p.r*a.size+q.r*b.size
  if(d2>=(1.07*r)**2)continue
  const d=Math.sqrt(d2),l=d||1
  const surface=p.r*a.size*radiusAlong(a,x/l,y/l,z/l)+q.r*b.size*radiusAlong(b,x/l,y/l,z/l)
  if(d>=surface)continue
  // Stationary neighbours still squeeze each other. Let the softer
  // panel take more of the overlap without adding a velocity impulse.
  const ca=p.k*a.rig.density,cb=q.k*b.rig.density
  const sink=surface-d
  if(d>0){
   const force=Math.min(1.6,12*sink/r)
   tmp.set(x/l,y/l,z/l).applyQuaternion(inv.copy(a.rig.q).invert())
   indent(a.rig,p,tmp,force,sink*cb/((ca+cb)*a.size))
   tmp.set(-x/l,-y/l,-z/l).applyQuaternion(inv.copy(b.rig.q).invert())
   indent(b.rig,q,tmp,force,sink*ca/((ca+cb)*b.size))
  }
  const limit=surface*(1-Math.min(.095,.12/(ca+cb)))
  if(d>=limit)continue
  const strain=(limit-d)/r
  compress(a,x/l,y/l,z/l,strain)
  compress(b,x/l,y/l,z/l,strain)
  const share=b.mass/(a.mass+b.mass),gap=(limit-d)*.65
  // Do not force either body below the deck.
  const grounded=a.y<=a.rest+.01&&b.y<=b.rest+.01
  const length=grounded?Math.hypot(x,z):d
  const nx=length?x/length:1,ny=grounded||!length?0:y/length,nz=length?z/length:0
  a.x+=share*gap*nx;b.x-=(1-share)*gap*nx
  a.y+=share*gap*ny;b.y-=(1-share)*gap*ny
  a.z+=share*gap*nz;b.z-=(1-share)*gap*nz
 }
 if(!outer)return
 const {p,q,x,y,z}=outer
 const length=Math.hypot(x,y,z)||1
 const force=Math.min(1.2,deepest*6/range)
 press({t:a,p,nx:x/length,ny:y/length,nz:z/length},force)
 press({t:b,p:q,nx:-x/length,ny:-y/length,nz:-z/length},force)
 const lateral=Math.hypot(x,z)
 if(lateral<.001)return
 const shift=Math.min(.025*range,.35*deepest)/length
 const share=b.mass/(a.mass+b.mass)
 a.x+=share*shift*x;b.x-=(1-share)*shift*x
 a.z+=share*shift*z;b.z-=(1-share)*shift*z
}

// World-aligned compression must follow gravity even for a sideways plush.
// Scale the rotated basis, keeping the centre of the toy in place.
export function placePlush(t){
 const {obj,fill}=t
 obj.matrixAutoUpdate=false
 obj.position.set(t.x,t.y,t.z)
 obj.scale.setScalar(t.size)
 obj.updateMatrix()
 const e=obj.matrix.elements
 for(let i=0;i<12;i+=4){
  e[i]*=fill.x;e[i+1]*=fill.y;e[i+2]*=fill.z
 }
}

// Replay includes the turn, bulk compression and local seam deflections.
// Keep the live state in full precision when temporarily showing an old pose.
// Adjacent replay frames often have exactly the same seam offsets.
// Share only immutable, bit-identical Float32 values for the same prize.
function sameOffsets(parts,offsets){
 if(!offsets||parts.length*3!==offsets.length)return false
 for(let i=0;i<parts.length;i++){
  const d=parts[i].delta
  if(Math.fround(d.x)!==offsets[3*i]||Math.fround(d.y)!==offsets[3*i+1]||Math.fround(d.z)!==offsets[3*i+2])return false
 }
 return true
}
/** @returns {[any,number,number,number,number,number,number,number,number,number,Float32Array|Float64Array|null,Float32Array|null]} */
export function capturePose(t,live=false,previous=null){
 const r=t.obj.rotation,{x,y,z}=t.fill
 let offsets=null
 if(t.rig.awake&&!live&&previous?.[0]===t&&previous[10] instanceof Float32Array&&sameOffsets(t.rig.parts,previous[10])){
  offsets=previous[10]
 }else if(t.rig.awake){
  offsets=new (live?Float64Array:Float32Array)(t.rig.parts.length*3)
  for(let i=0;i<t.rig.parts.length;i++)t.rig.parts[i].delta.toArray(offsets,i*3)
 }
 const surface=t.rig.surface,prior=previous?.[0]===t?previous[11]:null
 // Only record the rendered shape. The live spring velocities and
 // targets keep their identity while the game is paused for playback.
 const dents=!surface?null:!live&&samePressure(surface,prior)?prior:surface.slice()
 return [t,t.x,t.y,t.z,r.x,r.y,r.z,x,y,z,offsets,dents]
}
export function applyPose([t,x,y,z,pitch,yaw,roll,sx,sy,sz,offsets,dents=null]){
 t.rig.surface=dents
 Object.assign(t,{x,y,z})
 t.obj.rotation.set(pitch,yaw,roll)
 Object.assign(t.fill,{x:sx,y:sy,z:sz})
 t.rig.awake=!!offsets
 for(let i=0;i<t.rig.parts.length;i++){
  const d=t.rig.parts[i].delta
  if(offsets)d.fromArray(offsets,i*3)
  else d.set(0,0,0)
 }
 pose(t)
}
