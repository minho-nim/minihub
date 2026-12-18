// One solid spring clip per station. The plunger bears directly on its lid.
import {turntable as wheel,slots,railHeight,chuteFloor,chuteHalf,gravity,targetMark,rotate,slowStep} from './carousel.js'
export {slots,pitch,railHeight,chuteFloor,chuteHalf} from './carousel.js'
// Five bare clips are part of the wheel. They must never join the
// replenishment queue when a won prize cycles through the rear.
export const clipCount=16,clipPitch=2*Math.PI/clipCount,clipPeriod=1.12
export const omega=clipPitch/clipPeriod
export const turntable=(ids,capacity=slots)=>wheel(ids,capacity,omega)
const bare=new Set([2,5,8,11,15])
export function clipTable(ids){
 let next=0
 const station=Array.from({length:clipCount},(_,i)=>bare.has(i)?null:ids[next++]??null)
 return turntable(station.concat(ids.slice(next)),clipCount)
}
// The round rubber foot must land completely on the flat part of the lid.
// These same dimensions are used by the render geometry.
export const axis=1.69, halfWidth=.106, bevel=.038, clipTop=.46
export const pivotZ=2.18,pivotY=.249,fullAngle=.269
export const length=.378, foot=.056
export const radiusAt=h=>foot-.008*Math.min(1,h/.045)+.006*Math.min(1,h/length)
export const tolerance=Math.asin((halfWidth-bevel-foot)/axis)/omega
export const hangerRadius=2.733, hangerY=railHeight+.203
const brake=.06,clearance=.365
export const touch=.215,lead=0,release=touch+.036,unlock=touch+.046
const lift=unlock+.092,raised=lift+.055
const bottom=unlock+Math.sqrt(2*(hangerY-chuteFloor+.6)/gravity)
export const timingMark=table=>targetMark(table,lead)

// Spread one late draw over the next few frames. No extrapolation: the
// original time budget is conserved, and a press always uses the last pose.
export function rotationClock(){
 let interval=0,remaining=0
 function reset(){interval=remaining=0}
 function step(dt){
  if(dt<=0)return 0
  if(!interval)interval=dt
  const elapsed=dt+remaining
  const motion=Math.min(elapsed,Math.max(1/60,interval*1.5),dt+interval*.25)
  interval+=(dt-interval)*.2
  remaining=elapsed-motion
  return motion
 }
 return {step,reset}
}
const clamp=u=>Math.max(0,Math.min(1,u))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
// The visible station is locked at button-down, including the descent.
// Resume the drive only after the tip has lifted clear of the clips.
function driveTime(t){
 const d=Math.max(0,t-raised)
 return d<brake?d*d/(2*brake):d-brake/2
}
export function advance(table,dt){
 const shot=table.shot
 return shot?rotate(table,dt,driveTime(shot.time+dt)-driveTime(shot.time)):rotate(table,dt)
}
export const playStep=(table,dt)=>slowStep(table,dt,touch,raised,.79,advance)

export function fire(table){
 if(table.shot)return false
 const {index,error,empty}=timingMark(table)
 const x=Math.abs(axis*Math.sin(omega*error))
 // The rigid shoulder takes a glancing blow without pivoting. Only
 // a supported tip depresses the handle. Derive the latch from the
 // same clearance the rendered jaw reaches at the release instant.
 const contact=x<halfWidth+foot
 const seated=Math.abs(error)<=tolerance+1e-12
 const angle=seated?fullAngle:0
 const clears=!empty&&noseRise(angle*load(unlock))-preload>=cordClearance
 const outcome=seated?(empty?'empty':'win'):contact?'graze':error<0?'early':'late'
 table.shot={index,error,empty,time:0,elapsed:0,angle,contact,seated,clears,outcome,
  decision:seated?unlock:release,end:clears?bottom:.74}
 return true
}

// The whole top arm rotates about the metal pin. Its inner tail goes
// down as the outer nose lifts. The preloaded front pad follows the
// lower jaw until the first small part of travel has been taken up.
const load=t=>smooth((t-touch)/(2*(unlock-touch)))*(1-smooth((t-lift)/(raised-lift)))
export const clipAngle=(table,index)=>table.shot?.index===index?table.shot.angle*load(table.shot.time):0
export const preload=.018
export const noseRise=a=>(hangerRadius-pivotZ)*Math.sin(a)+(hangerY-railHeight-pivotY)*(Math.cos(a)-1)
export const clipSpread=(table,index)=>Math.max(0,noseRise(clipAngle(table,index))-preload)
export const cordClearance=noseRise(fullAngle/2)-preload

// The vertical ram bears on the highest point of the sloping handle
// under its flat end. Include the rolled shoulder on glancing strikes.
export function rearDepth(angle,error){
 const offset=omega*error
 const lateral=Math.max(0,Math.abs(axis*Math.sin(offset))-(halfWidth-bevel))
 // Rounded corner of the clip in the transverse section. Its tangent
 // under the foot determines the height even on a partial strike.
 const edge=Math.min(bevel,Math.max(0,lateral-foot))
 const crown=clipTop-pivotY
 const z=axis*Math.cos(offset)+Math.sqrt(Math.max(0,foot**2-lateral**2))
 return crown-(crown-bevel+Math.sqrt(Math.max(0,bevel**2-edge**2)))/Math.cos(angle)+(pivotZ-z)*Math.tan(angle)
}
export function probePose(table){
 const shot=table.shot
 let depth=-clearance,compression=0
 if(shot){
  const t=shot.time,angle=clipAngle(table,shot.index)
  const edge=shot.contact?rearDepth(0,shot.error):0
  depth=t<touch?-clearance+(clearance+edge)*t/touch:
   t>raised?edge-(clearance+edge)*smooth((t-raised)/.115):
   shot.contact?rearDepth(angle,shot.error):rearDepth(fullAngle,0)*load(t)
  compression=shot.seated?.023*angle/fullAngle:shot.contact?.003*load(t):0
 }
 return {y:railHeight+clipTop-depth,depth,compression}
}

// Stiff rubber across the entire shank. No lateral hinge. The two ends
// keep their original diameters and strain peaks halfway up the column.
// The derivative of the shortened height sets the volume-preserving radius.
export function tipSection({compression},h){
 const u=clamp(h/length)
 const strain=compression/length*6*u*(1-u)
 return {height:h-compression*smooth(u),radius:radiusAt(h)/Math.sqrt(1-strain)}
}

export function prizePose(table,index){
 const shot=table.shot
 const falling=shot?.index===index&&shot.clears&&shot.time>=unlock
 const elapsed=falling?shot.time-unlock:0
 // The disc was stationary at release. Only the empty clip follows it
 // when it restarts. The freed cord drops straight into the chute.
 const angle=falling?omega*shot.error:table.angle+index*table.pitch
 return {x:hangerRadius*Math.sin(angle),y:hangerY-.5*gravity*elapsed**2,
  z:hangerRadius*Math.cos(angle),angle,tilt:-.07*Math.sin(elapsed*4.4)}
}
