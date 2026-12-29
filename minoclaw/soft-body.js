import {prepareDetail,beginPatch,endPatch} from './render-budget.js'
import {ganadiKey,isOutfit} from './lineup.js'
import {deckY,wallX,wallZ,frontRail,frontTop,lipTop,lipX,lipZ} from './cabinet.js'
import {indent,stepPressure,samePressure,shapeSurface,dentProfile,surfaceBounds,blockSize} from './pressure.js'
import {stuffing,compress,cushionImpact,radiusAlong} from './stuffing.js'
import {keepsakes} from './keepsakes.js'
// Positions and radii use the same local coordinates as the sewn panels.
// Mass fractions, stiffness, stretch and nap are gameplay estimates.
import {BufferGeometry, Matrix4, Vector3, Quaternion} from 'three'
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
  [[.407,-.515,-.287,.09],[.56,-.41,-.28,.103],[.716,-.305,-.27,.114],[.89,-.223,-.266,.068]],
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
 const parts=cutPads(id,stockCut)
 // Legacy photo silhouettes already provide their own contact samples.
 flexibleSections(parts,stockCut||id>=15)
 return parts
}
function cutPads(id,stockCut){
 if(id>=15||(stockCut&&hasCut(id))){
  const {head,headZ,body,pads}=pattern(id)
  return [part('head',0,head[3],headZ,(head[0]+head[1])/2,.51,1),
   part('body',0,body[3],0,(body[0]+body[1])/2,.31,.86),
   ...pads.map(([kind,x,y,z,r,weight])=>part(kind,x,y,z,r,weight??(kind==='foot'?.027:.015),kind==='earTip'?.42:.64))]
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
 if(stockCut)parts.push(part('tail',0,-.55,-.387,.156,.015,.64))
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
// Order each ear in its own rest space. Height reverses on a folded
// hood, and the cut can list a middle pad before either end.
function flexibleSections(parts,subdivide=true){
 const [head,body]=parts
 if(head?.kind!=='head')return
 for(const side of [-1,1]){
  const pads=parts.filter(p=>(p.kind==='ear'||p.kind==='earTip')&&p.rest.x*side>0)
  if(pads.length>=2)seamSections(parts,pads,head,subdivide,false)
 }
 const tail=parts.filter(p=>p.kind==='tail')
 if(tail.length>1&&body)seamSections(parts,tail,body,subdivide,true)
}
function seamSections(parts,pads,core,subdivide,tail){
 // A tall, tilted panel may list its middle before either end.
 // Grow a tail in both directions, then sew the nearer end to the rump.
 if(!tail)pads.sort((a,b)=>a.rest.distanceToSquared(core.rest)-b.rest.distanceToSquared(core.rest))
 const ordered=[pads.shift()]
 while(pads.length){
  let distance=Infinity,at=0,prepend=false
  for(let i=0;i<pads.length;i++){
   const v=pads[i].rest
   const last=ordered.at(-1).rest
   const d=last.distanceToSquared(v)
   if(d<distance){distance=d;at=i;prepend=false}
   if(tail){
    const back=ordered[0].rest.distanceToSquared(v)
    if(back<distance){distance=back;at=i;prepend=true}
   }
  }
  const p=pads.splice(at,1)[0]
  if(prepend)ordered.unshift(p)
  else ordered.push(p)
 }
 if(tail&&ordered[0].rest.distanceToSquared(core.rest)>ordered.at(-1).rest.distanceToSquared(core.rest))ordered.reverse()
 pads=ordered
 // Arc length (not the straight root-to-tip distance) and the width
 // along that arc govern how much leverage the free end has.
 let length=0,area=0,zigzag=false
 for(let i=1;i<pads.length;i++){
  const a=pads[i-1],b=pads[i],span=a.rest.distanceTo(b.rest)
  length+=span;area+=span*(a.r+b.r)
  if(tail&&i>1&&b.rest.clone().sub(a.rest).dot(a.rest.clone().sub(pads[i-2].rest))<0)zigzag=true
 }
 if(length<.001)return
 const width=area/length
 // The seam length, thickness and taper set the leverage. A broad
 // stuffed plume resists bending more than a narrow stem of equal length.
 const bend=clamp(length/(1.35+2.9*width)*1.9,.08,1)
 const mass=pads.reduce((sum,p)=>sum+p.m,0)
 const chain=[pads[0]]
 for(let i=1;i<pads.length;i++){
  const a=pads[i-1],b=pads[i]
  // Keep adjacent pads overlapping along a thin tail, including at bends.
  const step=tail?Math.min(.165,.84*(a.r+b.r)):.205
  const count=subdivide?Math.ceil(a.rest.distanceTo(b.rest)/step):1
  for(let j=1;j<count;j++){
   const u=j/count
   const point=a.rest.clone().lerp(b.rest,u)
   const k=part(tail?'tail':'ear',point.x,point.y,point.z,(1-u)*a.r+u*b.r,0,.48)
   chain.push(k);parts.push(k)
  }
  chain.push(b)
 }
 // Additional samples share the existing mass. The sewn edge stays
 // close to the head and the lining follows the same links as the nap.
 let along=0
 for(let i=0;i<chain.length;i++){
  const p=chain[i],prev=chain[i-1]
  if(prev)along+=p.rest.distanceTo(prev.rest)
  const u=along/length
  p.m=mass/chain.length
  p.previous=prev??null
  const give=tail?bend*clamp(width/(2*p.r),.58,1.1):bend
  p.bend=.12+.88*give*u
  // Acute turns in a zigzag share a single stuffed panel. Use the
  // lever from the base so a corner cannot reverse sag at the end.
  p.hang=(zigzag?.21*bend:(tail?.28:.46)*give)*length*u*u
  p.mobility=.012+give*u*u
  p.foldTravel=tail?.27*p.r+Math.min(.92,along)*(.36+.66*give):.017+Math.min(.78,length)*p.mobility
  p.contactDepth=0
  if(prev)p.axis=new Vector3().subVectors(p.rest,zigzag?chain[0].rest:prev.rest).normalize()
 }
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
 const joined=referenceIds.includes(cutId)||!!ganadiKey(cutId)||isOutfit(cutId)
 if(t.obj.userData.pads)flexibleSections(parts)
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
  if(p.kind==='tail'||joined&&['arm','foot','skirt'].includes(p.kind))p.parent=parts[1]
  // The seam starts on the head. Distal pads of the loose-panel cuts
  // keep their nearest core for the claw's under-hook direction.
  if((joined||p.previous===null)&&(p.kind==='ear'||p.kind==='earTip'))p.parent=parts[0]
 }
 const weight=parts.reduce((s,p)=>s+p.m,0)||1
 const center=new Vector3()
 for(const p of parts)center.addScaledVector(p.rest,p.m/weight)
 if(t.center)center.set(t.center[0],t.center[1],center.z)
 if(distribution)center.fromArray(distribution.center)
 const inertia=distribution?.inertia??parts.reduce((s,p)=>s+p.m*(p.rest.distanceToSquared(center)+.4*p.r*p.r)/weight,0)
 // Keep the central pair and substantial outer panels. Loose trim can fold.
 const panels=parts.filter((p,i)=>i<2||(p.kind==='edge'&&p.r>=.105)||p.kind==='shell'||(p.kind==='tail'||p.kind==='earTip')&&p.r>=.14||p.mobility)
 // Feet support a seated plush. Soft ears and bows bend under a stack.
 // Ear tips and the outer half of long ears flex about the roots.
 const ears=parts.filter(p=>p.kind==='ear'||p.kind==='earTip')
 for(const p of ears){
  if(p.hang!==undefined)continue
  const arm=p.rest.distanceTo(p.parent?.rest||center)
  p.bend=clamp((arm-.38)*1.65,0,1)
  if(p.kind==='earTip')p.bend=Math.max(.68,p.bend)
 }
 // Chain adjacent samples of one ear or tail, keeping the original
 // attachment to the core for the skin and for hooked fingers.
 const links=[]
 const tails=parts.filter(p=>p.kind==='tail')
 for(const chain of [ears,tails]){
  const root=chain===ears?parts[0]:parts[1]
  if(!root)continue
  for(const p of chain){
   const arm=p.rest.distanceTo(root.rest)
   if(chain===tails&&!p.mobility){
    // A pom-pom has no free joint. It can compress at its own seam.
    p.bend=clamp((arm-root.r)*.9,.1,.26)
    p.foldTravel=.38*p.r
    p.contactDepth=0
   }
   let neighbour=null,span=.5
   if(p.mobility){
    neighbour=p.previous
    if(neighbour)span=p.rest.distanceTo(neighbour.rest)
   }else for(const q of chain){
    if(chain===ears&&q.rest.x*p.rest.x<0)continue
    if(q.rest.distanceTo(root.rest)>=arm)continue
    const d=p.rest.distanceTo(q.rest)
    if(d<span){span=d;neighbour=q}
   }
   if(neighbour){
    // Remember the second neighbour for a padded bend limit on tails
    // as well as ears. No per-frame search through the chain.
    const prior=neighbour.previous
    links.push({tip:p,root:neighbour,span,prior,chord:prior?p.rest.distanceTo(prior.rest):0})
   }
   p.drape=new Vector3()
   p.correction=new Vector3()
   // Only the overlap already sewn into the root is intentional.
   // A distal section keeps its padded thickness next to either core.
   p.clearance=parts.slice(0,2).map(q=>Math.min(p.rest.distanceTo(q.rest)*.975,q.r+.82*p.r))
  }
 }
 // Group the sleeve, paw and cuff (or heel and toe) by side. They
 // share travel but the wrist can still turn independently of the root.
 const limbs=[]
 if(cutId!=null)for(const kind of ['arm','foot'])for(const side of [-1,1]){
  const pads=parts.filter(p=>p.kind===kind&&p.rest.x*side>0)
  if(!pads.length)continue
  const body=parts[1]
  pads.sort((a,b)=>a.rest.distanceToSquared(body.rest)-b.rest.distanceToSquared(body.rest))
  for(const p of pads){
   p.parent=body
   p.bend=kind==='arm'?.34:.2
   p.seat=new Vector3()
   p.bound=new Vector3()
   p.span=p.rest.distanceTo(body.rest)
  }
  for(let i=1;i<pads.length;i++)pads[i].seam=pads[i].rest.distanceTo(pads[i-1].rest)
  limbs.push(pads)
 }
 // Parts that can project outside the core, even when too soft or
 // too small to support an entire prize. Scanned edges already use panels.
 const details=parts.filter((p,i)=>i>=2&&p.kind!=='edge'&&p.kind!=='shell')
 let reach=0
 for(const p of parts)reach=Math.max(reach,p.rest.length()+(p.reach??p.r))
 const supports=parts.filter(p=>p.kind==='body'||p.kind==='head'||p.kind==='foot')
 t.fill=stuffing()
 // Adjacent rings are sewn together. More distant rings can meet
 // across a tight curl, but cannot fold back through the padded stem.
 const tailStops=[]
 for(const p of tails){
  for(let q=p.previous?.previous?.previous;q;q=q.previous){
   const min=Math.min(.86*p.rest.distanceTo(q.rest),1.15*(p.r+q.r))
   tailStops.push({p,q,min})
  }
 }
 const flexible=ears.concat(tails)
 const extended=flexible.some(p=>p.hang>.06||p.mobility&&p.rest.length()+p.r>1)
 const solidPanels=flexible.some(p=>p.mobility)?panels.filter(p=>!p.mobility):panels
 t.rig={parts,panels,solidPanels,supports,ears,details,links,limbs,tails,tailStops,flexible,extended,reach,joined,density,center,inertia:Math.max(.08,inertia),q:new Quaternion(),down:new Vector3(),com:new Vector3(),awake:false}
 if(cutId===49){
  const mesh=t.obj.children?.find(o=>o.userData.charm)
  if(mesh)t.rig.pendant={mesh,pads:parts.filter(p=>p.kind==='charm'),pitch:0,bank:0,vp:0,vb:0}
 }
 pose(t)
}
export function pose(t){
 const {q,down,com,center,parts}=t.rig
 q.copy(t.obj.quaternion)
 down.set(0,-1,0).applyQuaternion(q)
 com.copy(center).applyQuaternion(q).multiplyScalar(t.size)
 // Pack the broad-phase data while the pose is hot. Full precision is
 // needed here: two almost equal contacts can load different seams.
 if(!t.rig.contactBounds||t.rig.contactBounds.length!==4*parts.length)t.rig.contactBounds=new Float64Array(4*parts.length)
 const bounds=t.rig.contactBounds
 let index=0
 let weight=0,ceiling=-Infinity,left=Infinity,right=-Infinity,low=Infinity,back=Infinity,front=-Infinity
 for(const p of parts){
  if(p.kind==='charm'&&t.rig.pendant){
   const mesh=t.rig.pendant.mesh
   p.world.copy(p.rest).sub(mesh.position).applyQuaternion(mesh.quaternion).add(mesh.position)
  }else p.world.copy(p.rest).add(p.delta)
  p.world.applyQuaternion(q).multiplyScalar(t.size)
  if(t.fill)p.world.multiply(t.fill)
  // Reuse the pose pass to bound all cloth, including a dangling ear.
  // Most small parts can skip the entire neighbouring pad list.
  const r=(p.reach??p.r)*t.size*1.11
  bounds[index++]=p.world.x;bounds[index++]=p.world.y
  bounds[index++]=p.world.z;bounds[index++]=r
  ceiling=Math.max(ceiling,p.world.y+r);low=Math.min(low,p.world.y-r)
  left=Math.min(left,p.world.x-r);right=Math.max(right,p.world.x+r)
  back=Math.min(back,p.world.z-r);front=Math.max(front,p.world.z+r)
  if(p.axes)p.vertical=contactRadius(t,p,0,1,0)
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
export function contactRadius(t,p,x,y,z){
 if(!p.axes)return p.r*t.size*radiusAlong(t,x,y,z)
 // Transform the world-space contact normal into the axes of the cut,
 // including the current compression and the seams' rest rotation.
 tmp.set(x*t.fill.x,y*t.fill.y,z*t.fill.z)
 tmp.applyQuaternion(inv.copy(t.rig.q).invert()).applyQuaternion(p.local)
 return t.size*tmp.multiply(p.axes).length()
}
// The envelope around a whole toy spans empty space beside the waist.
// Only transmit an impulse through the part of that envelope which is
// actually filled. Sleeves and long ears get their own flexible contacts.
export function coreDepth(a,b,dx,dy,dz){
 let depth=0
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){
  const p=a.rig.parts[i],q=b.rig.parts[j]
  const x=dx+p.world.x-q.world.x,y=dy+p.world.y-q.world.y,z=dz+p.world.z-q.world.z
  const d2=x*x+y*y+z*z
  if(d2>=(1.11*((p.reach??p.r)*a.size+(q.reach??q.r)*b.size))**2)continue
  if(d2<1e-10)return p.r*a.size+q.r*b.size
  const d=Math.sqrt(d2),u=x/d,v=y/d,w=z/d
  depth=Math.max(depth,contactRadius(a,p,u,v,w)+contactRadius(b,q,u,v,w)-d)
 }
 return depth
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
 let total=0,relief=0
 for(const p of top.rig.supports)for(const q of base.rig.supports){
  const x=dx+p.world.x-q.world.x,y=dy+p.world.y-q.world.y,z=dz+p.world.z-q.world.z
  if(y<=0)continue
  const d2=x*x+y*y+z*z
  if(d2>(1.11*((p.reach??p.r)*top.size+(q.reach??q.r)*base.size))**2)continue
  const d=Math.sqrt(d2),nx=x/d,ny=y/d,nz=z/d
  if(ny<.25)continue
  const r=contactRadius(top,p,nx,ny,nz)+contactRadius(base,q,nx,ny,nz)
  if(d>=r)continue
  // The soft support plane can sit below a rotated head or belly.
  // Once both layers of filling bottom out, use the actual patch normal
  // to restore height without kicking the lower toys sideways.
  if(ny>.45&&p.kind!=='foot'&&q.kind!=='foot'){
   const allowance=p.kind==='head'&&q.kind==='head'?.14:.18
   relief=Math.max(relief,(r*(1-allowance)-d)/ny)
  }
  const area=(r-d)*ny*ny*Math.min(p.r*top.size,q.r*base.size)
  patches.push({p,q,nx,ny,nz,area,overlap:r-d})
  total+=area
 }
 if(!total)return
 // Fade in at first touch. A light brush must not take the whole load.
 const size=Math.min(top.size,base.size)
 if(relief>0){
  const required=dy+Math.min(.055*size,relief*.68)
  if(top.second)top.bridgeY=Math.max(top.bridgeY,base.y+required)
  else if(top.bearing===base)top.supportY=Math.max(top.supportY??0,required+.024*size)
 }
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
// Bend loose cloth against the cabinet before solving rigid boundaries.
// The deck still checks every deformed tip. A long ear cannot act like
// a leg, and subtracting it from the footprint cannot hide it below deck.
const foldTarget=new Vector3(),jointAxis=new Vector3(),up=new Vector3()
function projectSection(p,q,min,max,ground){
 const axis=jointAxis.subVectors(p.rest,q.rest).add(p.delta).sub(q.delta)
 const d2=axis.lengthSq()
 if(d2>=min*min&&d2<=max*max)return 0
 const goal=d2<min*min?min:max
 const length=Math.sqrt(d2)
 // At the floor the only way out is along its tangent. This is what
 // makes the ear turn beside the face instead of folding through it.
 if(ground&&length<goal&&axis.dot(up)<0){
  const h=axis.dot(up)
  axis.addScaledVector(up,-h)
  const side=axis.length()
  if(side>.003){
   axis.multiplyScalar(Math.sqrt(Math.max(0,goal*goal-h*h))/side-1)
  }else{
   axis.set(Math.sign(p.rest.x)||1,0,-.35).projectOnPlane(up).setLength(Math.sqrt(Math.max(0,goal*goal-h*h)))
  }
 }else if(length>.00001)axis.multiplyScalar(goal/length-1)
 else axis.subVectors(p.rest,q.rest).setLength(goal)
 if(q.drape){
  // The attached section carries very little of the correction. A
  // caught end can fold around a cheek without peeling off the temple.
  const share=p.mobility?q.mobility/(q.mobility+p.mobility):.5
  q.delta.addScaledVector(axis,-share)
  q.correction.addScaledVector(axis,-share)
  axis.multiplyScalar(1-share)
 }
 p.delta.add(axis)
 p.correction.add(axis)
 return Math.abs(length-goal)
}
// A pressed tail is a padded chain, not a set of independent springs.
// Enforce the outside of the touching surface together with the seam
// lengths. Near the rump the neighbour must take more of the load.
function seatTail(p){
 const v=foldTarget.copy(p.delta)
 if(!p.planeCount){
  const depth=p.contactPlane-p.fold.dot(p.delta)
  if(depth<=0)return 0
  v.addScaledVector(p.fold,Math.min(depth,p.r*.55))
 }
 for(let i=0;i<p.planeCount;i++){
  const plane=p.planes[i],depth=plane.depth-plane.normal.dot(v)
  if(depth>0)v.addScaledVector(plane.normal,Math.min(depth,p.r*.55))
 }
 v.sub(p.parent.delta).clampLength(0,p.foldTravel).add(p.parent.delta).sub(p.delta)
 p.delta.add(v)
 p.correction.add(v)
 return v.length()
}
// Keep every contacting normal for this step. The most loaded pad alone
// cannot guide a moving tail around a cheek and a shoulder at once.
// Reuse the planes on the next step without retaining any toy references.
function rememberTailPlane(t,p,x,y,z,depth){
 p.planes??=[]
 const i=p.planeCount??0
 const plane=p.planes[i]??={normal:new Vector3(),depth:0}
 const n=plane.normal.set(x,y,z).applyQuaternion(inv.copy(t.rig.q).invert())
 plane.depth=n.dot(p.delta)+Math.min(.16,depth/t.size)-Math.min(.007,.05*p.r)
 p.planeCount=i+1
}
function protectSeams(rig,floorDistance){
 const {flexible,links,parts}=rig
 up.set(0,1,0).applyQuaternion(inv)
 // Keep neighbouring cross-sections apart even if a downward force is
 // exactly parallel to the ear. Their orientation may change freely.
 const passes=rig.extended?16:7
 for(let pass=0;pass<passes;pass++){
  let error=0
  if(pass<passes-2)for(const p of rig.tails)if(p.seated)error=Math.max(error,seatTail(p))
  for(const {p,q,min} of rig.tailStops)error=Math.max(error,projectSection(p,q,min,Infinity,p.grounded))
  for(const {tip,root,span,prior,chord} of links){
   if(prior)error=Math.max(error,projectSection(tip,prior,(tip.kind==='tail'?.88:tip.mobility?.79:.74)*chord,Infinity,tip.grounded))
   error=Math.max(error,projectSection(tip,root,(tip.mobility?.91:.87)*span,(tip.mobility?1.055:1.08)*span,tip.grounded))
  }
  for(const p of flexible){
   for(let j=0;j<2;j++)error=Math.max(error,projectSection(p,parts[j],p.clearance[j],Infinity,p.grounded))
   // A pinned ear can slide along the deck but cannot prop up a whole
   // toy. Project against the deck in the same iterations as the seams.
   if(p.grounded&&p.mobility){
    const lift=p.r-floorDistance-up.dot(p.rest)-up.dot(p.delta)
    if(lift>0){
     p.delta.addScaledVector(up,lift)
     p.correction.addScaledVector(up,lift)
     error=Math.max(error,lift)
    }
   }
  }
  if(error<.001)break
 }
}

// Resting on an elbow compresses the sleeve and turns it outwards.
// Leave a finite thickness between the body and the deck. Use the
// unloaded shape for the target so pressure cannot accumulate each pass.
const seatOffset=new Vector3(),seamDirection=new Vector3()
function seatLimbs(t,deck,dt){
 const {limbs,parts,q,density}=t.rig
 if(!limbs.length)return
 const size=t.size,body=parts[1],ground=t.y-deck
 const base=p=>(p.vertical??p.r*size*t.fill.y)-p.world.y
 const core=Math.max(base(parts[0]),base(body))
 let moved=false
 inv.copy(q).invert()
 for(const pads of limbs){
  const arm=pads[0].kind==='arm'
  const give=(arm?.72:.37)/Math.sqrt(density)
  for(const p of pads){
   const seat=p.seat,w=p.world
   const lower=p.r*size*t.fill.y-w.y
   const reach=Math.min(p.r*give*size,Math.max(0,lower-core))
   let lift=0
   if(!t.chute&&lower+reach+.012*size>=ground){
    const load=Math.min(1,(t.burden||0)/t.mass)
    lift=Math.min(reach,Math.max(0,lower-ground+reach),size*((arm?.094:.041)+.026*load))
   }
   if(!lift&&!seat.lengthSq())continue
   // A hand lying straight beneath the shoulder slips toward the
   // front of the belly. Keep the anchor sewn into the same side.
   const x=w.x-body.world.x,z=w.z-body.world.z
   const slip=lift*.49/Math.max(.18*size,Math.hypot(x,z))
   seatOffset.set(x*slip/t.fill.x,lift/t.fill.y,z*slip/t.fill.z)
    .applyQuaternion(inv).multiplyScalar(1/size)
   seat.lerp(seatOffset,1-Math.exp(-dt/(lift?.062:.16)))
   if(seat.lengthSq()<1e-8)seat.set(0,0,0)
   p.delta.add(seat)
   moved=true
  }
  // Limit the free length of each seam. A compressed foot can yield
  // against a stomach but cannot relocate to the other side of it.
  for(const p of pads){
   const axis=seamDirection.subVectors(p.rest,body.rest).add(p.delta).sub(body.delta)
   const length=axis.length()
   const min=Math.min(p.span*.84,body.r+.55*p.r)
   const max=p.span+(arm?.07:.046)
   if(length>1e-5&&(length<min||length>max)){
    axis.multiplyScalar(clamp(length,min,max)/length-1)
    p.delta.add(axis);p.bound.copy(axis)
    moved=true
   }
  }
  // Keep the padded wrist/ankle joined even if its two ends have
  // different floor or grip loads. Preserve motion around the joint.
  for(let i=1;i<pads.length;i++){
   const p=pads[i],root=pads[i-1]
   if(!(p.seam>.015))continue
   const axis=seamDirection.subVectors(p.rest,root.rest).add(p.delta).sub(root.delta)
   const length=axis.length(),goal=clamp(length,p.seam*.76,p.seam*1.16)
   if(length===goal)continue
   if(length>1e-6)axis.multiplyScalar(goal/length-1)
   else axis.subVectors(p.rest,root.rest).setLength(goal)
   p.delta.add(axis);p.bound.add(axis);moved=true
  }
 }
 if(moved){t.rig.awake=true;pose(t)}
}
export function drape(t,deck,dt){
 if(t.rig.limbs?.length)seatLimbs(t,deck,dt)
 const rig=t.rig
 if(!rig.flexible?.length)return
 const size=t.size,fill=t.fill
 let core=0,changed=false
 for(const p of rig.parts)if(!p.drape)core=Math.max(core,(p.vertical??p.r*size*fill.y)-p.world.y)
 const height=t.y-deck
 inv.copy(rig.q).invert()
 up.set(0,1,0).applyQuaternion(inv)
 for(const p of rig.flexible){
  const w=p.world,r=p.r*size
  const x=t.x+w.x,y=t.y+w.y,z=t.z+w.z
  let dx=0,dy=0,dz=0
  if(!t.chute){
   const reach=r*fill.y-w.y
   // Free portions sag under their own weight. Under load the deck
   // redirects travel along its surface, starting at the first contact.
   const sink=reach-core
   if(p.hang&&!t.falling){
    // Resolve gravity across the seam. A vertical ear is already
    // hanging, whereas a horizontal ear can drape over a shoulder.
    // The stuffing holds the sewn angle inside 30 degrees of vertical.
    // Outside that cone the transverse load rises to full at horizontal.
    const across=Math.max(0,1-p.axis.dot(up)**2/.75)
    dy=Math.max(-p.hang*size*across,Math.min(0,reach-height))
   }
   if(sink>0&&reach+.055*size>height){
    dy=sink
    // Turn the distal section sideways around the sewn root, retaining
    // length instead of compressing the ear straight into the face.
    const root=p.parent?.world??rig.com
    const u=w.x-root.x,v=w.z-root.z,length=Math.hypot(u,v)
    const slide=Math.min(.74*dy,Math.sqrt(Math.max(0,length*length+dy*(2*(root.y-w.y)-dy)))-length)
    if(length>.01&&slide>0){dx=u*slide/length;dz=v*slide/length}
   }
   const front=y-r*fill.y<frontTop?frontRail-.011:wallZ
   dx=clamp(dx,-wallX+r*fill.x-x,wallX-r*fill.x-x)
   dz=clamp(dz,-wallZ+r*fill.z-z,front-r*fill.z-z)
   // A caught tip can curl along either face of the prize chute.
   if(y+dy<lipTop+r&&!(t.x<=lipX&&t.z>=lipZ)){
    const awayX=lipX+r+.018-x,awayZ=lipZ-r-.018-z
    if(dx<awayX&&dz>awayZ){
     if(awayX-dx<dz-awayZ)dx=awayX
     else dz=awayZ
    }
   }
  }
  p.grounded=dy>0
  if(p.kind==='tail')p.seated=!!p.contactDepth&&!t.chute
  const d=p.drape
  if(!dx&&!dy&&!dz&&!d.lengthSq()&&!p.contactDepth)continue
  foldTarget.set(dx/fill.x,dy/fill.y,dz/fill.z).multiplyScalar(1/size).applyQuaternion(inv)
  const bend=p.bend||0
  if(p.contactDepth){
   // Project the gravity target onto the neighbour's surface, using
   // last frame's contact in the fabric frame, never a repeated kick.
   const travel=p.contactPlane-p.fold.dot(p.delta)-p.fold.dot(foldTarget)
   if(travel>0&&!t.chute)foldTarget.addScaledVector(p.fold,travel)
   p.contactDepth=0
  }
  // At the deck the root has to turn around the cheek as well. The
  // skin at the actual sewn edge is held by the head in bind().
  const travel=p.foldTravel&&!p.grounded ? p.foldTravel : .13+.57*bend
  foldTarget.clampLength(0,travel)
  const folding=foldTarget.lengthSq()>d.lengthSq()
  d.lerp(foldTarget,1-Math.exp(-dt/(folding?.041:.115)))
  if(d.lengthSq()<1e-8)d.set(0,0,0)
  p.delta.add(d)
  changed=true
 }
 if(changed||rig.awake){
  protectSeams(rig,Math.max(core+.026*size,height-.055*size)/(size*fill.y))
  for(const p of rig.tails)p.planeCount=0
  if(changed||rig.flexible.some(p=>p.correction.lengthSq()>0)){
   rig.awake=true
   pose(t)
  }
 }
}

// The metal loop turns all bread samples as one rigid accessory.
function swingBread(t,c,dt){
 const down=tmp.set(0,-1,0).applyQuaternion(inv.copy(t.obj.quaternion).invert())
 const arm=tmpJoint.set(0,-1,0).applyQuaternion(c.mesh.quaternion)
 const torque=arm.cross(down).multiplyScalar(32/t.size)
 for(const p of c.pads){
  torque.addScaledVector(tmp.subVectors(p.rest,c.mesh.position).applyQuaternion(c.mesh.quaternion).cross(p.load),38)
  p.load.set(0,0,0)
 }
 const damping=Math.exp(-7.36*dt)
 c.vp=clamp((c.vp+(torque.x-18*c.pitch)*dt)*damping,-6,6)
 c.vb=clamp((c.vb+(torque.z-18*c.bank)*dt)*damping,-6,6)
 const u=clamp((c.bank-.07)/.35,0,1)
 c.pitch=clamp(c.pitch+c.vp*dt,-1.19,-.112*u*u*(3-2*u))
 c.bank=clamp(c.bank+c.vb*dt,-.21+.34*c.pitch,.49-.29*c.pitch)
 c.mesh.rotation.set(c.pitch,0,c.bank,'ZXY')
}
export function flex(t,dt,lift){
 const rig=t.rig
 if(rig.pendant)swingBread(t,rig.pendant,dt)
 stepPressure(rig,dt)
 if(!rig.awake&&!lift)return
 const {parts,density}=rig
 for(const pads of rig.limbs??[]){
  for(const p of pads){p.delta.sub(p.seat).sub(p.bound);p.bound.set(0,0,0)}
  for(let i=1;i<pads.length;i++){
   const a=pads[i-1],b=pads[i]
   const pull=tmpJoint.subVectors(b.delta,a.delta).multiplyScalar(195)
    .addScaledVector(b.v,7).addScaledVector(a.v,-7).multiplyScalar(dt/(a.m+b.m))
   a.v.addScaledVector(pull,b.m);b.v.addScaledVector(pull,-a.m)
  }
 }
 // External folds are reapplied against the current cabinet planes
 // after integration. Do not turn their release into a spring kick.
 for(const p of rig.flexible??[]){
  p.delta.sub(p.drape).sub(p.correction)
  // Keep the turn along the floor in the recovery target. Discarding
  // it on lift would snap the tip back before the stuffing expands.
  if((p.grounded&&p.mobility)||p.seated)p.drape.add(p.correction)
  p.correction.set(0,0,0)
 }
 // Equal and opposite spring/damper impulses along each sewn link.
 // A caught tip pulls its neighbour with it without rigidly locking it.
 for(const {tip,root} of rig.links??[]){
  const impulse=tmpJoint.copy(tip.delta).sub(root.delta).multiplyScalar(230)
  impulse.addScaledVector(tip.v,6).addScaledVector(root.v,-6).multiplyScalar(dt/(tip.m+root.m))
  tip.v.addScaledVector(impulse,-root.m)
  root.v.addScaledVector(impulse,tip.m)
 }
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
  p.delta.addScaledVector(p.v,dt)
  // Resolve only the deepest pressure on this patch per step. Move the
  // stuffing in local coordinates, never translate a supported prize.
  if(p.foldDepth){
   const rate=p.drape&&p.foldDepth>.08?77:39
   p.delta.addScaledVector(p.fold,p.foldDepth*(1-Math.exp(-dt*rate)))
   p.foldDepth=0
  }
  p.delta.clampLength(0,Math.min(.107,.55*p.r)+.19*bend)
  p.load.set(0,0,0)
  motion+=p.v.lengthSq()+p.delta.lengthSq()+.00001*p.settle*p.settle
 }
 // Bound relative travel at the neck and seams. The stuffing can still
 // compress, but a pull on the wrist cannot unseat the shoulder.
 if(rig.joined)for(const p of parts)if(p.parent){
  const max=p.kind==='body'?.039:Math.min(.058,p.r*.39)+.17*(p.bend||0)
  const d=p.delta.distanceTo(p.parent.delta)
  if(d>max){
   const retain=max/d
   p.delta.lerp(p.parent.delta,1-retain)
   p.v.lerp(p.parent.v,1-retain)
  }
 }
 for(const {tip,root,span} of rig.links??[]){
  const max=.038+.35*span
  const d=tip.delta.distanceTo(root.delta)
  if(d>max)tip.delta.lerp(root.delta,1-max/d)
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
export function armContact(t,points,scale,deepest=false,aiming=false,loaded=false){
 const {parts,ceiling}=t.rig
 const small=deepest&&t.size<.78*scale
 const top=t.y+ceiling
 let best=null,under=null,brace=null,upper=null,limb=null
 for(let j=1;j<points.length;j++){
  const a=points[j-1],b=points[j]
  const rubber=j===5
  // Keep the full width of the tread and back plate in the small-toy
  // travel stop. The extra width never provides any carrying force.
  const tip=(rubber?(small?.093:.067):(small?.053:.036))*scale
  if(Math.min(a[1],b[1])>top+tip||Math.max(a[1],b[1])<t.y+t.rig.low-tip||
     Math.min(a[0],b[0])>t.x+t.rig.right+tip||Math.max(a[0],b[0])<t.x+t.rig.left-tip||
     Math.min(a[2],b[2])>t.z+t.rig.front+tip||Math.max(a[2],b[2])<t.z+t.rig.back-tip)continue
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
    // The small prizes have little padding between the surface and
    // the jaw. A fixed rubber allowance used to swallow an entire limb.
    hit.excess=aiming?overlap-.01*t.size:small?overlap-Math.min(.069,p.r*.32)*t.size:depth-padding(p)*t.size
    if(!best||hit.excess>best.excess)best=hit
    continue
   }
   // The collision capsule protects the ends of the jaw. Its round caps
   // extend past the 0.252 sleeve and cannot drag fabric across a gap.
   if(rubber&&len){
    const length=Math.sqrt(len)
    const end=Math.max(0,Math.abs((x*dx+y*dy+z*dz)/length-length/2)-.126*scale)
    hit.traction=end<cloth
    if(loaded&&!hit.traction)continue
   }
   // The back of a complete jaw can lift loose fabric as it rises,
   // but it cannot grip. Short standalone probes have no hinge.
   if(j<=2&&(hit.ny<0||points.length===6&&hit.ny>.12)){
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
  const point=new Vector3(),along=new Vector3(),relative=new Vector3()
  const {seams,sections}=original.userData
  let section=0
  const sewn=seams?new Uint8Array(source.count):null
  const radial=seams?new Float32Array(source.count*4):null
  mesh.updateMatrix()
  for(let i=0;i<source.count;i++){
   point.fromBufferAttribute(source,i)
   if(mesh!==t.obj)point.applyMatrix4(mesh.matrix)
   // Use the same continuous centreline for the fabric, lining and
   // embroidery of a long ear. Nearest-surface weights can otherwise
   // pull part of the face or leave a stripe behind as the tip folds.
   const kind=seams?.[i]
   if(kind===3||kind===4){
    // A cuff, paw and its stitching follow the same chain on one side.
    // In particular the shoulder must not inherit a nearby ear's motion.
    const pads=t.rig.limbs.find(row=>row[0].kind===(kind===3?'arm':'foot')&&row[0].rest.x*point.x>0)
    if(pads){
     let best=Infinity,root=t.rig.parts[1]
     for(const tip of pads){
      along.subVectors(tip.rest,root.rest)
      relative.subVectors(point,root.rest)
      const u=clamp(relative.dot(along)/(along.lengthSq()||1),0,1)
      const distance=relative.addScaledVector(along,-u).lengthSq()
      if(distance<best){
       best=distance
       index[2*i]=t.rig.parts.indexOf(root)
       index[2*i+1]=t.rig.parts.indexOf(tip)
       const f=root===t.rig.parts[1]?clamp((u-.48)/.52,0,1):u
       blend[i]=f*f*(3-2*f)
      }
      root=tip
     }
     continue
    }
   }
   if(kind===2&&t.rig.tails.length===1){
    // Keep the hidden part stitched to the rump, including an embroidered curl.
    const tail=t.rig.tails[0],body=t.rig.parts[1]
    const u=clamp((point.distanceTo(body.rest)-tail.rest.distanceTo(body.rest))/tail.r+.75,0,1)
    index[2*i]=1;index[2*i+1]=t.rig.parts.indexOf(tail)
    blend[i]=u*u*(3-2*u)
    continue
   }
   if(kind===1||kind===2){
    // Opposite sides of a stuffed cross-section must rotate together.
    // Weight the centre once, leaving the radial offsets on the cloth.
    const span=sections?.[section]
    if(span&&i>=span.start){
     const j=i-span.start
     if(j+1===span.stride*span.centres.length/3)section++
     if(j%span.stride){
      index[2*i]=index[2*i-2];index[2*i+1]=index[2*i-1]
      blend[i]=blend[i-1];sewn[i]=sewn[i-1];radial[4*i+3]=radial[4*i-1]
      continue
     }
     point.fromArray(span.centres,3*j/span.stride)
    }
    let distance=Infinity
    for(const {root,tip} of t.rig.links){
     if((tip.kind==='tail'?2:1)!==kind||kind===1&&tip.rest.x*point.x<0)continue
     along.subVectors(tip.rest,root.rest)
     relative.subVectors(point,root.rest)
     const u=clamp(relative.dot(along)/(along.lengthSq()||1),0,1)
     const d=relative.addScaledVector(along,-u).lengthSq()
     if(d>=distance)continue
     distance=d
     index[2*i]=t.rig.parts.indexOf(root)
     index[2*i+1]=t.rig.parts.indexOf(tip)
     blend[i]=u
    }
    if(distance<Infinity){
     // Keep the stitched rim attached to the same core even when the
     // first moving section folds sideways under a heavy neighbour.
     const anchor=t.rig.parts[kind-1]
     const u=clamp((point.distanceTo(anchor.rest)/anchor.r-.96)/.44,0,1)
     sewn[i]=kind
     radial[4*i+3]=u*u*(3-2*u)
     continue
    }
   }
   if(t.rig.parts[0].axes&&mesh===t.obj.children[0]&&t.rig.links.length){
    index[2*i]=index[2*i+1]=0
    continue
   }
   if(t.rig.joined){
    // Skin the two sides of a seam in the same rest space. The neck
    // interpolates head and torso. Distal cloth follows its parent at the root.
    const parts=t.rig.parts
    let distal=0,weight=0
    for(let j=2;j<parts.length;j++){
     const part=parts[j]
     if(part.kind==='charm'||seams&&!kind&&part.drape)continue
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
    if(seams&&!kind&&p.drape)continue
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
   if(sewn?.[i])point.toArray(radial,4*i)
   const scale=127/Math.max(point.length(),a.r+(b.r-a.r)*w)
   offset[3*i]=Math.round(point.x*scale)
   offset[3*i+1]=Math.round(point.y*scale)
   offset[3*i+2]=Math.round(point.z*scale)
  }
  // A cut can contain only rigid panels. No changed joint normals then.
  const tip=sections?.find(row=>row.cols)
  weights.set(key,{index,blend,offset,tipStart:tip?3*tip.start:Infinity,sewn:sewn?.some(Boolean)?sewn:null,radial})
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
 // Copy the finished buffers without reconstructing the source primitive.
 mesh.geometry=new BufferGeometry().copy(original)
 const detail=prepareDetail(mesh.geometry,original)
 return {mesh,original,source,inverse,scale,bent:false,detail,...weights.get(key)}
}
export function unbind(t){
 for(const {mesh,original} of t.rig?.skins||[]){
  mesh.geometry.dispose();mesh.geometry=original
 }
 if(t.rig){t.rig.skins=null;t.rig.lastSkin=null;t.rig.lastSurface=null;t.rig.lastStops=null;t.rig.deckPlane=null}
}
// Two compressible pads share one separating surface. These finite patches
// follow the actual deformed pose, so the same calculation also works when
// playing a saved frame. An ear in front of the cheek must not cut a plane
// through the entire head. Limit the contact to the area around both pads.
const patchCentre=new Vector3(),patchNormal=new Vector3()
function addStop(t,p,x,y,z,reach,radius){
 const {rig,fill,size}=t
 inv.copy(rig.q).invert()
 const c=patchCentre.set(p.world.x-reach*x,p.world.y-reach*y,p.world.z-reach*z)
 c.divide(fill).multiplyScalar(1/size).applyQuaternion(inv)
 const n=patchNormal.set(x*fill.x,y*fill.y,z*fill.z).applyQuaternion(inv).normalize()
 const stops=rig.stops
 const width=radius/size
 // Ignore duplicate samples on the same seam.
 for(let i=0;i<stops.length;i+=7){
  if(n.x*stops[i]+n.y*stops[i+1]+n.z*stops[i+2]<.98)continue
  if((c.x-stops[i+3])**2+(c.y-stops[i+4])**2+(c.z-stops[i+5])**2<(.24*width)**2){
   stops[i+6]=Math.max(stops[i+6],width)
   return
  }
 }
 stops.push(n.x,n.y,n.z,c.x,c.y,c.z,width)
}
// Sleep only the cloth contact calculation. Gravity, supports, pressure
// and the claw still run at the same fixed step. Use exact world poses
// (also for replays), so a folded ear can wake a motionless neighbour.
let revision=0
function sampleCloth(t){
 const {rig:r,fill:f}=t
 const c=r.clothCache??={neighbours:[],pose:new Float64Array(11+r.parts.length*3)}
 const v=c.pose
 let changed=!c.revision
 let i=0
 function check(n){
  if(n!==v[i]){v[i]=n;changed=true}
  i++
 }
 check(t.x);check(t.y);check(t.z);check(t.size)
 check(r.q.x);check(r.q.y);check(r.q.z);check(r.q.w)
 check(f.x);check(f.y);check(f.z)
 for(const p of r.parts){check(p.world.x);check(p.world.y);check(p.world.z)}
 if(changed)c.revision=++revision
 c.dirty=changed;c.count=0
}
function neighbour(c,other){
 const i=c.count++
 if(c.neighbours[i]!==other.revision){
  c.neighbours[i]=other.revision
  c.dirty=true
 }
}
// Reuse only numeric offsets, never retain toys from a previous board.
const clothPairs=[]
export function clothStops(toys){
 let count=0
 for(const t of toys)sampleCloth(t)
 // Record both ends in solver order. Replacing, moving or losing a
 // support invalidates even a stationary toy's previous contact plane.
 for(let i=0;i<toys.length;i++)for(let j=0;j<i;j++){
  const a=toys[i],b=toys[j],ar=a.rig,br=b.rig
  const dx=a.x-b.x,dy=a.y-b.y,dz=a.z-b.z
  const hem=(ar.tails.length||br.tails.length) ? .068*Math.min(a.size,b.size) : 0
  if(dx+ar.right+hem<br.left||dx+ar.left-hem>br.right||dy+ar.ceiling+hem<br.low||
    dy+ar.low-hem>br.ceiling||dz+ar.front+hem<br.back||dz+ar.back-hem>br.front)continue
  clothPairs[count++]=i;clothPairs[count++]=j
  neighbour(ar.clothCache,br.clothCache)
  neighbour(br.clothCache,ar.clothCache)
 }
 for(const t of toys){
  const c=t.rig.clothCache
  if(c.neighbours.length!==c.count)c.dirty=true
  c.neighbours.length=c.count
  if(c.dirty)(t.rig.stops??=[]).length=0
 }
 for(let pair=0;pair<count;pair+=2){
  const a=toys[clothPairs[pair]],b=toys[clothPairs[pair+1]],ar=a.rig,br=b.rig
  const ac=ar.clothCache,bc=br.clothCache
  if(!ac.dirty&&!bc.dirty)continue
  const dx=a.x-b.x,dy=a.y-b.y,dz=a.z-b.z
  const allowance=.068*Math.min(a.size,b.size)
  for(const p of ar.parts){
   const px=dx+p.world.x,py=dy+p.world.y,pz=dz+p.world.z
   const bound=1.11*(p.reach??p.r)*a.size
   // The broad phase must include the same seam allowance as the
   // contact test, even when both pads are small (e.g. a paw and tail).
   const movingTail=p.kind==='tail'&&p.mobility
   const hem=(movingTail||br.tails.length)?allowance:0
   const reach=bound+hem
   if(px+reach<br.left||px-reach>br.right||py+reach<br.low||py-reach>br.ceiling||
     pz+reach<br.back||pz-reach>br.front)continue
   for(const q of br.parts){
    const x=px-q.world.x,y=py-q.world.y,z=pz-q.world.z
    const d2=x*x+y*y+z*z
    const tail=movingTail||(q.kind==='tail'&&q.mobility)
    if(d2>=(bound+1.11*(q.reach??q.r)*b.size+(tail?allowance:0))**2)continue
    const d=Math.sqrt(d2),span=d||Math.hypot(dx,dy,dz)||1
    const u=(d?x:dx||(!dy&&!dz?1:0))/span,v=(d?y:dy)/span,w=(d?z:dz)/span
    const ra=contactRadius(a,p,u,v,w),rb=contactRadius(b,q,u,v,w)
    const overlap=ra+rb-d
    // Tail seams, flame tips and embroidery can extend between the
    // contact rings. Clip the actual cloth against the shared tangent
    // even within the narrow gap between padded collision samples.
    // Allow for the curved fabric beyond the ellipsoid on a cheek.
    const face=p.kind==='head'||q.kind==='head'
    const skin=face ? .05*Math.min(a.size,b.size) : 0
    if(overlap<=(tail?-Math.min(allowance,.55*Math.min(ra,rb)):-skin))continue
    // The smaller and more tightly filled side retains more thickness.
    const ca=ra/(p.k*ar.density),cb=rb/(q.k*br.density)
    const at=clamp(ra-overlap*ca/(ca+cb),0,d)
    // A large curved panel can span a narrow tip with a single face.
    // Include its adjacent vertices without flattening the whole panel.
    const narrow=Math.min(ra,rb)
    const width=tail?clamp(.29*Math.max(ra,rb),1.55*narrow,2.35*narrow):
     Math.min((face?1.8:1.28)*narrow,Math.sqrt(2*(overlap+skin)*ra*rb/(ra+rb))+.038*Math.min(a.size,b.size))
    if(ac.dirty)addStop(a,p,u,v,w,at,width)
    if(bc.dirty)addStop(b,q,-u,-v,-w,d-at,width)
   }
  }
 }
}
// Reuse the floor projection for a local, two-sided fabric contact.
// The inner disk keeps the two surfaces on opposite sides of the patch.
// Fade smoothly into the free cloth around the edge.
// Multiple pressure planes touch the same deformed cloth. Bound runs
// of vertices once, then expand affected bounds after each projection.
let patchBoxes
function sealSkin(t,skin,stops){
 const attr=skin.mesh.geometry.attributes.position
 skin.tipPressure=false
 const boxes=stops.length>=28&&attr.count>=128?(patchBoxes=surfaceBounds(attr.array,patchBoxes)):null
 for(let i=0;i<stops.length;i+=7){
  const n=patchNormal.fromArray(stops,i)
  const c=patchCentre.fromArray(stops,i+3)
  const h=-n.dot(c)
  c.applyMatrix4(skin.inverse)
  flattenPatch(t,skin,n,h,c,stops[i+6],boxes)
 }
}
// A thin seam, ear lining or tuft can protrude past the sampled pads.
// Flatten only cloth at the deck, in each mesh's own local coordinates.
// The quadratic transition keeps both position and slope continuous.
function flattenPatch(t,skin,n,h,centre=null,radius=0,boxes=null){
 const attr=skin.mesh.geometry.attributes.position
 const m=skin.mesh===t.obj?null:skin.mesh.matrix.elements,e=skin.inverse.elements
 const scale=skin.scale,span=radius*1.55,vertices=attr.array
 const {x,y,z}=n
 const a=m?x*m[0]+y*m[1]+z*m[2]:x,b=m?x*m[4]+y*m[5]+z*m[6]:y
 const c=m?x*m[8]+y*m[9]+z*m[10]:z,k=m?h+x*m[12]+y*m[13]+z*m[14]:h
 const u=e[0]*x+e[4]*y+e[8]*z,v=e[1]*x+e[5]*y+e[9]*z,w=e[2]*x+e[6]*y+e[10]*z
 // The disk extends at most 1.55 radii tangent to the plane and
 // 1.4 along its normal. A 2.09-radius box contains their full sweep.
 const extent=2.09*radius,ex=extent/scale.x,ey=extent/scale.y,ez=extent/scale.z
 const step=boxes?3*blockSize:vertices.length
 for(let first=0,j=0;first<vertices.length;first+=step,j+=6){
  if(boxes&&(centre.x+ex<boxes[j]||centre.y+ey<boxes[j+1]||centre.z+ez<boxes[j+2]||
    centre.x-ex>boxes[j+3]||centre.y-ey>boxes[j+4]||centre.z-ez>boxes[j+5]))continue
  const end=Math.min(first+step,vertices.length)
  let shift=0
  for(let i=first;i<end;i+=3){
   const px=vertices[i],py=vertices[i+1],pz=vertices[i+2]
   const gap=a*px+b*py+c*pz+k
   if(gap>=.025)continue
   let move=gap<-.025?-gap:(.025-gap)**2/.1
   if(centre){
    // The contact disk is tangent to the seam. Euclidean falloff alone
    // misses a deeply embedded tip directly under its centre. Extend
    // inward along the normal, keeping the far side of the toy intact.
    if(gap< -2.1*radius)continue
    const d2=((px-centre.x)*scale.x)**2+((py-centre.y)*scale.y)**2+((pz-centre.z)*scale.z)**2
     -Math.min(1.96*radius*radius,gap*gap)
    if(d2>=span*span)continue
    if(d2>radius*radius){
     const f=(span*span-d2)/(span*span-radius*radius)
     move*=f*f*(3-2*f)
    }
   }
   if(centre&&move>.003&&!skin.tipPressure&&i>=skin.tipStart)skin.tipPressure=true
   vertices[i]=px+u*move;vertices[i+1]=py+v*move;vertices[i+2]=pz+w*move
   shift=Math.max(shift,move)
  }
  if(boxes&&shift){
   boxes[j]+=Math.min(0,u*shift);boxes[j+3]+=Math.max(0,u*shift)
   boxes[j+1]+=Math.min(0,v*shift);boxes[j+4]+=Math.max(0,v*shift)
   boxes[j+2]+=Math.min(0,w*shift);boxes[j+5]+=Math.max(0,w*shift)
  }
 }
}
// Rotate the padded cross-section as the stitched centreline bends.
// Both faces share a rotation, so a bent ear keeps its thickness even
// when the tip lies nearly perpendicular to its original direction.
const sectionRotation=new Quaternion(),radialOffset=new Vector3()
function sectionFrames(rig){
 for(const p of rig.flexible){
  p.frame??=new Quaternion()
  p.frame.set(0,0,0,0)
 }
 for(const {tip,root} of rig.links){
  const rest=jointAxis.subVectors(tip.rest,root.rest)
  const current=foldTarget.copy(rest).add(tip.delta).sub(root.delta)
  const q=sectionRotation.setFromUnitVectors(rest.normalize(),current.normalize())
  for(const p of [root,tip]){
   const f=p.frame
   const sign=f.dot(q)<0?-1:1
   f.set(f.x+q.x*sign,f.y+q.y*sign,f.z+q.z*sign,f.w+q.w*sign)
  }
 }
 for(const p of rig.flexible)p.frame.normalize()
}
// A small, round ornament has duplicate vertices at the two poles
// and along its UV seam. Diffuse a dent over neighbouring stitches,
// keeping every copy of each pole in the same place.
let tipScratch=new Float32Array(0)
function settleTip(points,first,count,cols){
 if(count<=cols||cols<3||count%cols)return
 const length=count*3,step=cols*3,offset=3*first
 if(tipScratch.length<length)tipScratch=new Float32Array(length)
 for(let pass=0;pass<2;pass++){
  for(let i=0;i<length;i++){
   const u=i%step,j=offset+i
   const left=u<3?j+step-6:j-3,right=u>=step-3?j-step+6:j+3
   tipScratch[i]=.5*points[j]+.25*(points[left]+points[right])
  }
  for(let i=0;i<length;i++){
   const a=i<step?i:i-step,b=i>=length-step?i:i+step
   points[offset+i]=.64*tipScratch[i]+.18*(tipScratch[a]+tipScratch[b])
  }
  for(let pole=offset;pole<offset+length;pole+=length-step)for(let axis=0;axis<3;axis++){
   let sum=0
   for(let j=axis;j<step-3;j+=3)sum+=points[pole+j]
   for(let j=axis;j<step;j+=3)points[pole+j]=sum/(cols-1)
  }
 }
}
// Opposing neighbours can press successive rows of a tail in opposite
// directions. Share the displacement along each line of stitches, not
// around the circumference. Leave the two sewn ends and rest radii intact.
function spreadPressure(skin){
 const rows=skin.original.userData.sections
 if(!rows)return
 const rest=skin.source.array,points=skin.mesh.geometry.attributes.position.array
 for(const {start,stride,centres,cols} of rows){
  if(cols&&skin.tipPressure)settleTip(points,start,stride,cols)
  if(centres.length<9)continue
  const step=3*stride,end=3*start+stride*(centres.length-3)
  for(let a=3*start;a<3*start+step;a++){
   let prev=points[a]-rest[a]
   for(let i=a+step;i<end;i+=step){
    const current=points[i]-rest[i],next=points[i+step]-rest[i+step]
    points[i]+=.25*(prev+next-2*current)
    prev=current
   }
  }
 }
}
const lensRotation=new Matrix4(),lensBasis=new Matrix4(),lensStretch=new Matrix4()
function fitLenses(t,skin,lenses){
 const {position,normal}=skin.mesh.geometry.attributes
 const source=skin.source.array,target=position.array,scale=skin.scale
 const f=t.fill,r=lensRotation.makeRotationFromQuaternion(t.obj.quaternion)
 const m=lensBasis.copy(r).transpose().multiply(lensStretch.makeScale(1/f.x,1/f.y,1/f.z)).multiply(r).elements
 for(const [start,count] of lenses){
  const center=3*(start+(count>>1)),end=3*(start+count)
  const cx=target[center],cy=target[center+1],cz=target[center+2]
  for(let i=start*3;i<end;i+=3){
   const x=(source[i]-source[center])*scale.x,y=(source[i+1]-source[center+1])*scale.y,z=(source[i+2]-source[center+2])*scale.z
   target[i]=cx+(m[0]*x+m[4]*y+m[8]*z)/scale.x
   target[i+1]=cy+(m[1]*x+m[5]*y+m[9]*z)/scale.y
   target[i+2]=cz+(m[2]*x+m[6]*y+m[10]*z)/scale.z
  }
  normal.array.set(skin.original.attributes.normal.array.subarray(start*3,end),start*3)
 }
}
export function deform(t,packed=false,tolerance=0){
 const rig=t.rig
 const height=(t.y-deckY)/(t.size*t.fill.y)
 const deck=height>=0&&height<1.43&&!t.chute&&!(t.x<lipX&&t.z>lipZ)
 const stops=rig.stops?.length?rig.stops:null
 if(!rig.awake&&!rig.surface&&!deck&&!stops){if(rig.skins)unbind(t);return}
 // Resting stacks stay under pressure. Skip vertex uploads until the
 // accumulated seam displacement is visible, including during replay.
 const last=rig.lastSkin
 const normal=tmp.set(0,1,0).applyQuaternion(inv.copy(t.obj.quaternion).invert())
 // Compare with the last submitted mesh. Tiny differences accumulate,
 // and a changing contact, pressure mark or deck plane always wins.
 const eps=Math.max(tolerance,packed&&!rig.surface&&!stops ? .0015 : .0005)
 const contact=Math.max(.00045,tolerance*.5)
 const samePlane=deck?rig.deckPlane&&Math.abs(rig.deckHeight-height)<eps*.5&&rig.deckPlane.distanceToSquared(normal)<eps*eps*.25:!rig.deckPlane
 if(last&&samePlane&&samePressure(rig.lastStops,stops,contact)&&samePressure(rig.lastSurface,rig.surface,contact)&&rig.parts.every((p,i)=>p.delta.distanceToSquared(last[i])<eps*eps))return
 if(deck){
  rig.deckPlane??=new Vector3()
  rig.deckPlane.copy(normal);rig.deckHeight=height
 }else rig.deckPlane=null
 if(last)rig.parts.forEach((p,i)=>last[i].copy(p.delta))
 else rig.lastSkin=rig.parts.map(p=>p.delta.clone())
 if(!stops)rig.lastStops=null
 else if(rig.lastStops?.length===stops.length)rig.lastStops.set(stops)
 else rig.lastStops=Float32Array.from(stops)
 if(!rig.surface)rig.lastSurface=null
 else if(rig.lastSurface?.length===rig.surface.length)rig.lastSurface.set(rig.surface)
 else rig.lastSurface=rig.surface.slice()
 rig.skins??=(t.obj.isMesh?[t.obj]:t.obj.children.filter(m=>!m.userData.charm)).map(mesh=>bind(mesh,t))
 if(rig.links.length)sectionFrames(rig)
 for(const skin of rig.skins){
  const {mesh,source,index,blend,offset,sewn,radial,inverse}=skin
  const attr=mesh.geometry.attributes.position
  const normal=mesh.geometry.attributes.normal
  beginPatch(skin,rig.surface)
  if(sewn&&normal&&skin.bent){
   normal.array.set(skin.original.attributes.normal.array)
   skin.bent=false
  }
  const e=inverse.elements
  for(let i=0;i<attr.count;i++){
   const a=rig.parts[index[2*i]].delta,b=rig.parts[index[2*i+1]].delta,w=blend[i]
   let dx=a.x+(b.x-a.x)*w,dy=a.y+(b.y-a.y)*w,dz=a.z+(b.z-a.z)*w
   if(sewn?.[i]){
    const from=rig.parts[index[2*i]].frame,to=rig.parts[index[2*i+1]].frame
    const weight=from.dot(to)<0?-w:w
    const q=sectionRotation.set(from.x*(1-w)+to.x*weight,from.y*(1-w)+to.y*weight,
     from.z*(1-w)+to.z*weight,from.w*(1-w)+to.w*weight).normalize()
    const v=radialOffset.fromArray(radial,4*i).applyQuaternion(q)
    const anchor=rig.parts[sewn[i]-1].delta,g=radial[4*i+3]
    dx=anchor.x+(dx+v.x-radial[4*i]-anchor.x)*g
    dy=anchor.y+(dy+v.y-radial[4*i+1]-anchor.y)*g
    dz=anchor.z+(dz+v.z-radial[4*i+2]-anchor.z)*g
    if(normal){
     const n=jointAxis.fromBufferAttribute(skin.original.attributes.normal,i)
     n.lerp(radialOffset.copy(n).applyQuaternion(q),g).normalize()
     normal.setXYZ(i,n.x,n.y,n.z)
    }
   }
   // The contact side indents while the opposite face yields less.
   // Cap the difference to preserve embroidery and stitched joints.
   const dot=offset[3*i]*dx+offset[3*i+1]*dy+offset[3*i+2]*dz
   const yieldScale=sewn?.[i]?1:1-clamp(dot*(10/127),-.34,.54)
   attr.setXYZ(i,source.getX(i)+(e[0]*dx+e[4]*dy+e[8]*dz)*yieldScale,
    source.getY(i)+(e[1]*dx+e[5]*dy+e[9]*dz)*yieldScale,
    source.getZ(i)+(e[2]*dx+e[6]*dy+e[10]*dz)*yieldScale)
  }
  if(rig.surface||skin.bent||skin.shaded)shapeSurface(skin,rig.surface)
  if(stops){
   sealSkin(t,skin,stops)
   spreadPressure(skin)
  }
  if(deck)flattenPatch(t,skin,rig.deckPlane,height)
  endPatch(skin)
  if(skin.original.userData.lenses)fitLenses(t,skin,skin.original.userData.lenses)
 }
}

// Standalone obstacles have panels but no articulated pose.
function panelBounds(panels,size){
 const data=new Float64Array(panels.length*4)
 let index=0
 for(const p of panels){
  data[index++]=p.world.x;data[index++]=p.world.y;data[index++]=p.world.z
  data[index++]=(p.reach??p.r)*size*1.11
 }
 return data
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
 if(!t.rig.extended&&!other.rig.extended&&x*x+y*y+z*z>sum*sum)return
 const neighbours=other.rig.parts??other.rig.panels
 const bounds=other.rig
 const packed=bounds.contactBounds??panelBounds(neighbours,other.size)
 const broad=((bounds.reach??1)*1.11+.18)*other.size
 for(const p of parts){
  const ax=x+p.world.x,ay=y+p.world.y,az=z+p.world.z,r=p.r*t.size
  if(ax*ax+ay*ay+az*az>(broad+r)**2)continue
  const margin=r*1.11
  if(ax+margin<bounds.left||ax-margin>bounds.right||
     ay+margin<bounds.low||ay-margin>bounds.ceiling||
     az+margin<bounds.back||az-margin>bounds.front)continue
  const chain=p.kind==='tail'&&p.mobility
  let best=.008*t.size,nx=0,ny=0,nz=0,pad
  for(let i=0;i<neighbours.length;i++){
   const j=i*4
   const dx=ax-packed[j],dy=ay-packed[j+1],dz=az-packed[j+2]
   const d2=dx*dx+dy*dy+dz*dz
   const limit=margin+packed[j+3]
   const epsilon=chain ? .008*t.size : best
   if(limit<=epsilon||d2>=(limit-epsilon)**2)continue
   const q=neighbours[i]
   const d=Math.sqrt(d2)
   // At coincident centres use the line between toys, never a random kick.
   const mag=d?0:Math.sqrt(x*x+y*y+z*z)
   const u=d?dx/d:mag?x/mag:1,v=d?dy/d:mag?y/mag:0,w=d?dz/d:mag?z/mag:0
   const reach=r*radiusAlong(t,u,v,w)+(other.fill?contactRadius(other,q,u,v,w):q.r*other.size)
   if(chain&&reach-d>epsilon)rememberTailPlane(t,p,u,v,w,reach-d)
   if(reach-d<=best)continue
   best=reach-d;nx=u;ny=v;nz=w;pad=q
  }
  if(!pad)continue
  // Leave room for the nap and the bending seam. Only residual
  // interpenetration can shift a free pair. Ignore nearly vertical
  // normals so a foot on a head cannot scatter the supporting toys.
  const tail=p.kind==='tail'&&p.foldTravel>0
  if(space&&(!space.stacked||tail)&&Math.abs(ny)<(tail?.97:.78)){
   const yieldDepth=Math.min(r,pad.r*other.size)*(tail?.18:.29+.08*(p.bend||0))
   const trapped=p.correction?.lengthSq()>.0001
   // A free ear bends before it shoves a neighbour. A trapped fold
   // still transmits force once the available travel has run out.
   const slack=tail?Math.max(0,p.foldTravel-p.delta.length())*t.size*(p.seated?.2:1):
    p.mobility?Math.max(0,.32*p.mobility-p.delta.length())*t.size:0
   const residual=best-slack-yieldDepth*(trapped?.5:1)
   if(residual>space.depth){
    space.depth=residual
    space.strain=Math.min(1,p.delta.length()/p.r)
    space.x=side*nx;space.y=side*ny;space.z=side*nz
   }
  }
  const speed=Math.max(0,(other.vx-t.vx)*nx+(other.vy-t.vy)*ny+(other.vz-t.vz)*nz)||0
  const force=Math.min(2.45,best/t.size*(12+5*(p.bend||0))+.12*speed)
  // Fold at the seam without swelling the back of the toy. A foot on
  // someone's face should dent that spot, not push the whole stack away.
  loadPatch(t,p,nx,ny,nz,force)
  // Once the seam folds back, the filling behind it takes the load.
  // Do not count multiple samples on a long ear as multiple weights.
  const strain=Math.min(.078,Math.max(0,best-.13*r)/(t.size+other.size))
  compress(t,nx,ny,nz,strain)
  compress(other,nx,ny,nz,strain)
  if((!space||space.stacked)&&Math.abs(ny)>.38){
   const top=ny>0?t:other,base=ny>0?other:t
   if(top.bearing===base||top.second===base||top.third===base){
    // A trapped paw remains padded even if another shoulder also
    // carries the upper toy. Never count the same layer twice.
    const thickness=tail?Math.min(1.4*r,.21*top.size,(top.loft||0)*.84+(best-.16*r)*Math.abs(ny)):
     Math.min(.16*top.size,(best-.2*r)*Math.abs(ny))
    top.trapped=Math.max(top.trapped||0,thickness)
   }
  }
  const fold=tail?best/t.size:Math.min(p.drape?.22:.128,best/t.size-.085*p.r)
  const joint=p.mobility||tail
  if(fold>(joint?p.contactDepth:p.foldDepth||0)){
   if(joint){
    p.contactDepth=fold
    // Keep contact through the compression zone. Dropping it as soon
    // as the nap yields causes alternating release and re-contact.
    const lift=tail?Math.min(.15,.6*fold)-Math.min(.012,.09*p.r):fold
    p.contactPlane=p.delta.dot(tmp)+lift
   }else p.foldDepth=fold
   p.fold??=new Vector3()
   p.fold.copy(tmp)
  }
  indent(t.rig,p,tmp,force,best*.65/t.size)
  if(other.rig.parts&&!other.rig.details?.includes(pad)){
   tmp.set(-nx,-ny,-nz).applyQuaternion(inv.copy(other.rig.q).invert())
   indent(other.rig,pad,tmp,force,best*.35/other.size)
  }
 }
}
const clearance={depth:0,x:0,y:0,z:0,strain:0,stacked:false}
export function brushNeighbours(a,b,held=false){
 if(a.chute||b.chute)return
 const ar=a.rig,br=b.rig
 if(a.x+ar.right<b.x+br.left||b.x+br.right<a.x+ar.left||
    a.z+ar.front<b.z+br.back||b.z+br.front<a.z+ar.back||
    a.y+ar.ceiling<b.y+br.low||b.y+br.ceiling<a.y+ar.low)return
 const stacked=a.bearing===b||a.second===b||a.third===b||b.bearing===a||b.second===a||b.third===a
 const space=held?null:clearance
 clearance.stacked=stacked
 if(space)space.depth=0
 brushDetails(a,b,a.rig.details,space)
 brushDetails(b,a,b.rig.details,space,-1)
 if(!space||!space.depth)return
 // One small mass-weighted correction per pair, independent of the
 // number of samples along a tail. Do not inject velocity or move the deck.
 // Only the upper doll can slide around a pinned tail. Never drag
 // the lower support sideways or add height without a real bearing.
 const share=stacked?(a.bearing===b||a.second===b||a.third===b?1:0):b.mass/(a.mass+b.mass)
 const size=Math.min(a.size,b.size)
 const cap=(stacked?.009:.006)+.011*space.strain
 const gap=Math.min(cap*size,space.depth*.32*Math.min(1,space.depth/(.042*size)))
 // A sleeve directly above a neighbour needs vertical room too. Keep
 // the lower support fixed when it has already settled on the deck.
 const top=space.y>0?a:b,base=space.y>0?b:a
 const lift=!stacked&&top.falling?Math.abs(space.y)*gap:0
 const down=Math.min(Math.max(0,base.y-(base.rest??base.y)),lift*top.mass/(a.mass+b.mass))
 top.y+=lift-down;base.y-=down
 a.x+=space.x*gap*share;b.x-=space.x*gap*(1-share)
 a.z+=space.z*gap*share;b.z-=space.z*gap*(1-share)
}

function clothPatch(a,b,x,y,z,span){
 let best=.018*span,padA,padB,nx,ny,nz
 for(const p of a.rig.parts){
  if(p.r<.13||p.mobility)continue
  for(const q of b.rig.parts){
   if(q.r<.13||q.mobility)continue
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
 // Mobile panels have already folded in brushNeighbours. The claw
 // still sees all panels, including every segment of a long ear.
 const A=a.rig.solidPanels??a.rig.panels,B=b.rig.solidPanels??b.rig.panels
 for(let i=0;i<A.length;i++)for(let j=0;j<B.length;j++){
  const p=A[i],q=B[j]
  if(p.mobility||q.mobility)continue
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
  if(d2>=(1.11*((p.reach??p.r)*a.size+(q.reach??q.r)*b.size))**2)continue
  const d=Math.sqrt(d2),l=d||1
  const surface=contactRadius(a,p,x/l,y/l,z/l)+contactRadius(b,q,x/l,y/l,z/l)
  if(d>=surface)continue
  // Stationary neighbours still squeeze each other. Let the softer
  // panel take more of the overlap without adding a velocity impulse.
  const ca=p.k*a.rig.density,cb=q.k*b.rig.density
  const sink=surface-d
  // Compression is shared by the whole cushion even at low pressure.
  // At the travel limit the inner filling resists further approach.
  if(d>0){
   const pressure=Math.min(.12,.67*sink/surface)
   compress(a,x/l,y/l,z/l,pressure*cb/(ca+cb))
   compress(b,x/l,y/l,z/l,pressure*ca/(ca+cb))
   const force=Math.min(1.6,12*sink/r)
   tmp.set(x/l,y/l,z/l).applyQuaternion(inv.copy(a.rig.q).invert())
   indent(a.rig,p,tmp,force,sink*cb/((ca+cb)*a.size))
   tmp.set(-x/l,-y/l,-z/l).applyQuaternion(inv.copy(b.rig.q).invert())
   indent(b.rig,q,tmp,force,sink*ca/((ca+cb)*b.size))
  }
  // The belly yields more than the tightly sewn face. A deep contact
  // progressively engages the denser core beneath both surface patches.
  const faces=p.kind==='head'&&q.kind==='head'
  const limit=surface*(1-(faces?Math.min(.087,.132/(ca+cb)):Math.min(.117,.178/(ca+cb))))
  if(d>=limit)continue
  const strain=(limit-d)/r
  compress(a,x/l,y/l,z/l,strain)
  compress(b,x/l,y/l,z/l,strain)
  // Light pressure goes into the two local dents. Only compressed
  // stuffing near its travel limit begins to move the entire toy.
  const share=b.mass/(a.mass+b.mass)
  const gap=(limit-d)*(faces?.16+.49*Math.min(1,strain/.072):.09+.56*Math.min(1,strain/.095))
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
 const shift=Math.min(.018*range,.35*deepest*Math.min(1,deepest/(.04*range)))/length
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
