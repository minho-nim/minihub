import {mkdirSync,readdirSync,rmSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {trialDocument} from './trial-entry.js'
mkdirSync('dist',{recursive:true})
import { build } from 'esbuild'
import sharp from 'sharp'
import {pack} from './stock/pack.js'
const stock=await pack('stock')
const offline=process.argv.includes('--offline')
import {styles} from './plush-styles.js'
import {stockAdditions,trialIds,ganadiDesigns,retiredId} from './lineup.js'
const stockNames=[...styles.map(([name])=>name),...stockAdditions]
// Keep numeric save slots stable. Never publish a retired portrait or sheet.
const publicAssets=new Set()
import artwork from './stock/art.json' with {type:'json'}
// Portraits load only on a win or when opening the collection.
function asset(bytes,extension){
  const digest=createHash('sha256').update(bytes).digest('hex').slice(0,20)
  const url='/trial-'+digest+'.'+extension
  publicAssets.add(url.slice(1))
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
 // Guest builds never open the scanner or the account name search. Do
 // not evaluate those modules or their databases when opening a machine.
 if(!trial){
  // Only the guest route can switch to the clip cabinet.
  b.onLoad({filter:/ring-cabinet\.js$/},()=>({contents:"export const ringCabinet=null"}))
 }else{
  b.onLoad({filter:/workshop\.js$/},()=>({contents:`
   const unavailable=()=>{throw Error('로그인 후 사용할 수 있어요.')}
   export {unavailable as studio,unavailable as loadDesigns,unavailable as rebuild,unavailable as inflate}`}))
  b.onLoad({filter:/catalog\.js$/},()=>({contents:"export function openCatalog(){throw Error('로그인 후 사용할 수 있어요.')}" }))
 }
 if(trial)b.onLoad({filter:/cloth[/\\]20\.webp$/},()=>({contents:"export default ''"}))
 if(trial)b.onLoad({filter:/stock[/\\]pikachu\.js$/},()=>({contents:"export function cutPikachu(){}"}))
 if(trial)b.onLoad({filter:/stock[/\\]collection\.js$/},()=>({resolveDir:process.cwd()+'/stock',contents:"export {barleyOutfit as cutOutfit} from './barley.js'"}))
 if(trial)b.onLoad({filter:/stock[/\\]postman\.js$/},()=>({contents:"export function postalOutfit(){}"}))
 b.onLoad({filter:/portraits\.json$/},()=>({
  contents:JSON.stringify(stockNames.map((_,id)=>{
   if(id===retiredId||trial&&!trialIds.includes(id))return null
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
const game=(items,trial=false)=>({define:{__MINO_TRIAL__:String(trial)},loader:{'.png':'dataurl','.webp':'dataurl'},plugins:[stockPlugin(items,trial)],entryPoints:['app.js'],bundle:true,minify:true})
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
  const roomButton=`<button type="button" id="roomButton" aria-haspopup="dialog">
       <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2 20v-2a7 5 0 0 1 14 0v2M16 5a3.5 3.5 0 0 1 0 6m2 3q4 1 4 5"/></svg>
       <span id="roomLabel">같이 보기</span>
      </button>`
  const peerKick=`<button type="button" id="peerKick" aria-label="상대 기계 차기" title="상대 기계 차기" hidden>
   <span><strong>상대 차기</strong><i>
    <svg viewBox="0 0 34 28" aria-hidden="true">
     <g transform="rotate(-24 17 16)" fill="currentColor" stroke="none">
      <path d="M5 8q0-2 2-2h3l1 3q1 2 4 0l2-1.5q1-.5 1.8.3l4.8 5.5 4.5 1q2.9.7 2.9 3.8v.9H4.5ZM4 20.5h27v.7c0 1.5-2 2.8-6 2.8H6c-1.4 0-2-.6-2-1.8Z"/>
      <path stroke="#dc2418" stroke-width="1.7" d="m18.9 10-2 1.7m4.4.9-2 1.7"/>
     </g><path d="m26 2 .1 3.5m5-1.3-2 2.7m4 2.3-2.5.4"/>
    </svg>
   </i></span>
  </button>`
  const watchPanel=`<section id="watchPanel" hidden aria-label="친구 기계">
      <div id="watchBar"><button id="watchSize" type="button" aria-label="같은 크기로 보기" title="같은 크기로 보기" aria-pressed="false">
        <span>관전</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/></svg>
       </button><button id="foldWatch" type="button" aria-label="관전 접기" aria-expanded="true">−</button></div>
      <img id="watchFrame" alt="친구 기계" draggable="false"><span id="watchPhase" role="status">연결 중…</span>
    </section>`
  function withRooms(html,worker=''){
    const dialog=readFileSync('src/rooms.html','utf8')
    const page=html
      .replace('</style>',()=>readFileSync('src/rooms.css','utf8')+'</style>')
      .replace('</body>',()=>(worker?dialog.replace(' 사진 인형도 보여요.',''):dialog)+'</body>')
      .replace('<main inert>',()=>'<main inert>'+watchPanel)
    if(worker)return page
      .replace('<div id="kickZone">',()=>peerKick+'<div id="kickZone">')
      .replace('<body data-trial>',`<body data-trial data-room-worker="${worker}">`)
      .replace('<button id="studio"',()=>roomButton+'<button id="studio"')
    return page.replace(/<aside>(<button id="machines">.*?<\/button>)/,`<aside><div class="machineRow">$1${roomButton}${peerKick}</div>`)
  }
  const worker=asset((await build({entryPoints:['src/trial-room-worker.ts'],write:false,bundle:true,minify:true})).outputFiles[0].contents,'js')
  // Only the trial selection is public. A new file gets a new URL.
  const trialScript=(await build({...game([],true),write:false})).outputFiles[0].contents
  const script=asset(trialScript,'js')
  const font=asset(readFileSync('dist/korean.woff2'),'woff2')
  writeFileSync('dist/try.html',withRooms(trialDocument(read('index.html'),script,font),worker))
  const {cpSync}=await import('node:fs')
  cpSync('node_modules/@mediapipe/tasks-vision/wasm','dist/wasm',{recursive:true})
  rmSync('dist/MinoClaw.html',{force:true})
  await build({entryPoints:['src/signin.ts'],outdir:'dist',bundle:true,minify:true})
  await build({entryPoints:['src/boot.ts'],outdir:'dist',bundle:true,minify:true,format:'esm',splitting:true})
  for (const file of ['signin.html','signin.css']) copy('src/'+file,'dist/'+file)
  writeFileSync('dist/index.html',withRooms(readFileSync('index.html','utf8')
    .replace('</title>', '</title><link rel="preload" as="script" href="/game.js">')
    .replace('url(korean.woff2)','local("Apple SD Gothic Neo SemiBold"),local("Noto Sans KR SemiBold"),url(korean.woff2)')
    .replace('<header>','<header inert>')
    .replace('<main><section id="view">','<main inert><section id="view"><div id="gameStatus" role="status">저장한 기록을 불러오고 있어요…</div>')
    .replace('<script src="game.js"></script>', '<script async type="module" src="/boot.js" onerror="document.getElementById(\'gameStatus\').textContent=\'게임을 불러오지 못했어요. 새로고침해 주세요.\'"></script><div id="trialForecast" hidden></div>')))
  const preview=readFileSync('src/preview.html','utf8')
  rmSync('dist/samples',{recursive:true,force:true})
  for(const folder of ['portraits','turns']){
   cpSync('stock/'+folder,'dist/'+folder,{recursive:true})
   rmSync('dist/'+folder+'/'+retiredId+'.webp',{force:true})
  }
  for(const id of [16,20])copy('stock/cloth/'+id+'.webp','dist/turns/cloth-'+id+'.webp')
  for(const url of Object.values(artwork)){
   const file=new URL(url).pathname.split('/').pop()
   copy('stock/art/'+file,'dist/turns/'+file)
  }
  writeFileSync('dist/preview.html',preview.replace('/*stockNames*/[]',JSON.stringify(stockNames.map((name,id)=>id===retiredId?null:name)))
    .replace('/*ganadiKeys*/[]',JSON.stringify(ganadiDesigns.map(([key])=>key))))
  // Prune only obsolete content-addressed assets from previous local
  // builds, after all replacements have been written successfully.
  for(const file of readdirSync('dist')){
   if(/^trial-[a-f0-9]{20}\.(js|webp|woff2)$/.test(file)&&!publicAssets.has(file))rmSync('dist/'+file)
  }
  writeFileSync('dist/_routes.json',JSON.stringify({version:1,include:['/*'],exclude:[]}))
}
