// Only the transparent WebGL machine is sampled, immediately after rendering.
// No screen, camera, audio, account UI, controls or spectators are captured.
const phases=['idle','aim','lower','close','raise','carry','release','return','win','miss','replay','spin','press']
const labels=['대기 중','조준 중','집게 하강 중','집는 중','들어 올리는 중','옮기는 중','집게 여는 중','돌아오는 중','뽑기 성공!','아쉬워요','다시보기','회전 중','클립 누르는 중']
type Frame={machine:number;phase:number;image:Blob;height:number;blend:number}
type Ticket={id:string;key:string;code:string}
type Connection=Ticket & {host:boolean; cipher:CryptoKey; seq:number; viewers:number; last:number; kicks:number; lastHit:string}
const byId=(id:string)=>document.getElementById(id)!
class RoomError extends Error {}

// The page retains connect-src 'none' during ordinary play. A dedicated worker
// can reach the single room endpoint, and has no access to the DOM.
let worker:Worker|undefined
function guestRequest(path:string,headers:Record<string,string>,body:Blob|undefined,signal:AbortSignal){
 const transport=worker??=new Worker(path)
 return new Promise<Response>((resolve,reject)=>{
  const {port1,port2}=new MessageChannel()
  const close=()=>{port1.close();signal.removeEventListener('abort',abort)}
  const abort=()=>{close();reject(Error())}
  signal.addEventListener('abort',abort)
  port1.onmessage=({data})=>{
   close()
   if(!data)return reject(Error())
   resolve(new Response(data.status===204?null:data.bytes,{status:data.status,
    headers:{'x-room-seq':data.seq??'','x-room-hit':data.hit??''}}))
  }
  transport.postMessage({headers,body},[port2])
 })
}

async function request(action:string,room?:Ticket,seq=0,body?:Blob,code?:string,kicks=0){
 const headers:Record<string,string>={'x-room-action':action,'x-room-scope':'shared'}
 if(kicks)headers['x-room-kicks']=String(kicks)
 if(room){
  headers['x-room-id']=room.id
  headers['x-room-key']=room.key
  headers['x-room-seq']=String(seq)
 }
 if(code)headers['x-room-code']=code
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000)
 try{
  const path=document.body.dataset.roomWorker
  const r=path?await guestRequest(path,headers,body,controller.signal):await fetch('/api/rooms',{method:'POST',body,headers,cache:'no-store',
    signal:controller.signal,keepalive:action==='end'||action==='leave'})
  if(r.status>=400&&r.status<500){
   if(r.status===401||r.status===403)throw new RoomError(path?'체험판을 새로 열어 주세요.':'다시 로그인해 주세요.')
   if(r.status===429)throw new RoomError('입력이 너무 많아요. 1분 후 다시 시도해 주세요.')
   throw new RoomError(action==='join'?'방 코드를 확인해 주세요. 방이 닫혔을 수도 있어요.':'방 연결이 종료됐어요.')
  }
  if(!r.ok)throw Error()
  return r
 }finally{clearTimeout(timeout)}
}

async function roomCipher(code:string,id:string){
 const enc=new TextEncoder()
 const key=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt:enc.encode(id),iterations:150000,hash:'SHA-256'},key,
  {name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}

// A short batch keeps request volume independent of the rendering rate.
// Only the newest packet is retained. Stale samples are never queued up.
async function pack(frames:Frame[],r:Connection){
 const iv=crypto.getRandomValues(new Uint8Array(12)),parts:BlobPart[]=[]
 for(const {image,phase,height,blend,machine} of frames){
  parts.push(new Uint8Array([machine,phase,image.size>>8,image.size&255,Math.round(height*256)>>8,Math.round(height*256)&255,Math.round(blend*255)]),image)
 }
 const bytes=await new Blob(parts).arrayBuffer()
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(String(r.seq))},r.cipher,bytes)
 return new Blob([iv,data],{type:'application/octet-stream'})
}
async function unpack(bytes:ArrayBuffer,r:Connection,seq:number){
 const data=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),
  additionalData:new TextEncoder().encode(String(seq))},r.cipher,bytes.slice(12)))
 const frames:Frame[]=[]
 for(let i=0;i<data.length;){
  const machine=data[i++],phase=data[i++],size=(data[i++]<<8)|data[i++]
  const height=((data[i++]<<8)|data[i++])/256,blend=data[i++]/255
  const type=data[i]===82?'image/webp':data[i]===137?'image/png':''
  if(machine>4||!labels[phase]||!type||!height||size<12||size+i>data.length||frames.length>=6)throw Error()
  frames.push({machine,phase,height,blend,image:new Blob([data.slice(i,i+size)],{type})})
  i+=size
 }
 return frames
}

// A compact monitor can be moved within the glass, clear of both the
// top view controls and the coin/stick panel. Equal panes share a grid.
function watchLayout(panel:HTMLElement,fit:()=>void){
 const view=byId('view'),size=byId('watchSize'),fold=byId('foldWatch')
 const mobile=matchMedia('(max-width:1100px),(max-height:550px)')
 let drag:{id:number;x:number;y:number}|undefined
 function place(x?:number,y?:number){
  if(panel.hidden||!mobile.matches||document.body.hasAttribute('data-twins')){
   panel.style.left=panel.style.top=''
   return
  }
  const box=view.getBoundingClientRect(),parent=panel.parentElement!.getBoundingClientRect()
  const top=box.top+box.height*.03+52
  panel.style.setProperty('--watch-height',Math.max(40,box.bottom-top-118)+'px')
  const left=Math.max(box.left+4,Math.min(x??box.left+10,box.right-panel.offsetWidth-4))
  const bottom=box.bottom-44-panel.offsetHeight
  panel.style.left=left-parent.left+'px'
  panel.style.top=Math.max(top,Math.min(y??top,bottom))-parent.top+'px'
 }
 panel.onpointerdown=e=>{
  if(!mobile.matches||e.button||document.body.hasAttribute('data-twins')||(e.target as Element).closest('button'))return
  const box=panel.getBoundingClientRect()
  drag={id:e.pointerId,x:e.clientX-box.left,y:e.clientY-box.top}
  panel.setPointerCapture(e.pointerId)
 }
 panel.onpointermove=e=>{if(drag?.id===e.pointerId)place(e.clientX-drag.x,e.clientY-drag.y)}
 panel.onlostpointercapture=()=>{drag=undefined}
 function setFolded(folded:boolean){
  panel.toggleAttribute('data-folded',folded)
  fold.setAttribute('aria-expanded',String(!folded))
  fold.ariaLabel=folded?'관전 펼치기':'관전 접기'
  fold.textContent=folded?'+':'−'
 }
 fold.onclick=()=>{
  const box=panel.getBoundingClientRect()
  setFolded(!panel.hasAttribute('data-folded'))
  place(box.left,box.top)
 }
 function twins(enabled:boolean){
  document.body.toggleAttribute('data-twins',enabled)
  setFolded(false)
  size.ariaLabel=size.title=enabled?'작은 관전 화면으로 보기':'같은 크기로 보기'
  size.setAttribute('aria-pressed',String(enabled))
  size.querySelector('path')!.setAttribute('d',enabled?'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5':'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5')
  place();fit()
 }
 size.onclick=()=>twins(!document.body.hasAttribute('data-twins'))
 new ResizeObserver(()=>place()).observe(view)
 return ()=>twins(false)
}

// Throttle the outgoing stream first when rendering is already expensive.
export function sampleBudget(ms:number){
 if(ms>75)return {interval:Math.min(1000,Math.max(320,ms*1.65)),pixels:304}
 if(ms>32)return {interval:215,pixels:368}
 return {interval:145,pixels:456}
}

export function rooms(canvas:HTMLCanvasElement,redraw:()=>void,
 heightFor:(w:number,h:number,blend:number,machine:number)=>number,lights:(ctx:CanvasRenderingContext2D,w:number,h:number)=>void,names:string[],impact:(hits:number,preview:boolean)=>void){
 const panel=byId('watchPanel'),viewer=byId('watchFrame') as HTMLImageElement,phase=byId('watchPhase')
 const dialog=byId('roomDialog') as HTMLDialogElement,input=byId('roomInput') as HTMLInputElement
 const note=byId('roomNote'),message=byId('roomStatus'),label=byId('roomLabel')
 let current:Frame|undefined
 function fit(){
  if(!document.body.hasAttribute('data-twins')){
   viewer.style.height=''
   viewer.classList.remove('closeup')
   return
  }
  if(!current||!panel.clientWidth||!panel.clientHeight)return
  const {height,blend}=current
  viewer.style.height=100*height/heightFor(panel.clientWidth,panel.clientHeight,blend,current.machine)+'%'
  viewer.classList.toggle('closeup',blend>.32)
 }
 const resetLayout=watchLayout(panel,fit)
 new ResizeObserver(fit).observe(panel)
 const preview=document.createElement('canvas')
 preview.width=preview.height=1
 let active:Connection|undefined,timer=0,showTimer=0,lastSample=0,encoding=false,busy=false
 let pending:Frame[]=[],url=''
 const allow=byId('allowKicks') as HTMLInputElement,button=byId('peerKick') as HTMLButtonElement
 function kick(){
  if(!active||!allow.checked||button.disabled||document.body.hasAttribute('data-replaying'))return
  active.kicks=Math.min(6,active.kicks+1)
  if(!active.host)impact(1,true)
  // Bring the next batch forward for a kick, without a second polling loop.
  if(timer&&active.kicks===1){
   const r=active
   clearTimeout(timer)
   timer=window.setTimeout(()=>sync(r),Math.max(100,350-(performance.now()-r.last)))
  }
 }
 button.onpointerdown=e=>{if(!e.button){e.preventDefault();kick()}}
 button.onclick=e=>{if(!e.detail)kick()}
 allow.onchange=()=>{
  if(active)active.kicks=0
  impact(0,false);update()
 }
 function receive(r:Connection,response:Response){
  const hit=response.headers.get('x-room-hit')
  if(!hit||active!==r||hit===r.lastHit||!/^\d{10,16}\.[1-6]$/.test(hit))return
  r.lastHit=hit
  if(allow.checked&&!dialog.open)impact(Number(hit.slice(-1)),false)
 }
 function update(){
  document.body.toggleAttribute('data-room',!!active)
  button.hidden=!active||!allow.checked
  button.disabled=!!active?.host&&active.viewers!==1
  button.title=button.disabled?'한 명이 관전할 때 찰 수 있어요':'상대 기계 차기'
  byId('roomStart').hidden=!!active
  byId('roomActive').hidden=!active
  byId('hostTools').hidden=!active?.host
  byId('roomCode').textContent=active?.host?active.code:''
  byId('roomButton').toggleAttribute('data-live',!!active)
  byId('roomTitle').textContent=active?.host?'내 관전 방':active?'친구 기계':'같이 보기'
  label.textContent=active?.host?'내 방 · '+active.viewers:active?'관전 중':'같이 보기'
  byId('stopRoom').textContent=active?.host?'방 닫기':'관전 끝내기'
  message.textContent=active?.host?(active.viewers?'관전 중인 친구 '+active.viewers+'명'+(active.viewers>1?' · 한 명이 관전할 때만 상대를 찰 수 있어요.':''):'친구를 기다리고 있어요.'):
    '내 기계로 플레이하면서 옆 기계를 볼 수 있어요.'
  const hide=!active||active.host
  if(panel.hidden!==hide){panel.hidden=hide;resetLayout()}
 }
 function clear(){
  clearTimeout(timer);timer=0;clearTimeout(showTimer);impact(0,false)
  pending=[];previousFrame=frameCost=lastSample=0;active=undefined
  viewer.removeAttribute('src')
  if(url)URL.revokeObjectURL(url)
  url=''
  panel.removeAttribute('data-live')
  current=undefined
  phase.textContent='연결 중…'
  note.textContent=''
  update()
 }
 function display(r:Connection,frames:Frame[]){
  clearTimeout(showTimer)
  const interval=Math.min(170,680/frames.length)
  function show(){
   const f=frames.shift()
   if(!f||active!==r)return
   if(url)URL.revokeObjectURL(url)
   url=URL.createObjectURL(f.image)
   viewer.src=url
   const status=f.phase===0?names[f.machine]:names[f.machine]+' · '+labels[f.phase]
   if(phase.textContent!==status)phase.textContent=status
   viewer.alt=names[f.machine]+' 관전'
   phase.toggleAttribute('data-result',f.phase===8||f.phase===9)
   current=f;fit()
   panel.setAttribute('data-live','')
   if(frames.length)showTimer=window.setTimeout(show,interval)
  }
  show()
 }
 async function sync(r:Connection){
  if(active!==r)return
  timer=0
  const now=performance.now()
  let delay=760
  try{
   const kicks=r.kicks
   r.kicks=0
   if(r.host){
    const frames=pending.splice(0)
    if(frames.length)r.seq++
    const packet=frames.length?await pack(frames,r):undefined
    const response=await request(packet?'publish':'ping',r,r.seq,packet,undefined,kicks)
    const {viewers}=await response.json()
    receive(r,response)
    if(active!==r)return
    if(r.viewers!==viewers){
     r.viewers=viewers
     update()
     if(viewers){lastSample=0;redraw()}
    }
    if(!viewers)delay=2200
   }else{
    const response=await request('watch',r,r.seq,undefined,undefined,kicks)
    receive(r,response)
    if(response.status===200){
     const seq=Number(response.headers.get('x-room-seq'))
     const frames=await unpack(await response.arrayBuffer(),r,seq)
     if(active!==r)return
     r.seq=seq;display(r,frames)
    }
   }
   r.last=performance.now()
  }catch(error){
   if(active!==r)return
   if(error instanceof RoomError||performance.now()-r.last>30000){
    clear()
    note.textContent=error instanceof RoomError?error.message:'연결이 끊겼어요. 다시 시도해 주세요.'
    label.textContent='연결 종료'
    return
   }
   if(!r.host){phase.textContent='재연결 중…';panel.removeAttribute('data-live')}
   else redraw()
   delay=1500
  }
  if(r.kicks)delay=Math.min(delay,350)
  if(active===r)timer=window.setTimeout(()=>sync(r),Math.max(160,delay-(performance.now()-now)))
 }
 async function enter(host:boolean){
  if(active||busy)return
  const code=input.value.trim()
  if(!host&&!/^\d{8}$/.test(code)){note.textContent='숫자 8자리를 입력해 주세요.';return}
  busy=true
  note.textContent=host?'방을 만들고 있어요…':'친구 기계를 연결하고 있어요…'
  const buttons=dialog.querySelectorAll<HTMLButtonElement>('#roomStart button')
  buttons.forEach(b=>b.disabled=true)
  try{
   const ticket:Ticket=await (await request(host?'create':'join',undefined,0,undefined,host?undefined:code)).json()
   const cipher=await roomCipher(host?ticket.code:code,ticket.id)
   if(!dialog.open){void request(host?'end':'leave',ticket).catch(()=>{});return}
   active={...ticket,host,cipher,seq:0,viewers:0,last:performance.now(),kicks:0,lastHit:''}
   note.textContent='';input.value=''
   update()
   if(host)byId('copyCode').focus()
   else dialog.close()
   void sync(active)
  }catch(error){
   note.textContent=error instanceof RoomError?error.message:'연결할 수 없어요. 잠시 후 다시 시도해 주세요.'
  }finally{
   buttons.forEach(b=>b.disabled=false)
   busy=false
  }
 }
 byId('roomButton').onclick=()=>{
  if(label.textContent!=='연결 종료')note.textContent=''
  update()
  dialog.showModal()
 }
 byId('dismissRoom').onclick=()=>dialog.close()
 byId('newRoom').onclick=()=>void enter(true)
 byId('joinRoom').onsubmit=e=>{e.preventDefault();void enter(false)}
 input.oninput=()=>{input.value=input.value.replace(/\D/g,'').slice(0,8)}
 byId('copyCode').onclick=async()=>{
  if(!active?.host)return
  try{await navigator.clipboard.writeText(active.code);note.textContent='코드를 복사했어요.'}
  catch{note.textContent='코드를 길게 눌러 복사해 주세요.'}
 }
 byId('shareCode').hidden=!navigator.share
 byId('shareCode').onclick=async()=>{
  if(!active?.host)return
  try{await navigator.share({title:'미노클로 같이 보기',text:'미노클로 체험판이나 회원 화면에서 같이 보기를 눌러 주세요. 방 코드 '+active.code,url:location.origin+'/try'})}
  catch(error){if((error as Error).name!=='AbortError')note.textContent='코드를 복사해서 보내 주세요.'}
 }
 function leave(){
  const r=active
  if(!r)return
  clear()
  void request(r.host?'end':'leave',r).catch(()=>{
   if(!active)note.textContent='연결을 확인할 수 없어요. 공유는 45초 안에 종료돼요.'
  })
 }
 byId('stopRoom').onclick=()=>{leave();dialog.close()}
 window.addEventListener('pagehide',leave)
 update()
 let resample=0,previousFrame=0,frameCost=0
 let alpha:boolean|undefined
 let lastMachine=-1
 return (state:string,height:number,blend:number,machine:number)=>{
  const r=active
  if(!r?.host||!r.viewers||document.hidden)return
  const now=performance.now()
  // Even the final resting frame must arrive when the 3D renderer sleeps.
  if(lastMachine!==machine){
   // Discard samples from the old cabinet, including a pending encoder.
   pending=[];lastMachine=machine;lastSample=previousFrame=frameCost=0
  }
  const delta=now-previousFrame
  previousFrame=now
  frameCost=delta>1800?0:frameCost*.6+delta*.4
  const {interval,pixels}=sampleBudget(frameCost)
  clearTimeout(resample)
  if(encoding||now-lastSample<interval){
   resample=window.setTimeout(()=>{if(active===r)redraw()},Math.max(50,interval+5-(now-lastSample)))
   return
  }
  lastSample=now
  alpha??=preview.toDataURL('image/webp').startsWith('data:image/webp')
  const resting=state==='idle'||state==='win'||state==='miss'
  const resolution=alpha?(resting?Math.max(390,pixels*1.2):pixels):156
  const ratio=Math.min(1,resolution/Math.max(canvas.width,canvas.height))
  const w=Math.round(canvas.width*ratio),h=Math.round(canvas.height*ratio)
  if(!w||!h)return
  if(preview.width!==w||preview.height!==h){preview.width=w;preview.height=h}
  const ctx=preview.getContext('2d')
  if(!ctx)return
  ctx.clearRect(0,0,w,h)
  ctx.drawImage(canvas,0,0,w,h)
  if(machine!==names.length-1)lights(ctx,w,h)
  encoding=true
  preview.toBlob(image=>{
   encoding=false
   if(active!==r||machine!==lastMachine||!image||image.size>=65536)return
   pending.push({machine,phase:Math.max(0,phases.indexOf(state)),image,height,blend})
   while(pending.length>6||pending.reduce((n,f)=>n+f.image.size+7,28)>128*1024)pending.shift()
  },alpha?'image/webp':'image/png',.77)
 }
}
