// Derive the cabinet portraits and the comparison sheets from the same cut.
import {ganadiStart,kittyStart} from '../lineup.js'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
const {outputFiles}=await build({bundle:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three'
import {buildGanadi,designs,panel} from './stock/ganadi.js'
import {cutOutfit} from './stock/collection.js'
import {outfits} from './lineup.js'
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
window.keys=designs.map(row=>row[0]).concat(outfits.map(row=>row[0]),'veemonClassic')
window.drawSheet=([id,bare])=>{
 const root=new T.Group()
 room.add(root)
 const add=(name,...args)=>panel(root,...args)
 if(id==='veemonClassic'||id==='post'||outfits.some(([key])=>id===key))cutOutfit(id,false,add,bare)
 else buildGanadi(root,id)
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
 const icon=document.createElement('canvas')
 icon.width=icon.height=512
 icon.getContext('2d').drawImage(sheet,0,0,size,size,0,0,512,512)
 return [sheet.toDataURL('image/webp',.96),icon.toDataURL('image/webp',.94)]
}`}})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 await page.addScriptTag({content:outputFiles[0].text})
 const keys=await page.evaluate(()=>window.keys)
 for(const id of keys){
  const index=id==='veemonClassic'?8:ganadiStart+keys.indexOf(id)
  const selection=process.argv.slice(2).filter(arg=>!arg.startsWith('--'))
  if(selection.length&&!selection.includes(id)&&!selection.includes(String(index)))continue
  const [data,portrait]=await page.evaluate(key=>window.drawSheet([key,false]),id)
  await writeFile('stock/portraits/'+index+'.webp',Buffer.from(portrait.split(',')[1],'base64'))
  if(!process.argv.includes('--icons')){
   const file=index>=ganadiStart&&index<kittyStart?'ganadi-'+id:index
   await writeFile('stock/turns/'+file+'.webp',Buffer.from(data.split(',')[1],'base64'))
   if(index>=kittyStart-1&&index<=45){
    const bare=await page.evaluate(key=>window.drawSheet([key,true])[0],id)
    await writeFile('stock/turns/base-'+index+'.webp',Buffer.from(bare.split(',')[1],'base64'))
   }
  }
 }
}finally{await browser.close()}
