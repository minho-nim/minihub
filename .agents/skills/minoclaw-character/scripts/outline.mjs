// Read-only checks. An exit code of zero covers only the supplied evidence.
import {realpathSync} from 'node:fs'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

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
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2)
 try{
  assert.equal(args.length,2,'사용법 · node outline.mjs 수정전.webp 수정후.webp')
  const result=await outline(...args)
  console.log(JSON.stringify(result))
  console.log('세 방향 외곽이 일치합니다. 가려진 연결부와 원단은 따로 확인하세요.')
 }catch(error){
  console.error('검사 중단 ·',error.message)
  process.exitCode=1
 }
}
