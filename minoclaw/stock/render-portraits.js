import {renewed} from '../lineup.js'
// Run from minoclaw with Playwright and a local Chromium installation.
import { build } from 'esbuild'
import { writeFile } from 'node:fs/promises'
import { styles } from '../plush-styles.js'
import { chromium } from 'playwright-core'
const bundle=await build({entryPoints:['stock/studio-light.js'],bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 for(let i=0;i<styles.length;i++){
  if(renewed.includes(i))continue
  const data=await page.evaluate(i=>window.picture(i),i)
  await writeFile('stock/portraits/'+i+'.webp',Buffer.from(data.split(',')[1],'base64'))
 }
}finally{await browser.close()}
