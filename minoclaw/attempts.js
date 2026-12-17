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

// Keep the initial lift strong. Reduce holding current only after the
// prize clears the pile. Four misses give the next real grip extra current
// until a win on this cabinet. A zero-contact grip still has zero capacity.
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
