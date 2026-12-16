import {$} from './dom.js'
import artwork from './stock/art.json' with {type:'json'}

export async function square(src,size){
 const im=new Image();im.src=src;await im.decode()
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const ratio=size/Math.max(im.naturalWidth,im.naturalHeight)
 const w=im.naturalWidth*ratio,h=im.naturalHeight*ratio
 canvas.getContext('2d').drawImage(im,(size-w)/2,(size-h)/2,w,h)
 return canvas.toDataURL().split(',')[1]
}
export function reviewScan({show,photo,detail,styles,character,title,kind,back,accept}){
 const versions=[]
 const models=[...styles.keys()]
 let selected=models.find(name=>name.split(' · ')[0]===character)||models[0]
 let art=Object.hasOwn(artwork,character)?artwork[character]:''
 let current=-1,enabled=false,custom=false,busy=false
 show(`<div class="work"><h2>인형 만들기</h2>
  <p id="scanName"></p><div id="sample"></div>
  <label>모델 참고<select id="modelChoice"></select></label>
  <label>선택한 원본<select id="sourceKind"><option value="plush">실물 인형</option><option value="drawing">평면 그림</option></select></label>
  <p id="sourceHelp"></p>
  <div id="artOptions"><button id="artChange">보조 그림 추가</button><button id="artClear">보조 그림 제외</button>
  <input type="file" accept="image/png,image/jpeg,image/webp" id="artFile" hidden></div>
  <div id="versionPanel" hidden><div class="between"><button id="older" aria-label="이전 시안">‹</button><strong id="versionTitle"></strong><button id="newer" aria-label="다음 시안">›</button></div>
  <img id="resultToy" alt="선택한 생성 시안"><button id="useResult">이 시안으로 인형 선택</button></div>
  <textarea maxlength="360" id="feedback" aria-label="요청 사항" placeholder="예) 꽃목걸이는 그대로 두고 귀 끝을 더 둥글게"></textarea>
  <p>표시된 이미지와 요청 사항을 Google Gemini에 보내요. 수정할 때는 선택한 시안도 함께 보내며, 요청마다 계정에 비용이 발생할 수 있어요.</p>
  <p role="status" id="genStatus">계정 설정을 확인하고 있어요.</p>
  <div class="tools"><button id="backScan">원래 스캔</button><button class="on" id="sendScan" disabled>보내고 만들기</button></div></div>`,'닫기')
 const root=$('sample'),status=$('genStatus'),panel=$('versionPanel')
 const el=id=>/** @type {HTMLInputElement} */(document.getElementById(id))
 const choice=/** @type {HTMLSelectElement} */($('modelChoice'))
 for(const name of models)choice.add(new Option(name,name))
 choice.value=selected
 el('sourceKind').value=kind
 $('scanName').textContent=title
 function samples(){
  root.replaceChildren()
  for(const [label,src] of [[el('sourceKind').value==='drawing'?'내 원본 그림':'내 원본 사진',photo.toDataURL()],['기존 인형 모델',styles.get(selected)],[custom?'내 보조 자료':'API 보조 그림',art],['장식 확대',detail?.toDataURL()]]){
   if(!src)continue
   const tile=document.createElement('div'),img=new Image()
   img.src=src;img.alt=label;tile.append(img,label);root.append(tile)
  }
  $('sourceHelp').textContent=(el('sourceKind').value==='drawing'?'그림을 봉제인형으로 만들어요.':'내 사진을 기준으로 자세와 소품을 유지해요.')+(art?' 보조 그림은 사진에 안 보이는 무늬와 눈매만 참고해요.':' 보조 그림 없이도 만들 수 있어요.')
  $('artChange').textContent=art?'보조 그림 바꾸기':'보조 그림 추가'
  $('artClear').hidden=!art
 }
 samples()
 choice.onchange=()=>{selected=choice.value;samples()}
 $('sourceKind').onchange=samples
 $('artChange').onclick=()=>el('artFile').click()
 $('artClear').onclick=()=>{art='';samples()}
 el('artFile').onchange=async()=>{
  const f=el('artFile').files[0];if(!f)return
  const url=URL.createObjectURL(f)
  lock(true)
  try{
   const data=await square(url,384)
   if(root.isConnected){custom=true;art='data:image/png;base64,'+data;samples()}
  }catch{status.textContent='보조 그림을 열지 못했어요.'}
  finally{URL.revokeObjectURL(url);if(root.isConnected)lock(false)}
 }
 const send=el('sendScan')
 $('backScan').onclick=back
 function version(i){
  current=i
  panel.hidden=false
  $('versionTitle').textContent='시안 '+(i+1)+' / '+versions.length
  const result=/** @type {HTMLImageElement} */($('resultToy'))
  result.src=versions[i].src
  send.textContent='수정 요청'
  el('feedback').value=''
  el('older').disabled=i===0;el('newer').disabled=i===versions.length-1
  panel.scrollIntoView({block:'start'})
 }
 function lock(locked){
  busy=locked
  for(const element of root.parentElement.querySelectorAll('button,input,textarea,select'))if("disabled" in element)element.disabled=busy
  send.disabled=busy||!enabled
  if(!busy){el('older').disabled=current<=0;el('newer').disabled=current===versions.length-1}
 }
 $('older').onclick=()=>version(current-1)
 $('newer').onclick=()=>version(current+1)
 $('useResult').onclick=()=>accept(versions[current])
 fetch('/api/plush').then(async res=>{
  const config=await res.json()
  if(!root.isConnected)return
  if(!res.ok||config.user!==window.claw.user)throw Error()
  enabled=config.ready
  status.textContent=enabled?'':'이 계정의 Gemini 키가 등록되지 않았어요.'
  send.disabled=busy||!enabled
 }).catch(()=>{status.textContent='계정 정보를 확인할 수 없어요.'})
 send.onclick=async()=>{
  const instructions=el('feedback').value.trim()
  if(send.disabled)return
  if(current>=0&&!instructions){status.textContent='수정할 부분을 적어 주세요.';el('feedback').focus();return}
  lock(true);status.textContent='인형을 만드는 중이에요.'
  try{
   const body={forUser:window.claw.user,sourceKind:el('sourceKind').value,subject:photo.toDataURL().split(',')[1],
    style:await square(styles.get(selected),384),reference:art?await square(art,384):undefined,
    detail:detail?.toDataURL().split(',')[1],previous:current>=0?await square(versions[current].src,512):undefined,instructions}
   if(!root.isConnected||!$('modal').open)return
   const res=await fetch('/api/plush',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
   const data=await res.json()
   if(!res.ok){status.textContent=data.error||'생성에 실패했어요.';return}
   const im=new Image();im.src='data:'+data.image.mimeType+';base64,'+data.image.data;await im.decode()
   if(!root.isConnected||!$('modal').open)return
   versions.push(im);version(versions.length-1)
   status.textContent='마음에 드는 시안을 선택하거나 수정할 부분을 적어 주세요.'
  }catch{status.textContent='결과를 열지 못했어요. 다시 보내기 전에 사용량을 확인해 주세요.'}
  finally{if(root.isConnected)lock(false)}
 }
}
