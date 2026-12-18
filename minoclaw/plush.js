import {hasCut} from './sewn-patterns.js'
import {dressPhoto} from './photo-plush.js'
import {sewExtra,sew,finish,stuffed,sweep} from './tailoring.js'
import {styles} from './plush-styles.js'
export {styles}
export function buildPlush(parent,id){
 parent.userData.patternId=id
 if(hasCut(id)){sewExtra(parent,id);return}
 const [,fur,ear]=styles[id]
 const dot=(...args)=>stuffed(parent,...args)
 const bunny=id%3===2,cat=id%3===1
 sew(parent,id)
 if(id>=6){dressPhoto(id-6,dot,(...args)=>sweep(parent,...args));finish(parent,id);return}
 dot(fur,0,-.55,-.387,.156).userData.seam=2
 for(const side of [-1,1]){
  const earMesh=cat?dot(ear,side*.416,.684,-.035,.196,.244,.153,'cat'):
    bunny?dot(ear,side*.25,.92,-.025,.145,.405,.159,'bunny'):
    dot(ear,side*.447,.665,-.045,.167,.164,.143)
  earMesh.rotation.z=-side*(bunny?(id===5?.24:.145):cat?.47:.28)+(id===5?.09:0)
  dot(fur,side*.421,-.409,.249,.137,.208,.157,'paw').rotation.z=-side*.51
  dot(fur,side*.238,-.719,.203,.187,.168,.22,'foot').rotation.x=.23
 }
 // Fold-over velvet bow with a stitched border and a small centre brooch.
 if(id%2){
  const ribbon=id===3?0xf87597:id===5?0x3764bc:0x469ee6
  const knot=id===3?0xce4976:id===5?0x244a9e:0x2565b6
  for(const i of [-1,1]){
   dot(ribbon,i*.159,-.32,.443,.174,.141,.078,'bow').rotation.z=i*.16
   dot(knot,i*.119,-.322,.509,.069,.037,.016).rotation.z=i*.15
   dot(ribbon,i*.104,-.439,.442,.069,.155,.032,'cat').rotation.z=i*.58
  }
  dot(knot,0,-.32,.511,.086,.098,.068)
  for(const s of [-1,1]){
   for(let j=-2;j<=2;j++){
    const a=j*.44
    dot(0xfff7d8,s*(.152+.144*Math.cos(a)),-.318+.115*Math.sin(a),.478,.007,.017,.007).rotation.z=s*a
   }
  }
  dot(0xffdc8b,0,-.322,.577,.061,.058,.021)
  dot(id===3?0xff4970:0x7bcbfc,0,-.32,.598,.042,.041,.017)
  dot(0xffffff,-.013,-.31,.615,.01)

 }else{
  for(let j=0;j<22;j++){
   const a=j*2*Math.PI/22
   dot(0x60914d,.518*Math.sin(a),-.208-.191*Math.cos(a),.452*Math.cos(a),.093,.045,.073).rotation.y=a
  }
  for(let j=-3;j<=3;j++){
   const a=j*.427,x=.49*Math.sin(a),y=-.222-.175*Math.cos(a),z=.464*Math.cos(a)
   dot(0x77ae51,x,y,z,.112,.058,.076).rotation.z=j*.33
   if(Math.abs(j)>2||j%2&&id!==2)continue
   for(let k=0;k<5;k++){
    const a=k*1.257+.27*j
    dot(id===2?0xfff6db:0xfffdf7,x+.07*Math.sin(a),y+.07*Math.cos(a),z+.07,.048,.072,.039).rotation.z=-a
   }
   dot(id===4?0xff963c:0xffc444,x,y,z+.103,.051)
  }
 }
 finish(parent,id)
}
