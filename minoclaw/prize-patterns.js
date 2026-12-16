// Stock slots stay stable when an existing prize gets a new cut.
export const referenceIds=[0,1,2,12,14,27,28,29]
const ivory=0xfffdf7,pink=0xf5aac1,sky=0x82accb,night=0x231f2b,teal=0x296075
const lemon=0xffdf72,cream=0xffe5ae,lilac=0xb599db,berry=0xd9153a
const cuts={
 // Fur, body fabric, head radii & height, body radii & height
 0:[ivory,ivory,[.567,.456,.491,.309],[.379,.352,.332,-.402]],
 1:[ivory,ivory,[.57,.46,.493,.309],[.38,.355,.33,-.4]],
 2:[0xffe6aa,0xffe6aa,[.535,.41,.46,.203],[.342,.326,.302,-.462]],
 12:[pink,ivory,[.541,.419,.451,.151],[.35,.333,.314,-.53]],
 14:[night,lilac,[.556,.414,.46,.224],[.367,.345,.32,-.493]],
 27:[ivory,0xed4076,[.604,.479,.47,.362],[.37,.357,.343,-.454]],
 28:[teal,teal,[.483,.425,.448,.465],[.608,.548,.558,-.298]],
 29:[lemon,lemon,[.46,.411,.402,.203],[.394,.429,.355,-.448]]
}
export function prizeCut(id){
 const [fur,suit,head,body]=cuts[id],pieces=[],pads=[]
 const add=(color,x,y,z,w,h,d,angle=0,shape='plain',kind='')=>{
  pieces.push({color,x,y,z,w,h,d,angle,shape,kind})
  if(!kind)return
  const r=Math.min(w,h,d)
  pads.push([kind,x,y,z,r])
  if(h>r*1.52)for(const tip of [h-r,r-h]){
   pads.push([kind==='ear'?'earTip':kind,x-tip*Math.sin(angle),y+tip*Math.cos(angle),z,r*.91])
  }
 }
 const bow=(color,x,y,z,r,tilt)=>{
  for(const s of [-1,1])add(color,x+s*r*Math.cos(tilt),y+s*r*Math.sin(tilt),z,r,r*.98,.62*r,tilt-s*.26,'bow','bow')
  add(color,x,y,z+.49*r,r*.69,r*.68,r*.63)
 }
 const tail=(color,r,z)=>add(color,0,-.541,z,r,r,r,0,'tailPuff','tail')
 for(const s of [-1,1]){
  if(id<=2){
   const bunny=id===2
   if(bunny){
    add(fur,s*.139,.786,-.026,.109,.382,.107,-s*.075,'roundEar','ear')
    add(0xf6b3a5,s*.136,.8,.066,.061,.283,.024,-s*.075)
   }else if(id===0)add(fur,s*.371,.628,-.047,.141,.154,.116,-s*.5,'roundEar','ear')
   else add(sky,s*.38,.63,-.015,.161,.201,.139,-s*.46,'cat','ear')
   add(fur,s*(bunny?.395:.424),-.352,.038,.083,.179,.096,s*.69,'shortArm','arm')
   add(fur,s*.191,-.72,.057,.122,.139,.129,0,'plain','foot')
  }else if(id===12||id===27||id===14){
   const kitty=id===27,imp=id===14
   if(kitty){
    add(fur,s*.408,.676,-.026,.209,.237,.151,-s*.55,'cat','ear')
    add(0xf99aac,s*.35,-.265,.026,.119,.139,.137,s*.85,'sleeve','arm')
    add(0xffcd48,s*.18,-.288,.29,.04,.042,.018)
   }else if(imp){
    add(night,s*.483,.69,-.038,.241,.326,.088,-s*.712,'joker','ear')
    add(night,s*.703,.944,-.037,.066,.069,.068,0,'plain','earTip')
    add(lilac,s*.378,-.284,.038,.131,.157,.136,s*1.05,'sleeve','arm')
    for(const side of [-1,1]){
     const x=side>0?.171:.365
     add(night,s*x,side>0?-.231:-.156,side>0?.222:.012,.167,.102,.126,-s*.35,'plain')
     add(0xf7a9c9,s*x,side>0?-.318:-.196,side>0?.286:.115,.043,.043,.042,0,'bead','bow')
    }
   }else{
    add(pink,s*.149,-.282,.121,.221,.072,.259,s*.24,'plain')
   }
   add(ivory,s*(kitty?.457:imp?.468:.405),kitty?-.37:-.381,.044,.098,.176,.114,s*.994,'shortArm','arm')
   const x=s*(kitty?.225:imp?.257:.221),y=kitty?-.663:-.716,z=kitty?.33:.302
   const r=kitty?.201:imp?.162:.157
   add(ivory,x,y,z,r,r*1.05,r*1.07,0,'plain','foot')
   if(id===12){
    add(0xe993aa,x,y-.033,z+.16,.041,.037,.012)
    for(const j of [-1,0,1])add(0xef9eb3,x+j*.057,y+.076-.027*Math.abs(j),z+.147,.018,.029,.012,-j*.35)
   }
  }else if(id===28){
   add(teal,s*.343,.781,-.049,.132,.191,.122,-s*.466,'cat','ear')
   add(teal,s*.472,-.132,.332,.153,.239,.178,-s*.68,'hug','arm')
   add(cream,s*.489,-.678,.344,.197,.195,.218,-s*.48,'plain','foot')
   add(0x9b5e39,s*.504,-.74,.538,.082,.067,.023,-s*.44)
   for(const j of [-1,0,1]){
    add(ivory,s*(.47+j*.072),-.558+.026*j,.494,.034,.06,.035,-s*.31,'claw')
    add(ivory,s*(.348+j*.048),-.251-.044*j,.507,.025,.054,.03,-s*.52,'claw')
   }
  }else{
   add(lemon,s*.486,.646,-.033,.113,.364,.117,-s*.701,'pointEar','ear')
   add(lemon,s*.235,-.36,.257,.102,.219,.115,-s*.39,'hug','arm')
   add(lemon,s*.362,-.757,.273,.147,.184,.17,-s*.69,'seatedPaw','foot')
  }
 }
 if(id<=2)tail(id===1?sky:fur,id===1?.111:.098,-.33)
 if(id===12){
  add(pink,-.251,.721,-.02,.182,.303,.144,.142,'roundEar','ear')
  add(pink,.233,.619,-.031,.157,.129,.149,-.34,'plain','ear')
  add(pink,.246,.572,.098,.175,.097,.161,.258,'plain','earTip')
  bow(0xed709d,-.349,.531,.231,.105,.33)
  tail(ivory,.086,-.3)
 }
 if(id===14){
  add(0xbca6d8,0,-.568,0,.508,.191,.425,0,'pleats','skirt')
  add(night,.095,-.622,-.423,.039,.145,.044,-.931,'plain','tail')
  add(night,.226,-.541,-.463,.083,.101,.045,-.764,'cat','tail')
 }
 if(id===27){
  bow(berry,.36,.688,.249,.133,-.41)
  add(0xf9a1be,0,-.184,.245,.17,.067,.044)
  tail(ivory,.084,-.324)
 }
 if(id===28)tail(teal,.069,-.482)
 if(id===29){
  add(lemon,0,.655,-.003,.044,.092,.018,0,'loop','trim')
  add(0x84502d,.074,-.603,-.357,.065,.163,.05,-.454,'plain','tail')
  add(lemon,.21,-.42,-.417,.098,.158,.073,.63,'plain','tail')
  add(lemon,.253,-.222,-.464,.117,.18,.079,-.615,'plain','tail')
  add(lemon,.355,.054,-.5,.17,.359,.079,-.852,'bolt','tail')
 }
 return {fur,suit,head,headZ:id===28?.088:.047,body,pieces,pads,torsoCut:id===28?'belly':'puppyBody'}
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
  if(id===28)oval(256,241,172,222,'#ffe5ab')
  else for(const y of [177,251])oval(768,y,118,16,'#824629')
  return
 }
 if(id===1)patch('M0 0H1024V204H450L340 105Q328 97 314 108L256 142L199 109Q180 97 169 108L62 205H0Z','#81add0')
 if(id===12)patch('M256 202C137 199 79 232 92 327C100 415 408 415 419 327C429 233 369 199 256 202Z',white,'#e293a3',3)
 if(id===14){
  patch('M256 246L170 207Q101 209 97 316Q116 410 256 417Q399 410 415 316Q411 209 340 207Z',white)
  oval(256,166,44,38,'#ff85bd')
  for(const s of [-1,1])oval(256+23*s,174,9,11,'#29202c',s*.25)
  for(const i of [-1,0,1])oval(256+12*i,203,4,11,'#ff85bd')
 }
 if(id===28)patch('M256 157L161 105Q60 185 92 329Q128 430 256 434Q384 430 420 329Q452 185 351 105Z','#ffe4a6')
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
   oval(79,277,17,24,'#251f25')
   for(const j of [-1,0,1])seam('M124 '+(286+23*j)+'l59 '+j*11,5)
  }else if(id===28)seam('M30 260L99 263',6)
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
  patch('M211 325Q218 268 256 268Q294 268 301 325Z','#781323')
  patch('M219 324Q255 282 293 324Z','#ef8998')
  for(const s of [-1,1])oval(256+s*39,319,4,8,white)
 }else if(id===29){
  oval(256,296,7,5,ink)
  patch('M222 316Q256 416 290 316Q271 324 256 314Q241 324 222 316Z','#84222e',ink,3)
  oval(256,345,18,10,'#ef9a9d')
  seam('M212 313Q229 327 256 313Q283 327 300 313',5)
 }else{
  oval(256,id===27?304:318,id===14?11:16,id===14?8:11,id===14?'#ea82a3':'#f5c440')
  if(id!==27)seam('M234 339Q256 358 278 339',5)
 }
}
