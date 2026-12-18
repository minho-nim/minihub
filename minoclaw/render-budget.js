// Keep one pending interval even when a mesh is outside the frustum.
// Three clears the interval after upload, not after every simulation step.
export function queueRange(attr,start,end){
 if(end<=start)return
 const pending=attr.updateRanges[0]
 if(pending){
  end=Math.max(end,pending.start+pending.count)
  start=Math.min(start,pending.start)
  attr.clearUpdateRanges()
 }
 attr.addUpdateRange(start,end-start)
 attr.needsUpdate=true
}

// Reuse the scratch space across all skins. Compare the finished cloth,
// after pressure, stitching, contact planes and the floor have all run.
function patch(){
 let before=new Float32Array(0),active=false
 return {
  begin(attr){
   active=!!attr
   if(!active)return
   const a=attr.array
   if(before.length<a.length)before=new Float32Array(a.length)
   before.set(a)
  },
  end(attr){
   if(!active)return
   const a=attr.array
   let start=0,end=a.length
   while(start<end&&a[start]===before[start])start++
   if(start===end)return
   while(a[end-1]===before[end-1])end--
   queueRange(attr,start,end)
  }
 }
}
const positions=patch(),normals=patch(),colors=patch()
export function beginPatch(skin,pressure){
 const {position,normal,color}=skin.mesh.geometry.attributes
 positions.begin(position)
 normals.begin((skin.sewn||skin.bent||pressure)&&normal)
 colors.begin((skin.shaded||pressure)&&color)
}
export function endPatch(skin){
 const {position,normal,color}=skin.mesh.geometry.attributes
 positions.end(position)
 normals.end(normal)
 colors.end(color)
}

// Only complete, densely sampled fabric grids are eligible. Keep the
// polar caps, the UV seam and every stitch outside the tagged panel.
export function panelGrid(geo,start=0){
 const p=geo.parameters
 if(geo.type!=='SphereGeometry'||!p||p.widthSegments<18||p.heightSegments<12||
    p.thetaStart!==0||p.thetaLength!==Math.PI||p.phiLength!==Math.PI*2)return null
 return [start,p.widthSegments,p.heightSegments]
}
const cuts=new WeakMap()
export function prepareDetail(geometry,original){
 if(!original.userData.grids?.length||!geometry.index)return null
 if(!cuts.has(original)){
  const map=Array.from({length:original.attributes.position.count},(_,i)=>i)
  for(const [start,w,h] of original.userData.grids){
   const sx=w>=36?2:4,sy=h>=24?2:4
   for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
    const x=i%sx===1&&i<w?i-1:i
    const y=j%sy===1&&j>1&&j<h-1?j-1:j
    map[start+j*(w+1)+i]=start+y*(w+1)+x
   }
  }
  const full=geometry.index.array,indices=[]
  for(let k=0;k<full.length;k+=3){
   const a=map[full[k]],b=map[full[k+1]],c=map[full[k+2]]
   if(a!==b&&b!==c&&a!==c)indices.push(a,b,c)
  }
  const array=new full.constructor(full.length+indices.length)
  array.set(full);array.set(indices,full.length)
  cuts.set(original,{array,full:full.length,small:indices.length})
 }
 // A private bound mesh owns its draw range. Changing the camera never
 // changes the collision mesh, recompiles a shader or swaps GPU buffers.
 const cut=cuts.get(original)
 geometry.index.array=cut.array
 geometry.index.count=cut.array.length
 geometry.setDrawRange(0,cut.full)
 return cut
}
export function setDetail(t,px,protectedView){
 const compact=!protectedView&&px<(t.compact?94:80)
 t.compact=compact
 for(const skin of t.rig.skins||[]){
  const d=skin.detail
  if(d)skin.mesh.geometry.setDrawRange(compact?d.full:0,compact?d.small:d.full)
 }
}

// Downshift only on sustained overload. A single delayed tap, tab
// resume or shader compilation must not change the playing resolution.
export function frameBudget(){
 let slow=0,heavy=0,fast=0,cooldown=0
 return (quality,dt,ring)=>{
  if(dt<=0||dt>.4){slow=heavy=fast=cooldown=0;return quality}
  // Keep counting a genuine recovery during the resize cooldown.
  fast=dt<.021?fast+1:0
  if(cooldown>0){cooldown-=dt;return quality}
  slow=dt>.026?slow+1:Math.max(0,slow-1)
  heavy=dt>.08?heavy+1:Math.max(0,heavy-1)
  const floor=ring?(heavy>=3?.64:.76):heavy>=3?.5:.64
  let next=quality
  if((slow>=6||heavy>=3)&&quality>floor)next=heavy>=3?floor:Math.max(floor,quality-.18)
  else if(fast>=150&&quality<1)next=Math.min(1,quality+.18)
  // Avoid another canvas resize for a floating-point rounding error.
  next=Math.round(next*100)/100
  if(next!==quality){slow=heavy=fast=0;cooldown=.6}
  return next
 }
}

// Only defer subpixel motion on distant prizes. A changed contact set,
// moving seam, fall or impact always takes priority over the budget.
export function restingCloth(t,px){
 const r=t.rig,last=r.lastSkin
 if(t.chute||t.falling||!last||last.length!==r.parts.length||
    (r.lastStops?.length||0)!==(r.stops?.length||0)||
    (r.lastSurface?.length||0)!==(r.surface?.length||0))return false
 const limit=Math.min(.014,.58/px)
 if(Math.abs(t.vx)+Math.abs(t.vy)+Math.abs(t.vz)>.16*t.size||
    Math.abs(t.spin)+Math.abs(t.pitchSpeed||0)+Math.abs(t.yawSpeed||0)>.22)return false
 for(let i=0;i<last.length;i++)if(r.parts[i].delta.distanceToSquared(last[i])>limit*limit)return false
 // A neighbour can press on a still toy. Check the actual plane and
 // depression as well, against the last *rendered* mesh.
 if(r.stops)for(let i=0;i<r.stops.length;i++)if(Math.abs(r.stops[i]-r.lastStops[i])>limit)return false
 if(r.surface)for(let i=0;i<r.surface.length;i++)if(Math.abs(r.surface[i]-r.lastSurface[i])>limit)return false
 return true
}
