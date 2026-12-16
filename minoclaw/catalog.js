import artwork from './stock/art.json' with {type:'json'}
import records from './sanrio.json' with {type:'json'}
import {labels} from './sanrio-picks.js'
const norm=v=>v.normalize('NFKC').toLowerCase().replace(/[\s.'’_-]/g,'')
const order=Object.keys(labels)
/** @type {Array<{series:string,name:string,key:string,id?:number,en?:string,ja?:string,year?:string,link?:string,types?:string}>} */
export const catalog=records.filter(r=>Object.hasOwn(labels,r.slug)).map(r=>{
 const ko=labels[r.slug]||''
 const name=ko.split('|')[0]||r.en||r.ja
 return {...r,series:"산리오",name,key:norm([ko,r.slug,r.ja,r.en].join('|')),order:ko?order.indexOf(r.slug):999}
}).sort((a,b)=>a.order-b.order)
import species from './species.json' with {type:'json'}
import {picks} from './picks.js'
import {lookup} from './dex.js'
import candidates from './stock/candidates.json' with {type:'json'}
import directory from './stock/directory.json' with {type:'json'}
const sources=new Map(directory.map(item=>[item.series+'|'+item.name,item]))
const saved=new Map(candidates.map(row=>[row.name,row]))
const terms={Reptile:'파충류형',Beast:'짐승형',Mammal:'포유류형',Child:'성장기',Vaccine:'백신',Data:'데이터',Free:'프리'}
const translate=list=>list.map(value=>terms[value]||value).join(' · ')
for(const [id,name,en,types] of /** @type {[number,string,string,string][]} */(species))catalog.push({id,name,en,types,series:'포켓몬',key:norm(name+'|'+en)})
for(const [series,names] of Object.entries(picks)){
 for(const aliases of names)catalog.push({series,name:aliases.split('|')[0],key:norm(aliases)})
}
for(const row of catalog){
 const source=sources.get(row.series+'|'+row.name)
 if(source)row.key+='|'+norm([source.en,source.ja].join('|'))
 const meta=saved.get(row.name)
 if(meta){
  row.en??=meta.sourceName
  row.key+='|'+norm(meta.sourceName)
 }
}
// Prize plush lines, not sales rankings. See docs/plush-sources.md.
const plush=['흰둥이','피카츄','아구몬','꼬부기','치이카와','파닥몬','부리부리대마왕','잠만보','우파','고라파덕','망나뇽','테일몬','짱구','하치와레','우사기','파피몬','이브이']
const priority=new Map(plush.map((name,i)=>[name,i]))
catalog.sort((a,b)=>(priority.get(a.name)??999)-(priority.get(b.name)??999))
export const series=[...new Set(catalog.map(r=>r.series))]
export function search(value,group=''){
 const q=norm(value).replace(/^#/,'').replace(/^(모동숲|동숲)$/,'동물의숲')
 return catalog.filter(r=>(!group||r.series===group||(group==="saved"&&saved.has(r.name)))&&(r.key.includes(q)||norm(r.series).includes(q)||(r.types&&Number(q)===r.id)))
}
export function openCatalog(node,back){
 node.innerHTML='<h2>봉제인형 이름 찾기</h2><div class="dex san"><select aria-label="작품 선택"><option value="">전체 작품</option><option value="saved">저장된 API 정보 ('+candidates.length+'종)</option></select><input type="search" placeholder="이름, 작품명, 포켓몬 번호" aria-label="캐릭터 검색"><section aria-live="polite"></section><div class="results"></div><small id="matches"></small><button id="back">인형 도감으로</button></div>'
 const list=node.querySelector('.results'),box=node.querySelector('section'),input=node.querySelector('input'),select=node.querySelector('select')
 for(const group of series)select.add(new Option(group,group))
 function pick(r){
  for(const b of list.children)b.classList.toggle('picked',b.textContent===r?.name)
  box.replaceChildren()
  if(!r){box.textContent='검색 결과가 없어요.';return}
  const title=document.createElement('strong'),detail=document.createElement('small')
  title.textContent=r.name
  detail.textContent=[r.series,r.en,r.ja,r.year&&r.year+'년 데뷔'].filter(Boolean).join(' · ')
  if(artwork[r.name]){
   const img=new Image()
   img.alt=r.name+' 원화'
   img.src=artwork[r.name]
   img.style.cssText='display:block;width:112px;height:90px;object-fit:contain;background:white;border-radius:8px;margin:0 auto 8px'
   box.append(img)
  }
  box.append(title,detail)
  const meta=saved.get(r.name)
  if(meta){
   const info=document.createElement('small'),source=document.createElement('a')
   const pokemon=meta.provider==='pokeapi'
   info.textContent=pokemon?[r.types,meta.heightM+' m',meta.weightKg+' kg'].join(' · '):
    [translate(meta.levels),translate(meta.types),translate(meta.attributes)].join(' / ')
   source.textContent=(pokemon?'PokéAPI':'Digi-API')+' #'+meta.id+' ↗'
   source.href=meta.endpoint;source.target='_blank';source.rel='noopener noreferrer'
   box.append(info,source)
   return
  }
  const entry=sources.get(r.series+'|'+r.name)
  if(entry){
   const a=document.createElement('a'),note=document.createElement('small')
   note.textContent=entry.note
   a.href=entry.link;a.rel='noopener noreferrer';a.target='_blank'
   a.textContent=entry.provider+(entry.kind==='series'?' 작품 정보':entry.kind==='product'?' 상품 정보':' 프로필')+' ↗'
   box.append(note,a)
  }
  if(r.link){
   const a=document.createElement('a')
   a.href=r.link;a.rel='noopener noreferrer';a.target='_blank';a.textContent='공식 프로필 ↗';box.append(a)
  }
  if(r.types){
   const status=document.createElement('small')
   status.textContent=r.types
   title.textContent='#'+String(r.id).padStart(4,'0')+' '+r.name
   box.append(status);if(document.body.hasAttribute("data-trial"))return
   lookup(r.id).then(info=>status.textContent=info).catch(()=>{})
  }
 }
 function filter(){
  list.replaceChildren()
  const rows=search(input.value,select.value)
  for(const r of rows){
   const b=document.createElement('button')
   b.textContent=r.name;b.onclick=()=>pick(r);list.append(b)
  }
  list.scrollTop=0
  node.querySelector('#matches').textContent=rows.length+'종 · 스캔할 때 이름으로 쓸 수 있어요.'
  pick(rows[0])
 }
 select.onchange=()=>{input.value='';filter()}
 input.oninput=filter;node.querySelector('#back').onclick=back
 filter()
}
