import * as T from 'three'
import {sewing} from './sewing.js'

// Shared guide in the three reference views, 512 pixels from cap to soles.
export function postalOutfit(compact,emit,bare=false){
 const white=0xfffcf6,navy=0x263c69,ink=0x211f28,cream=0xffe4bc
 const {puff,seam,sections,box,badge}=sewing(compact,emit)
 const pi=Math.PI
 // The neck enters the chin. Seated thighs widen into the rump behind
 // the soles, while the forelegs curve forward around the envelope.
 sections('body',white,[
  [-.932,0,0],[-.921,.218,.193],[-.876,.326,.272],[-.77,.37,.326],
  [-.627,.362,.337],[-.473,.325,.319],[-.34,.295,.277],[-.265,.27,.238],[-.17,0,0]
 ])
 puff('tail',white,0,-.738,-.326,.094,.102,.105)
 const face=new T.SphereGeometry(1,compact?44:128,compact?32:96)
 const pos=face.attributes.position
 function width(t){return .485*(1-.065*t)}
 function round(t){return Math.sign(t)*Math.abs(t)**.8}
 const muzzle=(x,y)=>.074*Math.exp(-((x/.276)**2+((y+.052)/.212)**2))
 for(let i=0;i<pos.count;i++){
  const v=pos.getY(i),r=Math.sqrt(1-v*v)
  const k=r>0?round(r)/r:1
  const x=pos.getX(i)*k*width(v),y=.194+round(v)*.521
  const z=pos.getZ(i)*k*.437
  pos.setXYZ(i,x,y,z+(z>0?muzzle(x,y):.004*Math.exp(-((x/.013)**2))))
 }
 face.computeVertexNormals()
 emit('face',face,white,(x,y,z)=>1-(z<0?.078*Math.exp(-((x/.012)**2)):0))
 const front=(x,y)=>{
  const v=(y-.194)/.521,t=Math.sign(v)*Math.abs(v)**1.25
  return .437*Math.sqrt(Math.max(0,(1-t*t)**.8-(x/width(t))**2))+muzzle(x,y)
 }
 const draw=(col,path,r)=>seam('face',col,path.map(([x,y])=>[x,y,front(x,y)+.008]),r)
 for(const s of [-1,1]){
  puff('ear',white,s*.485,.531,.044,.101,.217,.156,s*.68)
  puff('face',ink,s*.217,.334,front(.217,.334),.045,.048,.024,0,0,1,s*.46)
  for(let j=0;j<3;j++){
   const x=s*(.229+j*.051)
   draw(0xdc979e,[[x-.012,.096],[x+.012,.15]],.008)
  }
  sections('paw',white,[
   [-.584,.008,.01,s*.207,.367],[-.56,.082,.089,s*.222,.35],[-.513,.124,.128,s*.244,.323],
   [-.451,.131,.153,s*.256,.269],[-.384,.112,.137,s*.255,.186],[-.318,.082,.092,s*.228,.138],[-.277,0,0,s*.203,.13]
  ])
  puff('foot',white,s*.241,-.779,.157,.155,.174,.216,-s*.2)
  puff('foot',white,s*.251,-.835,.293,.142,.141,.156,-s*.19,.06,.88)
 }
 puff('face',ink,0,-.035,front(0,-.035)+.009,.042,.027,.018)
 draw(ink,[[0,-.07],[0,-.115],[0,-.164]],.009)
 // Pink tongue is eased onto the chin rather than standing off its surface.
 const tongue=new T.SphereGeometry(1,compact?16:32,compact?10:22)
 const t=tongue.attributes.position
 for(let i=0;i<t.count;i++){
  const x=t.getX(i)*.06,y=t.getY(i)*.059-.159
  t.setXYZ(i,x,y,front(x,y)+.003+.006*t.getZ(i))
 }
 tongue.computeVertexNormals();emit('face',tongue,0xed909e)
 draw(ink,[[-.061,-.13],[-.052,-.186],[-.026,-.212],[0,-.218],[.033,-.207],[.054,-.184],[.061,-.13]],.009)
 for(const s of [-1,1])draw(ink,[[0,-.103],[s*.022,-.127],[s*.055,-.137],[s*.089,-.124]],.01)
 if(bare)return
 const band=(p)=>[p[0],p[1]-.112*p[2],p[2]]
 sections('face',navy,[
  [.636,.255,.239],[.647,.307,.271],[.706,.319,.286],[.751,.319,.285],
  [.763,.348,.322],[.81,.361,.337],[.867,.36,.332],[.906,.323,.295],[.945,.229,.211],[.962,0,0]
 ],band,compact?32:70)
 puff('face',0x191a28,0,.647,.322,.286,.04,.182,0,.107,.8)
 const arc=(col,w,d,y,r)=>{
  const pts=Array.from({length:compact?17:40},(_,i)=>{
   const a=2*pi*i/(compact?17:40)
   return band([w*Math.sin(a),y,d*Math.cos(a)])
  })
  seam('face',col,pts,r,true)
 }
 arc(0x1b2d50,.358,.333,.846,.007)
 arc(cream,.321,.288,.731,.007)
 arc(0x1a2b4b,.31,.279,.68,.009)
 badge('face',0xb89363,'heart',0,.773,.331,.067,.059,.034)
 badge('face',cream,'heart',0,.774,.352,.06,.054,.012)
 for(const s of [-1,1])puff('face',0xe0bb78,s*.299,.69,.111,.023,.023,.023)
 // A continuous cross-body strap runs from the right shoulder around
 // the back. It disappears under the raised paw and reappears at the bag.
 const strap=[[.22,-.293,.183],[.278,-.32,.057],[.256,-.317,-.135],[.15,-.349,-.247],
  [-.076,-.446,-.32],[-.282,-.537,-.233],[-.376,-.607,-.055],[-.421,-.651,.085],
  [-.311,-.632,.233],[-.12,-.531,.35],[.076,-.426,.323],[.17,-.347,.262]]
 seam('outfit',0x242331,strap,.029,true)
 box('outfit',navy,-.404,-.706,.105,.216,.267,.21,.074,-.36,-.49)
 box('outfit',0x344b78,-.424,-.64,.188,.208,.135,.084,.037,-.35,-.48)
 badge('outfit',cream,'heart',-.437,-.657,.232,.028,.023,.015,-.32,-.5)
 box('outfit',0xffead1,0,-.494,.394,.353,.245,.041,.01)
 for(const s of [-1,1]){
  seam('outfit',0xd9b597,[[s*.167,-.383,.416],[s*.084,-.459,.421],[0,-.513,.422]],.004)
  seam('outfit',0xe3c4a8,[[s*.171,-.602,.416],[s*.056,-.492,.418]],.003)
 }
 badge('outfit',0xd5a587,'heart',0,-.5,.429,.044,.035,.017)
}
