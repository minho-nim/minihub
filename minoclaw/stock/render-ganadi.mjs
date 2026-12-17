// Render the sample shelf only. These names are not persistent collection IDs.
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
const {outputFiles}=await build({bundle:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {buildGanadi,designs} from './stock/ganadi.js'
const size=544
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.setSize(size,size,false)
const room=new T.Scene()
room.add(new T.HemisphereLight(0xfffcf7,0xfff6ef,1.68))
for(const [color,power,x,y,z] of [[0xfff7f2,1.65,-3,6,5],[0xe8f3ff,.55,5,1,3],[0xffffff,1.25,3,4,-5]]){
 const light=new T.DirectionalLight(color,power)
 light.position.set(x,y,z)
 room.add(light)
}
const cam=new T.OrthographicCamera(-1.22,1.22,1.36,-1.08,.1,12)
cam.position.z=5
window.keys=designs.map(row=>row[0])
window.drawSheet=id=>{
 const root=new T.Group()
 room.add(root)
 buildGanadi(root,id)
 const sheet=document.createElement('canvas')
 sheet.width=size*3
 sheet.height=size
 const ctx=sheet.getContext('2d')
 for(const [index,angle] of [0,-Math.PI/2,Math.PI].entries()){
  root.rotation.y=angle
  renderer.render(room,cam)
  ctx.drawImage(renderer.domElement,index*size,0)
 }
 room.remove(root)
 root.traverse(o=>o.geometry?.dispose())
 return sheet.toDataURL('image/webp',.96)
}`}})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 await page.addScriptTag({content:outputFiles[0].text})
 const keys=await page.evaluate(()=>window.keys)
 for(const id of keys){
  if(process.argv.length>2&&!process.argv.includes(id))continue
  const data=await page.evaluate(key=>window.drawSheet(key),id)
  await writeFile('stock/turns/ganadi-'+id+'.webp',Buffer.from(data.split(',')[1],'base64'))
 }
}finally{await browser.close()}
