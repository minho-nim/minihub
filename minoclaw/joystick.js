// Screen coordinates keep working under CSS zoom and mobile viewport
// offsets. A thumb landing on the knob establishes its own neutral point.
export function startStick(rect,x,y,isTouch){
 const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2
 const radius=Math.min(rect.width,rect.height)/2
 const knob=isTouch&&Math.hypot(x-cx,y-cy)<radius*.53
 return {x:knob?x:cx,y:knob?y:cy,radius}
}
export function direction(origin,x,y){
 let dx=x-origin.x,dz=y-origin.y
 // Absorb minor off-axis thumb drift on straight pushes.
 if(Math.abs(dx)<Math.abs(dz)*.15)dx=0
 if(Math.abs(dz)<Math.abs(dx)*.15)dz=0
 const d=Math.hypot(dx,dz)
 const gain=Math.min(1,Math.max(0,(d/origin.radius-.09)/.51))/Math.max(d,1)
 return [dx*gain,dz*gain]
}
