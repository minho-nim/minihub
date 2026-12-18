// 이전 가로 밀대 시안. 게임은 slot-drive.js의 수직 팁만 사용한다.
import {pitch,omega,railHeight,chuteFloor,chuteHalf,gravity,targetMark,rotate,slowStep} from './carousel.js'
export {slots,pitch,omega,period,railHeight,chuteFloor,chuteHalf,turntable} from './carousel.js'
export const timingMark=table=>targetMark(table,lead)
export const advance=rotate
export const playStep=(table,dt)=>slowStep(table,dt,touch,release)
export const seat=2.26, pinEnd=2.56, wire=.045, padHalf=.18
export const start=1.74
const speed=4.4, retract=.27
export const touch=(seat-wire-start)/speed
export const release=(pinEnd-start)/speed
// The crown must fit under the rubber face at both ends of the stroke.
// Between those times its lateral position increases monotonically.
const limit=r=>Math.asin((padHalf-wire)/r)
const earliest=touch+limit(seat)/omega
const latest=release-limit(pinEnd+wire)/omega
export const lead=(earliest+latest)/2, tolerance=(earliest-latest)/2
const gap=pinEnd+wire-seat
// 고리 윗부분도 배출구 안쪽으로 충분히 내려간 뒤에만 지급한다.
const bottom=release+Math.sqrt(2*(railHeight+.22-chuteFloor+.55)/gravity)
const reset=Math.max(release+retract,.74)

export function fire(table){
 if(table.shot)return false
 const {index,error,empty}=timingMark(table)
 const offset=omega*(error+touch-lead)
 const atTip=omega*(error+release-lead)
 const clears=!empty&&Math.abs(error)<=tolerance
 const touches=!empty&&Math.abs(seat*Math.sin(offset))<padHalf+wire
 let last=touch
 if(touches&&!clears){
  if(Math.abs(offset)>limit(seat)){
   // Only part of the crown is covered on arrival. It tips away from the pad.
   const overlap=padHalf+wire-Math.abs(seat*Math.sin(offset))
   last+=overlap/speed
  }else{
   // Find when the advancing crown starts to slip off the right edge.
   let hi=release
   for(let i=0;i<16;i++){
    const t=(last+hi)/2
    if(offset+omega*(t-touch)<=limit(seat+speed*(t-touch)))last=t
    else hi=t
   }
  }
 }
 const outcome=empty?'empty':clears?'win':touches?'graze':error<0?'early':'late'
 table.shot={index,error,empty,end:clears?bottom:reset,time:0,elapsed:0,last,atTip,clears,outcome,
  decision:clears?release:last}
 return true
}

export function pushDistance(t){
 if(t<=release)return t*speed
 return release*speed*Math.max(0,1-(t-release)/retract)
}

export function ringPose(table,index){
 const angle=table.angle+index*pitch
 const shot=table.shot
 let radius=seat
 if(shot&&shot.index===index){
  const t=shot.time
  if(shot.clears){
   radius+=Math.min(gap,Math.max(0,t-touch)*speed)
   if(t>=release){
    // The ring leaves tangent to the wheel. The plush trails the ring and
    // loses horizontal speed against the right-hand chute guide.
    const air=t-release,a=shot.atTip
    const dx=Math.sin(a),dz=Math.cos(a)
    const freeX=radius*dx+(omega*radius*dz+.6*dx)*air
    const edge=chuteHalf-.76
    return {
     x:freeX<=edge?freeX:edge-(freeX-edge)*.16,
     z:radius*dz+(.6*dz-omega*radius*dx)*air,
     y:railHeight-.5*gravity*air*air,
     angle:a,tilt:-.11*Math.sin(air*4.4)
    }
   }
  }else{
   // 가장자리를 스치면 밀린 거리만큼 경사진 봉을 따라 미끄러져 돌아온다.
   const u=Math.max(0,Math.min(1,(t-shot.last)/.36))
   radius+=Math.max(0,Math.min(shot.last,t)-touch)*speed*(1-u*u*(3-2*u))
  }
 }
 return {x:radius*Math.sin(angle),z:radius*Math.cos(angle),y:railHeight,angle,tilt:0}
}
