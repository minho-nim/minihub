import {mkdirSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
import { build } from 'esbuild'
import {pack} from './stock/pack.js'
const stock=await pack('stock')
const stockPlugin={name:'stock',setup(b){
 b.onLoad({filter:/stock[/\\]approved\.json$/},()=>({contents:JSON.stringify(stock),loader:'json'}))
}}
await import("./export-list.js")
import {copyFileSync as copy} from 'node:fs'
import {createRequire} from 'node:module'
const req=createRequire(import.meta.url)
await build({loader:{'.png':'dataurl'},plugins:[stockPlugin],entryPoints:['app.js'],outfile:'dist/game.js',bundle:true,minify:true})
copy('version.json','dist/version.json')
copy('index.html','dist/index.html')
for(const lang of ['korean']) copy(req.resolve('@fontsource/noto-sans-kr/files/noto-sans-kr-'+lang+'-600-normal.woff2'),'dist/'+lang+'.woff2')
copy(req.resolve('@fontsource/noto-sans-kr/package.json').replace('package.json','LICENSE'),'dist/font-license.txt')
copy(req.resolve('three').replace(/build[/\\]three.cjs$/,'LICENSE'),'dist/three-license.txt')
import {readFileSync,writeFileSync} from 'node:fs'
copy('POKEAPI-LICENSE.txt','dist/pokeapi-license.txt')
const read=name=>readFileSync('dist/'+name,'utf8')
const html=read('index.html')
 .replace('url(korean.woff2)','url(data:font/woff2;base64,'+readFileSync('dist/korean.woff2').toString('base64')+')')
 .replace('<script src="game.js"></script>',()=>'<script>'+read('game.js').replaceAll('</script','<\\/script')+'</script>')
if (process.argv.includes("--offline")) {
writeFileSync('dist/MinoClaw.html',html+'\n<!--'+(read('three-license.txt')+read('font-license.txt')+read('pokeapi-license.txt')).replaceAll('--','—')+'-->')
} else {
  // Only this standalone document is public. Account assets still require a session.
  writeFileSync('dist/try.html',html.replace('<body>', '<body data-trial>')
    .replace('<title>미노클로', '<title>미노클로 체험'))
  const {cpSync}=await import('node:fs')
  cpSync('node_modules/@mediapipe/tasks-vision/wasm','dist/wasm',{recursive:true})
  const { rmSync } = await import('node:fs')
  rmSync('dist/MinoClaw.html',{force:true})
  await build({entryPoints:['src/signin.ts','src/boot.ts'],outdir:'dist',bundle:true,minify:true})
  for (const file of ['signin.html','signin.css']) copy('src/'+file,'dist/'+file)
  writeFileSync('dist/index.html',readFileSync('index.html','utf8')
    .replace('<body>', '<body hidden>').replace('src="game.js"', 'src="/boot.js"'))
  writeFileSync('dist/_routes.json',JSON.stringify({version:1,include:['/*'],exclude:[]}))
}
