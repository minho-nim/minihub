// IDs are persisted in the machine layout. Append new designs at the end.
export const additions=[
 '이브이','가나디','나비넥타이 가나디','딸기 가나디','빨간 후드 가나디','눈물 가나디',
 '분홍 딸기 가나디','미첼','쭈니','시나모롤','졸업 시나모롤','로프몬'
]
// Keep the 27 original positions intact, including the 5 replacement cuts.
export const newPrizes=['헬로키티 · 분홍 멜빵','잠만보','피카츄']
export const stockAdditions=[...additions,...newPrizes]
const renamed=new Map([['치이카와 · 꽃목걸이','치이카와'],['하치와레 · 파란 리본','하치와레'],['우사기 · 꽃목걸이','우사기']])
export const prizeName=name=>renamed.get(name)??name
export const renewed=[6,7,8,9]
export const firstLoad=[0,22,2,23,4,6,7,16,8,9,18,24,15,26,25,1,12,19,20,21,17,3,5,10,11,13,14]
export const rotation=[...firstLoad]
rotation.splice(4,0,28)
rotation.splice(12,0,27)
rotation.splice(19,0,29)
export function restoreIds(rows,previous,current){
 if(Array.isArray(rows))for(const row of rows){
  if(Number.isInteger(row?.id)&&row.id>=previous)row.id+=current-previous
 }
 return rows
}

// Public demo only. The last three slots use the same meshes as the account game.
export const trialIds=[0,1,2,3,4,5,16,18,19]

// Shuffle stock slots, never the IDs persisted in collections or saves.
// Each full pass includes every available prize, including the trial set.
export function pileOrder(ids,random=Math.random){
 const order=ids.slice()
 for(let i=order.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1))
  const id=order[i];order[i]=order[j];order[j]=id
 }
 return {order,phase:random()*30}
}
