// IDs are persisted in the machine layout. Append new designs at the end.
export const additions=[
 '이브이','가나디','나비넥타이 가나디','딸기 가나디','빨간 후드 가나디','눈물 가나디',
 '분홍 딸기 가나디','미첼','쭈니','시나모롤','졸업 시나모롤','로프몬'
]
// Keep the 27 original positions intact, including the 5 replacement cuts.
export const newPrizes=['헬로키티 · 분홍 멜빵','잠만보','피카츄']
export const ganadiDesigns=[
 ['white','기본 흰색',0xfffcf6],['brown','초코 갈색',0x865136],
 ['pink','핑크',0xffbac4],['black','검정',0x27252e],['yellow','노랑',0xffcf60],
 ['potato','고구마'],['tears','눈물'],['blue','하늘색 목도리'],['tube','튜브'],['post','우편배달부']
]

export const ganadiStart=30
export const ganadiKey=id=>ganadiDesigns[id-ganadiStart]?.[0]
export const ganadiNames=ganadiDesigns.map(([,name])=>'가나디 · '+name)
export const outfits=[
 ['checks','헬로키티 · 체크 리본'],['night','헬로키티 · 별 잠옷'],
 ['kuromi','쿠로미 · 보라 교복'],['melody','마이멜로디 · 분홍 교복'],['sailor','헬로키티 · 세일러복'],
 ['bunny','헬로키티 · 토끼옷'],['veemon','브이몬 · 파란 벨벳'],['mimikyu','따라큐'],
 ['barleyMel','멜라니 · 찰보리스빵'],['barleyMiffy','미피 · 찰보리마니아']
]
const outfitNames=outfits.map(([,name])=>name)
export const kittyStart=ganadiStart+ganadiNames.length
export const outfitKey=id=>outfits[id-kittyStart]?.[0]
export const isOutfit=id=>!!outfitKey(id)
export const stockAdditions=[...additions,...newPrizes,...ganadiNames,...outfitNames]
const renamed=new Map([['치이카와 · 꽃목걸이','치이카와'],['하치와레 · 파란 리본','하치와레'],['우사기 · 꽃목걸이','우사기']])
export const prizeName=name=>renamed.get(name)??name
export const renewed=[6,7,9]
export const firstLoad=[0,22,2,23,4,6,7,16,8,9,18,24,15,26,25,1,12,19,20,21,17,3,5,10,11,13,14]
export const rotation=[...firstLoad]
rotation.splice(4,0,28)
rotation.splice(12,0,27)
rotation.splice(19,0,29)
rotation.push(...[...ganadiNames,...outfitNames].map((_,i)=>ganadiStart+i))
// Slot 8 stays reserved so a saved scan or any later prize keeps its ID.
// Only replace unclaimed stock, never a collection or shelf entry.
export const retiredId=8
export const available=rotation.filter(id=>id!==retiredId)
const velvetId=kittyStart+outfits.findIndex(([key])=>key==='veemon')
export function replaceRetired(rows){
 return rows.map(row=>row.id===retiredId?{...row,id:velvetId}:row)
}
export function restoreIds(rows,previous,current){
 if(Array.isArray(rows))for(const row of rows){
  if(Number.isInteger(row?.id)&&row.id>=previous)row.id+=current-previous
 }
 return rows
}

// Public demo only. The last seven slots use the same meshes as the account game.
export const trialIds=[0,1,2,3,4,5,16,18,19,35,38,48,49]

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

// Stock only the added places. Preserve gaps left by wins, scanned prizes,
// and the old saved array. Prefer unseen additions before older designs.
export function expandStock(rows,size,extra,random=Math.random){
 const present=new Set(rows.map(t=>t.id))
 const missing=available.filter(id=>!present.has(id))
 const sample=ids=>pileOrder(ids,random).order
 const ids=[...sample(missing.filter(id=>id>=ganadiStart)),...sample(missing.filter(id=>id<ganadiStart))]
 const index=1+Math.max(...rows.map(t=>t.index))
 if(ids.length<extra)ids.push(...sample(available))
 return rows.concat(Array.from({length:extra},(_,k)=>({id:ids[k],index:index+k,size:size*(size===1.18?.91:.96)})))
}
