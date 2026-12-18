// Screen coordinates keep working under CSS zoom and mobile viewport
// offsets. A thumb landing on the knob establishes its own neutral point.
export function startStick(rect,x,y,isTouch){
 const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2
 const radius=Math.min(rect.width,rect.height)/2
 const distance=Math.hypot(x-cx,y-cy)
 // 짧은 화면에서도 손가락이 화면 아래로 나가기 전에 최대 속도에 닿는다.
 const reach=isTouch?Math.min(32,radius):radius
 // 테두리를 가만히 누르는 동안에만 원의 중심을 사용한다.
 const rim=isTouch&&distance>=radius*.53&&distance<=radius?{cx,cy}:null
 return {x:isTouch?x:cx,y:isTouch?y:cy,radius:reach,rim}
}
// 화면에 다른 손가락을 대고 있어도 조이스틱은 엄지로 잡을 수 있다.
// 두 손가락 확대나 기계 안의 레버를 조작하는 중에는 넘겨받지 않는다.
export function canStartStick(e,pointer,views){
 if(e.button!==0||pointer!==null)return false
 if(e.pointerType!=='touch')return e.isPrimary&&!views.size
 if(!views.size)return true
 const first=views.values().next().value
 return views.size===1&&first.mobile&&!first.stick&&!first.pinched
}
export function direction(origin,x,y){
 let dx=x-origin.x,dz=y-origin.y
 if(origin.rim){
  // 위 테두리에서 아래로 밀어도 손가락이 원의 중심을 지날 필요가 없다.
  if(Math.hypot(dx,dz)>origin.radius*.09)origin.rim=null
  else{dx=x-origin.rim.cx;dz=y-origin.rim.cy}
 }
 // Absorb minor off-axis thumb drift on straight pushes.
 if(Math.abs(dx)<Math.abs(dz)*.15)dx=0
 if(Math.abs(dz)<Math.abs(dx)*.15)dz=0
 const d=Math.hypot(dx,dz)
 const gain=Math.min(1,Math.max(0,(d/origin.radius-.09)/.51))/Math.max(d,1)
 return [dx*gain,dz*gain]
}

// Keep native page gestures off the cabinet. Dialogs (including the
// scrollable collection and long-press GIF preview) sit outside it.
export function protectGameSurface(root){
 const cancel=e=>{if(e.cancelable)e.preventDefault()}
 for(const event of ['touchmove','gesturestart','gesturechange','gestureend','dragstart','selectstart','dblclick'])
  root.addEventListener(event,cancel,{passive:false})
 root.addEventListener('contextmenu',e=>{
  if(e.pointerType==='touch')cancel(e)
 })
 // A second tap on a view toggle must not undo the first one. Never
 // debounce keyboard clicks, mouse input or the direct press controls.
 let previous=null,when=0
 root.addEventListener('click',e=>{
  if(!e.detail||!(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents))return
  const button=e.target.closest('button')
  if(!button||button.id==='drop'||button.id==='kick'||button.id==='peerKick')return
  if(previous===button&&e.timeStamp-when<320){
   cancel(e)
   e.stopPropagation()
   return
  }
  previous=button;when=e.timeStamp
 },true)
}
