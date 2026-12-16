import {$} from './dom.js'
const columns=4,rows=5,perPage=columns*rows,capacity=520
export function putPrize(slots,name){
 let i=slots.indexOf(null)
 if(i<0){
  if(slots.length>=capacity)return
  i=slots.length
  slots.push(...Array(perPage).fill(null))
 }
 slots[i]=name
}
export function restoreShelves(collection,order,legacy){
 const names=[...collection.keys()],left=new Map(collection)
 const saved=Array.isArray(order)
 const source=saved?order.map(i=>names[i]):Array.isArray(legacy)?legacy:[]
 const slots=Array(Math.min(capacity,Math.max(perPage,Math.ceil(source.length/perPage)*perPage))).fill(null)
 for(let i=0;i<slots.length;i++){
  const name=source[i]
  if(left.get(name)>0){slots[i]=name;left.set(name,left.get(name)-1)}
 }
 if(!saved)for(const name of names)if(!slots.includes(name))putPrize(slots,name)
 return slots
}
export function shelfOrder(collection,slots){
 const names=[...collection.keys()]
 return slots.map(name=>names.indexOf(name))
}
export function gallery(show,trial,collection,images,slots,saveGame){
 const names=[...collection.keys()]
 let page=0,active=-1,editing=false,picked='',drag=null
 show(`<div id="display">
 <div class="between"><button id="toBook">‹ 도감</button><h2>내 진열장</h2><button id="shelfEdit">편집</button></div>
 <div id="shelfFrame"><div id="shelfWindow"><div id="shelves"></div></div><button id="loupe" hidden aria-label="확대 보기 닫기"></button></div>
 <div id="scaleBar"><button id="zoomLess" aria-label="축소">−</button><button id="zoomReset" aria-label="원래 크기">100%</button><button id="zoomMore" aria-label="확대">＋</button></div>
 <div class="between" id="pages"><button id="previous" aria-label="이전 진열장">‹</button><strong id="page"></strong><button id="next" aria-label="다음 진열장">›</button></div>
 <p id="guide" role="status"></p><div id="reserve"></div>
 <div class="between" id="shelfActions"><button id="clearSlot">보관함으로</button><button id="addShelf">진열장 추가</button></div>
 ${!trial&&window.claw?'<a href="/preview" target="_blank" rel="noopener noreferrer" style="display:block;color:#9ddaff;padding:14px">인형 시안 13종 보기 ↗</a>':''}
 <small id="saved"></small></div>`,'닫기')
 const viewport=$('shelfWindow'),shelf=$('shelves')
 let zoom=1,pinch=null,suppressUntil=0
 function scale(next,x=viewport.clientWidth/2,y=viewport.clientHeight/2){
  const before=zoom
  zoom=Math.max(1,Math.min(3,next))
  shelf.style.width=(100*zoom)+'%'
  viewport.scrollLeft=zoom===1?0:(viewport.scrollLeft+x)*zoom/before-x
  viewport.scrollTop=zoom===1?0:(viewport.scrollTop+y)*zoom/before-y
  $('zoomReset').textContent=Math.round(zoom*100)+'%'
  $('zoomLess').disabled=zoom===1;$('zoomMore').disabled=zoom===3
 }
 $('zoomLess').onclick=()=>scale(zoom-.5)
 $('zoomMore').onclick=()=>scale(zoom+.5)
 $('zoomReset').onclick=()=>scale(1)
 function touches(e){
  const [a,b]=e.touches,rect=viewport.getBoundingClientRect()
  return {x:(a.clientX+b.clientX)/2-rect.left,y:(a.clientY+b.clientY)/2-rect.top,d:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
 }
 viewport.addEventListener('touchstart',e=>{
  if(editing||e.touches.length!==2)return
  e.preventDefault();pinch=touches(e);pinch.zoom=zoom
 },{passive:false})
 viewport.addEventListener('touchmove',e=>{
  if(!pinch||e.touches.length!==2)return
  e.preventDefault()
  const now=touches(e)
  scale(pinch.zoom*now.d/pinch.d,now.x,now.y)
 },{passive:false})
 function stopPinch(){if(pinch)suppressUntil=Date.now()+450;pinch=null}
 viewport.ontouchend=viewport.ontouchcancel=stopPinch
 const loupe=$('loupe')
 loupe.onclick=()=>{loupe.hidden=true}
 function enlarge(name){
  if(Date.now()<suppressUntil)return
  const src=images.get(name)
  if(!src){$('guide').textContent=name+' · 이 기기에 인형 사진이 없어요.';return}
  const img=new Image();img.src=src;img.alt=name
  const label=document.createElement('strong')
  label.textContent=name+' · '+collection.get(name)+'개'
  loupe.replaceChildren(img,label,'눌러서 닫기')
  loupe.hidden=false;loupe.focus({preventScroll:true})
 }
 $('toBook').onclick=()=>$('book').click()
 $('shelfEdit').onclick=()=>{scale(1);editing=!editing;reset();draw()}
 $('previous').onclick=()=>{if(page>0){page--;draw()}}
 $('next').onclick=()=>{if(page+1<slots.length/perPage){page++;draw()}}
 $('clearSlot').onclick=()=>{if(active>=0){slots[active]=null;save()}}
 $('addShelf').onclick=()=>{
  if(slots.length>=capacity||slots.slice(-perPage).every(x=>!x))return
  page=slots.length/perPage;slots.push(...Array(perPage).fill(null))
  saveGame();draw()
 }
 function reset(){active=-1;picked=''}
 function save(){
  reset()
  const ok=saveGame()
  draw()
  if(!ok)$('saved').textContent='이 기기의 저장 공간을 확인해 주세요.'
 }
 function place(i){
  if(picked){
   const used=slots.filter(n=>n===picked).length
   if(used>=collection.get(picked))slots[slots.indexOf(picked)]=slots[i]
   slots[i]=picked;save()
  }else if(active>=0&&active!==i){
   ;[slots[active],slots[i]]=[slots[i],slots[active]]
   save()
  }else{
   active=active===i||!slots[i]?-1:i;draw()
  }
 }
 function item(name){
  const button=document.createElement('button')
  if(images.get(name)){
   const img=new Image();img.src=images.get(name);img.alt='';img.draggable=false
   button.append(img)
  }else button.textContent=name||''
  return button
 }
 function draw(){
  const reserve=$('reserve'),offset=page*perPage
  loupe.hidden=true
  const scroll=reserve.scrollLeft
  shelf.replaceChildren();reserve.replaceChildren()
  $('display').classList.toggle('editing',editing)
  $('shelfEdit').textContent=editing?'완료':'편집'
  $('shelfEdit').disabled=!names.length
  $('previous').disabled=!page;$('next').disabled=page+1===slots.length/perPage
  $('page').textContent='진열장 '+(page+1)+' / '+slots.length/perPage
  $('clearSlot').disabled=active<0
  $('addShelf').disabled=slots.length>=capacity||slots.slice(-perPage).every(x=>!x)
  for(let row=0;row<rows;row++){
   const board=document.createElement('div')
   for(let j=0;j<columns;j++){
    const i=offset+columns*row+j,name=slots[i],button=item(name)
    button.dataset.index=String(i)
    button.className=name?'occupied':'vacant'
    button.setAttribute('aria-label',(i+1)+'번 '+(name||'빈자리'))
    button.setAttribute('aria-pressed',String(active===i))
    button.onclick=()=>{
     if(editing)place(i)
     else if(name)enlarge(name)
    }
    button.onpointerdown=e=>{
     if(!editing||!name||!e.isPrimary||picked||e.button!==0)return
     button.setPointerCapture(e.pointerId)
     drag={x:e.clientX,y:e.clientY}
    }
    button.onpointermove=e=>{
     if(!drag||!button.hasPointerCapture(e.pointerId))return
     const x=e.clientX-drag.x,y=e.clientY-drag.y
     if(Math.hypot(x,y)<6&&!drag.moved)return
     drag.moved=true
     button.style.cssText='z-index:5;pointer-events:none;transform:translate('+x+'px,'+y+'px)'
    }
    button.onpointercancel=()=>{drag=null;button.style.cssText=''}
    button.onpointerup=e=>{
     if(drag?.moved){
      const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-index]')
      button.onclick=null
      if(target&&shelf.contains(target)){active=i;place(Number(target.getAttribute('data-index')))}
      else draw()
     }
     drag=null
    }
    board.append(button)
   }
   shelf.append(board)
  }
  $('guide').textContent=!names.length?'첫 인형을 뽑으면 이곳에 진열돼요.':!editing?
   names.length+'종 수집  ·  '+slots.filter(Boolean).length+'개 진열 중':
   active>=0||picked?(picked||slots[active])+' · 옮길 자리를 누르세요.':'인형을 끌거나 아래에서 골라 자리를 누르세요.'
  $('saved').textContent=trial?'체험 종료 시 초기화돼요.':window.claw?'진열 순서도 계정에 저장돼요.':'이 브라우저에 저장돼요.'
  if(!editing)return
  for(const name of names){
   const button=item(name)
   const available=collection.get(name)-slots.filter(x=>x===name).length
   const label=document.createElement('span')
   label.textContent=name
   const count=document.createElement('small')
   count.textContent=available?'보관 '+available+'개':'진열 중'
   button.append(label,count)
   button.setAttribute('aria-pressed',String(picked===name))
   button.onclick=()=>{active=-1;picked=picked===name?'':name;draw()}
   reserve.append(button)
  }
  reserve.scrollLeft=scroll
 }
 draw();scale(1)
}
