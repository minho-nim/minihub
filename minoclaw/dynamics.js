// 6.7 cabinet units ≈ 98 cm. Mass units ≈ 150 g. Fixed step 10 ms.
// Spring rates, padding and friction are design estimates, not measured calibration.
export const metre=.98/6.7, gravity=9.81/metre
export const angles=[0,1,2].map(i=>Math.PI/2+i*2*Math.PI/3+.25)
export const armPath=[[0,0],[.32,-.25],[.47,-.55],[.45,-.92],[.275,-1.21],[.105,-1.32]]
export function fingerPoint(index,angle,part){
 const [r,y]=armPath[part],a=angles[index]
 const d=.27+r*Math.cos(angle)+y*Math.sin(angle)
 return [d*Math.sin(a),-.3+y*Math.cos(angle)-r*Math.sin(angle),d*Math.cos(a)]
}
export function separate(a,b){
 const x=a.x-b.x,z=a.z-b.z,y=a.y-b.y
 const d=Math.hypot(x,y,z),limit=.635*(a.size+b.size)
 if(d>=limit)return
 const nx=d?x/d:1,ny=d?y/d:0,nz=d?z/d:0
 const push=(limit-d)*.48,ratio=b.mass/(a.mass+b.mass)
 const speed=(a.vx-b.vx)*nx+((a.vy??0)-(b.vy??0))*ny+(a.vz-b.vz)*nz
 const impulse=Math.max(0,-1.08*speed)
 for(const [k,n] of Object.entries({x:nx,y:ny,z:nz})){
  const v='v'+k
  a[k]+=n*ratio*push;b[k]-=n*(1-ratio)*push
  a[v]=(a[v]??0)+n*ratio*impulse;b[v]=(b[v]??0)-n*(1-ratio)*impulse
 }
 if(Math.abs(ny)>.43){
  for(const v of ["vx","vz"]){const friction=(a[v]-b[v])*.19;a[v]-=ratio*friction;b[v]+=(1-ratio)*friction}
 }
 const spin=((a.vx-b.vx)*nz-(a.vz-b.vz)*nx)*.032
 a.spin+=spin;b.spin-=spin
 const strain=Math.min(.085,(limit-d)/limit)
 a.squeeze=Math.max(a.squeeze||0,strain);b.squeeze=Math.max(b.squeeze||0,strain)
}
// Each arm has its own travel limit. Test the curved jaw against the padded
// head and body. The deepest contact limits the motor, including bystanders.
export function contact(arm,angle,origin,scale,toys){
 let best=null,depth=0
 for(let j=2;j<armPath.length;j++){
  const [u,v,w]=fingerPoint(arm,angle,j)
  const x=origin.x+u*scale,y=origin.y+v*scale,z=origin.z+w*scale
  for(const t of toys){
   const dx=t.x-x,dz=t.z-z
   if(Math.abs(dx)>.8*t.size||Math.abs(dz)>.8*t.size)continue
   for(const head of [true,false]){
    const dy=t.y+(head?.19:-.35)*t.size-y
    const d=Math.hypot(dx,dy,dz),over=(head?.66:.46)*t.size+.037*scale-d
    if(over<=depth||d<1e-6)continue
    depth=over;best={t,depth,nx:dx/d,ny:dy/d,nz:dz/d}
   }
  }
 }
 return best
}
export function gripFor(t,hits,x,z){
 let capacity=0,count=0,balanceX=0,balanceZ=0
 const mu=.55-.08*Math.abs(Math.sin(t.roll))
 for(const h of hits){
  if(!h||h.t!==t)continue
  count++
  const force=Math.min(1.65,22*h.depth/t.size)
  // Upward normal support plus the vertical component of Coulomb friction.
  capacity+=force*(h.ny+mu*Math.sqrt(Math.max(0,1-h.ny*h.ny)))
  balanceX+=h.nx;balanceZ+=h.nz
 }
 if(count<2)return 0
 const [cx,cy]=t.center||[0,.1]
 const offset=Math.hypot(t.x-x+t.size*(cx*Math.cos(t.roll)-cy*Math.sin(t.roll)),t.z-z)/t.size
 return Math.max(0,capacity)/(1+offset*1.85+Math.hypot(balanceX,balanceZ)*.47)
}
export function slipRate(capacity,mass,accelY,lateral){
 const load=.15*mass*Math.hypot(Math.max(0,9.81+accelY),lateral)
 return Math.max(0,load-capacity)/(.15*mass*metre)
}
