// Refresh text-only references. A missing identity stops the refresh so that
// a new product or redirect never silently replaces an unrelated character.
import {readFile,writeFile,rename} from 'node:fs/promises'
import {picks} from '../picks.js'
const saved=process.argv[2]
async function get(file,url){
 if(saved)return JSON.parse(await readFile(saved+'/'+file+'.json','utf8'))
 const response=await fetch(url,{signal:AbortSignal.timeout(20000)})
 if(!response.ok)throw Error(url+' '+response.status)
 return response.json()
}
const rows=[]
const names=series=>picks[series].map(s=>s.split('|')[0])
const amiibo='https://raw.githubusercontent.com/N3evin/AmiiboAPI/master/database/amiibo.json'
const amiibos=Object.entries((await get('amiibo',amiibo)).amiibos)
for(const [series,aliases] of [
 ['동물의 숲','Isabelle|Tom Nook|Marshal|Raymond|Sasha|Timmy|Tommy - Uniform|Blathers|Celeste|Audie|Whitney|Stitches|Flurry'],
 ['별의 커비','Kirby|Waddle Dee|Meta Knight|King Dedede']
]){
 for(const [i,name] of names(series).entries()){
  const en=aliases.split('|')[i]
  const found=amiibos.filter(([,a])=>a.name===en&&a.release.jp).sort((a,b)=>a[1].release.jp.localeCompare(b[1].release.jp))
  if(!found.length)throw Error(name)
  const [code,a]=found[0]
  rows.push({name,series,en:en.split(' - ')[0],kind:'product',provider:'AmiiboAPI',note:'일본 발매 '+a.release.jp,link:'https://www.amiiboapi.com/api/amiibo/?head='+code.slice(2,10)+'&tail='+code.slice(10)})
 }
}
for(const [series,provider,file,url,aliases] of [
 ['치이카와','치이카와 마켓','chi250','https://chiikawamarket.jp','ちいかわ|ハチワレ|うさぎ|モモンガ|くりまんじゅう|ラッコ|シーサー|古本屋|でかつよ|鎧さん'],
 ['나가노 캐릭터','나가노 마켓','nag250','https://nagano-market.jp','ナガノのくま|もぐらコロッケ|パグ'],
 ['피너츠','Peanuts Store','peanuts','https://www.peanuts.store','Snoopy|Woodstock|Charlie Brown']
]){
 const data=await get(file,url+'/products.json'+(file==='peanuts'?'':'?limit=250'))
 for(const [i,name] of names(series).entries()){
  const alias=aliases.split('|')[i]
  const matches=data.products.filter(p=>file==='peanuts'?p.title.includes(alias):p.tags.includes(alias))
  const item=matches.find(p=>p.title.includes(alias)&&/マスコット|ぬいぐるみ|Plush/.test(p.title))||matches.find(p=>p.title.includes(alias))||matches[0]
  if(!item?.handle)throw Error('상품 확인 필요 '+name)
  rows.push({name,series,[file==='peanuts'?'en':'ja']:alias,kind:'product',provider,note:'관련 상품',link:url+'/products/'+encodeURIComponent(item.handle)})
 }
}
const wiki=[
 ['짱구는 못말려','List_of_Crayon_Shin-chan_characters','Q497229'],
 ['도라에몽','List_of_Doraemon_characters','Q1209851'],
 ['카카오프렌즈','Kakao_Friends','Q20445497'],
 ['몰랑이','Molang','Q25093816'],
 ['캐치! 티니핑','Catch!_Teenieping','Q87728534'],
 ['젤리캣','Jellycat','Q122329245'],
 ['더 몬스터즈','Pop_Mart','Q97180096'],
 ['짱구는 못말려','Shinnosuke_Nohara','Q608166','짱구'],
 ['도라에몽','Doraemon_(character)','Q1186309','도라에몽'],
 ['도라에몽','Nobita_Nobi','Q1367960','진구']
]
for(const [series,page,qid,person] of wiki){
 const data=await get(page,'https://en.wikipedia.org/api/rest_v1/page/summary/'+page)
 const link=data.content_urls.desktop.page
 if(data.wikibase_item!==qid||!link.startsWith('https://en.wikipedia.org/wiki/'))throw Error(page)
 for(const name of names(series)){
  if(person?name!==person:wiki.some(w=>w[0]===series&&w[3]===name))continue
  rows.push({name,series,kind:person?'profile':'series',provider:'위키백과',note:data.title,link})
 }
}
if(new Set(rows.map(r=>r.name)).size!==rows.length||rows.length!==63)throw Error('목록 확인 필요 '+rows.length)
const dest=new URL('./directory.json',import.meta.url),tmp=new URL('./directory.tmp',import.meta.url)
await writeFile(tmp,JSON.stringify(rows,null,2)+'\n')
await rename(tmp,dest)
console.log(rows.length+'종 갱신')
