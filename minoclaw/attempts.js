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
