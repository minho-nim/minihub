import {sew} from './tailoring.js'
// Three soft toy shapes and flower collars based on the two supplied arcade photos.
export const styles=[
 ['치이카와 · 꽃목걸이',0xfffbf3,0xfffbf3,0.94],
 ['하치와레 · 파란 리본',0xfffcf4,0x86b6dc,1.01],
 ['우사기 · 꽃목걸이',0xffe8a7,0xffdc88,1.09],
 ['치이카와 · 분홍 리본',0xfff4ed,0xfff4ed,.92],
 ['하치와레 · 꽃목걸이',0xfffcf5,0x86b6dc,1.02],
 ['우사기 · 파란 리본',0xffedb8,0xffdf96,1.08]
]
export function buildPlush(parent,id,ball){
 const [,fur,ear]=styles[id]
 const dot=(...args)=>ball(parent,...args)
 const bunny=id%3===2,cat=id%3===1
 sew(parent,id%3)
 dot(fur,0,-.55,-.387,.156)
 for(const side of [-1,1]){
  const earMesh=dot(ear,side*(bunny?.255:.439),bunny?.912:.691,-.02,bunny?.139:.167,bunny?.417:.163,.15)
  earMesh.rotation.z=-side*(bunny?.21:.42)
  if(bunny)dot(0xffbd93,side*.282,1.015,.111,.062,.234,.024).rotation.z=-side*.21
  dot(fur,side*.405,-.385,.257,.133,.20,.157).rotation.z=-side*.51
  dot(fur,side*.243,-.738,.181,.178,.168,.208)
  if(cat){
   const tip=dot(ear,side*.471,.746,-.013,.114,.168,.122)
   tip.rotation.z=-side*.46
  }
 }
 if(id%2){
  for(const i of [-1,1])dot(id===3?0xf67896:0x3984ce,i*.132,-.307,.457,.16,.116,.074).rotation.z=i*.26
  dot(id===3?0xce4976:0x1e59ad,0,-.304,.509,.079)
 }else{
  for(let j=-3;j<=3;j++){
   const a=j*.427,x=.49*Math.sin(a),y=-.222-.166*Math.cos(a),z=.432*Math.cos(a)
   dot(0x77ae51,x,y,z,.115,.061,.087)
   if(j%2)continue
   for(let k=0;k<5;k++)dot(0xfffdf7,x+.067*Math.sin(k*1.257),y+.067*Math.cos(k*1.257),z+.065,.054)
   dot(0xffc444,x,y,z+.103,.044)
  }
 }
}
