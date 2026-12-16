import {sew,finish,stuffed} from './tailoring.js'
// Soft toy shapes and flower collars based on the two supplied arcade photos.
export const styles=[
 ['치이카와 · 꽃목걸이',0xfffbf3,0xfffbf3,0.94],
 ['하치와레 · 파란 리본',0xfffcf4,0x86b6dc,1.01],
 ['우사기 · 꽃목걸이',0xffe8a7,0xffdc88,1.09],
 ['치이카와 · 분홍 리본',0xfff4ed,0xfff4ed,.92],
 ['하치와레 · 꽃목걸이',0xfffcf5,0x86b6dc,1.02],
 ['우사기 · 파란 리본',0xffedb8,0xffdf96,1.08]
]
// Trial references from the supplied cabinet screenshots. These never
// shift the account's stock IDs or its saved photo prizes.
export const trialStyles=[
 ['잠자는 곰 · 데이지',0xffe8b6,0xffcb91,.97],
 ['강아지 · 데이지 리본',0xfff1da,0xb6784a,1.04],
 ['고양이 · 빨간 하트',0xfff5e9,0x938786,.98]
]
export function buildPlush(parent,id){
 const [,fur,ear]=styles[id]??trialStyles[id-styles.length]
 const dot=(...args)=>stuffed(parent,...args)
 const bunny=id%3===2&&id!==8,cat=id%3===1||id===8
 sew(parent,id)
 dot(fur,0,-.55,-.387,.156)
 for(const side of [-1,1]){
  const earMesh=id===7?dot(ear,side*.621,.43,.052,.177,.366,.162,'bunny'):
    cat?dot(ear,side*.416,.684,-.035,.196,.244,.153,'cat'):
    bunny?dot(ear,side*.25,.92,-.025,.145,.405,.159,'bunny'):
    dot(ear,side*.447,.665,-.045,.167,.164,.143)
  earMesh.rotation.z=id===7?side*.42:-side*(bunny?.175:cat?.47:.28)
  if(id===8)dot(fur,side*.298,-.413,.551,.119,.176,.131,'paw').rotation.z=-side*.8
  else dot(fur,side*.421,-.409,.249,.137,.208,.157,'paw').rotation.z=-side*.51
  dot(fur,side*.238,-.719,.203,.187,.168,.22,'foot').rotation.x=.23
 }
 if(id===8){
  dot(0xe0263f,0,-.435,.521,.36,.301,.162,'heart')
 }else if(id%2){
  for(const i of [-1,1])dot(id===3?0xf67896:id===7?0x68cff6:0x3984ce,i*.145,-.308,.437,.15,.119,.066,'bow').rotation.z=i*.115
  dot(id===3?0xce4976:0x1e59ad,0,-.31,.497,.069,.087,.068)
  if(id===7){
   for(let i=0;i<6;i++)dot(0xfffdf2,.064*Math.sin(i*Math.PI/3),-.31+.064*Math.cos(i*Math.PI/3),.56,.052)
   dot(0xffbe34,0,-.31,.588,.043)
  }
 }else{
  for(let j=0;j<22;j++){
   const a=j*2*Math.PI/22
   dot(0x60914d,.518*Math.sin(a),-.208-.191*Math.cos(a),.452*Math.cos(a),.093,.045,.073).rotation.y=a
  }
  for(let j=-3;j<=3;j++){
   const a=j*.427,x=.49*Math.sin(a),y=-.222-.175*Math.cos(a),z=.464*Math.cos(a)
   dot(0x77ae51,x,y,z,.112,.058,.076).rotation.z=j*.33
   if(j%2)continue
   for(let k=0;k<5;k++)dot(0xfffdf7,x+.067*Math.sin(k*1.257),y+.067*Math.cos(k*1.257),z+.065,.054)
   dot(0xffc444,x,y,z+.103,.044)
  }
 }
 finish(parent,id)
}
