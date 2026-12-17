// Run from minoclaw with the same Chromium and Playwright as render-portraits.js.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {writeFile} from 'node:fs/promises'
const {outputFiles}=await build({bundle:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {buildPikachu} from './stock/pikachu.js'
import {studio} from './stock/studio-light.js'
const {room,cam,figure,renderer}=studio()
buildPikachu(figure)
const size=768
renderer.setSize(size,size,false)
window.draw=(views,bare)=>{
 const sheet=document.createElement('canvas')
 sheet.width=size*3;sheet.height=size
 const ctx=sheet.getContext('2d')
 figure.traverse(o=>{if(o.name==='tail'||o.name==='loop')o.visible=!bare})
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
  await writeFile('stock/turns/pikachu'+suffix+'.webp',Buffer.from(data.split(',')[1],'base64'))
 }
}finally{await browser.close()}
