// Read-only checks. An exit code of zero covers only the supplied evidence.
import {readFileSync,realpathSync} from 'node:fs'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const machines=['봉제인형','미니 키링','대형 인형','초소형 인형']
const views=['정면','왼쪽 옆면','뒷면']
export async function outline(before,after){
 assert.notEqual(realpathSync(before),realpathSync(after),'서로 다른 두 파일이 필요합니다.')
 const sharp=createRequire(resolve('package.json'))('sharp')
 async function load(file){
  const image=sharp(file)
  const {width,height,hasAlpha,pages}=await image.metadata()
  assert.ok(hasAlpha&&width===height*3&&height>=128&&(!pages||pages===1),'한 줄에 세 면이 있는 투명 삼면도가 필요합니다.')
  return {width,height,alpha:await image.extractChannel(3).raw().toBuffer()}
 }
 const a=await load(before),b=await load(after)
 assert.equal(a.width,b.width,'기준과 후보의 해상도를 맞추세요.')
 const results=views.map((view,k)=>{
  let changed=0,solid=0
  for(let y=0;y<a.height;y++)for(let x=0;x<a.height;x++){
   const i=y*a.width+k*a.height+x
   if(a.alpha[i]!==b.alpha[i])changed++
   if(a.alpha[i]>127)solid++
  }
  assert.ok(solid>a.height**2*.05&&solid<a.height**2*.95,view+' 기준 면이 비었거나 불투명 배경입니다.')
  return {view,changed}
 })
 assert.ok(results.every(r=>r.changed===0),'외곽 변경 픽셀 '+JSON.stringify(results))
 return results
}
function rows(file,header){
 const [first,...body]=readFileSync(file,'utf8').replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/)
 assert.equal(first,header,'미노클로 CSV 열과 순서를 확인하세요.')
 const columns=header.split(',').length
 return body.map((line,i)=>{
  const [name,...values]=line.split(',')
  assert.ok(machines.includes(name)&&values.length===columns-1&&values.every(v=>/^\d+(?:\.\d+)?$/.test(v)&&Number.isFinite(Number(v))),file+' '+(i+2)+'행 형식 오류')
  return [name,...values.map(Number)]
 })
}
export function calibrate(shots,piles){
 const all=rows(shots,'기계,순번,배치 번호,조준 순번,조준 오차(%),한 개 이상 획득(1)')
 const starts=rows(piles,'기계,배치 번호,인형 수,처음 위층 수,2.4초 뒤 위층 수,기울어진 수,최대 높이,무조작 획득,배출구 안에 생성,유효 배치(1)')
 const counts=machines.map(name=>{
  const attempts=all.filter(row=>row[0]===name).sort((a,b)=>a[1]-b[1])
  const layouts=starts.filter(row=>row[0]===name).sort((a,b)=>a[1]-b[1])
  assert.equal(attempts.length,500,name+' 시도 수')
  assert.equal(layouts.length,34,name+' 초기 배치 수')
  for(const [i,[,key,n,first,last,tilt,height,free,chute,valid]] of layouts.entries()){
   assert.ok(key===i&&n>0&&[n,first,last,tilt].every(v=>Number.isInteger(v)&&v<=n)&&height>0,name+' 배치 오류 '+i)
   assert.ok(free===0&&chute===0&&valid===1,name+' 무조작 지급 또는 배출구 침범 '+i)
  }
  let wins=0
  for(const [i,[,seq,key,aim,miss,win]] of attempts.entries()){
   assert.ok(seq===i+1&&key===Math.floor(i/15)&&aim===i%15+1&&miss===[0,14,25,9][key%4],name+' 중복·누락 또는 조준 오류 '+(i+1))
   assert.ok(win===0||win===1,'획득 여부는 0 또는 1이어야 합니다.')
   wins+=win
  }
  return {name,wins,attempts:500,rate:wins/5}
 })
 const wins=counts.reduce((sum,c)=>sum+c.wins,0)
 const rate=wins/20
 assert.ok(rate>=14&&rate<=16,'획득률 '+rate+'% · 접촉과 운반을 다시 확인하세요.')
 return {counts,wins,attempts:all.length,rate,layouts:starts.length}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [cmd,...args]=process.argv.slice(2)
 try{
  assert.ok(['outline','calibrate'].includes(cmd)&&args.length===2,'check.mjs outline 수정전 수정후 또는 check.mjs calibrate 시도표 배치표')
  const result=cmd==='outline'?await outline(...args):calibrate(...args)
  console.log(JSON.stringify(result))
  console.log('제출 자료의 수치 확인 완료. 연결부와 실제 접촉 판정은 별도로 확인하세요.')
 }catch(error){
  console.error('검사 중단 ·',error.message)
  process.exitCode=1
 }
}
