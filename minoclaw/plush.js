import {sew,finish,stuffed} from './tailoring.js'
// Soft toy shapes and flower collars based on the two supplied arcade photos.
export const styles=[
 ['치이카와 · 꽃목걸이',0xfffbf3,0xfffbf3,0.94],
 ['하치와레 · 파란 리본',0xfffcf4,0x86b6dc,1.01],
 ['우사기 · 꽃목걸이',0xffe8a7,0xffdc88,1.09],
 ['치이카와 · 분홍 리본',0xfff4ed,0xfff4ed,.92],
 ['하치와레 · 꽃목걸이',0xfffcf5,0x86b6dc,1.02],
 ['우사기 · 파란 리본',0xffedb8,0xffdf96,1.08],
 ['크림색 잠자는 인형 · 데이지',0xffe8b6,0xffcb91,.97],
 ['분홍 늘어진 귀 인형 · 하늘 리본',0xffc8d6,0xec849f,1.04],
 ['하늘색 귀 인형 · 꽃목걸이',0xeffbff,0x62bde8,.98]
]
export function buildPlush(parent,id){
 const [,fur,ear]=styles[id]
 const dot=(...args)=>stuffed(parent,...args)
 const bunny=id%3===2,cat=id%3===1
 sew(parent,id)
 dot(fur,0,-.55,-.387,.156)
 for(const side of [-1,1]){
  const earMesh=id===7?dot(ear,side*.621,.43,.052,.177,.366,.162,'bunny'):
    id===8?dot(ear,side*.49,.625,-.04,.182,.196,.178):
    cat?dot(ear,side*.416,.684,-.035,.196,.244,.153,'cat'):
    bunny?dot(ear,side*.25,.92,-.025,.145,.405,.159,'bunny'):
    dot(ear,side*.447,.665,-.045,.167,.164,.143)
  earMesh.rotation.z=id===7?side*.42:-side*(bunny?.175:cat?.47:.28)
  dot(fur,side*.421,-.409,.249,.137,.208,.157,'paw').rotation.z=-side*.51
  dot(fur,side*.238,-.719,.203,.187,.168,.22,'foot').rotation.x=.23
 }
 if(id%2){
  for(const i of [-1,1])dot(id===3?0xf67896:id===7?0x68cff6:0x3984ce,i*.145,-.308,.437,.15,.119,.066,'bow').rotation.z=i*.115
  dot(id===3?0xce4976:0x1e59ad,0,-.31,.497,.069,.087,.068)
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
