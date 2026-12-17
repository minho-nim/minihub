// Count descents, not coins or prizes. Keep one run per cabinet and user.
// A guest gets an in-memory run that disappears with the trial reset.
export function attemptRuns(count,store=null,key=''){
 const pending=Array(count).fill(0)
 try{
  const saved=JSON.parse(store?.getItem(key)??'null')
  if(Array.isArray(saved))for(let i=0;i<count;i++){
   if(Number.isSafeInteger(saved[i])&&saved[i]>=0&&saved[i]<1e9)pending[i]=saved[i]
  }
 }catch{}
 function save(){
  try{store?.setItem(key,JSON.stringify(pending))}catch{}
 }
 return {
  drop(machine){
   pending[machine]++
   save()
   return pending[machine]
  },
  win(machine){
   const tries=pending[machine]
   pending[machine]=0
   save()
   return tries
  }
 }
}
export function winCaption(tries){
 return Number.isSafeInteger(tries)&&tries>0?tries+'회 만에 뽑았어요!':''
}

// One entry per finger, rebuilt at every step. Never borrow pressure
// from an adjacent toy, a top link or a contact from a previous frame.
export function secureGrip(t,hits){
 if(!t||t.chute)return false
 const loaded=h=>h?.t===t&&h.traction!==false&&!h.upperOnly&&h.segment>=3&&h.depth>=.012*t.size&&
  h.limitN>0&&h.squeezeN>=.08*h.limitN
 for(let i=0;i<hits.length;i++){
  const a=hits[i]
  if(!loaded(a))continue
  if(a.rubber&&a.hook&&a.seat>=.52&&a.ny>.38&&(a.joint==='arm'||a.joint==='foot'))return true
  for(let j=0;j<i;j++){
   const b=hits[j]
   if(!loaded(b)||Math.max(a.segment,b.segment)<4||a.ny+b.ny<-.35)continue
   // Opposed contact normals, or two bent ends cradling the centre
   // from below. Two fingers pushing along the same side cannot clamp.
   const x=t.x+(t.balanceX||0),z=t.z+(t.balanceZ||0)
   const across=(a.x-x)*(b.x-x)+(a.z-z)*(b.z-z)
   if(across<0&&(a.nx*b.nx+a.nz*b.nz<-.08||Math.min(a.ny,b.ny)>.45))return true
  }
 }
 return false
}

// Failing to make contact never earns extra force, even on a long run.
export function gripPower(attempt,rise,carry,loss,t,hits){
 const eligible=attempt>=5&&secureGrip(t,hits)
 return holdPower(eligible?attempt:1,rise,carry,loss)
}

// Motor curve for an eligible grip. The game always uses gripPower().
export function holdPower(attempt,rise,carry,loss=.28){
 const u=carry>=0?1:Math.max(0,Math.min(1,(rise-.38)/.55))
 const fade=u*u*(3-2*u)
 return (attempt>=5?1.22:1)-loss*fade
}

export function replayInfo(tries,won){
 if(!winCaption(tries))return {caption:'',name:'MinoClaw-replay.gif'}
 if(won)return {caption:winCaption(tries),name:'MinoClaw-'+tries+'-tries.gif'}
 return {caption:tries+'회차 · 아쉽게 실패',name:'MinoClaw-miss-'+tries+'.gif'}
}
