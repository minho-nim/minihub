import * as T from 'three'
import {brushedGanadi} from '../ganadi-fleece.js'

// One mipmapped swatch shared by all six merged meshes. Keep a border
// around each quadrant so filtering won't carry the weave into the eyes.
let atlas
function fabric(){
 if(atlas)return atlas
 const n=512,data=new Uint8Array(n*n*4)
 let seed=178
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5)
 const {sin,cos}=Math
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x%256,v=y%256,i=(y*n+x)*4
  const warp=cos(1.44*u+.38*sin(v*.16)),weft=cos(1.79*v+.27*cos(u*.09))
  const wave=sin(u*.11+.65*sin(v*.105)+.3*cos(.19*u+.1*v))
  const fleck=rand()
  const value=y<256?(x<256?
   248+3*wave+4*cos(.83*u+.35*sin(v*.32))+fleck*25:
   234+14*warp+11*weft+8*warp*weft+fleck*18):
   (x<256?232+12*cos(v*.42+sin(u*.06))+10*wave+fleck*42:
   235+11*cos(u*.32+2*sin(v*.063)+.55*wave)+6*warp+fleck*10)
  data[i]=data[i+1]=data[i+2]=Math.min(255,value)
  data[i+3]=255
 }
 atlas=new T.DataTexture(data,n,n)
 atlas.colorSpace=T.SRGBColorSpace
 atlas.generateMipmaps=true
 atlas.magFilter=T.LinearFilter
 atlas.minFilter=T.LinearMipmapLinearFilter
 atlas.needsUpdate=true
 return atlas
}
const materials=new WeakMap()
export function barleyMaterial(source){
 if(!materials.has(source)){
  const material=brushedGanadi(source.clone(),true)
  material.map=fabric()
  materials.set(source,material)
 }
 return materials.get(source)
}
export function finishPanel(geo,kind){
 const p=geo.attributes.position,uv=geo.attributes.uv
 const tex=[],nap=[],strength={white:.59,velvet:.67,cotton:.08,linen:.16,felt:.78,plastic:-1,wood:0,thread:.07}[kind]
 const woven=kind==='linen',smooth=kind==='thread'||kind==='plastic'
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  if(kind==='cotton'){
   // A finer plain weave than the contrasting checked panels.
   tex.push(.25+.47*x+.09*z,.25+.35*(y+.37)+.09*z)
   nap.push(x,y,z,strength)
   continue
  }
  const u=uv?uv.getX(i):.5+.79*x,v=uv?uv.getY(i):.5+.52*y
  tex.push(smooth?.25:(woven||kind==='wood'?.52:.02)+.46*u,
   smooth?.25:(kind==='wood'||kind==='felt'?.52:.02)+.46*v)
  const scale=kind==='white'?1.62:kind==='velvet'?1.38:1
  nap.push(x*scale,y*scale,z*scale,strength)
 }
 geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
 geo.setAttribute('napRest',new T.Float32BufferAttribute(nap,4))
}
