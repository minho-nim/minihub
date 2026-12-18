import {$} from './dom.js'
import atlas from './assets/props.png'
import extra from './assets/props-extra.webp'
const labels=['하트','꽃다발','파란 모자','꽃목걸이','딸기','당근','별 쿠션','미니 가방']
const canvas=n=>Object.assign(document.createElement('canvas'),{width:n,height:n})
export function dress({show,photo,trim,back,finish,initial=0}){
 const sheets=[atlas,extra].map(src=>{const img=new Image();img.src=src;return img})
 const n=512,base=canvas(n),front=canvas(n),layer=canvas(n),lift=canvas(n),originalLift=canvas(n)
 const b=base.getContext('2d'),f=front.getContext('2d'),l=layer.getContext('2d'),m=lift.getContext('2d')
 b.drawImage(photo,48,82,416,416)
 originalLift.getContext('2d').drawImage(trim,48,82,416,416)
 show(`<div class="work"><h2>소품 고르기</h2><canvas id="dress" width="512" height="512"></canvas>
 <div id="props" class="tools">${labels.map((name,i)=>`<button data-prop="${i}"><i style="background-position:${i%2*100}% ${Math.floor(i%4/2)*100}%"></i>${name}</button>`).join('')}</div>
 <label>소품 크기<input type="range" id="propSize" min="60" max="430"></label>
 <div class="tools"><button id="moveProp" class="on">위치 조절</button><button id="paws">앞발 칠하기</button><button id="clearPaws">칠한 곳 지우기</button></div>
 <p id="propTip">소품을 끌어서 위치를 맞춰 주세요.</p>
 <div class="tools"><button id="propBack">돌아가기</button><button id="propDone" class="on">미리보기</button></div></div>`,'닫기')
 $('props').querySelectorAll('i').forEach((icon,i)=>icon.style.backgroundImage='url('+sheets[i>>2].src+')')
 const view=$('dress'),c=view.getContext('2d')
 let id=0,x=256,y=360,size=210,paint=false,prev=null
 function render(){
  l.clearRect(0,0,n,n)
  const sheet=sheets[id>>2]
  if(sheet.naturalWidth)l.drawImage(sheet,id%2*sheet.width/2,Math.floor(id%4/2)*sheet.height/2,sheet.width/2,sheet.height/2,x-size/2,y-size/2,size,size)
  l.globalCompositeOperation='destination-out';l.drawImage(front,0,0);l.globalCompositeOperation='source-over'
  c.clearRect(0,0,n,n);c.drawImage(base,0,0)
  c.save();c.shadowBlur=6;c.shadowOffsetY=5;c.shadowColor='#361b1240';c.globalCompositeOperation='source-atop';c.drawImage(layer,0,0);c.restore()
  c.drawImage(layer,0,0)
  m.clearRect(0,0,n,n);m.drawImage(originalLift,0,0);m.drawImage(layer,0,0)
  m.globalCompositeOperation='source-in';m.fillStyle='black';m.fillRect(0,0,n,n);m.globalCompositeOperation='source-over'
 }
 function tool(on){
  paint=on;$('moveProp').classList.toggle('on',!on);$('paws').classList.toggle('on',on)
  $('propTip').textContent=on?'소품에 가려진 앞발을 문지르면 앞발이 보여요.':'소품을 끌어서 위치를 맞춰 주세요.'
 }
 function pick(i){
  id=i;x=256;y=[358,350,102,297,367,356,373,366][id];size=[218,230,182,305,185,215,189,177][id]
  $('propSize').value=String(size)
  for(const btn of $('props').children)if(btn instanceof HTMLElement)btn.classList.toggle('on',Number(btn.dataset.prop)===id)
  f.clearRect(0,0,n,n);tool(false);render()
  $('propDone').disabled=true
  sheets[i>>2].decode().then(()=>{
   if(id===i&&$('dress')===view){render();$('propDone').disabled=false}
  }).catch(()=>{if(id===i&&$('dress')===view)$('propTip').textContent='소품을 불러오지 못했어요.'})
 }
 $('props').onclick=e=>{if(!(e.target instanceof Element))return;const btn=e.target.closest('[data-prop]');if(btn instanceof HTMLElement)pick(+btn.dataset.prop)}
 $('moveProp').onclick=()=>tool(false);$('paws').onclick=()=>tool(true)
 $('clearPaws').onclick=()=>{f.clearRect(0,0,n,n);render()}
 $('propSize').oninput=e=>{size=+$('propSize').value;render()}
 function draw(e){
  const rect=view.getBoundingClientRect(),a=(e.clientX-rect.left)*n/rect.width,d=(e.clientY-rect.top)*n/rect.height
  if(paint){
   f.lineWidth=31;f.lineCap='round';f.beginPath();f.moveTo(prev?.[0]??a,prev?.[1]??d);f.lineTo(a+.01,d);f.stroke()
   f.globalCompositeOperation='destination-in';f.drawImage(base,0,0);f.globalCompositeOperation='source-over'
  }else if(prev){
   x=Math.max(0,Math.min(n,x+a-prev[0]));y=Math.max(0,Math.min(n,y+d-prev[1]))
  }
  prev=[a,d];render()
 }
 view.onpointerdown=e=>{prev=null;view.setPointerCapture(e.pointerId);draw(e)}
 view.onpointermove=e=>{if(view.hasPointerCapture(e.pointerId))draw(e)}
 $('propBack').onclick=back
 $('propDone').onclick=()=>finish(view,lift)
 pick(initial)
}
