// Download only public, visible directory metadata. No character artwork.
import {labels} from './sanrio-picks.js'
import {readFile,writeFile} from 'node:fs/promises'
const entries=[]
const source='https://www.sanrio.co.jp/wp-json/wp/v2/characters'
for(let page=1;;page++){
 let rows
 if(process.argv[2]){
  rows=JSON.parse(await readFile(process.argv[2]+page+'.json','utf8'))
 }else{
  const res=await fetch(source+'?per_page=100&page='+page+'&_fields=id,slug,title,link,acf.name,acf.en_name,acf.debut,acf.invisible',{signal:AbortSignal.timeout(30000)})
  if(!res.ok)throw Error('산리오 목록 조회 실패 '+res.status)
  rows=await res.json()
 }
 for(const {id,slug,title,link,acf} of rows){
  if(acf.invisible||!Object.hasOwn(labels,slug))continue
  if(!Number.isInteger(id)||!/^https:\/\/www\.sanrio\.co\.jp\/characters\/[a-z0-9_-]+\/$/.test(link))throw Error('링크 확인 필요 '+slug)
  const clean=v=>String(v||'').replace(/<[^>]*>/g,'').replaceAll('&amp;','&').replaceAll('&#8217;',"'").trim()
  entries.push({id,slug,ja:clean(acf.name||title.rendered),en:clean(acf.en_name),year:clean(acf.debut),link})
 }
 if(rows.length<100)break
}
if(entries.length!==Object.keys(labels).length||!Object.keys(labels).every(k=>entries.some(e=>e.slug===k))||!entries.some(e=>e.slug==='hellokitty')||new Set(entries.map(e=>e.id)).size!==entries.length)throw Error('목록 검증 실패')
await writeFile('sanrio.json',JSON.stringify(entries,null,1))
console.log('산리오 공개 항목',entries.length)
