// Distances are cabinet units, time is seconds. The simulation advances at 100 Hz.
export function slipRate(imbalance,angle,mass,swing,speed){
 const friction=.54-.08*Math.abs(Math.sin(angle))
 const load=mass*(imbalance*.57+swing*.65+Math.abs(speed)*.036)
 return Math.max(0,load-friction)*3.2
}
export function separate(a,b){
 const x=a.x-b.x,z=a.z-b.z
 const d=Math.hypot(x,z),limit=.645*(a.size+b.size)
 if(d>=limit||Math.abs(a.y-b.y)>.65)return
 const nx=d?x/d:1,nz=d?z/d:0
 const push=(limit-d)*.16
 const ratio=b.mass/(a.mass+b.mass)
 const speed=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz
 const impulse=Math.max(0,-1.14*speed)
 a.x+=nx*ratio*push;a.z+=nz*ratio*push
 b.x-=nx*(1-ratio)*push;b.z-=nz*(1-ratio)*push
 a.vx+=nx*ratio*impulse;a.vz+=nz*ratio*impulse
 b.vx-=nx*(1-ratio)*impulse;b.vz-=nz*(1-ratio)*impulse
 const spin=((a.vx-b.vx)*nz-(a.vz-b.vz)*nx)*.06
 a.spin+=spin;b.spin-=spin
}
