// The comb and yarn fields use the same seed for every cut. Store only
// the five byte-sized effects per texel, never a doll's colour or face.
const fields=new Map()
function weave(w,h){
 const changes=new Int8Array(w*h*3),height=new Uint8Array(w*h*2)
 const nap=new Float32Array(w)
 let seed=178
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)-.5
 for(let y=0;y<h;y++){
  const tilt=.24*Math.sin(y*.031)
  for(let x=0;x<w;x++){
   const n=y*w+x
   const wind=tilt+.23*Math.sin(x*.038+y*.019)
   const neighbour=nap[(x+(wind>0?1:w-1))%w]
   const tuft=nap[x]=.84*(nap[x]+(neighbour-nap[x])*Math.abs(wind))+random()
   const stitch=Math.sin((y+.36*x+Math.sin(x*.04)*2)*1.73)
   const clump=Math.sin(.042*x+.069*y+Math.sin(.031*x)*4)*Math.sin(.091*x-.026*y)
   const noise=random(),grain=tuft*16+noise*13+clump*4
   changes[n*3]=Math.round(grain)
   changes[n*3+1]=Math.round(grain*.59)
   changes[n*3+2]=Math.round(stitch*24+noise*6)
   height[n*2]=Math.max(0,Math.min(175,80+tuft*38))
   height[n*2+1]=207+stitch*42
  }
 }
 return {changes,height}
}

export function applyGrain(data,w,h,white){
 const key=w+'x'+h
 const field=fields.get(key)??weave(w,h)
 // Only the two in-game panel sizes are kept (3.125 MiB in total).
 if((w===1024||w===512)&&w===2*h)fields.set(key,field)
 const {changes,height}=field,relief=new Uint8Array(w*h)
 for(let n=0,i=0;n<relief.length;n++,i+=4){
  const cloth=data[i+1]>100||data[i+2]>93||data[i]>142
  const light=white&&data[i]>186&&data[i+1]>186&&data[i+2]>186
  const grain=changes[3*n+(cloth?Number(light):2)]
  relief[n]=height[n*2+Number(!cloth)]
  data[i]+=grain;data[i+1]+=grain;data[i+2]+=grain
 }
 return relief
}
