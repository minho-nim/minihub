// The cabinet animation itself never advances the game. A peer impact is
// applied separately, once, by the receiving machine's simulation.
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
 const speed=limit(v-392*power,610),spin=limit(r-50*power,72)
 return t=>[...spring(x,speed,23,63,t),...spring(a,spin,10,26,t)]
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
   return {transform:i===42?'none':'translate('+x+'px,'+(-lift)+'px) rotate('+(inside?a*.44:a)+'deg)'}
  })
  shake=canvas.animate(frames,{duration:560})
 }
 return {strike,reset}
}
export function wireKick(canvas,reduced,blocked){
 const button=document.getElementById('kick')
 const {strike:shake,reset}=cabinetShake(canvas)
 const strike=()=>{if(!blocked()&&!reduced.matches)shake()}
 // A second finger may never produce a click while the stick has capture.
 button.onpointerdown=e=>{if(e.button===0){e.preventDefault();strike()}}
 button.onclick=e=>{if(!e.detail)strike()}
 const preference=()=>{reset();button.hidden=reduced.matches}
 reduced.addEventListener('change',preference)
 preference()
 return reset
}

// Only peer play couples the impact to the cable or wheel. Never teleport
// the gantry, change an input, or alter a latched clip or an awarded prize.
export function peerImpact(){
 let next=-Infinity,boost=0
 function hit(g,ring,spinning,hits,now,size){
  if(now<next||g.paused)return false
  const force=1+Math.min(5,Math.max(0,hits-1))*.08
  if(ring){
   if(!spinning)return false
   boost=.34*force
  }else{
   if(g.phase==='aim'?!g.clockRunning:!['lower','close','raise','carry'].includes(g.phase))return false
   const speed=1.32*force*size
   const impulse=(v,n)=>Math.max(-1.9*size,Math.min(1.9*size,v+n))
   // Lead toward open space near the acrylic. The ordinary swing solver,
   // contact limits and grip friction still decide how far the load moves.
   const transfer=g.pivot ? .45 : 1
   g.wx=impulse(g.wx,(g.x>0?-1:1)*speed*transfer)
   g.wz=impulse(g.wz,(g.z>0?-1:1)*speed*.34*transfer)
  }
  next=now+1600
  return true
 }
 function wheelStep(dt){
  if(!boost)return dt
  // Exact integral of a brief motor-speed change, independent of frame rate.
  const remaining=boost*Math.exp(-dt*6)
  const step=dt+(boost-remaining)/6
  boost=remaining>.001?remaining:0
  return step
 }
 return {hit,wheelStep,reset(){boost=0}}
}
