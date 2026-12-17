import * as T from 'three'
import {sewing} from './sewing.js'

const white=0xfffcf8,ink=0x1c1a23,black=0x201e29,pink=0xffbfd0,cream=0xffe8c2
const pi=Math.PI
// The two outfits have different scales in the drawings. +Z faces the player.
export function kittyOutfit(night,compact,emit,bare=false){
 const kit=sewing(compact,emit)
 const {puff,sections,seam,badge}=kit
 const hx=night?.597:.684,hy=night?.457:.495,hz=night?.464:.502,Y=night?.402:.354
 const face=new T.SphereGeometry(1,compact?48:140,compact?34:104)
 const pos=face.attributes.position
 const round=t=>Math.sign(t)*Math.abs(t)**.76
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i),r=Math.sqrt(Math.max(0,1-y*y))
  const k=r?round(r)/r:1
  pos.setXYZ(i,pos.getX(i)*k*hx*(1-.034*y),Y+hy*round(y),pos.getZ(i)*k*hz)
 }
 face.computeVertexNormals()
 emit('face',face,white,(x,y,z,c)=>{
  if(night&&z>0){
   const blush=Math.exp(-(((Math.abs(x)-.351)/.058)**2+((y-.155)/.043)**2))
   c.setHex(white);c.g*=1-.39*blush;c.b*=1-.31*blush
  }
  return 1-(z<0?.074*Math.exp(-((x/.011)**2)):0)
 })
 const front=(x,y)=>{
  const v=Math.sign(y-Y)*Math.abs((y-Y)/hy)**(1/.76)
  return hz*Math.sqrt(Math.max(.001,(1-v*v)**.76-(x/(hx*(1-.034*v)))**2))
 }
 // A high shoulder underneath the face, with the leg entering the hip.
 // The nightdress and both ruffled layers can be hidden without exposing gaps.
 const chest=night?[
  [-.721,0,0],[-.7,.22,.175],[-.614,.34,.281],[-.479,.376,.31],
  [-.271,.347,.285],[-.143,.298,.27],[-.047,.259,.22],[.075,0,0]
 ]:[
  [-.928,0,0],[-.898,.22,.181],[-.834,.337,.279],[-.718,.412,.335],[-.61,.416,.349],
  [-.451,.367,.324],[-.29,.34,.312],[-.173,.329,.302],[-.074,.245,.22],[.024,0,0]
 ]
 sections('body',white,chest)
 if(!night)puff('tail',white,0,-.747,-.318,.086,.091,.128)
 puff('tail',white,0,night?-.504:-.762,night?-.364:-.4,.106,.107,.109)
 for(const s of [-1,1]){
  const x=(night?.294:.339)*s,y=night?.301:.234
  puff('face',night?0x40383b:ink,x,y,front(x,y)+.005,night?.046:.053,night?.065:.081,.027,0,0,.95,s*.53)
  puff('face',night?0x766569:0x443e48,x-.014,y+.036,front(x-.014,y+.036)+.031,.008,.015,.004,0,0,1,s*.53)
  const dx=night?0:-.043
  sections('ear',white,[
   [.538,.129,.139,s*(.383-dx)],[.673,.186,.152,s*(.387-dx)],
   [.768,.16,.13,s*(.411-dx)],[.836,.122,.101,s*(.439-dx)],
   [.886,.081,.075,s*(.463-dx)],[.907,.036,.04,s*(.474-dx)],[.911,0,0,s*(.476-dx)]
  ])
  const whiskers=night?[[.474,.352,.553,.37],[.493,.247,.553,.244],[.435,.157,.513,.108]]:
   [[.562,.293,.647,.312],[.55,.178,.612,.17],[.474,.092,.543,.045]]
  for(const [a,b,c,d] of whiskers){
   const pts=Array.from({length:7},(_,j)=>{
    const x=s*(a+(c-a)*j/6),y=b+(d-b)*j/6
    return [x,y,front(x,y)+.008]
   })
   seam('face',night?0x3e3532:ink,pts,.009)
  }
  // One continuous arm from shoulder to mitten. The cuff overlaps
  // the wrist and the shoulder stays inside the torso when squeezed.
  const rows=night?[
   [-.454,0,0,s*.568,.144],[-.433,.074,.087,s*.567,.145],[-.372,.112,.12,s*.559,.134],
   [-.296,.116,.128,s*.54,.124],[-.203,.125,.136,s*.474,.097],[-.125,.138,.142,s*.396,.069],
   [-.067,.103,.101,s*.331,.042],[-.035,0,0,s*.28,.032]
  ]:[
   [-.557,0,0,s*.565,.16],[-.532,.083,.092,s*.564,.158],[-.474,.122,.138,s*.567,.143],
   [-.39,.132,.148,s*.551,.136],[-.299,.143,.152,s*.495,.105],[-.213,.161,.156,s*.406,.078],
   [-.157,.112,.11,s*.327,.033],[-.121,0,0,s*.291,.028]
  ]
  sections('paw',white,rows)
  if(night){
   puff('foot',white,s*.211,-.711,.019,.18,.193,.182,0,0,.81)
   puff('foot',bare?white:pink,s*.211,-.855,.112,.193,.112,.237,0,0,.8)
  }else{
   puff('foot',white,s*.211,-.733,.222,.205,.193,.214,0,0,.89)
   puff('foot',white,s*.211,-.779,.445,.204,.203,.24,0,0,.8)
   if(s>0&&!bare)badge('foot',0xb6b5bc,'heart',.211,-.806,.687,.099,.079,.02)
  }
  if(!bare){
   const dx=night?.42:.415,dy=night?-.145:-.26
   const cuff=new T.SphereGeometry(1,compact?24:52,compact?18:40)
   const p=cuff.attributes.position
   for(let i=0;i<p.count;i++){
    const t=p.getY(i),k=t<-.36?Math.min(1,.98/Math.sqrt(1-t*t)) :1
    const r=t<-.36?Math.min(1,Math.sqrt(Math.max(0,1-t*t))*2.2):1
    const f=t<-.36?r/Math.max(.0001,Math.sqrt(1-t*t)):k
    p.setXYZ(i,p.getX(i)*.154*f,t*.207,p.getZ(i)*.164*f)
   }
   cuff.computeVertexNormals()
   kit.place('paw',night?cream:0xf4f3ff,cuff,s*dx,dy,.075,s*.837,-.302)
   if(!night)for(const d of [.047,.104]){
    const ring=new T.TorusGeometry(.151,.013,compact?5:10,compact?20:44)
    ring.rotateX(pi/2);ring.scale(1,1,1.065);ring.translate(0,-d,0)
    kit.place('paw',ink,ring,s*dx,dy,.075,s*.837,-.302)
   }
  }
 }
 const ny=night?.211:.163
 puff('face',night?0xf6bb14:0x9c9b97,0,ny,front(0,ny)+.015,.061,.046,.034,0,0,.93)
 puff('face',night?0xffeb98:0xe0dfdb,-.014,ny+.014,front(0,ny)+.047,.017,.007,.003)
 if(bare)return
 if(night)nightdress(kit,compact,emit)
 else checks(kit,compact,emit)
}

// Project a woven, pointed check onto each curved bow panel, including
// the reverse side. Use separate triangles to preserve crisp edges.
function bow(kit,compact,emit,x,y,z,angle,size,checked){
 const c=Math.cos(angle),s=Math.sin(angle)
 for(const side of [-1,1,0]){
  const w=(side?.179:.132)*size,h=(side?.218:.127)*size,d=(side?.129:.123)*size
  const dx=x+side*.202*c*size,dy=y+side*.202*s*size,dz=z+(side?0:.069)*size
  if(!checked){
   kit.puff('face',pink,dx,dy,dz,w,h,d,angle,0,.91)
   if(side)for(const k of [-1,1]){
    const a=.101*side*size,b=k*.051*size
    kit.seam('face',0xe69fb4,[[x+a*c,y+a*s,z+d*.84],[x+1.39*a*c-b*s,y+1.39*a*s+b*c,z+d*.948]],.007)
   }
   continue
  }
  const n=compact?12:24,m=compact?7:13
  const points=[],colors=[]
  const dark=new T.Color(0x222031),light=new T.Color(0xf8f7ff)
  const poly=[[0,0],[.33,0],[.67,-.34],[.67,0],[1,0],[1,.33],[1.34,.33],[1,.67],[1,1],[.67,1],[.67,.66],[.33,1],[0,1],[0,.67],[.34,.33],[0,.33]]
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   // Quarter turns in the weave run across the diagonals of each lobe.
   const vertex=(u,v,darkCell)=>{
    const a=(i+u)*2*pi/n+.14,b=Math.min(pi,Math.max(0,(j+v)*pi/m))
    const r=Math.sin(b),pinch=1+.18*side*Math.sin(a)*r
    points.push(w*r*Math.sin(a),h*Math.cos(b)*pinch,d*r*Math.cos(a))
    colors.push(darkCell)
   }
   for(let k=0;k<poly.length;k++){
    const a=poly[k],b=poly[(k+1)%poly.length]
    const color=(i+j)%2===1
    vertex(.5,.5,color);vertex(b[0],b[1],color);vertex(a[0],a[1],color)
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const normals=[]
  for(let i=0;i<points.length;i+=3){
   const v=new T.Vector3(points[i]/(w*w),points[i+1]/(h*h),points[i+2]/(d*d)).normalize()
   normals.push(v.x,v.y,v.z)
  }
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  kit.place('face',ink,geo,dx,dy,dz,angle,0,0,(x,y,z,shade,i)=>{shade.copy(colors[i]?dark:light);return 1})
 }
}

function checks(kit,compact,emit){
 const {box,puff,seam,sections}=kit
 bow(kit,compact,emit,.423,.657,.457,-.54,1,true)
 for(const [x,y,angle,col] of [[-.267,.801,-.28,ink],[-.443,.626,.14,0xe0deda]]){
  const z=col===ink?.291:.388
  for(const s of [-1,1]){
   puff('face',col,x+s*.078,y+s*Math.sin(angle)*.078,z,.095,.031,.026,angle,0,.74)
   box('face',col,x+s*.065,y+s*.058,z-.006,.163,.041,.019,.008,angle+.68)
  }
  puff('face',col,x,y,z+.017,.039,.032,.038)
 }
 sections('outfit',0xf6f5fd,[[-.456,.364,.34],[-.38,.359,.342],[-.25,.35,.337],[-.17,.349,.314],[-.074,.264,.227]])
 // Embroidered block lettering follows the chest rather than a flat billboard.
 const alphabet={
  H:['0004','2024','0222'],E:['20000424','0212'],L:['000424'],
  O:['10010314232110'],K:['0004','200224'],I:['0020','1014','0424'],T:['0020','1014'],Y:['001220','1214']
 }
 for(const [j,word] of ['HELLO','KITTY'].entries())for(const [i,ch]of [...word].entries()){
  for(const stroke of alphabet[ch]){
   const pts=stroke.match(/../g).map(row=>{
    const x=(i-2)*.079+(Number(row[0])-1)*.022
    const y=-.205-j*.082-Number(row[1])*.011
    return [x,y,.35*Math.sqrt(1-(x/.355)**2)]
   })
   seam('outfit',ink,pts,.010)
  }
 }
 for(const layer of [0,1]){
  const y=-.664+.088*layer
  sections('outfit',layer?0x211f2a:0x151420,[
   [y+.022,.56,.433],[y,.595,.471],[y+.012,.608,.482],
   [y+.077,.572,.45],[y+.184,.437,.377],[-.399,.374,.352],[-.36,.352,.332]
  ],([x,v,z],a)=>{
   const u=Math.max(0,Math.min(1,(-v-.39)/.2))
   const f=1+u*(.064*Math.cos(a*14+layer)+.038*Math.sin(8*a+.5))
   return [x*f,v+u*(.034*Math.sin(a*9+layer)+.052*Math.cos(a*2)),z*f]
  },compact?64:144)
 }
 puff('outfit',black,0,-.426,.326,.364,.039,.067)
}

function nightdress(kit,compact,emit){
 const {puff,badge,seam,sections}=kit
 bow(kit,compact,emit,-.33,.714,.319,.563,.888,false)
 const wool=0xffefd1
 sections('outfit',cream,[[-.673,.431,.322],[-.646,.46,.364],[-.566,.451,.358],[-.36,.406,.345],[-.184,.371,.322],[-.042,.334,.286],[.018,.259,.23]])
 const trim=(y,w,d,r)=>{
  const pts=Array.from({length:20},(_,i)=>{
   const a=i*pi/10
   return [w*Math.sin(a),y,d*Math.cos(a)]
  })
  seam('outfit',wool,pts,r,true)
 }
 trim(-.642,.438,.345,.047);trim(-.079,.341,.281,.064)
 seam('outfit',wool,[[0,-.157,.314],[0,-.385,.351],[0,-.671,.363]],.033)
 for(const s of [-1,1]){
  puff('outfit',wool,s*.16,-.106,.281,.178,.074,.088,s*.27)
  seam('outfit',white,[[0,-.113,.383],[s*.119,-.146,.392],[s*.122,-.186,.392],[s*.059,-.176,.396],[0,-.113,.383],[s*.074,-.31,.396]],.011)
  puff('outfit',white,s*.083,-.324,.393,.069,.071,.067)
 }
 for(const y of [-.214,-.456])puff('outfit',0xe4c999,0,y,.384,.03,.033,.012)
 badge('outfit',0xe0a8a3,'heart',-.244,-.435,.285,.117,.114,.035,.24,-.48)
 badge('outfit',pink,'heart',-.251,-.435,.304,.104,.101,.025,.24,-.48)
 badge('outfit',0x969cab,'star',.241,-.426,.282,.128,.139,.042,-.13,.46)
 badge('outfit',0xc6cedf,'star',.25,-.426,.309,.112,.123,.032,-.13,.46)
 // The cap sits diagonally across the crown. The soft tip bends down
 // behind the star, and the blanket hangs from the opposite cuff.
 sections('face',cream,[[.65,.356,.337,.234],[.751,.348,.313,.25],[.85,.293,.276,.29],[.946,.212,.207,.336],[.987,.119,.117,.373],[.999,0,0,.393]],
  ([x,y,z],a,j)=>[x,y-(x-.28)*Math.max(0,.49-j*.12)+.015*Math.sin(a*5),z])
 const brim=Array.from({length:25},(_,i)=>{
  const t=2*pi*i/25,x=.235+.342*Math.sin(t)
  return [x,.671-(x-.28)*.47,.335*Math.cos(t)]
 })
 seam('face',wool,brim,.068,true)
 sections('face',cream,[[.421,0,0,.707,.147],[.49,.047,.07,.687,.156],[.64,.091,.127,.639,.174],[.782,.113,.143,.568,.168],[.916,.129,.145,.491,.093],[.971,.092,.09,.431,.044],[.984,0,0,.414]])
 for(const [x,y,z,col] of [[.255,.919,.18,pink],[.347,.81,.269,0xffce66],[.486,.72,.269,pink],[.538,.849,.303,0xbce0dc],[.616,.704,.302,0xdecbea],[.667,.584,.264,pink]])puff('face',col,x,y,z,.018,.018,.011)
 for(const x of [.132,.303,.445])badge('face',0xfdd873,'star',x,.674-(x-.28)*.47,.385-(x-.28)**2,.033,.034,.015)
 badge('face',0xffdb60,'star',.721,.373,.15,.136,.138,.124,.26,.57)
 // Fold a lining back inside the blanket. From below a single-sided
 // surface would otherwise disappear behind its embroidered hem.
 const edge=[]
 sections('outfit',0xffc9cb,[
  [-.542,0,0,-.585,.144],[-.564,.074,.065,-.587,.144],[-.773,.13,.104,-.607,.163],
  [-.88,.157,.129,-.62,.176],[-.947,.174,.149,-.634,.178],
  [-.97,.174,.154,-.634,.178],[-.947,.181,.156,-.634,.178],[-.88,.164,.136,-.62,.176],
  [-.773,.138,.11,-.607,.163],[-.564,.081,.071,-.587,.144],[-.406,.021,.034,-.56,.145],[-.38,0,0,-.56,.145]
 ],([x,y,z],a,j)=>{
  const v=Math.max(0,(-y-.4)/.56)
  const p=[x+.032*v*Math.cos(a*3),y+v*(.054+.048*Math.sin(a)+.035*Math.sin(3*a)),z+v*(.29+.08*Math.cos(a*3))]
  if(j===5)edge.push(p)
  return p
 },compact?22:48)
 seam('outfit',0xffe3d9,edge,.009,true)
}
