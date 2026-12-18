// The cabinet animation itself never advances the game. A kick is
// applied separately, once, by the affected machine's simulation.
export function nextKick(previous,now){
 const count=previous&&now-previous.time<520?previous.count+1:1
 return {time:now,count,power:1+.14*Math.min(4,count-1)}
}

// A short impact at the plinth followed by a slower, damped roll.
// Retain displacement and velocity between strikes. The stops limit the
// range even when a finger taps in phase with the return swing.
const limit=(v,max)=>Math.max(-max,Math.min(max,v))
function spring(x,v,drag,w,t){
 const c=Math.cos(w*t),s=Math.sin(w*t),decay=Math.exp(-drag*t)
 const b=(v+drag*x)/w,move=x*c+b*s
 return [decay*move,decay*(w*(b*c-x*s)-drag*move)]
}
export function impulse(previous,elapsed,power){
 const [x,v,a,r]=previous&&elapsed<.56?previous(elapsed):[0,0,0,0]
 // Cap the spring energy left after a strike, including displacement.
 const speed=limit(v-715*power,65*Math.sqrt(Math.max(0,144-x*x)))
 const spin=limit(r-92*power,29*Math.sqrt(Math.max(0,3.6**2-a*a)))
 return t=>[...spring(x,speed,22,62,t),...spring(a,spin,10,28,t)]
}

export function cabinetShake(canvas){
 let streak,shake,motion
 function reset(){
  streak=motion=null
  shake?.cancel()
 }
 function strike(hits=1){
  streak=nextKick(streak,performance.now())
  const power=Math.min(1.56,streak.power+.14*(hits-1))
  motion=impulse(motion,(shake?.currentTime??560)/1000,power)
  shake?.cancel()
  // Keep the near foot planted. At close range the foot sits below the
  // frame, so limit travel instead of lifting the entire field of view.
  const inside=canvas.classList.contains('closeup')
  const base=Math.min(.39*canvas.clientWidth,.26*canvas.clientHeight)
  const frames=Array.from({length:43},(_,i)=>{
   const [x,,a]=motion(.56*i/42)
   // Start the base moving before the body rocks back onto its feet.
   const lift=inside?0:base*Math.sin(Math.abs(a)*Math.PI/180)
   return {transform:i===42?'none':'translate('+x+'px,'+(-lift)+'px) rotate('+(inside?a*.68:a)+'deg)'}
  })
  shake=canvas.animate(frames,{duration:560})
 }
 return {strike,reset}
}
export function wireKick(canvas,reduced,blocked,onStrike){
 const button=document.getElementById('kick')
 const {strike:shake,reset}=cabinetShake(canvas)
 const strike=()=>{if(!blocked()&&!reduced.matches){shake();onStrike()}}
 // A second finger may never produce a click while the stick has capture.
 button.onpointerdown=e=>{if(e.button===0){e.preventDefault();strike()}}
 button.onclick=e=>{if(!e.detail)strike()}
 const preference=()=>{reset();button.hidden=reduced.matches}
 reduced.addEventListener('change',preference)
 preference()
 return reset
}

// Impart momentum at the supports once. The normal pile solver handles
// sliding, rolling off an edge, contacts with the glass and the chute.
function joltPile(toys,grips,x,z,force){
 for(const t of toys){
  if(grips.has(t)||t.chute||t.falling||(!t.bearing&&t.y>t.rest+.02))continue
  const free=t.mass/(t.mass+(t.burden||0))
  const leverage=t.bearing?(t.second?1.45:2.1):1.12
  const speed=force*leverage*free*t.size
  t.vx+=x*speed
  t.vz+=z*speed
  const roll=.88*speed/t.size
  t.spin-=x*roll
  t.pitchSpeed=(t.pitchSpeed||0)+z*roll
 }
}

// Never teleport the gantry, change an input, or alter a latched clip.
const active=g=>g.phase==='aim'?g.clockRunning:['lower','close','raise','carry'].includes(g.phase)
export function peerImpact(){
 let next=-Infinity,drive=0,boost=0,left=0,pushX=0,pushZ=0
 function hit(g,ring,spinning,hits,now,size,toys,grips){
  if(now<next||g.paused)return false
  const force=1+Math.min(5,Math.max(0,hits-1))*.08
  if(ring){
   if(!spinning)return false
   boost=force;drive=1
  }else{
   if(!active(g))return false
   // Lead toward open space near the acrylic. A braced finger absorbs
   // part of the impact and prevents further travel of the cable.
   const x=g.x>0?-1:1,z=g.z>0?-.48:.48
   const speed=1.78*force*size*(g.pivot ? .45:1)
   g.wx=limit(g.wx+x*speed,1.9*size)
   g.wz=limit(g.wz+z*speed,1.9*size)
   left=g.pivot?0:.06
   pushX=x*force*size;pushZ=z*force*size
   if(toys)joltPile(toys,grips,x,z,force)
  }
  next=now+1600
  return true
 }
 // Resolve the rest of the impulse over the first six physics steps.
 function cableStep(g,dt,size){
  if(!left)return
  if(g.pivot||g.paused||!active(g)){left=0;return}
  const part=Math.min(left,dt)
  left-=part
  g.wx=limit(g.wx+pushX*part/.06,3.35*size)
  g.wz=limit(g.wz+pushZ*part/.06,3.35*size)
 }
 function wheelStep(dt){
  if(!drive)return dt
  // Integrate a short overspeed and the motor braking back to cruise.
  const remaining=drive*Math.exp(-4*dt)
  const extra=boost*(drive-remaining)*(.1875*(drive+remaining)-.12)
  drive=remaining<.0005?0:remaining
  return dt+extra
 }
 return {hit,cableStep,wheelStep,reset(){drive=left=0}}
}
