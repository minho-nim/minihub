import {$} from './dom.js'
import {storageKey} from './storage.js'

let layout
export function gallery(show,trial,collection,images){
 const key=storageKey('display1')
 if(!layout&&!trial){
  try{layout=JSON.parse(localStorage.getItem(key))}catch{}
 }
 const names=[...collection.keys()].filter(name=>collection.get(name)>0)
 const initial=Array.isArray(layout)?layout:names
 const left=new Map(collection)
 layout=Array.from({length:6},(_,i)=>{
  const name=initial[i]
  if(!(left.get(name)>0))return null
  left.set(name,left.get(name)-1)
  return name
 })
 show(`<div id="display"><div class="between"><h2>수집 전시실</h2><button id="toBook">도감</button></div>
 <div id="shelves"></div><p id="guide" role="status"></p><div id="reserve"></div>
 <small id="saved"></small></div>`,'닫기')
 $('toBook').onclick=()=>$('book').click()
 $('saved').textContent=trial?'체험이 끝나면 진열이 초기화돼요.':'진열 순서는 이 브라우저에 저장돼요.'
 let active=0
 function save(){
  if(!trial)try{localStorage.setItem(key,JSON.stringify(layout))}
  catch{$('saved').textContent='진열 순서를 저장할 수 없어요.'}
  draw()
 }
 function item(name){
  const button=document.createElement('button')
  if(images.get(name)){
   const img=new Image()
   img.src=images.get(name);img.alt=''
   button.append(img)
  }
  return button
 }
 function draw(){
  $('shelves').replaceChildren()
  $('reserve').replaceChildren()
  layout.forEach((name,i)=>{
   const slot=item(name)
   slot.setAttribute('aria-label',(i+1)+'번 '+(name||'빈자리'))
   slot.setAttribute('aria-pressed',String(i===active))
   const label=document.createElement('span')
   label.textContent=name?.split(' · ')[0]||String(i+1).padStart(2,'0')
   slot.append(label)
   slot.onclick=()=>{active=i;draw();$('shelves').querySelectorAll('button')[i].focus()}
   $('shelves').append(slot)
  })
  const current=layout[active]
  $('guide').textContent=!names.length?'첫 인형을 뽑으면 여기에 진열할 수 있어요.':
   (active+1)+'번 · '+(current||'빈자리')+' · 인형 선택'
  for(const name of names){
   const button=item(name)
   const used=layout.filter(x=>x===name).length
   const count=collection.get(name)
   button.append(name+' ('+used+'/'+count+')')
   button.disabled=name===current
   button.onclick=()=>{
    if(used===count)layout[layout.indexOf(name)]=current
    layout[active]=name
    save()
   }
   $('reserve').append(button)
  }
  $('emptySlot')?.remove()
  if(current){
   const clear=document.createElement('button')
   clear.id='emptySlot'
   clear.textContent='자리 비우기'
   clear.onclick=()=>{layout[active]=null;save()}
   $('reserve').after(clear)
  }
 }
 draw()
}
