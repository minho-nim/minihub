import {scanParts} from './soft-body.js'
import {library} from './library.js'
import {storageKey} from './storage.js'
import {$} from './dom.js'
import {dress} from './props.js'
import {search} from './catalog.js'
import * as T from 'three'
function surface(w,h=w){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c
}
const ctx=c=>c.getContext('2d',{willReadFrequently:true})
const image=async src=>{const im=new Image();im.src=src;await im.decode();return im}

// Only read the already masked cutout, never the full camera frame.
function detailCrop(photo,raised){
 const pixels=ctx(raised).getImageData(0,0,512,512).data
 const subject=ctx(photo).getImageData(0,0,512,512).data
 let left=512,top=512,right=-1,bottom=-1
 for(let i=0;i<512*512;i++){
  if(pixels[4*i+3]<64||subject[4*i+3]<64)continue
  const x=i%512,y=i>>9
  left=Math.min(left,x);right=Math.max(right,x)
  top=Math.min(top,y);bottom=Math.max(bottom,y)
 }
 if(right<0)return
 const span=Math.max(64,Math.max(right-left,bottom-top)+32)
 const out=surface(256)
 ctx(out).drawImage(photo,(left+right-span)/2,(top+bottom-span)/2,span,span,0,0,256,256)
 return out
}

// Inflate a silhouette by solving the discrete Poisson equation inside the mask.
// Both surfaces share the boundary vertices. A second height field adds trim.
export function inflate(photo,trim,amount,volume=1,n=112){
 const count=n*n,small=surface(n),s=ctx(small)
 s.drawImage(photo,0,0,n,n)
 const pix=s.getImageData(0,0,n,n).data
 s.clearRect(0,0,n,n);s.drawImage(trim,0,0,n,n)
 const detail=s.getImageData(0,0,n,n).data
 const solid=new Uint8Array(count),border=new Uint8Array(count)
 const height=new Float32Array(count),lift=new Float32Array(count)
 let r=0,g=0,b=0,total=0
 for(let i=n+1;i<count-n-1;i++){
  const k=i*4
  if(pix[k+3]<66||! (i%n)||i%n===n-1)continue
  solid[i]=1;lift[i]=detail[k+3]/255
  r+=pix[k];g+=pix[k+1];b+=pix[k+2];total++
 }
 if(total<30)throw Error('인형을 조금 더 넓게 선택해 주세요.')
 for(let i=0;i<count;i++)if(solid[i])border[i]=+!(solid[i-1]&&solid[i+1]&&solid[i-n]&&solid[i+n])
 for(let step=0;step<105;step++){
  for(let i=n;i<count-n;i++){
   if(!solid[i]||border[i])continue
   const avg=(height[i-1]+height[i+1]+height[i-n]+height[i+n]+4)*.25
   height[i]+=1.85*(avg-height[i])
   if(step<3)lift[i]=(4*lift[i]+lift[i-1]+lift[i+1]+lift[i-n]+lift[i+n])/8
  }
 }
 // Diffuse broad fabric colours across the back without copying the face.
 const fabric=surface(n),fc=ctx(fabric)
 fc.filter='blur('+Math.round(n*.095)+'px)';fc.drawImage(photo,0,0,n,n)
 const colour=fc.getImageData(0,0,n,n).data
 const pos=[],uv=[],shade=[],indices=[],ids=new Int32Array(count*2).fill(-1)
 let bulk=0,momentX=0,momentY=0
 const step=1.81/n
 for(let side=0;side<2;side++){
  for(let i=0;i<count;i++){
   if(!solid[i])continue
   if(side&&border[i]){ids[i+count]=ids[i];continue}
   const u=(i%n+.5)/n,v=(Math.floor(i/n)+.5)/n
   const d=Math.sqrt(Math.max(0,height[i]))*step*.7
   ids[i+side*count]=pos.length/3
   // Keep the photographed front shallow. Most volume sits behind the print.
   // A shallow compressed rim where the front and back panels meet.
   const seam=Math.exp(-(((d-.053)/.026)**2))
   const puff=d*volume*(1-.09*seam)
   if(!side){
    const weight=1.71*puff+amount*lift[i]
    bulk+=weight;momentX+=(u-.5)*1.81*weight;momentY+=(.5-v)*1.81*weight
   }
   pos.push((u-.5)*1.81,(.5-v)*1.81,side?-1.14*puff:.57*puff+(border[i]?0:amount*lift[i]))
   const shadow=Math.max(0,(lift[i-n-1]||0)-lift[i])*amount*3.8
   const occlusion=1-shadow-.058*seam-.11*Math.exp(-d*14)
   if(side){
    const k=i*4
    for(const [ch,mean] of [[0,r],[1,g],[2,b]]){
     const value=(.85*colour[k+ch]+.15*mean/total)/255
     shade.push((value<=.04045?value/12.92:Math.pow((value+.055)/1.055,2.4))*occlusion)
    }
   }else shade.push(occlusion,occlusion,occlusion)
   uv.push(u,1-v)
  }
 }
 let front=0
 for(let side=0;side<2;side++){
  const face=(i,j,k)=>{if(i>=0&&j>=0&&k>=0)indices.push(i,side?k:j,side?j:k)}
  for(let i=count*side;i<(side+1)*count-n-1;i++){
   const a=ids[i],b=ids[i+1],c=ids[i+n],d=ids[i+n+1]
   if(a<0||d<0){face(a,c,b);face(b,c,d)}
   else{face(a,c,d);face(a,d,b)}
  }
  if(!side)front=indices.length
 }
 if(front<12)throw Error('인형의 윤곽을 다시 그려 주세요.')
 // Round the stair steps along the shared silhouette without blurring the print.
 for(let pass=0;pass<3;pass++){
  const old=pos.slice()
  for(let i=n;i<count-n;i++){
   if(!border[i])continue
   let sx=0,sy=0,k=0
   for(const delta of [-n-1,-n,-n+1,-1,1,n-1,n,n+1]){
    if(!border[i+delta])continue
    sx+=old[ids[i+delta]*3];sy+=old[ids[i+delta]*3+1];k++
   }
   if(k>1){
    const j=ids[i]*3
    pos[j]=.4*old[j]+.6*sx/k;pos[j+1]=.4*old[j+1]+.6*sy/k
   }
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('color',new T.Float32BufferAttribute(shade,3))
 geo.setIndex(indices);geo.addGroup(0,front,0);geo.addGroup(front,indices.length-front,1);geo.computeVertexNormals()
 const tex=new T.CanvasTexture(photo);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4

 // Fixed UV grain travels with the fabric. Blend diffuse light with the
 // original exposure so the front is not fully lit a second time.
 const cloth=new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:1,side:T.DoubleSide})
 cloth.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 nap=vMapUv*vec2(470.,225.);
   nap.x+=sin(nap.y*.06+nap.x*.025)*1.5;
   vec2 cell=floor(nap);
   vec3 p=fract(cell.xyx*vec3(.1031,.1030,.0973));
   p+=dot(p,p.yzx+33.33);
   float fibre=fract((p.x+p.y)*p.z)-.5;
   float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
   outgoingLight=mix(diffuseColor.rgb,outgoingLight,.45)*(1.+fibre*.15*(1.-smoothstep(.65,2.,length(fwidth(nap)))))+edge*.045;
   #include <opaque_fragment>
  `)
 }
 const rear=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide})
 rear.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 clothUv;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclothUv=uv;')
  shader.fragmentShader='varying vec2 clothUv;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float seam=abs(clothUv.x-.5-.002*sin(32.*clothUv.y));
    float stitch=smoothstep(.1,.35,fract(clothUv.y*55.));
    outgoingLight*=1.-(1.-smoothstep(.001,.006,seam))*(.12+.12*stitch);
    #include <opaque_fragment>
  `)
 }
 const material=[cloth,rear]
 const model=new T.Mesh(geo,material)
 model.userData.pads=scanParts(solid,height,lift,n,volume,amount)
 model.userData.mass=T.MathUtils.clamp(.55+bulk*step*step*.64,.62,1.65)
 model.userData.center=[momentX/Math.max(.001,bulk),momentY/Math.max(.001,bulk)]
 return model
}
function dispose(model){
 if(!model)return
 model.geometry.dispose();model.material[0].map.dispose();model.material.forEach(m=>m.dispose())
}
const validURL=v=>typeof v==='string'&&/^data:image\/(png|webp);base64,[a-zA-Z0-9+/=]+$/.test(v)
export function loadDesigns(){
 try{
 const list=JSON.parse(localStorage[storageKey('minoStudio')]||'[]')
 return list.filter(d=>validURL(d.src)&&validURL(d.mask)&&typeof d.name==='string'&&Number.isFinite(d.amount))
 }catch{return []}
}
export async function rebuild(d){
 const [src,mask]=await Promise.all([image(d.src),image(d.mask)])
 return inflate(src,mask,d.amount,d.volume)
}
export function studio({show,designs,plushStyle,insert,restore}){
 const modal=$('modal'),panel=$('content')
 let cleanup=()=>{},closed=false
 modal.addEventListener('close',()=>{closed=true;cleanup()},{once:true})
 function home(){
  cleanup()
  show(`<div class="work"><h2>인형 스캔</h2>
  <p>모자와 리본까지 모두 보이도록 찍어 주세요.<br>기본 스캔은 기기에서 처리해요. 인형을 만들거나 계정에 저장할 때 선택한 부분을 전송해요. 뽑은 인형의 이름과 수량은 계정에 저장돼요.</p>
  <div class="tools"><button id="shoot">사진 찍기</button><button id="pick">앨범에서 선택</button></div>

  <input type="file" hidden id="files" accept="image/*"><input type="file" hidden id="camera" capture="environment" accept="image/*">
  <p id="notice" role="status"></p><h3>내 인형</h3><div id="library"></div></div>`,'닫기')
  for(const [button,file] of [['shoot','camera'],['pick','files']]){
   const input=$(file);if(!(input instanceof HTMLInputElement))continue
   $(button).onclick=()=>input.click()
   input.onchange=async()=>{
    const f=input.files[0];if(!f)return
    const url=URL.createObjectURL(f)
    try{const im=await image(url);if(!closed)edit(im)}
    catch{if($('notice'))$('notice').textContent='사진을 열 수 없어요. JPG 또는 PNG로 다시 시도해 주세요.'}
    finally{URL.revokeObjectURL(url)}
   }
  }
  library($('library'),designs,async i=>{
   const obj=await rebuild(designs[i])
   if(!closed)insert(i,obj)
  },{style:plushStyle,add:restore})
 }
 function edit(im,original=null,initialTitle=''){
  const factor=Math.min(1,1280/Math.max(im.width,im.height))
  const w=Math.round(im.width*factor),h=Math.round(im.height*factor)
  const src=surface(w,h),mask=surface(w,h),trim=surface(w,h),overlay=surface(w,h)
  ctx(src).drawImage(im,0,0,w,h)
  let sourceKind='plush'
  let mode=window.claw?'smart':'lasso',history=[],points=[],title=initialTitle,amount=.072,volume=1
  function editor(){
   cleanup()
   show(`<div class="work"><h2>인형 선택</h2>
    <p id="tip"></p><canvas id="cut"></canvas>
    <div class="tools" id="modes">${window.claw?'<button data-mode="smart">AI 선택</button>':''}<button data-mode="lasso">둘러싸기</button><button data-mode="add">추가</button><button data-mode="trim">장식</button><button data-mode="puff">볼륨</button><button data-mode="erase">지우기</button></div>
    <label>붓 크기 <input type="range" id="width" min="2" max="46" value="17"></label>
    <div class="tools"><button id="undo">되돌리기</button><button id="other">다른 사진</button></div>
    <div class="tools"><button id="dressBtn">소품 얹기</button><button id="make">미리보기</button></div></div>`,'닫기')
   const cut=$('cut');cut.style.width='min(100%, '+(40*w/h)+'dvh)';cut.width=w;cut.height=h;cut.style.aspectRatio=w+'/'+h
   const c=ctx(cut),m=ctx(mask),t=ctx(trim)
   function redraw(){
    c.clearRect(0,0,w,h);c.drawImage(src,0,0)
    for(const [part,color] of [[mask,'#29d6ff55'],[trim,'#ffb700a6']]){
     const o=ctx(overlay);o.clearRect(0,0,w,h);o.drawImage(part,0,0);o.globalCompositeOperation='source-in';o.fillStyle=color;o.fillRect(0,0,w,h);o.globalCompositeOperation='destination-in';o.drawImage(src,0,0);o.globalCompositeOperation='source-over';c.drawImage(overlay,0,0)
    }
    if(points.length&&mode==='lasso'){
     c.strokeStyle='#4cfbff';c.lineWidth=w/125;c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.stroke()
    }
    $('undo').disabled=!history.length
   }
   function select(tool){
    mode=tool
    for(const b of $('modes').children)if(b instanceof HTMLElement)b.classList.toggle('on',b.dataset.mode===tool)
    $('tip').textContent={smart:'인형 가운데를 톡 눌러 주세요. 처음에만 약 6MB를 받아 기기에서 처리해요.',lasso:'인형 외곽을 따라 그리세요. 손을 떼면 안쪽이 선택돼요.',add:'빠진 귀나 끈을 칠해 선택에 더하세요.',puff:'코나 발을 누르거나 칠하면 둥글게 부풀어요.',trim:'리본이나 꽃을 칠하면 금색으로 표시되고 도톰해져요.',erase:'다른 인형이나 배경이 들어온 부분을 지우세요.'}[tool]
   }
   $('modes').onclick=e=>{if(e.target instanceof HTMLElement&&e.target.dataset.mode)select(e.target.dataset.mode)}
   $('undo').onclick=()=>{const pair=history.pop();if(!pair)return;m.putImageData(pair[0],0,0);t.putImageData(pair[1],0,0);redraw()}
   $('other').onclick=home
   const draw=e=>{
    const rect=cut.getBoundingClientRect(),x=(e.clientX-rect.left)*w/rect.width,y=(e.clientY-rect.top)*h/rect.height
    const prev=points.at(-1)||[x,y];points.push([x,y])
    if(mode==='puff'){
     const radius=Number($('width').value)*w/rect.width*1.7
     const grad=t.createRadialGradient(x,y,0,x,y,radius)
     grad.addColorStop(0,'#000');grad.addColorStop(1,'#0000')
     t.fillStyle=grad;t.fillRect(x-radius,y-radius,2*radius,2*radius)
    }else if(mode!=='lasso')for(const part of [m,t]){
     if(part===t&&mode==='add')continue
     part.globalCompositeOperation=mode==='erase'?'destination-out':'source-over'
     part.lineWidth=Number($('width').value)*w/rect.width;part.lineCap='round';part.beginPath();part.moveTo(...prev);part.lineTo(x+.001,y);part.stroke();part.globalCompositeOperation='source-over'
    }
    redraw()
   }
   let pointer=null
   cut.onpointerdown=async e=>{
    if(mode==='smart'){
     const rect=cut.getBoundingClientRect()
     const x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height
     const panel=/** @type {HTMLElement} */(cut.closest('.work'))
     panel.inert=true
     $('tip').textContent='인형을 찾고 있어요…'
     try{
      const auto=await window.claw.segment(src,x,y)
      if(closed||!cut.isConnected)return
      if(history.length>=5)history.shift()
      history.push([m.getImageData(0,0,w,h),t.getImageData(0,0,w,h)])
      m.clearRect(0,0,w,h);t.clearRect(0,0,w,h)
      m.drawImage(auto,0,0,w,h);redraw()
      $('tip').textContent='파란 부분이 선택됐어요. 다시 누르거나 추가·장식·지우기로 다듬으세요.'
     }catch{
      if(cut.isConnected){select('lasso');$('tip').textContent='자동 선택에 실패했어요. 인형을 둘러싸거나 AI 선택을 다시 눌러 주세요.'}
     }finally{panel.inert=false}
     return
    }
    if(pointer!==null)return
    pointer=e.pointerId;cut.setPointerCapture(pointer)
    if(history.length>=5)history.shift()
    history.push([m.getImageData(0,0,w,h),t.getImageData(0,0,w,h)])
    points=[];draw(e)
   }
   cut.onpointermove=e=>{if(e.pointerId===pointer)draw(e)}
   cut.onlostpointercapture=e=>{
    if(e.pointerId!==pointer)return
    if(mode==='lasso'){m.beginPath();points.forEach(([x,y])=>m.lineTo(x,y));m.closePath();m.fill()}
    points=[];pointer=null;redraw()
   }
   select(mode);redraw()
   if(original){
    const back=document.createElement('button')
    back.textContent='원래 스캔으로 돌아가기'
    back.onclick=original
    cut.parentElement.querySelector('h2').textContent='생성한 인형 확인'
    cut.parentElement.append(back)
    $('tip').textContent='생성한 인형을 눌러 선택한 뒤 미리보기에서 확인하세요.'
   }
   $('dressBtn').onclick=$('make').onclick=e=>{
    const data=m.getImageData(0,0,w,h).data
    let x0=w,y0=h,x1=0,y1=0
    for(let i=0;i<w*h;i++)if(data[i*4+3]>100){
     x0=Math.min(i%w,x0);x1=Math.max(i%w,x1);y0=Math.min(y0,Math.floor(i/w));y1=Math.max(y1,Math.floor(i/w))
    }
    if(x1-x0<5||y1-y0<5){$('tip').textContent='먼저 손가락으로 인형을 둘러싸 주세요.';return}
    const size=Math.max(x1-x0,y1-y0)*1.06
    function crop(from){
     const result=surface(512),out=ctx(result)
     out.drawImage(from,(x0+x1-size)/2,(y0+y1-size)/2,size,size,0,0,512,512)
     return result
    }
    const photo=crop(src),brush=ctx(photo)
    brush.globalCompositeOperation='destination-in';brush.drawImage(crop(mask),0,0)
    try{
     if(e.currentTarget instanceof HTMLElement&&e.currentTarget.id==='dressBtn')dress({show,photo,trim:crop(trim),back:editor,finish:preview})
     else preview(photo,crop(trim))
    }catch{if($('tip'))$('tip').textContent='인형을 조금 더 넓게 선택해 주세요.'}
   }
  }
  function preview(photo,raised){
   let obj=inflate(photo,raised,amount,volume)
   show(`<div class="work"><h2>미리보기</h2>
   <canvas id="turn"></canvas><p>좌우로 드래그해 돌려 보세요.<br>뒷면은 사진의 색을 바탕으로 추정해요.</p>
   <label>인형 두께 <input id="volume" type="range" min="50" max="135"></label>
   <label>장식·볼륨 <input id="depth" type="range" min="0" max="150"></label>
   <input id="toyname" placeholder="인형 이름 또는 작품명" maxlength="40"><div id="suggest"></div>
   <p id="issue" role="alert"></p><div class="tools"><button id="revise">선택 수정</button><button id="place">기계에 넣기</button></div></div>`,'닫기')
   const scene=new T.Scene(),cam=new T.OrthographicCamera(-1.07,1.07,1.07,-1.07,.1,12)
   const renderer=new T.WebGLRenderer({canvas:$('turn'),alpha:true,antialias:true})
   renderer.setSize(640,640,false);cam.position.z=4
   const light=new T.DirectionalLight(0xfffcf3,2);light.position.set(-2,3,5)
   scene.add(obj,light,new T.HemisphereLight(0xffffff,0xddd4dc,1.86))
   const render=()=>renderer.render(scene,cam)
   obj.rotation.y=-.22
   render()
   cleanup=()=>{renderer.dispose();renderer.forceContextLoss();dispose(obj);cleanup=()=>{}}
   let dx=0
   $('turn').onpointerdown=e=>{dx=e.clientX;$('turn').setPointerCapture(e.pointerId)}
   $('turn').onpointermove=e=>{if($('turn').hasPointerCapture(e.pointerId)){obj.rotation.y+=(e.clientX-dx)*.023;dx=e.clientX;render()}}
   $('depth').value=String(amount*1000)
   $('volume').value=String(volume*100)
   let scheduled=0
   $('volume').oninput=$('depth').oninput=()=>{
    volume=Number($('volume').value)/100
    amount=Number($('depth').value)/1000
    if(scheduled)return
    scheduled=requestAnimationFrame(()=>{
    scheduled=0
    if(!obj.parent||!renderer.domElement.isConnected)return
    const prev=obj;scene.remove(prev);obj=inflate(photo,raised,amount,volume);obj.rotation.copy(prev.rotation);scene.add(obj);dispose(prev);render()
    })
   }
   $('toyname').value=title
   function suggest(){
    const field=$('toyname'),bar=$('suggest')
    bar.replaceChildren()
    for(const item of search(field.value).slice(0,field.value?30:6)){
     const btn=document.createElement('button')
     btn.textContent=item.name
     btn.onclick=()=>{field.value=item.name;bar.replaceChildren()}
     bar.append(btn)
    }
   }
   $('toyname').oninput=suggest;suggest()
   $('revise').onclick=()=>{title=$('toyname').value;editor()}
   if(original){
    const back=document.createElement('button')
    back.textContent='원래 스캔으로 돌아가기'
    back.onclick=original
    $('revise').parentElement.before(back)
   }else if(plushStyle){
    const generate=document.createElement('button')
    generate.id='generate'
    generate.textContent='인형 만들기'
    $('revise').parentElement.before(generate)
    generate.onclick=async()=>{
     title=$('toyname').value
     cleanup()
     show(`<div class="work"><h2>인형 만들기</h2>
      <p id="scanName"></p><div id="sample"></div>
      <label>선택한 원본<select id="sourceKind"><option value="plush">실물 인형</option><option value="drawing">평면 그림</option></select></label>
      <small id="sourceHelp"></small>
      <p>위 이미지와 원본 종류를 Google Gemini에 보내요. 계정의 API 사용료가 발생할 수 있어요.</p>
      <p role="status" id="genStatus">계정 설정을 확인하고 있어요.</p>
      <div class="tools"><button id="backScan">원래 스캔</button><button class="on" id="sendScan" disabled>보내고 만들기</button></div></div>`,'닫기')
     const match=search(title).find(item=>item.name===title.trim())
     $('scanName').textContent=match?match.series+' · '+match.name:title.trim()||'이름 없는 인형'
     const kind=/** @type {HTMLSelectElement} */($('sourceKind'))
     kind.value=sourceKind
     function updateSource(){
      sourceKind=kind.value
      $('sourceHelp').textContent=sourceKind==='drawing'?'표정은 자수로, 장식은 천으로 만들어요.':'원단과 봉제선, 소품을 든 자세를 살려요.'
     }
     kind.onchange=updateSource
     updateSource()
     const detail=detailCrop(photo,raised)
     const style=new Image();style.src=plushStyle
     for(const [label,node] of [['선택한 인형',photo],['원단 참고',style],['장식·볼륨 확대',detail]]){
      if(!node)continue
      const tile=document.createElement('div')
      tile.append(node,label);$('sample').append(tile)
     }
     const status=$('genStatus'),send=/** @type {HTMLButtonElement} */($('sendScan'))
     const back=()=>preview(photo,raised)
     $('backScan').onclick=back
     try{
      const res=await fetch('/api/plush'),config=await res.json()
      if(!res.ok||config.user!==window.claw.user)throw Error()
      status.textContent=config.ready?'현재 계정의 키가 등록돼 있어요.':'이 계정의 Gemini 키가 미노클로에 등록되지 않았어요.'
      send.disabled=!config.ready
     }catch{status.textContent='계정 정보를 확인할 수 없어요. 새로고침해 주세요.'}
     send.onclick=async()=>{
      if(send.disabled)return
      send.disabled=true;kind.disabled=true
      status.textContent='인형을 만드는 중이에요. 창을 닫아도 사용료가 발생할 수 있어요.'
      try{
       const res=await fetch('/api/plush',{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({forUser:window.claw.user,sourceKind,subject:photo.toDataURL().split(',')[1],style:plushStyle.split(',')[1],detail:detail?.toDataURL().split(',')[1]})})
       const result=await res.json()
       if(!res.ok){status.textContent=result.error||'생성하지 못했어요.';return}
       const im=await image('data:'+result.image.mimeType+';base64,'+result.image.data)
       if(!closed&&send.isConnected)edit(im,back,title)
      }catch{status.textContent='생성 결과를 열지 못했어요. 다시 시도하기 전에 사용량을 확인해 주세요.'}
      finally{send.disabled=false;kind.disabled=false}
     }
    }
   }
   $('place').onclick=()=>{
    const name=$('toyname').value.trim()||'사진 인형 '+(designs.length+1)
    const d={name,amount,volume,src:photo.toDataURL('image/webp',.92),mask:raised.toDataURL(),rank:Math.floor(Math.random()*5)}
    try{localStorage[storageKey('minoStudio')]=JSON.stringify([...designs,d])}
    catch{$('issue').textContent='브라우저에 저장할 공간이 부족해요.';return}
    insert(designs.length,inflate(photo,raised,amount,volume),d)
   }
  }
  editor()
 }
 home()
}
