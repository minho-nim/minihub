// Bulk strain in cabinet axes, independent of which way the toy is lying.
// Peak pressure, not the sum of solver passes, drives each axis.
export function stuffing(){
 return {x:1,y:1,z:1,px:0,py:0,pz:0}
}
export function compress(t,x,y,z,amount){
 const f=t.fill
 if(!f||amount<=0)return
 const load=Math.min(.185,amount/t.rig.density)
 f.px=Math.max(f.px,x*x*load)
 f.py=Math.max(f.py,y*y*load)
 f.pz=Math.max(f.pz,z*z*load)
}
// A landing stores energy in the filling even after the relative speed
// goes to zero. Repeated contact passes must not count the impact twice.
export function cushionImpact(t,amount){
 if(!t.fill||amount<=0)return
 compress(t,0,1,0,amount)
 t.fill.impact=Math.max(t.fill.impact||0,t.fill.py)
}
export function relax(t,dt,held){
 const f=t.fill
 if(f.impact){
  f.py=Math.max(f.py,f.impact)
  f.impact*=Math.exp(-dt/(.084*t.friction))
  if(f.impact<.0005)f.impact=0
 }
 if(!held&&!t.chute&&(t.bearing||t.y<=t.rest+.02)){
  // The bottom layer carries the full column. Air leaves faster than
  // it returns. Dense filling changes shape less under the same load.
  const load=(t.burden||0)/t.mass
  compress(t,0,1,0,.037+.112*load/(.72+load))
 }
 const down=1-Math.exp(-dt/.042),up=1-Math.exp(-dt/(.235*t.friction))
 const ease=(current,goal)=>current+(goal-current)*(goal<current?down:up)
 const {px,py,pz}=f
 f.x=ease(f.x,1-px+.28*(py+pz))
 f.y=ease(f.y,1-py+.28*(pz+px))
 f.z=ease(f.z,1-pz+.28*(px+py))
 f.px=f.py=f.pz=0
}
// Distance to the compressed surface along a contact normal.
export function radiusAlong(t,x,y,z){
 const f=t.fill
 return f?Math.sqrt((f.x*x)**2+(f.y*y)**2+(f.z*z)**2):1
}
