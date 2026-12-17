import {replayInfo} from './attempts.js'
import {GIFEncoder,quantize,applyPalette} from 'gifenc'

// Consume only the rendered game canvas. No account data, camera
// originals, sound, DOM overlays or server round trip are involved.
export function gifCapture(scene,tries=0,won=true){
 const {caption,name}=replayInfo(tries,won)
 const surface=document.createElement('canvas')
 const ratio=Math.min(1,448/Math.max(scene.clientWidth,scene.clientHeight))
 const w=surface.width=Math.round(scene.clientWidth*ratio)
 const h=surface.height=Math.round(scene.clientHeight*ratio)
 const ctx=surface.getContext('2d',{willReadFrequently:true})
 let gif=GIFEncoder()
 return {
  add(delay){
   ctx.fillStyle='#152333';ctx.fillRect(0,0,w,h)
   ctx.drawImage(scene,0,0,w,h)
   // Burn the caption into the GIF itself, including its still preview.
   if(caption){
    ctx.save()
    const size=Math.max(12,Math.min(18,Math.round(w/21)))
    ctx.font='600 '+size+'px kr,system-ui,sans-serif'
    const width=Math.min(w-16,Math.ceil(ctx.measureText(caption).width)+34)
    const left=(w-width)/2
    ctx.fillStyle='rgba(11,25,44,.94)'
    ctx.beginPath();ctx.roundRect(left,10,width,size+18,18);ctx.fill()
    ctx.strokeStyle='#76ecff';ctx.lineWidth=1.5;ctx.stroke()
    ctx.fillStyle='#fff';ctx.textBaseline='middle';ctx.textAlign='center'
    ctx.fillText(caption,w/2,20+size/2,width-18)
    ctx.restore()
   }
   const pixels=ctx.getImageData(0,0,w,h).data
   const palette=quantize(pixels,192,{format:'rgb444'})
   const indexed=applyPalette(pixels,palette,'rgb444')
   gif.writeFrame(indexed,w,h,{palette,delay,repeat:0})
  },
  finish(){
   gif.finish()
   return new File([gif.bytesView()],name,{type:'image/gif'})
  },
  dispose(){
   gif=null
   surface.width=surface.height=0
  }
 }
}

export function previewGif(file,show,tries=0,won=true){
 const shareData={files:[file]}
 const mobile=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>1
 let canShare=false
 try{canShare=!!navigator.share&&!!navigator.canShare?.(shareData)}catch{}
 const native=mobile&&canShare
 const hint=native?'공유 창에서 이미지 저장을 선택하세요. 저장 항목이 없으면 파일 저장을 눌러 주세요.':
  mobile?'GIF를 길게 눌러 사진에 저장하거나 파일로 내려받으세요.':'Ctrl+C로 복사한 뒤 대화창에 Ctrl+V로 붙여넣으세요. 움직임이 보이지 않으면 GIF 파일을 첨부하세요.'
 show('<section id="gifPreview"><h2>뽑기 다시보기</h2><img alt="방금 플레이한 뽑기 장면"><div id="gifActions">'+
  (canShare?'<button id="shareFile">'+(native?'저장·공유':'공유')+'</button>':'')+
  '<a id="saveFile" download="MinoClaw-replay.gif">'+(mobile?'파일 저장':'GIF 저장')+'</a><button id="copyFile">복사</button></div>'+
  '<p id="copyStatus" role="status">'+hint+'</p></section>','닫기')
 const modal=/** @type {HTMLDialogElement} */ (document.querySelector('#modal'))
 const preview=modal.querySelector('#gifPreview')
 const link=/** @type {HTMLAnchorElement} */(preview.querySelector('#saveFile'))
 const image=preview.querySelector('img')
 const status=preview.querySelector('#copyStatus')
 const url=URL.createObjectURL(file)
 image.src=url;link.href=url;link.download=file.name
 const {caption}=replayInfo(tries,won)
 if(native)preview.classList.add('nativeSave')
 if(caption){
  preview.querySelector('h2').textContent=caption
  image.alt=caption+' 뽑기 다시보기'
 }
 const reader=new FileReader()
 // A mobile share or download needs the file only. Avoid creating a
 // second, base64-encoded copy unless the user asks to copy it.
 function prepareCopy(){
  if(reader.readyState===FileReader.EMPTY)reader.readAsDataURL(file)
 }
 if(!mobile)prepareCopy()
 const message='복사했어요. 대화창에 붙여넣으세요. 움직임이 보이지 않으면 GIF 파일을 첨부하세요.'
 // Some browsers only expose HTML and PNG to the system clipboard.
 // Embed the complete GIF in rich text so compatible apps keep all frames.
 const markup=()=>'<img alt="미노클로 다시보기" src="'+reader.result+'">'
 const copy=e=>{
  if(!preview.isConnected||!modal.open||!reader.result||!e.clipboardData)return
  if(window.getSelection()?.toString())return
  e.preventDefault()
  e.clipboardData.setData('text/html',markup())
  status.textContent=message
 }
 const events=new AbortController()
 const options={signal:events.signal}
 document.addEventListener('copy',copy,options)
 const button=/** @type {HTMLButtonElement} */(preview.querySelector('#copyFile'))
 const shortcut=e=>{
  if(!modal.open||!preview.isConnected||!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey||
   e.key.toLowerCase()!=='c'||window.getSelection()?.toString())return
  e.preventDefault()
  if(!e.repeat)button.click()
 }
 document.addEventListener('keydown',shortcut,options)
 button.addEventListener('click',async()=>{
  try{
   prepareCopy()
   if(reader.readyState===FileReader.LOADING)
    await new Promise(resolve=>reader.addEventListener('loadend',resolve,{once:true}))
   if(!preview.isConnected||!modal.open)return
   if(!reader.result)throw Error()
   const formats={'text/html':new Blob([markup()],{type:'text/html'})}
   if(ClipboardItem.supports?.('image/gif'))formats['image/gif']=file
   else if(image.naturalWidth){
    const still=document.createElement('canvas')
    still.width=image.naturalWidth;still.height=image.naturalHeight
    still.getContext('2d').drawImage(image,0,0)
    formats['image/png']=new Promise((resolve,reject)=>still.toBlob(blob=>blob?resolve(blob):reject()))
   }
   await navigator.clipboard.write([new ClipboardItem(formats)])
   status.textContent=message
  }catch{
   if(preview.isConnected&&modal.open&&!document.execCommand('copy'))status.textContent='복사를 사용할 수 없어요. '+link.textContent+'을 눌러 주세요.'
  }
 },options)
 preview.querySelector('#shareFile')?.addEventListener('click',async()=>{
  try{await navigator.share(shareData)}
  catch(e){
   if(e.name==='AbortError')return
   status.textContent='공유 창을 열 수 없어요. '+link.textContent+'을 눌러 주세요.'
   if(native&&preview.isConnected){preview.classList.remove('nativeSave');link.focus()}
  }
 },options)
 modal.addEventListener('close',()=>{
  events.abort()
  if(reader.readyState===FileReader.LOADING)reader.abort()
  image.removeAttribute('src');link.removeAttribute('href');URL.revokeObjectURL(url)
  preview.remove()
 },{once:true})
}
