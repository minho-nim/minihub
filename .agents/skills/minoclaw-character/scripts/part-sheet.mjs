// Run from minoclaw/. The skill may be installed outside this repository.
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const args=process.argv.slice(2)
const blank=readFileSync(new URL('../references/part-sheet.md',import.meta.url),'utf8')
if(!args.length){
 process.stdout.write(blank)
 process.exit(0)
}

const load=file=>import(pathToFileURL(resolve(file)).href)
const {available,stockAdditions,ganadiKey,isOutfit}=await load('lineup.js')
const {styles}=await load('plush-styles.js')
const {hasCut,pattern}=await load('sewn-patterns.js')
const names=[...styles.map(([name])=>name),...stockAdditions]
const ids=[...available].sort((a,b)=>a-b)
const studio=id=>id===29||ganadiKey(id)||isOutfit(id)
const parts=id=>!hasCut(id)?'기본 재단':studio(id)?'전용 재단':
 [...new Set(pattern(id).pieces.filter(p=>p.kind).map(p=>p.shape))].join(' · ')

if(args.length===1&&args[0]==='--list'){
 for(const id of ids)console.log(id,'· 참고용 ·',names[id],parts(id))
 process.exit(0)
}
const details=args[0]==='--details'
if(details)args.shift()
if(!args.length||args.some(a=>!ids.some(id=>String(id)===a))){
 console.error('참고 번호를 확인하세요. --list로 현재 기계에 들어가는 번호를 볼 수 있습니다.')
 process.exit(1)
}

const rows=[blank.trimEnd(),'','## 참고용 · 기존 인형 예시','',
 '아래 예시는 선택 사항이다. 새 원본의 비율과 색을 우선하고 필요한 제작 방법만 참고한다.']
const xyz=values=>values.map(n=>Number(n.toFixed(4))).join(' / ')
for(const id of new Set(args.map(Number))){
 rows.push('','### 참고용 · '+id+' · '+names[id],'')
 if(!details){
  rows.push('참고할 부위와 이유 ______ / 새 원본에 따라 다르게 만들 점 ______')
  continue
 }
 if(!hasCut(id)){
  rows.push('기본 재단. plush.js의 buildPlush에서 원단과 소품 경로를 확인한다.')
  continue
 }
 const cut=pattern(id)
 rows.push('기존 모델의 참고 치수다. 표기 단위는 게임 로컬 좌표이고 순서는 반폭 / 반높이 / 반깊이 / 중심 Y 순서다.','',
  '- 머리 '+xyz(cut.head),'- 몸통 '+xyz(cut.body))
 if(studio(id)){
  rows.push('- 전용 재단. 실제 색과 윤곽은 '+(ganadiKey(id)?'stock/ganadi.js':id===29?'stock/pikachu.js':'stock/collection.js')+'에서 확인한다.')
 }else{
  rows.push('- 몸통 재단 '+cut.torsoCut,'',
   '| 참고 부위 | 재단 | 중심 X / Y / Z | 반폭 / 반높이 / 반깊이 | 각도(rad) | 바탕색 |',
   '|---|---|---|---|---|---|')
  for(const p of cut.pieces){
   const color='#'+p.color.toString(16).padStart(6,'0').toUpperCase()
   rows.push('| '+[p.kind||'장식',p.shape,xyz([p.x,p.y,p.z]),xyz([p.w,p.h,p.d]),xyz([p.angle]),color].join(' | ')+' |')
  }
 }
 const counts=new Map()
 for(const [kind] of cut.pads)counts.set(kind,(counts.get(kind)||0)+1)
 rows.push('','기본 접점 수량 · '+[...counts].map(([kind,n])=>kind+' '+n).join(' / '),
  '','머리·몸통과 물리 계산 중 보간되는 마디는 이 수량에서 제외한다.')
}
console.log(rows.join('\n'))
