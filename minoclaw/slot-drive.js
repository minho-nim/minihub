// One solid spring clip per station. The plunger bears directly on its lid.
import {turntable,omega,railHeight,chuteFloor,chuteHalf,gravity,targetMark,rotate,slowStep} from './carousel.js'
export {slots,pitch,omega,period,railHeight,chuteFloor,chuteHalf,turntable} from './carousel.js'
// Five bare clips are part of the wheel. They must never join the
// replenishment queue when a won prize cycles through the rear.
export const clipCount=16,clipPitch=2*Math.PI/clipCount,clipPeriod=clipPitch/omega
const bare=new Set([2,5,8,11,15])
export function clipTable(ids){
 let next=0
 const station=Array.from({length:clipCount},(_,i)=>bare.has(i)?null:ids[next++]??null)
 return turntable(station.concat(ids.slice(next)),clipCount)
}
// The round rubber foot must land completely on the flat part of the lid.
// These same dimensions are used by the render geometry.
export const axis=1.69, halfWidth=.172, bevel=.055, clipTop=.46
export const pivotZ=2.18,pivotY=.249,fullAngle=.269
export const length=.378, foot=.086
export const radiusAt=h=>foot-.01*Math.min(1,h/.045)+.008*Math.min(1,h/length)
export const tolerance=Math.asin((halfWidth-bevel-foot)/axis)/omega
export const hangerRadius=2.733, hangerY=railHeight+.203
const brake=.06,clearance=.365
export const touch=.215,lead=touch-brake/2,release=touch+.036,unlock=touch+.046
const lift=unlock+.092,raised=lift+.055
const bottom=unlock+Math.sqrt(2*(hangerY-chuteFloor+.6)/gravity)
export const timingMark=table=>targetMark(table,lead)
const clamp=u=>Math.max(0,Math.min(1,u))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
// Integrate the motor speed exactly through braking, dwell and restart.
// Rotation pauses while the foot bears on a clip. The target cannot drag
// the bottom of the rubber sideways or run through a neighbouring clip.
function driveTime(t){
 const start=touch-brake
 if(t<=start)return t
 if(t<touch)return t-(t-start)**2/(2*brake)
 if(t<=raised)return lead
 const d=t-raised
 return lead+(d<brake?d*d/(2*brake):d-brake/2)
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
 // Full support on the rear handle overcomes the spring. On its curved
 // shoulder the foot slips after taking up only the preload in the pads.
 const coverage=clamp((halfWidth+foot-x)/(2*foot+bevel))
 const seated=coverage>=1-1e-12
 const angle=seated?fullAngle:.031*coverage**2
 const clears=!empty&&noseRise(angle)-preload>=cordClearance
 const outcome=seated?(empty?'empty':'win'):angle>0?'graze':error<0?'early':'late'
 table.shot={index,error,empty,time:0,elapsed:0,angle,seated,clears,outcome,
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
  const edge=shot.angle?rearDepth(0,shot.error):0
  depth=t<touch?-clearance+(clearance+edge)*t/touch:
   t>raised?edge-(clearance+edge)*smooth((t-raised)/.115):
   shot.angle?rearDepth(angle,shot.error):rearDepth(fullAngle,0)*load(t)
  compression=.023*angle/fullAngle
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
