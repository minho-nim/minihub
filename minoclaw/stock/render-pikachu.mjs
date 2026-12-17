// Run from minoclaw with the same Chromium and Playwright as render-portraits.js.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {writeFile} from 'node:fs/promises'
const {outputFiles}=await build({bundle:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {panel} from './stock/ganadi.js'
import {cutPikachu} from './stock/pikachu.js'
import {studio} from './stock/studio-light.js'
const {room,cam,figure,renderer}=studio()
cutPikachu((name,...args)=>{panel(figure,...args).name=name})
const size=768
renderer.setSize(size,size,false)
window.draw=(views,bare)=>{
 figure.traverse(o=>{if(o.name==="tail"||o.name==="loop")o.visible=!bare})
 if(!views){
  figure.rotation.set(0,0,0);figure.position.x=0
  renderer.setSize(512,512,false);renderer.render(room,cam)
  return renderer.domElement.toDataURL('image/webp',.94)
 }
 const sheet=document.createElement('canvas')
 sheet.width=size*3;sheet.height=size
 const ctx=sheet.getContext('2d')
 for(const [i,angle] of views.entries()){
  figure.rotation.set(angle===360?-.85:0,angle*Math.PI/180,0)
  figure.position.x=angle===-90?-.14:0
  renderer.render(room,cam)
  ctx.drawImage(renderer.domElement,i*size,0)
 }
 return sheet.toDataURL('image/webp',.96)
}`}})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 await page.addScriptTag({content:outputFiles[0].text})
 for(const [suffix,angles,bare] of [['',[0,-90,180],false],['-angles',[-45,45,135],false],['-seams',[-45,45,360],true]]){
  const data=await page.evaluate(([views,bare])=>window.draw(views,bare),[angles,bare])
  const key=suffix?'pikachu'+suffix:'29'
  await writeFile('stock/turns/'+key+'.webp',Buffer.from(data.split(',')[1],'base64'))
 }
 const front=await page.evaluate(()=>window.draw(null))
 await writeFile('stock/portraits/29.webp',Buffer.from(front.split(',')[1],'base64'))
}finally{await browser.close()}
