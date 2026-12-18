import {winCaption} from './attempts.js'

// One in-memory scorecard for the current play. Only the pending attempt
// count uses the existing per-account, per-machine storage.
export function roundHistory(runs){
 const totals=new Map()
 let current
 function stats(machine){
  if(!totals.has(machine))totals.set(machine,{plays:0,wins:0})
  return totals.get(machine)
 }
 return {
  stats,
  begin(machine){
   if(current&&!current.done)return current.tries
   stats(machine).plays++
   current={machine,tries:runs.drop(machine),prizes:0,points:0,name:'',done:false}
   return current.tries
  },
  prize({name,reward}){
   if(!current||current.done)return
   if(!current.prizes){
    runs.win(current.machine)
    current.name=name
   }
   current.points+=reward
   current.prizes++
   stats(current.machine).wins++
  },
  finish(reason='',empty=false){
   if(!current||current.done)return
   current.done=true
   const {tries,prizes,name,points}=current
   const won=prizes>0
   const status=won?'win':empty?'empty':'miss'
   const badge=won?'성공':empty?'빈 클립':'실패'
   const detail=prizes>1?prizes+'개 동시 획득':name
   const message=won?winCaption(tries)+'\n'+detail+'  +'+points+' P':
    tries+'회차 · '+(reason||'인형을 잡지 못했어요')
   return {tries,won,status,badge,message}
  }
 }
}

// The joystick has already applied its dead zone. Camera gestures and a
// finger resting on the knob do not consume any of the aiming time.
export function advanceAimClock(round,x,z,dt){
 if(!round.clockRunning&&!x&&!z)return false
 round.clockRunning=true
 round.time=Math.max(0,round.time-dt)
 return true
}

// Keep even a partially completed zoom through the result, replay and
// next coin. Only an explicit view change or switching machines unlocks it.
export function roundLens(){
 let frozen=null
 return {
  get held(){return frozen!==null},
  coin(){return frozen===null||frozen>=.5},
  hold(zoom){frozen=zoom},
  release(){frozen=null}
 }
}

// A single front view transition. A press locks the exact displayed zoom,
// even if it comes before the coin-in transition ends.
// The first coin gets a full glide. Keep the manual view switch quick.
// Cap progress per displayed frame after a long tick or a tab resume.
export function lensStep(value,target,dt,reduced=false,coin=false){
 if(reduced)return Number(target)
 const delta=Math.max(0,Math.min(dt,.06))/(coin?1:.56)
 return target?Math.min(1,value+delta):Math.max(0,value-delta)
}
export const lensEase=t=>t*t*(3-2*t)

// Interpolate the apparent size logarithmically. A linear change of
// view height concentrates most of the apparent zoom in the last frames.
export const lensHeight=(wide,close,mix)=>mix<=0?wide:mix>=1?close:wide*(close/wide)**mix

// Use the same scale for both cabinets, even when the other player is
// on a different aspect ratio. The camera's own zoom stays independent.
export function ringSlope(aspect,blend){
 return lensHeight(Math.max(5.71,3.95/aspect)/13.6,Math.max(3.81,3.08/aspect)/10.3,blend)
}
export function cabinetHeight(width,height,blend,yaw=0){
 const aspect=width/height,mobile=width<760&&height>width
 const view=Math.max(14.38,9.46/aspect)
 const fit=Math.min(1,view*aspect/(8.65*Math.abs(Math.cos(yaw))+6.35*Math.abs(Math.sin(yaw))+.38))
 const close=Math.max(mobile?5.4:5.86,(mobile?4.14:4.54)/aspect)
 return lensHeight(view*1.105/fit,close,blend)
}

// Samples are 20 ms apart. Keep the final pose and bound the file size
// for long claw hauls without changing the recorded duration.
export function gifFrame(index,count){
 const last=index===count-1
 const step=Math.max(3,Math.ceil((count-1)/120))
 const next=Math.min(count-1,index+step)
 return {next,last,delay:last?600:(next-index)*20}
}
