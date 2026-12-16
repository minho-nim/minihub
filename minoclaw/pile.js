import {lipX,lipZ,wallX,wallZ} from './cabinet.js'

// A compressed seam has a flat contact patch. Outside it, gravity acts
// along the sloping contact normal in separate() and the pile rolls off.
export function supported(a,b,x,y,z){
 const top=y>0?a:b,base=y>0?b:a
 if(Math.abs(top.vy-base.vy)>1.5)return false
 const radius=Math.min(top.size,base.size)
 const sign=y>0?1:-1
 if(Math.abs(y)<.85*radius)return false
 const dx=x*sign+(top.rig?.com.x||0),dz=z*sign+(top.rig?.com.z||0)
 if(Math.hypot(dx,dz)>.44*radius)return false
 const height=1.27*Math.sqrt(top.size*base.size)
 if(Math.abs(y)>height+.005)return false
 const load=Math.min(.065,.024*top.mass/base.mass)
 top.y=base.y+height-load*radius
 const speed=top.vy-base.vy
 if(speed<0){
  const transfer=Math.min(.45,top.mass/(base.mass+top.mass))
  if(base.y>base.rest+.01)base.vy+=speed*transfer
  top.vy=base.vy
  top.spin*=.9
  for(const k of ['vx','vz']){
   const impulse=Math.max(speed*.62,Math.min(-speed*.62,top[k]-base[k]))
   top[k]-=impulse*(1-transfer);base[k]+=impulse*transfer
  }
 }
 base.squeeze=Math.max(base.squeeze||0,load)
 return true
}

// The tip follows a closing arc. Transfer only its inward travel to a
// snagged seam, never an automatic displacement towards the prize chute.
export function tug(hit,origin,travel,dt){
 if(!hit||hit.upperOnly||travel<=0||hit.ny<-.28)return
 const t=hit.t,dx=origin.x-hit.x,dz=origin.z-hit.z
 const d=Math.hypot(dx,dz)
 if(d<.01)return
 const inward=(dx*hit.nx+dz*hit.nz)/d
 if(!hit.hook&&inward<.4)return
 const grip=Math.min(1,hit.depth/(.065*t.size))*(hit.hook?1:.58)
 const pull=Math.max(0,travel/dt-(t.vx*dx+t.vz*dz)/d)*grip/Math.max(1,t.mass)
 t.vx+=pull*dx/d;t.vz+=pull*dz/d
 t.spin+=Math.max(-.25,Math.min(.25,(t.y-hit.y)*pull*dx/(d*t.size**2)))
}

export function rim(t){
 if(t.chute)return
 const x=lipX-t.x,z=t.z-lipZ,over=Math.min(x,z)
 const ledge=2.92+.66*t.size
 if(over<0||t.y>=ledge)return
 const axis=x<z?'x':'z',dir=x<z?-1:1
 if((t.previousY>=ledge||t.y>=ledge-.12*t.size)&&t.vy<=0){
  const center=over+dir*(t.rig?.com[axis]||0)
  if(center>.14*t.size){t.chute=true;return}
  t.y=ledge;t.vy=0;t.spin*=.88
  t.vx*=.94;t.vz*=.94
 }else{
  t[axis]=(axis==='x'?lipX:lipZ)-dir*.001
  if(t['v'+axis]*dir>0)t['v'+axis]=0
 }
}

export function layout(toys){
 return toys.filter(t=>!t.chute).map(t=>({
  id:t.id,index:t.index,size:t.size,x:t.x,y:t.y,z:t.z,
  roll:t.obj.rotation.z,yaw:t.obj.rotation.y,pitch:t.obj.rotation.x
 }))
}
export function validLayout(rows,size,count){
 return Array.isArray(rows)&&rows.length>0&&rows.length<=31&&rows.every(t=>t&&
  [t.x,t.y,t.z,t.size,t.pitch,t.roll,t.yaw].every(Number.isFinite)&&
  Number.isInteger(t.id)&&t.id>=0&&t.id<count&&Number.isInteger(t.index)&&
  Math.abs(t.x)<wallX&&Math.abs(t.z)<wallZ&&t.y>=2&&t.y<7&&
  Math.abs(t.size-size)<.1*size)
}
