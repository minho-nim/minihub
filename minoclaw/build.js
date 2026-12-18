import {mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {trialDocument} from './trial-entry.js'
mkdirSync('dist',{recursive:true})
import { build } from 'esbuild'
import sharp from 'sharp'
import {pack} from './stock/pack.js'
const stock=await pack('stock')
const offline=process.argv.includes('--offline')
import {styles} from './plush-styles.js'
import {stockAdditions,trialIds,ganadiDesigns} from './lineup.js'
const stockNames=[...styles.map(([name])=>name),...stockAdditions]
const portraitIds=stockNames.map((_,i)=>i)
import artwork from './stock/art.json' with {type:'json'}
// Portraits load only on a win or when opening the collection.
function asset(bytes,extension){
  const digest=createHash('sha256').update(bytes).digest('hex').slice(0,20)
  const url='/trial-'+digest+'.'+extension
  writeFileSync('dist'+url,bytes)
  return url
}
const stockPlugin=(items,trial)=>({name:'stock',setup(b){
 // The skyline can decode in parallel with WebGL. Outfit sheets remain
 // behind the normal session check and are requested only by the editor.
 if(!offline){
  b.onLoad({filter:/[/\\]rooftop\.webp$/},({path})=>({
   contents:JSON.stringify(asset(readFileSync(path),'webp')),loader:'json'
  }))
  b.onLoad({filter:/assets[/\\]props(?:-extra)?\.(?:png|webp)$/},({path})=>({
   contents:readFileSync(path),loader:'file'
  }))
 }
 if(trial)b.onLoad({filter:/cloth[/\\]20\.webp$/},()=>({contents:"export default ''"}))
 if(trial)b.onLoad({filter:/stock[/\\]pikachu\.js$/},()=>({contents:"export function cutPikachu(){}"}))
 if(trial)b.onLoad({filter:/stock[/\\]collection\.js$/},()=>({contents:"export function cutOutfit(){}"}))
 if(trial)b.onLoad({filter:/stock[/\\]postman\.js$/},()=>({contents:"export function postalOutfit(){}"}))
 if(trial)b.onLoad({filter:/props\.js$/},()=>({contents:"export function dress(){}"}))
 b.onLoad({filter:/portraits\.json$/},()=>({
  contents:JSON.stringify(portraitIds.map(id=>{
   if(trial&&!trialIds.includes(id))return null
   if(!trial&&!offline)return '/portraits/'+id+'.webp'
   const image=readFileSync('stock/portraits/'+id+'.webp')
   return trial?asset(image,'webp'):'data:image/webp;base64,'+image.toString('base64')
  })),loader:'json'
 }))
 b.onLoad({filter:/art\.json$/},()=>({
  contents:JSON.stringify(trial?{}:Object.fromEntries(Object.entries(artwork).map(([name,url])=>{
   const file=new URL(url).pathname.split('/').pop()
   return [name,offline?'data:image/png;base64,'+readFileSync('stock/art/'+file,'base64'):'/turns/'+file]
  }))),loader:'json'
 }))
 b.onLoad({filter:/stock[/\\]approved\.json$/},()=>({contents:JSON.stringify(items),loader:'json'}))
}})
await import("./export-list.js")
import {copyFileSync as copy} from 'node:fs'
import {createRequire} from 'node:module'
const req=createRequire(import.meta.url)
const game=(items,trial=false)=>({loader:{'.png':'dataurl','.webp':'dataurl'},plugins:[stockPlugin(items,trial)],entryPoints:['app.js'],bundle:true,minify:true})
await build({...game(stock),outfile:'dist/game.js'})
copy('version.json','dist/version.json')
copy('index.html','dist/index.html')
for(const lang of ['korean']) copy(req.resolve('@fontsource/noto-sans-kr/files/noto-sans-kr-'+lang+'-600-normal.woff2'),'dist/'+lang+'.woff2')
copy(req.resolve('@fontsource/noto-sans-kr/package.json').replace('package.json','LICENSE'),'dist/font-license.txt')
copy(req.resolve('three').replace(/build[/\\]three.cjs$/,'LICENSE'),'dist/three-license.txt')
import {readFileSync,writeFileSync} from 'node:fs'
copy(req.resolve('gifenc').replace(/dist[/\\]gifenc.js$/,'LICENSE.md'),'dist/gifenc-license.txt')
copy('POKEAPI-LICENSE.txt','dist/pokeapi-license.txt')
copy('assets/minoclaw.svg','dist/icon.svg')
for(const size of [180,192,512]){
 await sharp('assets/minoclaw.svg',{density:384}).resize(size,size).png().toFile('dist/icon-'+size+'.png')
}
writeFileSync('dist/manifest.webmanifest',JSON.stringify({
 name:'미노클로',short_name:'미노클로',start_url:'/',display:'standalone',
 background_color:'#091429',theme_color:'#102442',
 icons:[192,512].map(size=>({src:'/icon-'+size+'.png',sizes:size+'x'+size,type:'image/png'}))
}))
const read=name=>readFileSync('dist/'+name,'utf8')
const standalone=script=>read('index.html')
 .replace('<link rel="manifest" href="/manifest.webmanifest">','')
 .replace('/icon.svg','data:image/svg+xml;base64,'+readFileSync('dist/icon.svg','base64'))
 .replace('/icon-180.png','data:image/png;base64,'+readFileSync('dist/icon-180.png','base64'))
 .replace('</head>','<!--'+read('gifenc-license.txt').replaceAll('--','—')+'--></head>')
 .replace('url(korean.woff2)','url(data:font/woff2;base64,'+readFileSync('dist/korean.woff2').toString('base64')+')')
 .replace('<script src="game.js"></script>',()=>'<script>'+script.replaceAll('</script','<\\/script')+'</script>')
if (offline) {
writeFileSync('dist/MinoClaw.html',standalone(read('game.js'))+'\n<!--'+(read('three-license.txt')+read('font-license.txt')+read('pokeapi-license.txt')).replaceAll('--','—')+'-->')
} else {
  // Only the trial selection is public. A new file gets a new URL.
  const trialScript=(await build({...game([],true),write:false})).outputFiles[0].contents
  const script=asset(trialScript,'js')
  const font=asset(readFileSync('dist/korean.woff2'),'woff2')
  writeFileSync('dist/try.html',trialDocument(read('index.html'),script,font))
  const {cpSync}=await import('node:fs')
  cpSync('node_modules/@mediapipe/tasks-vision/wasm','dist/wasm',{recursive:true})
  const { rmSync } = await import('node:fs')
  rmSync('dist/MinoClaw.html',{force:true})
  await build({entryPoints:['src/signin.ts'],outdir:'dist',bundle:true,minify:true})
  await build({entryPoints:['src/boot.ts'],outdir:'dist',bundle:true,minify:true,format:'esm',splitting:true})
  for (const file of ['signin.html','signin.css']) copy('src/'+file,'dist/'+file)
  writeFileSync('dist/index.html',readFileSync('index.html','utf8')
    .replace('</title>', '</title><link rel="preload" as="script" href="/game.js">')
    .replace('url(korean.woff2)','local("Apple SD Gothic Neo SemiBold"),local("Noto Sans KR SemiBold"),url(korean.woff2)')
    .replace('<header>','<header inert>')
    .replace('<main><section id="view">','<main inert><section id="view"><div id="gameStatus" role="status">저장한 기록을 불러오고 있어요…</div>')
    .replace('<script src="game.js"></script>', '<script async type="module" src="/boot.js" onerror="document.getElementById(\'gameStatus\').textContent=\'게임을 불러오지 못했어요. 새로고침해 주세요.\'"></script><div id="trialForecast" hidden></div>'))
  const preview=readFileSync('src/preview.html','utf8')
  rmSync('dist/samples',{recursive:true,force:true})
  cpSync('stock/portraits','dist/portraits',{recursive:true})
  cpSync('stock/turns','dist/turns',{recursive:true})
  for(const id of [16,20])copy('stock/cloth/'+id+'.webp','dist/turns/cloth-'+id+'.webp')
  for(const url of Object.values(artwork)){
   const file=new URL(url).pathname.split('/').pop()
   copy('stock/art/'+file,'dist/turns/'+file)
  }
  writeFileSync('dist/preview.html',preview.replace('/*stockNames*/[]',JSON.stringify(stockNames))
    .replace('/*ganadiKeys*/[]',JSON.stringify(ganadiDesigns.map(([key])=>key))))
  writeFileSync('dist/_routes.json',JSON.stringify({version:1,include:['/*'],exclude:[]}))
}
