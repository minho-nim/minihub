// Stock slots stay stable when an existing prize gets a new cut.
export const referenceIds=[0,1,2,12,14,27,28,29]
const ivory=0xfffdf7,pink=0xf5aac1,sky=0x82accb,night=0x231f2b,teal=0x296075
const lemon=0xffdc62,cream=0xf5e7cd,lilac=0xb599db
const cuts={
 // Fur, body fabric, head radii & height, body radii & height
 0:[ivory,ivory,[.637,.512,.51,.302],[.398,.35,.344,-.365]],
 1:[ivory,ivory,[.619,.494,.502,.295],[.394,.347,.342,-.364]],
 2:[0xffe8b6,0xffe8b6,[.537,.416,.427,.072],[.376,.34,.312,-.487]],
 12:[pink,ivory,[.552,.435,.445,.085],[.371,.37,.359,-.489]],
 14:[night,lilac,[.565,.429,.474,.175],[.394,.39,.349,-.454]],
 27:[ivory,0xed4676,[.642,.525,.502,.267],[.412,.394,.365,-.439]],
 28:[teal,teal,[.454,.362,.359,.468],[.663,.593,.546,-.185]],
 29:[lemon,lemon,[.478,.421,.439,.195],[.51,.44,.445,-.492]]
}
export function prizeCut(id){
 const [fur,suit,head,body]=cuts[id],pieces=[],pads=[]
 const add=(color,x,y,z,w,h,d,angle=0,shape='plain',kind='')=>{
  pieces.push({color,x,y,z,w,h,d,angle,shape,kind})
  if(!kind)return
  // A curved forelimb contacts the pile at the elbow and the wrist.
  // Their centres follow the inward bend and the forward sweep of the paw.
  const r=Math.min(w,h,d)
  if(shape==='embrace'||shape==='forepaw'){
   const side=Math.sign(x),snug=shape==='embrace'
   pads.push([kind,x+side*.16*w,y+.25*h,z,r],
    [kind,x-side*(snug?.09:.54)*w,y-.66*h,z+.57*d,r*.78])
   return
  }
  pads.push([kind,x,y,z,r])
  if(h>r*1.52)for(const tip of [h-r,r-h]){
   pads.push([kind==='ear'?'earTip':kind,x-tip*Math.sin(angle),y+tip*Math.cos(angle),z,r*.91])
  }
 }
 const bow=(color,x,y,z,r,tilt)=>{
  for(const s of [-1,1])add(color,x+s*r*Math.cos(tilt),y+s*r*Math.sin(tilt),z,r,r*.98,.62*r,tilt-s*.26,'bow','bow')
  add(color,x,y,z+.49*r,r*.69,r*.68,r*.63)
 }
 const tail=(color,r,z)=>add(color,0,-.598,z,r,r,r,0,'tailPuff','tail')
 for(const s of [-1,1]){
  if(id<=2){
   const bunny=id===2
   if(bunny){
    add(fur,s*.143,.59,.024,.139,.401,.121,-s*.054,'rabbitEar','ear')
   }else if(id===0)add(fur,s*.393,.745,.008,.138,.152,.134,-s*.43,'roundEar','ear')
   else add(sky,s*.379,.696,.027,.146,.21,.151,-s*.38,'cat','ear')
   add(fur,s*(bunny?.425:.462),bunny?-.418:-.309,.039,bunny?.087:.103,bunny?.166:.176,.112,s*.49,'mitten','arm')
   add(fur,s*(bunny?.198:.227),bunny?-.756:-.685,.021,bunny?.117:.121,bunny?.162:.146,.139,0,'stubFoot','foot')
  }else if(id===12||id===27||id===14){
   const kitty=id===27,imp=id===14
   if(kitty){
    add(fur,s*.422,.635,-.021,.204,.217,.174,-s*.45,'cat','ear')
    add(0xffcd48,s*.208,-.369,.295,.04,.045,.026)
   }else if(imp){
    add(night,s*.498,.62,-.038,.249,.327,.136,-s*.678,'joker','ear')
    add(night,s*.699,.879,-.037,.066,.069,.068,0,'plain','earTip')
    for(const side of [-1,1]){
     const x=side>0?.169:.35
     add(night,s*x,side>0?-.291:-.246,side>0?.219:.038,.186,.112,.146,-s*.35,'plain')
     add(0xf7a9c9,s*x,side>0?-.414:-.251,side>0?.304:.155,.041,.042,.042,0,'bead','bow')
    }
   }else{
    add(pink,s*.149,-.366,.103,.236,.065,.271,s*.237,'plain')
   }
   // The full upper arm is sewn inside the sleeve, not attached to its cuff.
   if(kitty||imp)add(ivory,s*(kitty?.438:.454),kitty?-.366:-.377,.039,kitty?.127:.108,kitty?.242:.227,.125,s*(imp?1.13:.922),'sleevedPaw','arm')
   else add(ivory,s*.372,-.474,.034,.11,.208,.119,s*.91,'mitten','arm')
   const x=s*(kitty?.249:imp?.254:.222),y=kitty?-.706:imp?-.734:-.741
   const r=kitty?.206:imp?.171:.161,z=kitty?.328:imp?.334:.271
   add(kitty?suit:imp?lilac:ivory,x*.82,y+.089,.106,r*1.07,r*1.16,.267,0,'haunch')
   add(ivory,x,y,z,r,r*1.045,r*1.15,0,'softSole','foot')
   if(id===12){
    add(0xe993aa,x,y-.052,z+.179,.041,.038,.015)
    for(const j of [-1,0,1])add(0xef9eb3,x+j*.057,y+.071-.027*Math.abs(j),z+.168,.02,.03,.019,-j*.35)
   }
  }else if(id===28){
   add(teal,s*.309,.737,-.049,.132,.19,.148,-s*.499,'cat','ear')
   add(teal,s*.453,.064,.308,.181,.206,.187,0,'embrace','arm')
   add(teal,s*.386,-.513,.109,.241,.203,.252,0,'haunch')
   add(cream,s*.503,-.676,.326,.239,.208,.245,-s*.62,'softSole','foot')
   add(0x9b5e39,s*.531,-.785,.544,.105,.058,.041,-s*.49)
   for(const j of [-1,0,1]){
    add(ivory,s*(.523+j*.089),-.568+.023*j,.493,.044,.066,.052,-s*.45,'claw')
    add(ivory,s*(.391+j*.043),-.043-.058*j,.509-.021*j,.032,.059,.053,-s*.6,'claw')
   }
  }else{
   add(lemon,s*.541,.687,s*.043+.016,.125,.368,.118,-s*.71,'pointEar','ear')
   add(lemon,s*.32,-.367,.262,.132,.212,.129,0,'forepaw','arm')
   add(lemon,s*.411,-.794,.28,.18,.172,.202,-s*.79,'softSole','foot')
  }
 }
 if(id<=2)tail(id===1?sky:fur,id===1?.119:.094,id===2?-.305:id===1?-.364:-.303)
 if(id===12){
  add(pink,-.251,.678,-.02,.182,.333,.144,.142,'roundEar','ear')
  add(pink,.226,.578,-.026,.166,.148,.149,-.34,'plain','ear')
  add(pink,.24,.535,.098,.18,.108,.161,.258,'plain','earTip')
  bow(0xed709d,-.301,.444,.252,.122,.33)
  add(ivory,0,-.699,-.315,.109,.101,.119,0,'tailPuff','tail')
 }
 if(id===14){
  add(0xbca6d8,0,-.595,0,.526,.151,.466,0,'pleats','skirt')
  add(night,-.095,-.629,-.426,.039,.145,.057,.931,'plain','tail')
  add(night,-.226,-.533,-.476,.083,.101,.068,.764,'cat','tail')
 }
 if(id===27){
  bow(0xe11431,.329,.64,.344,.175,-.54)
  add(0xf9a1be,0,-.267,.289,.143,.091,.051)
  add(ivory,0,-.698,-.31,.09,.09,.086,0,'tailPuff','tail')
 }

 if(id===29){
  add(lemon,0,.604,.019,.039,.079,.018,0,'loop','trim')
  // Follow the padded zigzag from the rump to the outer edge. The end
  // extends past the cheek; a claw at that edge must touch the cloth.
  for(const [x,y,z,r] of [
   [14,569,-122,19],[16,526,-158,21],[33,484,-145,26],[20,444,-121,26],
   [10,416,-138,26],[52,402,-151,31],[96,380,-151,33],
   [132,345,-144,20],[136,384,-151,20]
  ]){
   const u=1.935/490
   add(y>530?0x84502d:lemon,x*u,(390-y)*u,z*u,r*u,r*u,r*u,0,'plain','tail')
  }
 }
 return {fur,suit,head,headZ:id===28?.083:id===29?.012:.059,body,pieces,pads,torsoCut:id<3?'plushChest':id===28?'roundBelly':id===29?'pearBody':'cuddleBody'}
}

// The face seam is centred at 256. The opposite side is centred at 768.
export function prizeStitches(id,c,oval,body){
 const ink='#392328',white='#fffdf6'
 const patch=(path,color,border='',w=4)=>{
  const p=new Path2D(path)
  if(color){c.fillStyle=color;c.fill(p)}
  if(border){c.lineJoin=c.lineCap='round';c.strokeStyle=border;c.lineWidth=w;c.stroke(p)}
 }
 const seam=(path,w=4,col=ink)=>patch(path,'',col,w)
 if(body){
  if(id===28)oval(256,216,156,183,'#fff1d6')
  else if(id===29)for(const y of [180,249])oval(768,y,118,16,'#824629')
  return
 }
 if(id===1)patch('M0 0H1024V194H459Q362 203 256 122Q150 203 53 194H0Z','#81add0')
 if(id===12)patch('M256 202C137 199 79 232 92 327C100 415 408 415 419 327C429 233 369 199 256 202Z',white,'#e293a3',3)
 if(id===14){
  patch('M256 246L170 207Q101 209 97 316Q116 410 256 417Q399 410 415 316Q411 209 340 207Z',white)
  oval(256,166,44,38,'#ff85bd')
  for(const s of [-1,1])oval(256+23*s,174,9,11,'#29202c',s*.25)
  for(const i of [-1,0,1])oval(256+12*i,203,4,11,'#ff85bd')
 }
 if(id===28)patch('M256 157L161 105Q60 185 92 329Q128 430 256 434Q384 430 420 329Q452 185 351 105Z','#fff1d6')
 for(const s of [-1,1]){
  c.save();c.translate(256,0);c.scale(s,1)
  if(id<=2){
   seam(id===2?'M18 203Q65 153 128 220':'M65 204Q89 186 108 205',4)
   oval(56,267,18,20,ink);oval(56,261,9,8,white)
   seam('M49 277Q56 281 63 276',2,white)
   oval(99,302,31,20,'#ef9da7')
   for(const j of [-1,0,1])seam('M'+(88+j*12)+' 311l8 -19',4)
  }else if(id===12)oval(79,292,18,24,'#57302a')
  else if(id===14){
   patch('M50 267L85 246Q100 295 72 300Q47 303 50 267Z','#231e25')
   seam('M49 267Q82 252 92 236M78 251L91 243',4)
  }else if(id===27){
   oval(84,291,15,23,'#211e26')
   for(const j of [-1,0,1])seam('M151 '+(298+34*j)+'l61 '+j*12,5)
  }else if(id===28)seam('M35 250L101 256',6)
  else{
   oval(84,262,24,32,'#613120')
   oval(78,251,10,12,white)
   oval(140,325,33,38,'#f28081')
  }
  c.restore()
 }
 if(id<=2){
  oval(256,298,7,6,ink)
  seam('M256 300v9M232 306Q242 325 256 309Q271 325 280 306M248 331Q256 337 264 330',6)
 }else if(id===28){
  patch('M211 346Q218 287 256 287Q294 287 301 346Z','#781323')
  patch('M219 345Q255 303 293 345Z','#ef8998')
  for(const s of [-1,1])oval(256+s*39,340,4,8,white)
 }else if(id===29){
  oval(256,296,7,5,ink)
  patch('M222 316Q256 416 290 316Q271 324 256 314Q241 324 222 316Z','#84222e',ink,3)
  oval(256,345,18,10,'#ef9a9d')
  seam('M212 313Q229 327 256 313Q283 327 300 313',5)
 }else{
  oval(256,id===27?321:318,id===14?11:16,id===14?8:11,id===14?'#ea82a3':'#f5c440')
  if(id!==27)seam('M234 339Q256 358 278 339',5)
 }
}
