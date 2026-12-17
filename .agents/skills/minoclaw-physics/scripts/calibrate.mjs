// Read-only checks. An exit code of zero covers only the supplied evidence.
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const machines=['봉제인형','미니 키링','대형 인형','초소형 인형']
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
 const args=process.argv.slice(2)
 try{
  assert.equal(args.length,2,'사용법 · node calibrate.mjs 시도표.csv 배치표.csv')
  const result=calibrate(...args)
  console.log(JSON.stringify(result))
  console.log('고정 조준 기록이 기준 범위에 듭니다. 실제 접촉과 보정 조건은 따로 확인하세요.')
 }catch(error){
  console.error('검사 중단 ·',error.message)
  process.exitCode=1
 }
}
