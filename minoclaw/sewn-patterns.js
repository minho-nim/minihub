// Local measures in cabinet units. One pattern drives the cut panels and grip pads.
const milk=0xfffdf6,cream=0xffedbc,mint=0x85d5cd,blue=0x154786
export function hasCut(id){return id>=15||(id>=7&&id<=9)}
export function pattern(id){
 const hood=id===19
 const dog=id>=16&&id<=21
 const strawberry=id===18||id===21
 const lop=id===26
 const fur=id===7?0xfff9ea:id===8?0x20659c:id===9?0xff853d:dog?0xfffcf4:id===15?0xcf894d:id===23?0xffefbd:lop?0x765042:milk
 const suit=strawberry?(id===18?0xe5243c:0xff96ae):hood?0xffdf99:id===22?blue:id===23?0x293958:id===25?0x28232b:fur
 // width, height, depth, centre height
 const [head,body]=id===7?[[.474,.431,.444,.3],[.371,.399,.337,-.341]]:
 id===8?[[.481,.43,.417,.304],[.336,.391,.343,-.31]]:
 id===9?[[.392,.401,.378,.491],[.399,.498,.374,-.264]]:
 dog?[[.507,.508,.468,.408],[.371,.38,.339,-.396]]:
 id===15?[[.534,.47,.468,.266],[.377,.433,.341,-.381]]:
 id===22?[[.489,.399,.43,.158],[.308,.324,.268,-.419]]:
 id===23?[[.593,.505,.519,.32],[.299,.31,.285,-.422]]:
 [[.605,.438,.466,.278],[.315,.357,.304,-.421]]
 const pieces=[],pads=[]
 function piece(color,x,y,z,w,h=w,d=w,angle=0,shape='plain',kind=''){
  pieces.push({color,x,y,z,w,h,d,angle,shape})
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
    piece(fur,s*.65,-.017,.012,.167,.711,.162,s*.325,'paw','ear')
    piece(green,s*.847,-.637,.013,.18,.256,.17,s*.325,'paw','earTip')
    for(let j=0;j<2;j++)piece(green,s*(.681+j*.06),-.117-j*.17,.16,.124,.047,.038,s*.33)
    for(let j=-1;j<=1;j++)piece(green,s*(.9+j*.077),-.788+j*.022,.036,.061,.109,.108,s*.35)
   }
   if(id===8){
    piece(fur,s*.356,.75,-.085,.113,.28,.101,-s*.49,'cat','ear')
    for(let j=0;j<2;j++)piece(fur,s*.462,.209+j*.148,-.027,.064,.153,.078,-s*.86,'cat')
   }
   const x=id===7?.389:.437
   piece(fur,s*x,id===9?-.092:-.176,.023,.109,id===7?.224:.28,.111,s*.773,'paw','arm')
   if(id===7)piece(green,s*.492,-.291,.025,.095,.099,.106)
   if(id===8)piece(milk,s*.588,-.339,.095,.024,.047,.036,s*.72,'cat')
   const hip=id===7?.195:id===9?.322:.258
   piece(fur,s*hip,-.56,-.013,.182,.257,.202,-s*.27)
   piece(fur,s*hip,id===9?-.803:-.75,.092,.177,id===9?.097:.139,.217,0,'foot','foot')
   for(let j=-1;j<=1;j++)piece(id===7?0x94986e:milk,s*hip+j*.081,id===9?-.827:-.794,.281,.035,.031,.053)
  }else if(dog){
   piece(fur,.532*s,.606,.018,.156,.283,.183,s*.598,'paw','ear')
   piece(fur,.379*s,-.217,.071,.098,.196,.12,s*.59,'paw','arm')
   piece(fur,.167*s,-.781,.035,.127,.148,.144,-s*.05,'foot','foot')

  }else if(id===15){
   const a=-s*.53
   piece(fur,s*.438,.769,-.056,.153,.411,.101,a,'cat','ear')
   piece(0x532f2a,s*.445,.798,.023,.105,.301,.044,a,'cat')
   piece(fur,s*.183,-.557,.239,.135,.352,.145,s*.08,'paw','arm')
   piece(fur,s*.33,-.66,-.068,.189,.218,.24,0,'foot','foot')
   piece(cream,s*.252,-.191,.022,.226,.14,.342,-s*.4,'paw')
  }else if(id===22||id===23){
   const rabbit=id===22
   if(rabbit){
    piece(mint,s*.219,.709,-.05,.141,.419,.131,-s*.06,'bunny','ear')
    piece(0xff822b,s*.219,.764,.049,.082,.309,.04,-s*.06,'bunny')
    piece(milk,s*.235,1.026,-.05,.122,.109,.108)
    for(const j of [1,3])piece(0xffdf72,s*.069*j,.446-j*.013,.321-.015*j,.099,.119,.091,-s*.11*j)
    piece(0x152746,s*.364,-.383,.018,.105,.022,.109,s*.88)
   }else{
    piece(fur,s*.434,.692,0,.167,.18,.116,0,'plain','ear')
    piece(0x8277ac,s*.447,.721,.082,.098,.105,.057)
   }
   piece(milk,s*.315,-.339,.016,.107,.164,.104,s*.88,'paw','arm')
   piece(rabbit?milk:cream,s*.432,-.435,.025,.074,.099,.078,s*.88)
   piece(rabbit?mint:fur,s*.121,-.755,0,.084,.165,.091,-s*.09,'foot','foot')
   piece(milk,s*.12,-.85,.008,.078,.075,.086)
   piece(0x151f30,s*.148,-.517,.225,.084,.015,.016,-s*.7)
  }else{
   const a=s*(lop?.313:.51)
   piece(fur,s*(lop?.679:.658),lop?-.044:.08,-.042,.169,lop?.682:.437,.176,a,'paw','ear')
   if(lop){
    piece(0xeea6aa,s*.871,-.621,-.041,.166,.213,.178,a,'paw','earTip')
    for(let j=0;j<2;j++)piece(0xf1abb8,s*(.719+.052*j),-.105-j*.162,.107,.129,.046,.041,a)
    piece(0xf5a6ad,s*.101,-.204,.283,.081,.132,.045,Math.PI+s*.12,'cat')
    piece(0xf5a6ad,s*.388,-.415,.083,.082,.072,.094,a)
   }
   piece(id===25?suit:fur,s*.303,-.333,.054,.095,.174,.124,s*.83,'paw','arm')
   piece(fur,s*.204,-.71,.212,.161,.176,.208,0,'foot','foot')
  }
 }
 if(id===7){
  piece(fur,0,.797,0,.091,.165,.091,0,'taper')
  piece(fur,0,-.576,-.328,.117,.117,.114,0,'plain','tail')
  piece(0xb4d37c,0,-.177,.291,.143,.154,.065,Math.PI,'cat')
 }else if(id===8||id===9){
  const flame=id===9
  piece(flame?0xffe89a:milk,0,flame?-.384:-.358,.252,.289,.374,.147)
  if(!flame)piece(milk,0,.249,.492,.054,.083,.057,0,'cat')
  const end=flame?-.948:-.937
  pads.push(['tail',0,-.517,-.418,.149],['tail',0,-.61,-.683,.118],['tail',flame?.074:0,-.413,end,.092])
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
  piece(cream,0,-.264,.299,.232,.189,.145,Math.PI,'cat')
  piece(cream,0,-.212,-.275,.223,.143,.15,Math.PI,'cat')
  piece(fur,0,-.512,-.553,.249,.29,.322,0,'paw','tail')
  piece(cream,0,-.277,-.778,.183,.233,.172,0,'cat','tail')
  for(let j=-1;j<=1;j++)piece(cream,j*.106,-.398,-.896,.061,.1,.043,Math.PI+j*.36,'cat')
  for(let i=-1;i<=1;i++)piece(fur,i*.083,.718,.026,.08,.119,.072,.54,'cat')
 }else if(id===22||id===23){
  piece(id===22?0x1b2740:milk,0,-.637,0,.304,.058,.261)
  for(let j=0;j<4;j++)piece(id===22?cream:0x18253c,0,-.283-.105*j,.273,.019,.019,.022)
  if(id===22){
   piece(mint,0,-.594,-.294,.115,.108,.127,0,'plain','tail')
   piece(0xffd346,.109,-.39,.269,.014,.061,.014)
   for(const s of [-1,1])piece(0xffd346,.142,-.39+s*.026,.26,.014,.045,.015,-s*.77)
   piece(0xffdf72,0,.466,.296,.252,.105,.083)
  }
  else{
   piece(cream,.255,-.532,-.307,.204,.137,.163,-.56,'paw','tail')
   piece(cream,.512,-.27,-.435,.349,.359,.242,0,'plain','tail')

  }
 }else{
  if(lop)piece(0xf1a1b2,0,-.138,0,.29,.052,.288)
  piece(fur,0,-.55,-.299,lop?.134:.185,lop?.134:.185,.162,0,'plain','tail')
  if(lop){
   for(let i=-1;i<=1;i++)piece(fur,i*.188,i?.658:.715,.04,.082,i?.122:.158,.071,-i*.38,'cat')
   for(const s of [-1,1])piece(0xeaa1ab,s*.204,-.764,.328,.156,.103,.105)
  }
  if(id===25){
   piece(suit,0,.739,0,.199,.123,.202)
   piece(suit,0,.824,0,.398,.046,.317,0,'cap')
   piece(0xffc740,.283,.675,.157,.031,.159,.032)
   piece(0x91dbe7,0,-.199,.21,.318,.123,.118)
   bow(0x0db9d6,-.278,.34)
  }
 }
 return {fur,suit,head,body,pieces,pads}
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
  c.fillStyle='#c8aa4e';c.fill(new Path2D('M0 0H1024V121H422L357 160L320 131L288 161L249 128L224 163L186 121H0Z'))
 }
 for(const s of [-1,1]){
  if(id===23){
   c.save();c.translate(256+s*91,237);c.scale(s,1)
   c.beginPath();c.ellipse(0,0,55,37,0,0,Math.PI*2);c.fillStyle=white;c.fill()
   c.save();c.clip();ellipse(s*15,-6,34,41,'#343331');ellipse(s*17,-9,27,38,ink);c.restore()
   stitch('M-54 -6Q-5 -34 51 -28',13)
   ellipse(57,64,32,39,'#f49995');c.restore()
  }else if(id===24||id===25){
   ellipse(256+s*104,261,16,27,'#419ac1')
   ellipse(256+s*143,298,27,18,'#f5b1b0')
  }else{
   const x=256+s*(id===22?90:78),y=id===22?258:250
   if(id===22){
    ellipse(x+s*7,y,52,55,ink)
    ellipse(x+s*8,y,46,50,white)
    stitch(s>0?'M388 285l16 7':'M124 285l-16 7',7)
   }
   ellipse(x,y,id===22?41:26,id===22?52:39,id===22?'#443644':'#271c23')
   ellipse(x-7,y-16,8,10,white)
   if(id!==15)ellipse(x+8,y+11,4,5,'#f6e1c9')
  }
 }
 if(id===22){
  ellipse(256,301,16,9,'#ed611a');stitch('M208 329Q256 352 304 329',7)
 }else if(id===23)stitch('M222 322L256 296L290 322',8)
 else if(id===24||id===25)stitch('M226 288Q220 301 238 299L256 295L274 299Q292 301 286 288',5,'#4ca9c8')
 else{
  ellipse(256,289,7,4,ink)
  stitch('M222 302Q232 314 256 304Q280 314 290 302',4)
 }
 line('#79543233',2,()=>{c.moveTo(768,0);c.lineTo(768,512)})
}
