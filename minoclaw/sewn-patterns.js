import {ganadiKey,outfitKey} from './lineup.js'
import {referenceIds,prizeCut} from './prize-patterns.js'
// Local measures in cabinet units. One pattern drives the cut panels and grip pads.
const milk=0xfffdf6,cream=0xffedbc,mint=0x85d5cd,blue=0x154786
export function hasCut(id){return referenceIds.includes(id)||id>=15||(id>=7&&id<=9)}
// Rows run from neck to hem or from shoulder to fingertips. Cross sections
// specify height, half width and depth, then bend and forward displacement.
// The same stations drive both mesh resolutions without stretching the face UVs.
export const sections={
 // Shoulders tuck under the jaw. The section centre moves outward through
 // the elbow and forward again as the paw curls toward the belly.
 plushChest:[[1,0,0],[.91,.59,.57],[.77,.81,.77],[.55,.88,.86],[.27,.94,.94],[0,.993,.99],[-.28,1,1],[-.6,.938,.951],[-.81,.802,.837],[-.95,.55,.58],[-1,0,0]],
 pearBody:[[1,0,0],[.89,.52,.54],[.69,.728,.722],[.45,.814,.822,0,-.026],[.21,.88,.905,0,-.051],[-.09,.969,.97,0,-.072],[-.35,1,1,0,-.078],[-.56,.969,.957,0,-.069],[-.76,.857,.848,0,-.049],[-.915,.632,.66,0,-.028],[-1,0,0]],
 roundBelly:[[1,0,0],[.93,.52,.55],[.8,.7,.705],[.54,.834,.853,0,.05],[.18,.958,.972,0,.08],[-.14,1,1,0,.09],[-.43,.962,.956,0,.04],[-.7,.842,.829,0,.018],[-.9,.623,.605],[-.98,.351,.346],[-1,0,0]],
 cuddleBody:[[1,0,0],[.91,.61,.6],[.73,.76,.78],[.51,.82,.86],[.27,.86,.92],[0,.93,.97],[-.33,1,1],[-.59,.994,.98],[-.8,.902,.91],[-.955,.676,.73],[-1,0,0]],
 sleevedPaw:[[1,0,0,-.32,-.14],[.8,.91,.95,-.14,-.09],[.46,1.09,1.09],[.08,1.07,1.07],[.03,1.15,1.15],[-.01,.92,.93],[-.35,.98,.98,.03,.06],[-.68,.91,.9,.02,.11],[-.89,.65,.68,0,.16],[-1,0,0,-.13,.19]],
 mitten:[[1,0,0,-1.19,-.35],[.82,.73,.75,-.74,-.24],[.52,.98,.96,-.24,-.1],[.16,1,1,.04,.04],[-.19,.93,.96,.15,.14],[-.43,.83,.9,.18,.23],[-.65,.81,.87,.15,.32],[-.85,.63,.66,.07,.39],[-1,0,0,-.12,.43]],
 embrace:[[1,0,0,-.97,-1.13],[.88,.75,.84,-.45,-.75],[.64,.91,.96,.02,-.4],[.31,.94,1.04,.16,-.08],[0,.966,1.07,.18,.16],[-.34,.97,1.06,.14,.35],[-.63,.89,.93,.05,.48],[-.84,.72,.69,-.11,.56],[-.98,.42,.43,-.26,.58],[-1,0,0,-.35,.58]],
 forepaw:[[1,0,0,-.45,-1.12],[.86,.76,.72,.04,-.73],[.56,.98,.97,.27,-.36],[.23,1,1,.23,-.01],[-.09,.92,.95,.04,.27],[-.4,.82,.85,-.28,.51],[-.68,.82,.79,-.53,.64],[-.88,.6,.57,-.7,.7],[-1,0,0,-.84,.63]],
 // Heel returns into the haunch. The front of the foot remains round
 // while the sole is flattened enough to carry the seated figure.
 softSole:[[1,0,0,-.16,-.09],[.88,.51,.53,-.09,-.02],[.66,.76,.77,-.04,.03],[.31,.955,.96,0,.04],[-.05,1,1,.01],[-.45,.93,.92,.02],[-.74,.71,.75,.02],[-.94,.48,.51,.01],[-1,0,0,0,-.06]],
 stubFoot:[[1,0,0,-.2,-.12],[.7,.94,.9,-.09,-.11],[.31,1,1],[0,.96,.98],[-.44,.91,.93,.02,.07],[-.75,.79,.81,.02,.1],[-.94,.54,.58,.01,.1],[-1,0,0,0,.08]],
 hug:[[1,0,0,0,-.5],[.79,.73,.78,0,-.44],[.43,.94,.95,.04,-.29],[.08,1,1,.12,.04],[-.4,.94,.96,.15,.29],[-.75,.7,.76,.06,.48],[-1,0,0,-.06,.5]],
 // The knee sits outside the hip and the hock narrows before the instep.
 drumstick:[[1,0,0,-.51,-.18],[.84,.64,.69,-.33,-.17],[.46,.92,.93,-.14,-.06],[.1,1,1,.02,.04],[-.22,.95,.96,.09,.08],[-.54,.79,.82,.11,.08],[-.78,.72,.77,.13,.08],[-.92,.57,.61,.13,.09],[-1,0,0,.13,.1]],
 instep:[[1,0,0,0,-.3],[.87,.56,.55,0,-.26],[.67,.77,.72,0,-.17],[.34,.92,.92,0,-.04],[-.1,1,1],[-.46,.95,.99,0,.03],[-.73,.87,.92,0,.023],[-.94,.64,.76],[-1,0,0]],
 sock:[[1,0,0,-.32,-.1],[.81,.74,.73,-.2,-.09],[.48,.96,.94,-.07,-.08],[.17,1,1],[.01,.96,.95,.03,.03],[-.19,.92,.91,.04,.08],[-.27,.91,.91,.04,.1],[-.31,.92,.94,.04,.11],[-.59,.92,.98,.04,.14],[-.86,.78,.86,.04,.14],[-1,0,0,.04,.14]],
 seatedPaw:[[1,0,0,-.23,-.41],[.82,.62,.69,-.12,-.25],[.51,.89,.9,-.04,-.11],[.08,1,1,.02,.01],[-.29,.99,.98,.04,.07],[-.61,.88,.89,.05,.08],[-.88,.64,.69,.04,.08],[-1,0,0,.04,.08]],
 haunch:[[1,0,0,-.18,.12],[.87,.61,.64,-.12,.1],[.59,.85,.87,-.05,.04],[.16,1,1],[-.19,.99,1],[-.55,.89,.92],[-.83,.7,.77],[-1,0,0]],
 plume:[[1,0,0,0,-.58],[.93,.22,.23,0,-.55],[.75,.41,.47,0,-.47],[.53,.62,.65,0,-.35],[.37,.75,.77,0,-.28],[.33,.78,.8,0,-.26],[.05,.94,.97,0,-.12],[-.27,1,1,0,.04],[-.61,.89,1.04,0,.35],[-.88,.61,.72,0,.51],[-1,0,0,0,.55]],
 folded:[[1,0,0,-.82,-.22],[.97,.44,.5,-.55,-.15],[.82,.77,.76,-.24],[.56,.95,.92,-.02,.13],[.16,1,1,.13,.22],[-.25,1,.97,.14,.31],[-.65,.9,.86,.05,.38],[-.91,.57,.58,-.08,.41],[-1,0,0,-.27,.43]],
 roundEar:[[1,0,0],[.88,.5,.58],[.6,.81,.82],[.22,.98,.97],[-.16,1,1],[-.53,.86,.92],[-.83,.58,.63],[-1,0,0]],

 spaniel:[[1,0,0,-.57],[.88,.45,.45,-.27],[.65,.7,.73,-.05],[.28,.86,.86,.03,.07],[-.11,.97,.94,.07,.11],[-.46,1,.99,.04,.16],[-.74,.88,.9,-.03,.21],[-.93,.55,.6,-.12,.24],[-1,0,0,-.22,.24]],
 puppyBody:[[1,0,0],[.88,.6,.52],[.72,.79,.74],[.43,.9,.86],[.11,.98,.99],[-.27,1,1],[-.57,.95,.95],[-.8,.8,.84],[-.94,.48,.54],[-1,0,0]],
 tucked:[[1,0,0,-.45],[.85,.73,.73,-.21],[.57,.98,.96],[.16,1,1,.1,.1],[-.2,.94,.97,.12,.21],[-.56,.87,.91,.07,.31],[-.87,.61,.68,-.06,.4],[-1,0,0,-.19,.43]],

 boot:[[1,0,0,-.09],[.76,.85,.86,-.02],[.4,.99,.96],[.02,.96,.96],[-.35,.92,.96,0,.04],[-.62,.91,.97,0,.09],[-.89,.68,.78,0,.13],[-1,0,0,0,.15]],
 earEnd:[[1,0,0],[.79,.72,.8],[.44,.94,.94],[.15,1,1],[-.21,.97,.99],[-.55,.87,.96],[-.82,.65,.88],[-.96,0,0]],
 seatedBody:[[1,0,0],[.83,.68,.64],[.56,.86,.81],[.21,.89,.93],[-.14,.98,1],[-.46,1,.99],[-.76,.89,.91],[-.94,.62,.68],[-1,0,0]],
 ankle:[[1,0,0],[.8,.73,.77],[.49,.93,.91],[.1,.89,.9],[-.29,.9,.94,0,.04],[-.64,1,1,0,.12],[-.91,.79,.84,0,.14],[-1,0,0,0,.14]],
 sole:[[1,0,0],[.82,.72,.67],[.46,.9,.84],[.09,.93,.98,0,.05],[-.27,.99,1,0,.08],[-.63,.96,.94,0,.08],[-.87,.77,.78,0,.06],[-.96,0,0]],


 tailPuff:[[1,0,0],[.76,.64,.74],[.43,.91,.92],[.06,1,.98],[-.29,.99,1],[-.61,.88,.91],[-.88,.55,.59],[-1,0,0]],
 coat:[[1,0,0],[.87,.67,.61],[.68,.88,.8],[.42,.89,.88],[.18,.85,.88],[0,.88,.93],[-.23,.94,.97],[-.48,1,.99],[-.61,1.01,.98],[-.66,.95,.92],[-.76,.89,.89],[-.9,.65,.71],[-1,0,0]],
 chest:[[1,0,0],[.88,.67,.64],[.7,.85,.82],[.41,.89,.94],[.16,.9,.99],[-.12,.95,1],[-.42,1,.94],[-.69,.92,.79],[-.88,.65,.58],[-1,0,0]],
 belly:[[1,0,0],[.88,.55,.6],[.67,.73,.72],[.38,.8,.87],[.12,.89,.98],[-.21,1,1.04],[-.52,.98,.98],[-.78,.78,.77],[-.93,.49,.46],[-1,0,0]],
 // Sitting on the haunches, with the breastbone ahead of the pelvis.
 seated:[[1,0,0,0,.45],[.87,.63,.62,0,.42],[.63,.87,.83,0,.29],[.41,.97,.94,0,.17],[.1,1,1,0,-.03],[-.22,.99,1,0,-.14],[-.53,.97,.92,0,-.21],[-.78,.89,.77,0,-.23],[-.94,.69,.55,0,-.23],[-1,0,0,0,-.23]],
 plush:[[1,0,0],[.86,.6,.57],[.69,.77,.74],[.47,.81,.83],[.18,.84,.92],[-.13,.94,1],[-.39,1,.99],[-.67,.92,.88],[-.86,.72,.69],[-1,0,0]],
 reach:[[1,0,0,-.42],[.75,.88,.9,-.29],[.47,1.02,1,-.035],[.13,.94,.92,.14,.04],[-.29,.81,.81,.1,.13],[-.67,.79,.77,-.03,.25],[-.9,.57,.57,-.1,.32],[-1,0,0,-.09,.34]],
 shortArm:[[1,0,0,-.38],[.8,.85,.94,-.21],[.48,.99,1,-.04],[.1,.92,.93,.12,.04],[-.32,.81,.82,.08,.09],[-.68,.8,.79,0,.16],[-.9,.56,.6,-.08,.19],[-1,0,0,-.08,.21]],
 sleeve:[[1,0,0],[.84,.83,.83],[.46,1,1],[.07,.97,.93],[-.39,.92,.94],[-.48,1,1],[-.68,.98,.99],[-.72,0,0]],
 // The toes and carpus form one continuous velvet panel.
 foreleg:[[1,0,0,-.3,-.49],[.87,.77,.74,-.12,-.44],[.65,1.03,.95,-.01,-.32],[.35,.99,.86,.03,-.24],[.01,.93,.8,.015,-.1],[-.34,.88,.76,0,.07],[-.56,.9,.85,.01,.12],[-.7,1.01,1.04,0,.27],[-.82,1,.98,0,.33],[-.94,.81,.81,0,.33],[-1,0,0,0,.32]]
}
export function station(cut,t){
 const rows=sections[cut],u=Math.min(1,Math.max(0,t))*(rows.length-1)
 const j=Math.min(rows.length-2,Math.floor(u)),f=u-j
 // Shape-preserving cubic interpolation avoids straight facets between
 // pattern marks and never overshoots a closed end or a wrist crease.
 return [0,1,2,3,4].map(k=>{
  const a=rows[j][k]??0,b=rows[j+1][k]??0,delta=b-a
  if(f===0||f===1)return f===0?a:b
  const slope=d=>d*delta>0?2*d*delta/(d+delta):0
  const m=j?slope(a-(rows[j-1][k]??0)):delta
  const n=j+2<rows.length?slope((rows[j+2][k]??0)-b):delta
  return a+f*(m+f*(3*delta-2*m-n+f*(m+n-2*delta)))
 })
}

// The contact pads use the same rest positions as the ten Ganadi cuts.
import {barleyCut,openArm} from './stock/barley.js'
function wardrobePattern(key){
 const post=key==='post',hood=key==='potato'
 const head=post?[.485,.521,.447,.194]:hood?[.616,.638,.537,.351]:[.532,.571,.482,.351]
 const body=post?[.368,.362,.34,-.567]:[.323,.354,.29,-.473]
 const pieces=[],pads=[]
 function pad(kind,x,y,z,r,weight){
  pads.push(weight==null?[kind,x,y,z,r]:[kind,x,y,z,r,weight])
  pieces.push({kind,x,y,z,w:r,h:r,d:r,shape:'plain',angle:0,color:0xfffcf6})
 }
 if(barleyCut[key]){
  const {head,body,fur,earX,earY,earH,earW}=barleyCut[key]
  for(const s of [-1,1]){
   for(const u of [-1,0,1])pad(u===1?'earTip':'ear',s*earX,earY+u*(earH-earW),0,earW)
   const arm=(kind,x,y,...rest)=>pad(kind,...(key==='barleyMiffy'?openArm(x,y):[x,y]),...rest)
   arm('arm',s*.286,-.37,.055,.116)
   arm('arm',s*.277,-.498,.205,.11)
   pad('foot',s*.146,-.828,.064,.134)
   if(key==='barleyMel'){
    for(let j=0;j<6;j++){
     const a=j*Math.PI/6
     pad('bow',s*.375*Math.cos(a),.362,.272*Math.sin(a),.135)
    }
   }else{
    // Both utensils are thin. Sample the handles and heads separately.
    for(const y of [-.634,-.566,-.498,-.43])arm('bow',s*.316,y,.323,.021,.015/7)
    for(const y of [-.385,-.338,-.31])arm('bow',s*.316,y,.335,.022,.015/7)
   }
  }
  if(key==='barleyMel')for(const x of [-.135,0,.135])pad('bow',x,-.59,.31,.088)
  else{
   // Centre first for the pendant broad phase. The remaining contacts
   // follow the face perimeter and both rounded ears as one rigid cut.
   pad('charm',-.177,-.683,.366,.07,.003)
   for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    pad('charm',-.177+.111*Math.cos(a),-.683+.074*Math.sin(a),.358,.059,.009/8)
   }
   for(const x of [-.262,-.123])for(const y of [-.466,-.535,-.596])
    pad('charm',x,y,.374,.042,.003/6)
  }
  return {head,body,headZ:0,pieces,pads,fur,suit:0x453127,torsoCut:'plush'}
 }
 // Head and torso axes are also used to bind the first two cabinet meshes.
 const cores={
  kuromi:[[.54,.434,.449,.152],[.294,.307,.263,-.432]],
  melody:[[.518,.406,.413,.064],[.283,.284,.242,-.498]],
  sailor:[[.629,.498,.509,.35],[.368,.33,.309,-.379]],
  bunny:[[.632,.509,.47,.283],[.443,.389,.361,-.515]],
  veemon:[[.491,.458,.433,.381],[.326,.344,.284,-.368]],
  mimikyu:[[.465,.395,.414,.114],[.355,.326,.314,-.548]]
 }
 if(cores[key]){
  const [head,body]=cores[key]
  const school=['kuromi','melody','sailor'].includes(key)
  for(const s of [-1,1]){
   if(school){
    const k=key==='sailor'?1.19:1,y=key==='sailor'?-.426:key==='kuromi'?-.502:-.567
    pad('arm',s*.31*k,y+.103,.036,.098*k)
    pad('arm',s*.417*k,y-.018,.067,.09*k)
    pad('foot',s*.141*k,-.815,.038,.134*k)
    if(key==='melody'){
     for(const h of [.461,.64,.795])pad(h>.7?'earTip':'ear',s*.187,h,.001,.171)
    }else if(key==='kuromi'){
     pad('ear',s*.403,.469,0,.169)
     pad('ear',s*.544,.553,0,.139)
     pad('earTip',s*.608,.731,0,.085)
     pad('earTip',s*.682,.89,0,.069)
    }else pad('ear',s*.453,.734,.026,.147)
   }else if(key==='bunny'){
    pad('ear',s*.294,.734,.014,.119)
    pad('ear',s*.435,.84,.083,.124)
    pad('earTip',s*.567,.751,.197,.136)
    pad('earTip',s*.654,.567,.274,.122)
    pad('arm',s*.414,-.31,.093,.142)
    pad('arm',s*.578,-.431,.163,.134)
    pad('foot',s*.304,-.722,.295,.22)
   }else if(key==='veemon'){
    pad('ear',s*.362,.72,-.026,.14)
    pad('earTip',s*.558,.88,.013,.084)
    pad('arm',s*.363,-.232,.021,.115)
    pad('arm',s*.53,-.38,.086,.118)
    pad('foot',s*.293,-.622,.002,.148)
    pad('foot',s*.319,-.868,.106,.116)
    pad('foot',s*.331,-.875,.214,.094)
    pad('trim',s*.483,.188,.051,.082)
   }else{
    pad('ear',s*.304,.451,0,.139)
    if(s<0){
     pad('ear',-.354,.663,-.01,.108)
     pad('earTip',-.422,.853,.02,.091)
    }else{
     pad('ear',.48,.548,.042,.096)
     pad('earTip',.665,.489,.095,.102)
    }
   }
  }
  if(school||key==='mimikyu'){
   const r=key==='mimikyu'?.41:key==='sailor'?.347:.274
   for(let j=0;j<9;j++){
    const a=j*2*Math.PI/9
    pad('skirt',r*Math.sin(a),key==='mimikyu'?-.821:-.71,r*.83*Math.cos(a),.106)
   }
  }
  if(key==='kuromi'){
   pad('tail',-.032,-.648,-.295,.054);pad('tail',-.081,-.594,-.353,.047);pad('tail',-.13,-.495,-.423,.07)
  }else if(key==='melody'){
   pad('tail',0,-.624,-.311,.095);pad('bow',-.263,.39,.329,.119)
  }else if(key==='sailor'){
   pad('tail',0,-.552,-.36,.089);pad('bow',.172,.753,.412,.163);pad('bow',.44,.626,.381,.144)
  }else if(key==='bunny')pad('tail',0,-.7,-.375,.138)
  else if(key==='veemon'){
   pad('trim',0,.151,.491,.082)
   pad('tail',0,-.495,-.296,.155)
   pad('tail',0,-.43,-.483,.136)
   pad('tail',0,-.311,-.61,.103)
   pad('tail',0,-.21,-.734,.085)
   pad('tail',0,-.164,-.844,.05)
  }else{
   for(const [x,y,z,r] of [[.12,-.776,-.339,.065],[.217,-.718,-.438,.059],[.266,-.62,-.517,.057],[.336,-.521,-.587,.07],[.356,-.408,-.631,.068],[.353,-.312,-.661,.088],[.47,-.243,-.702,.09],[.568,-.176,-.725,.094]])pad('tail',x,y,z,r)
  }
  return {head,body,headZ:0,pieces,pads,fur:0xfffcf6,suit:0xfffcf6,torsoCut:'plush'}
 }
 if(key==='checks'||key==='night'){
  const night=key==='night'
  const head=night?[.597,.457,.455,.402]:[.684,.495,.481,.354]
  const body=night?[.403,.379,.337,-.342]:[.413,.419,.359,-.437]
  for(const s of [-1,1]){
   pad('ear',s*(night?.41:.485),.718,.012,.148)
   pad('arm',s*(night?.406:.439),night?-.19:-.273,.08,.137)
   pad('arm',s*(night?.557:.562),night?-.33:-.411,.128,.126)
   pad('foot',s*.211,night?-.714:-.677,night?.024:.175,.168)
   pad('foot',s*.211,night?-.866:-.776,night?.12:.461,night?.134:.212)
  }
  pad('tail',0,night?-.504:-.762,night?-.38:-.399,.105)
  if(night){
   pad('bow',-.454,.609,.302,.157)
   pad('bow',-.201,.799,.321,.157)
   pad('trim',.281,.708,.009,.248)
   pad('trim',.552,.668,.057,.117)
   pad('trim',.691,.533,.117,.088)
   pad('trim',.721,.373,.148,.134)
   for(let j=0;j<4;j++)pad('trim',-.557-.023*j,-.48-.13*j,.189+.081*j,.075+.017*j)
   for(const s of [-1,1])pad('skirt',s*.315,-.589,0,.154)
  }else{
   pad('bow',.241,.739,.397,.198)
   pad('bow',.575,.534,.335,.16)
   pad('bow',.416,.639,.457,.131)
   for(let i=0;i<10;i++){
    const a=i*Math.PI/5
    pad('skirt',.526*Math.cos(a),-.558,.386*Math.sin(a),.126)
   }
  }
  return {head,body,headZ:0,pieces,pads,fur:0xfffcf6,suit:0xfffcf6,torsoCut:'plush'}
 }
 for(const s of [-1,1]){
  pad('ear',s*(post?.429:.485),post?.608:.723,.046,.125)
  pad('earTip',s*(post?.539:.645),post?.454:.562,.025,post?.104:.136)
  if(post){
   pad('arm',s*.284,-.393,.2,.111)
   pad('arm',s*.231,-.475,.345,.103)
   pad('foot',s*.251,-.835,.253,.145)
  }else{
   pad('arm',s*.357,-.354,.026,.115)
   pad('arm',s*.432,-.487,.037,.114)
   pad('foot',s*.184,-.774,.052,.158)
  }
 }
 pad('tail',0,post?-.738:-.646,post?-.342:-.28,.115)
 if(post){
  pad('trim',0,.792,0,.194)
  for(const s of [-1,1])pad('trim',s*.21,.807,.027,.135)
  pad('trim',0,.65,.36,.106)
  pad('trim',0,-.477,.389,.115)
  pad('trim',-.4,-.697,.119,.144)
 }else if(key==='tube'){
  for(let i=0;i<12;i++){
   const angle=i*Math.PI/6
   pad('skirt',.463*Math.cos(angle),-.616,.417*Math.sin(angle),.144)
  }
 }else if(hood){
  pad('trim',0,1.018,-.038,.196)
 }else{
  pad('trim',.477,-.546,.209,.137)
  pad('trim',.154,-.656,.345,.137)
  pad('trim',.193,-.342,.333,.097)
  if(key==='blue')pad('trim',0,1.012,0,.192)
 }
 return {head,body,headZ:0,pieces,pads,fur:0xfffcf6,suit:0xfffcf6,torsoCut:'plush'}
}
export function pattern(id){
 if(outfitKey(id))return wardrobePattern(outfitKey(id))
 if(ganadiKey(id))return wardrobePattern(ganadiKey(id))
 if(referenceIds.includes(id))return prizeCut(id)
 const hood=id===19
 const dog=id>=16&&id<=21
 const strawberry=id===18||id===21
 const lop=id===26
 const fur=id===7?0xfff9ea:id===8?0x125d99:id===9?0xf77c23:dog?0xfffcf4:id===15?0xd39251:id===23?0xffefbd:lop?0x795544:milk
 const suit=strawberry?(id===18?0xe5243c:0xff96ae):hood?0xffdf99:id===22?blue:id===23?0x293958:id===25?0x28232b:fur
 // width, height, depth, centre height
 const [head,body]=id===7?[[.474,.431,.444,.3],[.371,.399,.337,-.341]]:
 id===8?[[.465,.4,.407,.3],[.343,.339,.308,-.272]]:
 id===9?[[.392,.401,.378,.491],[.399,.498,.374,-.264]]:
 dog?[[.507,.508,.468,.408],[.371,.38,.339,-.396]]:
 id===15?[[.438,.387,.409,.252],[.344,.367,.356,-.405]]:
 id===22?[[.516,.381,.426,.232],[.304,.298,.262,-.341]]:
 id===23?[[.567,.456,.482,.349],[.309,.331,.286,-.337]]:
 lop?[[.46,.414,.442,.342],[.37,.371,.333,-.316]]:
 [[.648,.479,.516,.412],[.4,.375,.357,-.342]]
 // Move the head, collar, ear roots and their grip pads together.
 const headZ=id===15?.169:.025
 const pieces=[]
 /** @type {Array<[string,number,number,number,number]>} */
 const pads=[]
 function piece(color,x,y,z,w,h=w,d=w,angle=0,shape='plain',kind=''){
  if(kind==='foot'&&(shape==='foot'||shape==='flatFoot'))shape='boot'
  if(kind==='tail'&&shape==='plain'&&id!==23)shape='tailPuff'
  if(kind==='arm'&&shape==='paw'){
   shape=id===15?'foreleg':id===22||id===23?'sleeve':
    id===8||id===9?'reach':dog||id===24||id===25?'tucked':'shortArm'
  }
  pieces.push({color,x,y,z,w,h,d,angle,shape,kind})
  if(kind){
   const r=Math.min(w,d,h)
   pads.push([kind,x,y,z,r])
   if(h>1.65*r){
    for(const t of [h-r,r-h])pads.push([kind==='ear'?'earTip':kind,x-Math.sin(angle)*t,y+Math.cos(angle)*t,z,r*.92])
   }
  }
 }
 const bow=(color,y,z)=>{
  for(const s of [-1,1])piece(color,.105*s,y,z,.118,.081,.049,s*.2,'bow')
  piece(color,0,y,z+.032,.061,.058,.046)
 }
 for(const s of [-1,1]){
  if(id===7||id===8||id===9){
   const green=0xb4d37c
   if(id===7){
    piece(fur,s*.595,-.012,.012,.169,.728,.202,s*.28,'flop','ear')
    piece(green,s*.787,-.679,.013,.195,.258,.247,s*.31,'earEnd','earTip')
    for(let j=0;j<2;j++)piece(green,s*(.595+(.112+j*.203)*Math.tan(.28)),-.129-j*.203,.012,.169,.728,.202,s*.28,'earPatch'+(s*j+s))
   }
   if(id===8){
    pads.push(['ear',s*.329,.669,-.056,.128],['earTip',s*.467,.832,-.146,.078])
    for(let j=0;j<2;j++)piece(fur,s*(.444+.021*j),.171+j*.126,-.027,.068,.134,.079,-s*.786,'cat')
   }
   const x=id===7?.375:id===8?.429:.447
   piece(fur,s*x,id===9?-.095:-.174,.048,id===8?.124:.113,id===7?.23:.292,.124,s*(id===9?.835:.735),'paw','arm')
   if(id===7)piece(green,s*.492,-.291,.025,.095,.099,.106)
   if(id===8){
    for(const j of [-1,0,1])
     piece(milk,s*(.573+j*.041),-.381+j*.02,.092-j*.06,.023,.046,.024,-s*.17,'cat')
   }
   if(id===7){
    piece(fur,s*.201,-.704,.026,.162,.207,.177,0,'sock','foot')
   }else{
    const v=id===8,leg=v?.255:.328
    piece(fur,s*leg,v?-.536:-.527,.004,v?.161:.177,v?.253:.268,.193,0,'drumstick','foot')
    const x=s*(v?.281:.356)
    piece(fur,x,-.797,.072,v?.169:.177,.125,.225,0,'instep','foot')
    for(const j of v?[-.5,.5]:[-1,0,1]){
     piece(milk,x+j*(v?.093:.09),-.872,.273-j*j*.024,v?.044:.041,.061,.045,-j*.17,'claw')
    }
   }
  }else if(dog){
   piece(fur,.536*s,.625,.045,.147,.273,.17,s*.645,'folded','ear')
   piece(fur,.374*s,-.218,.042,.101,.204,.115,s*.56,'paw','arm')
   piece(fur,.167*s,-.761,.019,.138,.17,.152,-s*.025,'foot','foot')

  }else if(id===15){
   const a=-s*.488
   piece(fur,s*.423,.735,headZ-.067,.173,.411,.114,a,'foxEar','ear')
   piece(fur,s*.189,-.516,.314,.14,.398,.153,-s*.033,'paw','arm')
   piece(fur,s*.304,-.618,-.166,.182,.235,.216,s*.17,'haunch','foot')
   piece(fur,s*.354,-.799,-.069,.147,.091,.191,0,'instep','foot')
  }else if(id===22||id===23){
   const rabbit=id===22
   if(rabbit){
    piece(mint,s*.212,.725,-.05,.168,.414,.13,-s*.034,'mintEar','ear')
    // The two tufts above the brow and the cuff project past the skull
    // and sleeve. A narrow finger must stop on these patches as well.
    pads.push(['trim',s*.198,.489,.289,.098],['arm',s*.437,-.361,.025,.078])
    piece(0xff822b,s*.212,.711,.051,.091,.265,.042,-s*.036,'flatFoot')
    for(const j of [1,3])piece(0xffdf72,s*.069*j,.503-j*.01,.339-.016*j,.096,.125,.094,-s*.11*j)
    piece(0x152746,s*.403,-.327,.016,.118,.031,.122,s*.84,'cuff')
   }else{
    piece(fur,s*.418,.715,0,.201,.209,.121,0,'roundEar','ear')
    piece(0x533778,s*.418,.722,.083,.125,.132,.048)
    piece(0x7953a4,s*.418,.722,.106,.101,.106,.034)
   }
   piece(milk,s*.317,-.25,.016,.113,.198,.117,s*.84,'paw','arm')
   piece(rabbit?milk:cream,s*.437,-.361,.025,.078,.105,.083,s*.88)
   piece(rabbit?mint:fur,s*.139,-.693,0,.119,.237,.118,-s*.028,'ankle','foot')

  }else{
   const a=s*(lop?.286:.452)
   piece(fur,s*(lop?.598:.827),lop?-.013:.225,-.016,lop?.188:.251,lop?.748:.648,.243,a,lop?'flop':'spaniel','ear')
   if(lop){
    piece(0xeea6aa,s*.808,-.675,-.02,.201,.27,.265,a,'earEnd','earTip')
    for(let j=0;j<2;j++)piece(0xf1abb8,s*(.598+(.077+j*.202)*Math.tan(.286)),-.09-j*.202,-.016,.188,.748,.238,a,'earPatch'+(s*j+s))
    piece(0xf5a6ad,s*.493,-.321,.083,.088,.078,.094,a)
   }
   piece(id===25?suit:fur,s*(lop?.375:.398),lop?-.223:-.194,.049,.108,lop?.22:.202,.114,s*(lop?.74:.79),'paw','arm')
   piece(fur,s*(lop?.204:.197),-.702,lop?.011:.028,lop?.167:.175,.213,.179,0,lop?'sock':'flatFoot','foot')
  }
 }
 if(id===7){
  piece(fur,0,.797,0,.091,.165,.091,0,'taper')
  piece(fur,0,-.576,-.328,.117,.117,.114,0,'plain','tail')
 }else if(id===8||id===9){
  const flame=id===9
  if(!flame){
   piece(milk,0,.087,.359,.399,.163,.203,0,'muzzle')
   piece(milk,0,.23,.532,.05,.083,.074,0,'cat')
   pads.push(['snout',0,.11,.42,.148])
  }
  const end=-.948
  if(!flame)pads.push(['tail',0,-.49,-.412,.14],['tail',0,-.443,-.667,.108],['tail',0,-.29,-.824,.09],['tail',0,-.214,-.966,.06])
  else pads.push(['tail',0,-.517,-.418,.149],['tail',0,-.61,-.683,.118],['tail',.047,-.537,-.86,.096],['tail',.074,-.413,end,.092])
  if(flame){
   piece(0xed3825,.086,-.187,end,.108,.226,.103,-.17,'cat','tail')
   for(const s of [-1,1]){
    piece(0xe83428,.086+s*.088,-.238+s*.028,end,.06,.133,.075,-s*.227,'cat')
    piece(0xffcf44,.086+s*.051,-.297,end-.061,.043,.096,.058,-s*.44,'cat')
   }
   piece(0xffd552,.086,-.252,end-.079,.064,.143,.068,.17,'cat')
  }
 }else if(dog){
  piece(fur,0,-.581,-.344,.1,.099,.1,0,'plain','tail')
  if(id===17)bow(0x2d2029,-.182,.306)
  if(hood){
   piece(0xd42137,0,.407,-.048,.571,.557,.492)
   piece(0xe82030,0,-.311,.329,.056)
  }
  if(strawberry){
   for(let k=0;k<2;k++)for(let j=0;j<8;j++){
    const t=(j+.5-k*.5)*Math.PI/4,y=k*.18-.073,r=Math.sqrt(1-(y/.368)**2)*(1+.145*y/.368)
    piece(cream,.371*r*Math.sin(t),-.396-y,.338*r*Math.cos(t),.025,.051,.025)
   }
   for(let j=-1;j<=1;j++)piece(0x78ac33,j*.096,.916,.012,.069,.136,.067,-j*.97,'cat')
  }
 }else if(id===15){
  piece(cream,0,-.099,.129,.455,.167,.387,0,'ruff')
  // One tuft, with a narrow root touching the rump and a cream tip.
  piece(fur,0,-.474,-.671,.263,.402,.278,0,'plume','tail')
  pads.push(['tail',0,-.566,-.524,.178],['tail',0,-.208,-.835,.119])
  for(let i=-1;i<=1;i++)piece(fur,i*.112,i?.647:.683,headZ,.074,.081,.063,0)
 }else if(id===22||id===23){
  if(id===23)piece(milk,0,-.531,0,.304,.055,.259)
  if(id===22){
   piece(mint,0,-.5,-.294,.115,.108,.127,0,'plain','tail')
   piece(0xffdf72,0,.525,.292,.26,.129,.104)
  }
  else{
   piece(cream,.031,-.516,-.347,.185,.145,.245,-.16,'tailPuff','tail')
   piece(cream,.055,-.27,-.612,.214,.351,.344,0,'tailPuff','tail')

  }
 }else{
  if(lop)piece(0xf1a1b2,0,-.138,0,.29,.052,.288)
  piece(fur,0,-.55,-.299,lop?.134:.185,lop?.134:.185,.162,0,'plain','tail')
  if(lop){
   for(let i=-1;i<=1;i++)piece(fur,i*.188,i?.658:.715,.04,.082,i?.122:.158,.071,-i*.38,'cat')

  }
  if(id===25){
   piece(suit,0,.87,0,.209,.117,.208)
   piece(suit,0,.968,0,.398,.046,.317,0,'cap')
   piece(0xffc740,.334,.807,.275,.027,.173,.027)
   piece(0xffc740,.334,.647,.275,.043,.069,.043,0,'taper')
   piece(0x91dbe7,0,-.199,.21,.318,.123,.118)
   bow(0x0db9d6,-.278,.34)
  }
 }
 const torsoCut=id===22||id===23||id===25?'coat':id===8?'chest':
  id===9?'belly':id===15?'seated':dog||id===24?'puppyBody':'plush'
 return {fur,suit,head,headZ,body,pieces,pads,torsoCut}
}

// Equirectangular embroidery. The front meridian lies at x=256.
export function embroider(id,c,ellipse,line){
 const ink='#241d24',white='#fffdf6',dog=id>=16&&id<=21
 function stitch(path,width=5,color=ink){
  c.lineCap='round';c.lineJoin='round';c.lineWidth=width;c.strokeStyle=color;c.stroke(new Path2D(path))
 }
 if(id===19){
  c.fillStyle='#d42137';c.fillRect(0,0,1024,512)
  ellipse(256,264,184,169,'#ffefe5')
 }
 if(dog){
  line('#876f5840',3,()=>{c.moveTo(768,0);c.lineTo(768,512)})
  return
 }
 if(id===22){
  const g=c.createLinearGradient(0,114,0,283)
  g.addColorStop(0,'#49c6bc');g.addColorStop(1,white)
  c.fillStyle='#49c6bc';c.fillRect(0,0,1024,512)
  ellipse(256,321,243,193,g)
 }
 if(id===23){
  c.fillStyle='#dcc16b';c.fill(new Path2D('M0 0H501L391 135L350 117L315 154L270 134L230 195L159 116Z'))
  stitch('M174 114L230 183L268 126L315 145L349 110L385 129',10,'#ad9858')
 }
 for(const s of [-1,1]){
  if(id===23){
   c.save();c.translate(256+s*84,239);c.scale(s,1)
   c.beginPath();c.ellipse(0,0,47,42,0,0,Math.PI*2);c.fillStyle=white;c.fill()
   c.save();c.clip();ellipse(s*14,-5,34,38,'#474234');ellipse(s*16,-8,27,35,ink);c.fillStyle='#ffefbd';c.fill(new Path2D('M-60 -50H60V-30Q0 -34 -55 1Z'));c.restore()
   stitch('M-45 0Q-5 -32 45 -27',13)
   ellipse(65,72,40,48,'#f49995');c.restore()
  }else if(id===24||id===25){
   ellipse(256+s*85,276,13,24,'#419ac1')
   ellipse(256+s*122,316,27,21,'#f5b1b0')
  }else{
   const x=256+s*(id===22?78:91),y=id===22?272:268
   if(id===22){
    ellipse(x+s*7,y,52,55,ink)
    ellipse(x+s*8,y,46,50,white)
    stitch(s>0?'M388 285l16 7':'M124 285l-16 7',7)
   }
   if(id===26)stitch(s>0?'M319 226l8 -9':'M193 226l-8 -9',3)
   ellipse(x,y,id===22?39:id===26?28:31,id===22?54:id===15?54:35,id===22?'#443644':'#271c23')
   ellipse(x-7,y-18,10,14,white)
   if(id===22)ellipse(x+8,y+11,5,6,'#f6e1c9')
  }
 }
 if(id===22){
  ellipse(256,321,16,10,'#ed611a');stitch('M208 348Q256 376 304 348',7)
 }else if(id===23)stitch('M221 343Q239 342 256 316Q273 342 291 343',8)
 else if(id===24||id===25)stitch('M229 293Q219 311 238 311L256 304L274 311Q293 311 283 293',5,'#4ca9c8')
 else{
  ellipse(256,307,id===26?13:7,id===26?7:4,ink)
  if(id===26)stitch('M225 338Q231 350 256 329Q281 350 287 338',3)
  else stitch('M213 332Q221 347 256 335Q291 347 299 332',4)
 }
 line('#79543233',2,()=>{c.moveTo(768,0);c.lineTo(768,512)})
}

// The common 4π/3 factor cancels. Count each stuffed piece once, even when
// several collision pads describe it. Densities are relative estimates.
export function balance(id){
 const {head,headZ,body,pieces,pads}=pattern(id)
 const loads=[]
 function load(x,y,z,w,h,d,density){
  loads.push({x,y,z,m:w*h*d*density,r2:2*(w*w+h*h+d*d)/15})
 }
 load(0,head[3],headZ,head[0],head[1],head[2],.72)
 load(0,body[3],0,body[0],body[1],body[2],id===22||id===23?1.24:1.12)
 for(const p of pieces){
  if(p.shape.startsWith('earPatch'))continue
  const density=p.kind==='foot'?1.18:p.kind==='tail'?.88:
   p.kind==='ear'||p.kind==='earTip'?.47:p.kind==='arm'?.86:
   p.shape==='muzzle'?.5:.27
  load(p.x,p.y,p.z,p.w,p.h,p.d,density)
 }
 // Curved tails and horns are swept surfaces, independent of the round panels.
 if(id===8||id===9)for(const [kind,x,y,z,r] of pads){
  if(kind==='tail'&&(id===8||y<-.36))load(x,y,z,r,Math.min(.18,r*1.5),r,.91)
  if(kind==='ear'||kind==='earTip')load(x,y,z,r,.128,r,.62)
 }
 const volume=loads.reduce((v,p)=>v+p.m,0)
 const center=['x','y','z'].map(k=>loads.reduce((v,p)=>v+p.m*p[k],0)/volume)
 const inertia=loads.reduce((v,p)=>v+p.m*(p.r2+(p.x-center[0])**2+(p.y-center[1])**2+(p.z-center[2])**2),0)/volume
 return {center,inertia,volume}
}
