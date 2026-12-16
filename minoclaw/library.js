import {square} from './scan-review.js'
import {storageKey} from './storage.js'

async function request(url,method='GET',data=undefined){
 const r=await fetch(url,{method,headers:{'content-type':'application/json'},body:JSON.stringify(data)})
 const value=await r.json()
 if(!r.ok)throw Error(value.error||'요청을 처리하지 못했어요.')
 return value
}
export function library(root,designs,place,restore){
 const account=window.claw?.user
 const url='/api/studio?user='+encodeURIComponent(account||'')
 const persist=list=>{localStorage[storageKey('minoStudio')]=JSON.stringify(list)}
 const add=(parent,tag,text='')=>{
  const el=document.createElement(tag);el.textContent=text;parent.append(el);return el
 }
 function button(parent,text,action){
  const b=add(parent,'button',text)
  b.onclick=async()=>{
   b.disabled=true
   try{await action(b)}catch(e){
    const msg=add(parent,'p',e.name==='QuotaExceededError'?'브라우저 저장 공간이 부족해요.':e.message)
    msg.role='alert'
   }finally{b.disabled=false}
  }
  return b
 }
 function sheet(row,d){
  const picture=add(row,'img')
  picture.className='sheet';picture.alt='왼쪽 옆면, 뒷면, 오른쪽 옆면 예상 이미지';picture.src=d.views
 }
 function local(d,i){
  const row=document.createElement('section')
  root.prepend(row)
  const entry=button(row,d.name+' · 기계에 넣기',()=>place(i))
  const img=new Image();img.src=d.src;entry.prepend(img)
  if(!account)return
  const controls=add(row,'div');controls.className='tools'
  if(d.views)sheet(row,d)
  else button(controls,'다른 각도 만들기',async b=>{
   if(!confirm('이 인형과 게임 참고 이미지를 Google Gemini에 보내 양옆과 뒷면을 한 장으로 만들어요. API 비용이 발생할 수 있고 가려진 부분은 추정해요.'))return
   b.textContent='만드는 중…'
   try{
    await img.decode()
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=512
    const c=canvas.getContext('2d');c.drawImage(img,0,0,512,512)
    const {image}=await request('/api/plush','POST',{forUser:account,views:true,subject:canvas.toDataURL().split(',')[1],style:await square(restore.style,384)})
    const result=new Image();result.src='data:'+image.mimeType+';base64,'+image.data
    await result.decode()
    const factor=Math.min(1,1200/result.width,1200/result.height)
    canvas.width=Math.round(result.width*factor);canvas.height=Math.round(result.height*factor)
    c.drawImage(result,0,0,canvas.width,canvas.height)
    d.views=canvas.toDataURL('image/webp',.88)
    b.remove();sheet(row,d);save.textContent='계정에 저장'
    persist(designs)
   }finally{b.textContent='다른 각도 만들기'}
  })
  const save=button(controls,'계정에 저장',async b=>{
   if(!confirm('잘라낸 인형 이미지, 이름, 장식과 생성한 각도 이미지를 이 계정에 저장할까요?'))return
   d.id??=crypto.randomUUID()
   await request(url+'&id='+d.id,'PUT',d)
   b.textContent='계정에 저장됨';persist(designs)
  })
 }
 designs.forEach(local)
 if(!account)return
 const cloud=add(root,'section')
 button(cloud,'계정에 저장한 인형',async()=>{
  const {items}=await request(url)
  list.replaceChildren()
  if(!items.length)add(list,'p','계정에 저장한 인형이 없어요.')
  for(const {id,name} of items){
   const bar=add(list,'div');bar.className='tools'
   button(bar,name+' · 가져오기',async b=>{
    const d=await request(url+'&id='+id)
    if(!root.isConnected)return
    const old=designs.findIndex(item=>item.id===id)
    if(old<0){
     persist([...designs,d]);restore.add(d);local(d,designs.length-1)
    }else if(d.views&&!designs[old].views){
     designs[old].views=d.views;persist(designs);sheet(list,d)
    }
    b.textContent='내 인형에 있어요'
   })
   button(bar,'삭제',async()=>{
    if(!confirm('계정에 저장한 인형만 삭제할까요? 기기에는 남아요.'))return
    await request(url+'&id='+id,'DELETE');bar.remove()
   })
  }
 })
 const list=add(cloud,'div')
}
