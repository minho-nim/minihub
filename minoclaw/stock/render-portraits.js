import {ganadiStart,stockAdditions,retiredId} from '../lineup.js'
// Run from minoclaw with Playwright and a local Chromium installation.
import { build } from 'esbuild'
import { readFile,writeFile,mkdir } from 'node:fs/promises'
import { styles } from '../plush-styles.js'
import { chromium } from 'playwright-core'
const bundle=await build({entryPoints:['stock/studio-light.js'],bundle:true,write:false})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']})
try{
 const only=process.argv.slice(2).filter(x=>/^\d+$/.test(x))
 const turns=process.argv.includes('--turns')
 if(turns)await mkdir('stock/turns',{recursive:true})
 const page=await browser.newPage()
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 for(const id of [16,20]){
  const src='data:image/webp;base64,'+(await readFile('stock/cloth/'+id+'.webp')).toString('base64')
  await page.evaluate(([id,src])=>window.loadStitches(id,src),[id,src])
 }
 for(let i=0;i<styles.length+stockAdditions.length;i++){
  if(only.length&&!only.includes(String(i)))continue
  // Keep the catalogue and the comparison views on the same high-detail cut.
  if(i===retiredId)continue
  if(i>=ganadiStart){await import('./render-ganadi.mjs');continue}
  if(i===29){await import('./render-pikachu.mjs');continue}
  const data=await page.evaluate(([i,turns])=>turns?window.turnaround(i):window.picture(i),[i,turns])
  await writeFile((turns?'stock/turns/':'stock/portraits/')+i+'.webp',Buffer.from(data.split(',')[1],'base64'))
 }
}finally{await browser.close()}
