// Bulk strain in cabinet axes, independent of which way the toy is lying.
// Peak pressure, not the sum of solver passes, drives each axis.
export function stuffing(){
 return {x:1,y:1,z:1,px:0,py:0,pz:0,settled:0,packX:0,packY:0,packZ:0}
}
export function compress(t,x,y,z,amount){
 const f=t.fill
 if(!f||amount<=0)return
 const load=Math.min(.188,amount/t.rig.density)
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
 // The loose fill settles slowly under sustained weight. A brief
 // landing can bottom out the fast spring without packing the fibres.
 const seated=!held&&!t.chute&&(t.bearing||t.y<=t.rest+.02)
 const load=seated?(t.burden||0)/t.mass:0
 const weight=load/(.66+load)
 f.settled+=(weight-f.settled)*(1-Math.exp(-dt/(weight>f.settled?.29:.39)))
 if(seated)compress(t,0,1,0,.036+.087*weight+.032*f.settled)
 const down=1-Math.exp(-dt/.042),up=1-Math.exp(-dt/((.205+.102*f.settled)*t.friction))
 // A pinched side has its own slow recovery. Keep this separate from
 // gravity settling, so an untouched flank never inherits a deep crease.
 const {px,py,pz}=f
 const pack=1-Math.exp(-dt/.24),release=1-Math.exp(-dt/.34)
 const retain=(strain,last=0)=>{
  const depth=Math.max(0,strain-.055)
  return last+(depth-last)*(depth>last?pack:release)
 }
 f.packX=retain(px,f.packX);f.packY=retain(py,f.packY);f.packZ=retain(pz,f.packZ)
 const ease=(current,goal,memory)=>current+(goal-current)*(goal<current?down:up/(1+4*memory))
 // A constrained flank cannot bulge as far as a free one.
 const target=(a,b,c)=>1-a+.22*(b+c)/(1+8*a)
 f.x=ease(f.x,target(px,py,pz),f.packX)
 f.y=ease(f.y,target(py,pz,px),f.packY)
 f.z=ease(f.z,target(pz,px,py),f.packZ)
 f.px=f.py=f.pz=0
}
// Distance to the compressed surface along a contact normal.
export function radiusAlong(t,x,y,z){
 const f=t.fill
 return f?Math.sqrt((f.x*x)**2+(f.y*y)**2+(f.z*z)**2):1
}
