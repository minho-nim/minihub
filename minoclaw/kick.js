// A cabinet effect only. Neither tap cadence nor the animation clock may
// advance the game, move a prize or become part of a saved replay.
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

export function wireKick(canvas,reduced,blocked){
 const button=document.getElementById('kick')
 let streak,shake,motion
 function reset(){
  streak=motion=null
  shake?.cancel()
 }
 function strike(){
  if(blocked()||reduced.matches)return
  streak=nextKick(streak,performance.now())
  const {power}=streak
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
 // A second finger may never produce a click while the stick has capture.
 button.onpointerdown=e=>{if(e.button===0){e.preventDefault();strike()}}
 button.onclick=e=>{if(!e.detail)strike()}
 const preference=()=>{reset();button.hidden=reduced.matches}
 reduced.addEventListener('change',preference)
 preference()
 return reset
}
