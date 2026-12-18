import * as T from 'three'
import {sewing} from './sewing.js'
import {kittyOutfit} from './kitty-outfit.js'
import {postalOutfit} from './postman.js'

const pi=Math.PI,white=0xfffcf7,black=0x302f36,pink=0xffb5c5,gold=0xffcb28,red=0xdb3046
const bell=x=>Math.exp(-x*x)

export function cutOutfit(key,compact,emit,bare=false){
 if(key==='post')return postalOutfit(compact,emit,bare)
 if(key==='night'||key==='checks')return kittyOutfit(key==='night',compact,emit,bare)
 const kit=sewing(compact,emit)
 const opts={key,compact,emit,bare,...kit}
 if(key==='veemon'||key==='veemonClassic')return veemon(opts)
 if(key==='mimikyu')return mimikyu(opts)
 const bunny=key==='bunny',cat=key==='sailor'
 const melody=key==='melody'
 const [w,h,d,y]=bunny?[.632,.509,.47,.283]:cat?[.621,.498,.506,.35]:
  melody?[.518,.406,.413,.064]:[.54,.434,.426,.152]
 const front=roundedHead(opts,bunny||melody?pink:cat?white:black,w,h,d,y,cat?.814:.91)
 if(bunny||melody||!cat){
  const span=bunny?.496:melody?.391:.412
  const top=bunny?.502:melody?.132:.186,low=bunny?-.176:melody?-.323:-.266
  const patch=mask(opts,front,span,top,low,key)
  if(bunny||cat)kitten(opts,patch)
  else schoolFace(opts,patch,front)
 }else kitten(opts,front)
 if(bunny)bunnySuit(opts)
 else schoolUniform(opts)
}

// Superellipsoid with the width held slightly longer below the eyes.
function roundedHead({compact,emit},col,w,h,d,y,power){
 const geometry=new T.SphereGeometry(1,compact?44:136,compact?32:96)
 const a=geometry.attributes.position
 for(let i=0;i<a.count;i++){
  const t=a.getY(i),r=Math.sqrt(1-t*t),f=r?r**(power-1):1
  const u=Math.sign(t)*Math.abs(t)**power
  a.setXYZ(i,a.getX(i)*f*w*(1-.082*t),y+h*u,a.getZ(i)*f*d)
 }
 geometry.computeVertexNormals()
 emit('face',geometry,col,(x,y,z)=>1-(z<0?.072*bell(x/.014):0))
 return (x,b)=>{
  const t=Math.sign(b-y)*Math.abs((b-y)/h)**(1/power)
  return d*Math.sqrt(Math.max(.001,Math.max(0,1-t*t)**power-(x/(w*(1-.082*t)))**2))
 }
}

// The white muzzle and its embroidered features lie on the same curved
// surface. A rolled edge closes the panel into the hood at its perimeter.
function mask({compact,emit},front,w,top,bottom,key){
 const h=(top-bottom)*.5,cy=(top+bottom)*.5
 const surface=(x,y)=>front(x,y)+.019+.041*bell(x/w)*bell((y-cy)/h)
 const steps=compact?12:28,count=compact?44:108,pos=[],index=[]
 for(let j=0;j<=steps+1;j++)for(let i=0;i<count;i++){
  const t=2*pi*i/count,r=Math.min(j/steps,1)
  const b=r*Math.cos(t),u=r*Math.sin(t)
  const x=u*w*(1-.055*b)
  const dip=key==='kuromi'?Math.max(0,.093-.44*Math.abs(x))*Math.max(0,b):0
  const y=cy+h*b-dip
  pos.push(x,y,surface(x,y)-(j>steps?.086:0))
  if(j){
   const a=(j-1)*count+i,k=(j-1)*count+(i+1)%count
   index.push(a,k,k+count,a,k+count,a+count)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(index)
 geo.computeVertexNormals()
 emit('face',geo,white,(x,y,z,c)=>{
  c.setHex(white)
  const blush=key==='bunny'?0:.241*bell((Math.abs(x)-.29)/.072)*bell((y-cy+.06)/.056)
  c.g*=1-blush;c.b*=1-blush*.68
  return 1
 })
 return surface
}

function embroidery(seam,surface,color,points,r,offset=.009){
 const path=[]
 for(let j=1;j<points.length;j++){
  const [a,b]=points[j-1],[x,y]=points[j]
  for(let k=j===1?0:1;k<=4;k++){
   const u=a+(x-a)*k/4,v=b+(y-b)*k/4
   path.push([u,v,surface(u,v)+offset])
  }
 }
 seam('face',color,path,r)
}

function ribbon({puff,seam},col,x,y,z,w,angle){
 const c=Math.cos(angle),s=Math.sin(angle)
 for(const side of [-1,1]){
  puff('face',col,x+side*c*w,y+side*s*w,z,w*.98,w*.89,w*.61,angle+side*.039,0,.77)
  for(const dir of [-1,1]){
   const points=[.44,.67,1].map(t=>[x+w*(side*t*c-dir*t*s*.24),y+w*(side*t*s+dir*t*c*.24),z+w*.56])
   seam('face',col,points,w*.085)
  }
 }
 puff('face',col,x,y,z+w*.39,w*.65,w*.641,w*.56,angle,0,.87)
}

function schoolFace(o,surface,front){
 const {puff,seam,sections,key,bare}=o
 const melody=key==='melody',x=melody?.25:.245,y=melody?-.076:-.009
 for(const s of [-1,1]){
  puff('face',melody?0x3e2e2c:0x262334,x*s,y,surface(x*s,y)+.002,.054,melody?.072:.070,.025,0,0,.98,s*.5)
  if(melody){
   puff('face',0x8f756b,s*x-.013,y+.031,surface(s*x-.013,y+.031)+.024,.01,.014,.006)
   sections('ear',pink,[
    [.246,.121,.111,s*.199],[.343,.182,.151,s*.197],[.473,.192,.172,s*.192],
    [.666,.184,.168,s*.188],[.784,.165,.152,s*.184],[.877,.133,.12,s*.179],
    [.935,.086,.078,s*.177],[.961,.037,.038,s*.176],[.967,0,0,s*.176]
   ])
  }else{
   for(let k=0;k<2;k++){
    const dy=.026*k
    embroidery(seam,surface,0x262334,[[s*.196,.013+dy*.47],[s*.257,.036+dy],[s*.304,.077+dy]],.009)
   }
   // Sloped jester panel from the hood out to the sewn pompon.
   sections('ear',black,[
    [.277,.023,.04,s*.409],[.31,.104,.073,s*.431],[.361,.198,.087,s*.41],
    [.497,.209,.09,s*.419],[.622,.191,.082,s*.444],[.669,.154,.073,s*.489],
    [.779,.087,.052,s*.577],[.896,.006,.015,s*.68]
   ])
   puff('ear',black,s*.68,.897,.002,.07,.07,.067)
  }
 }
 const noseY=melody?-.147:-.101
 puff('face',melody?0xffdf5d:0xf3a1b4,0,noseY,surface(0,noseY)+.01,.042,.031,.025)
 const lip=noseY-(melody?.057:.062)
 embroidery(seam,surface,0x66504d,[[-.063,lip],[-.034,lip-.017],[0,lip-.022],[.034,lip-.017],[.063,lip]],.007)
 if(bare)return
 if(melody)ribbon(o,0xef839d,-.256,.399,.325,.116,.2)
 else{
  const col=0xff97b4
  puff('face',col,0,.304,front(0,.304)+.008,.154,.115,.037,0,-.29)
  for(const x of [-.04,0,.04])puff('face',col,x,.207,front(x,.207)+.019,.018,.038,.017,0,0,.66)
  for(const s of [-1,1])puff('face',black,s*.078,.291,front(.078,.291)+.047,.03,.038,.009,s*.23)
 }
}

function kitten(o,front){
 const {key,puff,sections,seam,bare}=o,bunny=key==='bunny'
 const col=bunny?0x542944:0x221f26,eye=bunny?.133:.22
 for(const s of [-1,1]){
  const x=s*(bunny?.281:.319)
  puff('face',col,x,eye,front(x,eye)+.003,.047,.071,.029,0,0,.93,s*.53)
  for(const [a,b,c,d]of [[.54,.315,.606,.336],[.544,.2,.6,.196],[.493,.095,.553,.056]]){
   const scale=bunny?.812:1,shift=bunny?-.09:0
   embroidery(seam,front,col,[[a*s*scale,b+shift],[c*s*scale,d+shift]],.009)
  }
  if(!bunny)sections('ear',white,[
   [.556,.12,.126,s*.407],[.671,.171,.146,s*.412],[.798,.144,.107,s*.444],
   [.875,.102,.084,s*.476],[.916,.058,.056,s*.501],[.924,0,0,s*.505]
  ])
 }
 const y=bunny?.051:.114
 puff('face',gold,0,y,front(0,y)+.01,.061,.043,.033)
 puff('face',0xffef95,-.016,y+.015,front(0,y)+.041,.012,.007,.005)
 if(!bunny&&!bare)ribbon(o,0xe32538,.336,.703,.369,.168,-.524)
}

// The drawings have different standing heights and stances. The start
// of the shoulder is inside the chest, underneath the sleeve and collar.
function schoolUniform(o){
 const {key,compact,bare,sections,puff,seam,box,emit}=o
 const sailor=key==='sailor',melody=key==='melody'
 const scale=sailor?1.172:melody?.959:1
 const y0=sailor?-.126:melody?-.316:-.262,waist=sailor?-.512:melody?-.612:-.576
 const shirt=sailor?0xfffeff:melody?0xfff0d6:0xe5b4da
 const skirt=sailor?red:melody?0xffb9c9:0xbb89d3
 const accent=sailor?0x26355c:melody?0xee91a6:0xb798d0
 const radius=scale*.302
 const shift=waist-y0
 sections('body',white,[
  [-.839,0,0],[-.809,.174*scale,.165*scale],[-.747,.237*scale,.208*scale],
  [waist,.267*scale,.213*scale],[y0+shift*.49,.244*scale,.21*scale],[y0,.205*scale,.18*scale],[y0+.126,0,0]
 ])
 for(const s of [-1,1]){
  // The calf passes behind the hem and into the underside of the pelvis.
  const x=s*.146*scale
  sections('foot',white,[[-.956,0,0,x,.036],[-.945,.103*scale,.131*scale,x,.05],
   [-.919,.14*scale,.16*scale,x,.043],[-.845,.137*scale,.154*scale,x,.039],
   [-.775,.108*scale,.124*scale,x,.012],[-.661,.095,.104,x,0],[-.608,0,0,x,0]])
  const high=y0-.022
  const along=(u,w)=>[high-u*scale,w*scale,w*scale*1.08,s*(.186+.942*Math.min(u,.227))*scale,.019+u*.14]
  sections('paw',white,[along(.306,0),along(.293,.049),along(.266,.081),along(.229,.093),along(.196,.093),along(.135,.086),along(.058,.087),along(-.01,.063),along(-.044,0)])
  if(!bare){
   // Rotate about the shoulder so the sleeve opens around the forearm.
   const limb=(t,w,d)=>[s*(.197+.712*t)*scale,high-.68*t*scale,.033+t*.087,w*scale,d*scale]
   const [a,b,z,w,d]=limb(.116,.117,.171)
   puff('paw',shirt,a,b,z,w,d,w,s*.81,0,.84)
   for(const [t,width,col] of (sailor?[[.211,.038,accent],[.211,.012,red]]:[[.22,.029,white]])){
    const [x,y,z]=limb(t,0,0)
    puff('paw',col,x,y,z,(col===red?.12:.117)*scale,width*scale,.121*scale,s*.81,0,.72)
   }
  }
 }
 // The root runs through the pleats and into the pelvis.
 if(sailor||melody)seam('tail',melody?pink:sailor?white:black,[[0,-.605,-.141],[0,-.598,-.212],[0,-.595,-.284]],.05)
 if(melody)puff('tail',pink,0,-.625,-.302,.099,.098,.102)
 else if(sailor)puff('tail',white,0,-.551,-.364,.084,.093,.097)
 else{
  seam('tail',black,[[0,-.643,-.215],[-.042,-.644,-.299],[-.081,-.594,-.353],[-.118,-.534,-.408]],.041)
  const tip=new T.ConeGeometry(.077,.146,compact?8:18)
  tip.rotateX(-.72);tip.rotateZ(.46);tip.translate(-.129,-.489,-.423)
  emit('tail',tip,black)
 }
 if(bare)return
 sections('outfit',shirt,[
  [waist-.02,radius*.96,.251*scale],[waist-.007,radius,.265*scale],
  [waist+.067,radius*.976,.256*scale],[y0+shift*.42,.268*scale,.232*scale],
  [y0-.055,.273*scale,.232*scale],[y0+.069,.211*scale,.183*scale]
 ])
 const bottom=sailor?-.801:melody?-.83:-.835
 function pleat([x,y,z],t){
  const k=1+(sailor?.045:.022)*Math.sin(19*t)*Math.min(1,(waist-y+.05)*4)
  return [x*k,y+.007*Math.cos(3*t),z*k]
 }
 const ring=(p)=>[bottom+(waist+.027-bottom)*p,radius*(1.188-.248*p),scale*(.297-.05*p)]
 const band=(tint,a,b)=>{
  const lift=([x,y,z],t)=>pleat([x*1.009,y,z*1.009],t)
  sections('outfit',tint,[ring(a),ring(b)],lift,compact?60:132)
 }
 sections('outfit',skirt,[ring(0),ring(.06),ring(.51),ring(1)],pleat,compact?60:132)
 const line=melody?0xf18aa2:0xe6c7ed
 if(sailor)band(white,.285,.373)
 else{
  for(const y of [.17,.43,.69])band(line,y,y+.044)
  // A second set of stitched stripes runs along each individual pleat.
  for(let i=0;i<19;i++){
   const t=i*pi*2/19
   seam('outfit',line,[.01,.42,.87].map(value=>{
    const [y,w,d]=ring(value)
    return pleat([w*Math.sin(t),y,d*Math.cos(t)],t)
   }),.0062)
  }
 }
 if(melody){
  puff('outfit',accent,0,y0-.044,0,.301,.056,.253)
  for(const s of [-1,1])puff('outfit',accent,s*.135,y0-.061,.166,.167,.048,.118,s*.377)
 }else{
  const drop=sailor?.211:.139
  // Sailor collar and twin piping follow the slope of the chest.
  box('outfit',accent,0,y0-drop/2,-.206*scale,.51*scale,drop,.065,.023)
  for(const s of [-1,1]){
   const path=[[s*.228*scale,y0+.012,.129*scale],[s*.156*scale,y0-.069,.198*scale],[0,y0-drop+.024,.25*scale]]
   seam('outfit',accent,path,.046*scale)
   seam('outfit',sailor?red:white,path.map(([x,y,z])=>[x,y,z+.044*scale]),.007)
  }
  for(const [delta,col] of sailor?[[.029,red],[.047,white]]:[[.03,white]]){
   const x=.255*scale-delta
   seam('outfit',col,[[-x,y0,-.241*scale],[-x,y0-drop+delta,-.241*scale],[x,y0-drop+delta,-.241*scale],[x,y0,-.241*scale]],.006)
  }
 }
 const initials=melody?[[[0,1],[0,0],[.5,.57],[1,0],[1,1]]]:sailor?[
  [[0,1],[0,0],[.75,0],[1,.245],[.75,.495],[0,.495]],[[.52,.5],[1,1]]
 ]:[[[0,0],[0,1]],[[1,0],[0,.554],[1,1]]]
 for(const path of initials)for(const [tint,rise,r] of [[0x49364f,0,.013],[sailor?red:melody?pink:white,.008,.007]]){
  seam('outfit',tint,path.map(([u,v])=>{
   const x=(.127+.059*u)*scale
   return [x,waist+.142-v*.071,.246*scale*Math.sqrt(1-(x/(.286*scale))**2)+.008+.016*v+rise]
  }),r)
 }
}

function bunnySuit({puff,seam,sections,badge,bare}){
 const col=0xffaec1
 sections('body',col,[[-.916,0,0],[-.889,.298,.237],[-.801,.441,.349],[-.677,.497,.386],
  [-.538,.453,.377],[-.343,.412,.353],[-.211,.341,.309],[-.129,.262,.22],[0,0,0]])
 puff('tail',col,0,-.701,-.384,.142,.142,.14)
 for(const s of [-1,1]){
  // The open fold returns towards the front of the hood with a visible
  // underside. It is one continuous chain, from crown to rounded tip.
  seam('ear',col,[[s*.251,.662,0],[s*.312,.81,.04],[s*.419,.851,.094],[s*.54,.762,.246],[s*.65,.563,.38]],.114)
  puff('ear',col,s*.573,.674,.3,.135,.286,.21,s*.713,-.53)
  sections('paw',col,[[-.56,0,0,s*.587,.179],[-.542,.082,.084,s*.574,.171],[-.468,.142,.153,s*.561,.142],
   [-.378,.16,.154,s*.506,.116],[-.285,.161,.158,s*.411,.071],[-.211,.143,.12,s*.312,.032],[-.156,0,0,s*.256,.022]])
  puff('foot',col,s*.296,-.726,.232,.235,.211,.233,-s*.179)
  puff('foot',0xffcbce,s*.317,-.747,.408,.23,.221,.162,-s*.413)
  puff('foot',0xf182a7,s*.32,-.754,.509,.152,.166,.096,-s*.413)
 }
 if(!bare){
  badge('outfit',0xd5a560,'heart',0,-.452,.378,.155,.124,.035)
  badge('outfit',0xffdf8e,'heart',0,-.45,.4,.143,.11,.026)
 }
}

// The two prizes share the supplied turn sheet. Keep their dyes, inventory
// IDs and physical rigs separate. Stitch the eyes directly to the crown.
function veemon({key,sections,puff,seam,emit,compact}){
 const classic=key==='veemonClassic'
 const blue=classic?0x186699:0x245583,ivory=classic?0xffefd5:0xffedcf,ink=0x211d2b
 const face=roundedHead({compact,emit},blue,.49,.456,.432,.384,.856)
 // Use a curved appliqué, including for the triangular crest. All layers
 // follow the same height field, even at the outside of the two eyes.
 function patch(color,outline,depth,curved=true){
  const vertices=[],indices=[],steps=compact?5:11
  const path=outline.map(([x,y])=>new T.Vector2(x,y))
  if(T.ShapeUtils.isClockWise(path))path.reverse()
  const edge=curved?new T.SplineCurve([...path,path[0]]).getPoints(compact?24:64).slice(0,-1):
   path.flatMap((p,i)=>Array.from({length:6},(_,j)=>p.clone().lerp(path[(i+1)%path.length],j/6)))
  const centre=path.reduce((c,p)=>c.add(p),new T.Vector2()).multiplyScalar(1/path.length)
  for(let ring=0;ring<=steps;ring++){
   for(let i=0;i<edge.length;i++){
    const {x,y}=centre.clone().lerp(edge[i],ring/steps)
    vertices.push(x,y,face(x,y)+depth)
    if(!ring)continue
    const a=(ring-1)*edge.length+i,b=(ring-1)*edge.length+(i+1)%edge.length
    indices.push(a,a+edge.length,b+edge.length,a,b+edge.length,b)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(indices);g.computeVertexNormals()
  emit('face',g,color,null,false)
 }
 // The round belly rises into the common neck, overlapping both shoulder
 // roots. Its bib narrows just under the chin.
 sections('body',blue,[[-.714,0,0],[-.699,.154,.135],[-.656,.245,.214],[-.575,.311,.272],
  [-.476,.342,.29],[-.346,.32,.277],[-.2,.28,.25],[-.11,.263,.233],[-.01,.24,.206],[.056,0,0]])
 sections('body',ivory,[[-.629,0,0,0,.208],[-.604,.125,.068,0,.194],[-.558,.207,.109,0,.19],
  [-.488,.249,.138,0,.189],[-.393,.261,.152,0,.183],[-.285,.241,.15,0,.174],
  [-.164,.202,.131,0,.161],[-.052,.165,.119,0,.151],[.034,.117,.086,0,.115]])
 // A continuous chin, with the raised centre of the muzzle beneath the horn.
 const chin=new T.SphereGeometry(1,compact?32:88,compact?22:56)
 const rise=x=>.151+.077*bell(x/.138)-.012*bell((Math.abs(x)-.24)/.077)
 const pos=chin.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=.405*pos.getX(i),v=pos.getY(i)
  pos.setXYZ(i,x,.073+(v>0?rise(x):.16)*v,.315+pos.getZ(i)*.231)
 }
 chin.computeVertexNormals()
 emit('face',chin,ivory)
 const lip=(x,y)=>.315+.231*Math.sqrt(Math.max(0,1-(x/.405)**2-((y-.073)/(y>.073?rise(x):.16))**2))
 for(const s of [-1,1]){
  // Thick at the crown, dipped in the middle and turned up at the tip.
  sections('ear',blue,[[.544,.047,.074,.308*s,0],[.64,.129,.12,.322*s,0],
   [.72,.14,.135,.365*s,-.015],[.796,.142,.146,.404*s,-.054],
   [.854,.134,.131,.449*s,-.085],[.895,.098,.104,.48*s,-.13],[.926,0,0,.482*s,-.152]])
  sections('ear',blue,[[.707,.045,.055,.48*s,-.07],[.749,.104,.109,.513*s,-.094],
   [.819,.109,.117,.546*s,-.135],[.886,.088,.086,.573*s,-.166],
   [.948,.058,.065,.611*s,-.193],[.969,.046,.048,.62*s,-.201],[.975,0,0,.628*s,-.206]])
  for(const [y,x,d] of [[.213,.477,.125],[.073,.435,.121]])puff('face',blue,s*x,y,.035,d,.063,.104,s*.42)
  const eye=(color,scale,offset,z)=>patch(color,[[.137,.307],[.155,.422],[.195,.513],[.249,.556],
   [.3,.544],[.351,.469],[.367,.372],[.346,.29],[.278,.256],[.198,.266]]
   .map(([x,y])=>[s*(.252+(x-.252)*scale+offset),.405+(y-.405)*scale]),z)
  eye(ink,1,0,.009)
  eye(white,.901,0,.016)
  eye(classic?0xb12e36:0x99343d,.843,-.005,.022)
  const oval=(color,x,y,w,h,z)=>patch(color,Array.from({length:12},(_,i)=>{
   const a=i*pi/6
   return [s*(x+w*Math.cos(a)),y+h*Math.sin(a)]
  }),z)
  oval(ink,.239,.394,.057,.085,.029)
  oval(white,.272,.458,.04,.06,.036)
  oval(0xffe9f5,.199,.334,.028,.04,.036)
  embroidery(seam,face,ink,[[s*.137,.302],[s*.216,.269],[s*.304,.267],[s*.361,.302],[s*.383,.341]],.009,.017)
  patch(gold,[[.342*s,.234],[.397*s,.262],[.425*s,.312],[.413*s,.232]],.011,false)
  patch(gold,[[0,.422],[.134*s,.612],[0,.518]],.011,false)
  sections('paw',blue,[[-.484,0,0,.551*s,.091],[-.471,.059,.066,.544*s,.086],
   [-.435,.094,.098,.537*s,.074],[-.384,.108,.118,.519*s,.059],[-.317,.12,.12,.467*s,.035],
   [-.241,.124,.117,.396*s,.016],[-.174,.125,.121,.325*s,.002],
   [-.112,.11,.102,.257*s,-.008],[-.079,.074,.076,.218*s,-.012],[-.055,0,0,.18*s,-.013]])
  for(let j=-1;j<=1;j++)puff('paw',white,s*(.552+.068*j),-.458+.012*j,.154-.027*j,
    .027,.047,.032,s*.36,-.32)
  // The hip flows into a short, weight-bearing ankle inside the foot.
  sections('foot',blue,[[-.899,0,0,.314*s,.021],[-.821,.132,.144,.307*s,.013],
   [-.756,.145,.158,.299*s,.009],[-.661,.161,.181,.283*s,.008],[-.581,.158,.179,.27*s,.008],
   [-.501,.137,.147,.249*s,.005],[-.421,.085,.096,.216*s,.002],[-.372,0,0,.19*s,0]])
  puff('foot',blue,.317*s,-.867,.083,.188,.108,.226,0,0,.84)
  for(let j=-1;j<=1;j++)puff('foot',white,s*.319+.11*j,-.909,.302-.037*Math.abs(j),
    .043,.04,.068,0,.23,.91,j*.39)
 }
 sections('tail',blue,[[-.659,0,0,0,-.264],[-.633,.091,.132,0,-.289],
  [-.55,.149,.233,0,-.315],[-.482,.166,.26,0,-.345],[-.397,.142,.267,0,-.395],
  [-.325,.116,.174,0,-.533],[-.245,.09,.134,0,-.605],[-.19,.079,.109,0,-.646],
  [-.152,.063,.091,0,-.687],[-.132,.043,.068,0,-.72],[-.124,0,0,0,-.748]])
 sections('face',ivory,[[.154,.03,.04,0,.493],[.174,.065,.058,0,.5],
  [.2,.069,.071,0,.505],[.226,.058,.066,0,.51],[.288,.035,.044,0,.514],[.322,.022,.026,0,.511],[.332,0,0,0,.511]])
 embroidery(seam,lip,ink,[[-.337,.133],[-.245,.049],[-.191,.094],[-.088,.018],[0,-.014],[.088,.018],[.191,.094],[.245,.049],[.337,.133]],.0045,.004)
 for(const s of [-1,1]){
  embroidery(seam,lip,ink,[[.323*s,.119],[.305*s,.058],[.276*s,.081]],.003,.005)
 }
}

function mimikyu(o){
 const {sections,puff,seam,compact,emit}=o
 const cloth=0xfbedcb,dark=0x29252a
 const face=roundedHead(o,cloth,.465,.395,.414,.114,.865)
 // The pointed ear and the one folded to the side have different spines.
 sections('ear',cloth,[
  [.292,.074,.078,-.244],[.434,.145,.119,-.285],[.547,.122,.11,-.324],[.65,.104,.084,-.362],
  [.713,.094,.072,-.379],[.808,.068,.06,-.408],[.873,.055,.045,-.446],[.946,.034,.03,-.439],[.963,0,0,-.436]
 ],null,compact?18:40,(x,y,z,c)=>{c.setHex(y>.688+.023*Math.cos(x*33)?dark:cloth);return 1})
 // Use a curved tube rather than a vertical cone so the tip slopes down.
 const curve=new T.CatmullRomCurve3([[.235,.358,0],[.367,.478,.012],[.511,.557,.006],[.637,.545,-.03],[.799,.459,-.109]].map(p=>new T.Vector3(...p)))
 const n=compact?19:42,m=compact?12:26
 const geo=new T.TubeGeometry(curve,n,1,m,false),a=geo.attributes.position
 for(let i=0;i<a.count;i++){
  const t=Math.floor(i/(m+1))/n,center=curve.getPointAt(t)
  const r=.142*(1-.74*t)*Math.min(1,(1-t)*10)
  const q=new T.Vector3().fromBufferAttribute(a,i).sub(center).multiplyScalar(r).add(center)
  a.setXYZ(i,q.x,q.y,q.z)
 }
 geo.computeVertexNormals()
 emit('ear',geo,cloth,(x,y,z,c)=>{c.setHex(x>.528+.024*Math.sin(39*y)?dark:cloth);return 1})
 for(const s of [-1,1]){
  const x=s*.212,y=.182
  const points=Array.from({length:compact?38:51},(_,i)=>{
   const t=i/(compact?37:50),u=t*pi*6.66
   return [x+(.081-.064*t)*Math.cos(u)+s*.014*Math.sin(u),y+(.096-.074*t)*Math.sin(u)]
  })
  embroidery(seam,face,dark,points,.008)
  for(let j=0;j<7;j++){
   const u=j/6,dx=.058*Math.sqrt(1-(u*1.8-.9)**2)
   const v=.069-.151*u
   embroidery(seam,face,0xc76a27,[[s*(.288-dx),v-.011],[s*.301,v],[s*(.308+dx),v+.017]],.012)
  }
 }
 embroidery(seam,face,dark,[[-.253,.003],[-.154,-.097],[-.061,-.038],[.026,-.093],[.084,-.064],[.153,-.102],[.252,-.056]],.021)
 const ripple=([x,y,z],a)=>{
  const f=Math.max(0,(-y-.41)/.47),k=1+f*.066*Math.sin(a*11)
  return [x*k,y+f*f*.038*Math.cos(11*a),z*k]
 }
 // No exposed legs in the reference. A dark scalloped base supports
 // the cotton shell, including when the outer wavy hem is compressed.
 sections('body',dark,[[-.932,0,0],[-.932,.406,.337],[-.882,.469,.365],[-.75,.31,.266],[-.625,0,0]],ripple,compact?56:120)
 sections('body',cloth,[[-.814,.416,.334],[-.831,.497,.402],[-.803,.493,.39],[-.731,.403,.359],[-.651,.407,.335],
  [-.518,.36,.308],[-.417,.309,.268],[-.323,.274,.248],[-.282,.275,.241],[-.246,.232,.212],[-.192,.184,.155]],ripple,compact?56:120)
 for(const s of [-1,1])puff('body',dark,.09*s,-.519,.303,.022,.071,.018,-s*.039,-.36)
 // Soft imitation wood follows the sewn zigzag at the rear.
 const pts=[[0,-.811],[.217,-.694],[.194,-.597],[.315,-.535],[.261,-.291],[.569,-.078],[.651,-.249],[.428,-.375],[.46,-.494],[.339,-.554],[.353,-.657],[.268,-.715],[.309,-.781],[.057,-.881]]
 const shape=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)))
 shape.closePath()
 const wood=new T.ExtrudeGeometry(shape,{depth:.045,bevelThickness:.015,bevelSize:.01,bevelSegments:compact?2:4})
 const p=wood.attributes.position
 for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)-.749-.055*Math.min(1,Math.max(0,p.getX(i)/.3))-.302*p.getY(i)+.221*bell(p.getX(i)/.253))
 wood.computeVertexNormals()
 emit('tail',wood,0x795337,(x,y,z)=>.94+.069*Math.sin(231*(y-.6*x)+1.84*Math.cos(22*x)))
 // The two stitches follow the sloping rear panel, including the bevel.
 seam('tail',0x472e22,[[.399,-.284,-.694],[.49,-.221,-.737],[.555,-.186,-.759]],.004)
 seam('tail',0x472e22,[[.399,-.324,-.685],[.49,-.263,-.732],[.555,-.229,-.746]],.004)
}
