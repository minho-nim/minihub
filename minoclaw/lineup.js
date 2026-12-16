// IDs are persisted in the machine layout. Append new designs at the end.
export const additions=[
 '이브이','가나디','나비넥타이 가나디','딸기 가나디','빨간 후드 가나디','눈물 가나디',
 '분홍 딸기 가나디','미첼','쭈니','시나모롤','졸업 시나모롤','로프몬'
]
export const renewed=[6,7,8,9]
export const firstLoad=[0,22,2,23,4,6,7,16,8,9,18,24,15,26,25,1,12,19,20,21,17,3,5,10,11,13,14]
export function restoreIds(rows,previous,current){
 if(Array.isArray(rows))for(const row of rows){
  if(Number.isInteger(row?.id)&&row.id>=previous)row.id+=current-previous
 }
 return rows
}

// Public demo only. The last three slots use the same meshes as the account game.
export const trialIds=[0,1,2,3,4,5,16,18,19]
