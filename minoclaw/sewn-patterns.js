// Local measures in cabinet units. One pattern drives the cut panels and grip pads.
const milk=0xfffdf6,cream=0xffedbc,mint=0x85d5cd,blue=0x154786
export function hasCut(id){return id>=15||(id>=7&&id<=9)}
export function pattern(id){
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
 id===15?[[.438,.387,.409,.252],[.344,.401,.319,-.414]]:
 id===22?[[.516,.381,.426,.232],[.304,.298,.262,-.341]]:
 id===23?[[.567,.456,.482,.349],[.309,.331,.286,-.337]]:
 lop?[[.46,.414,.442,.342],[.37,.371,.333,-.316]]:
 [[.648,.479,.516,.412],[.4,.375,.357,-.342]]
 const pieces=[]
 /** @type {Array<[string,number,number,number,number]>} */
 const pads=[]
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
    piece(fur,s*.595,-.012,.012,.169,.728,.202,s*.28,'flop','ear')
    piece(green,s*.77,-.639,.013,.196,.219,.211,s*.32,'flop','earTip')
    for(let j=0;j<2;j++)piece(green,s*(.595+(.112+j*.203)*Math.tan(.28)),-.129-j*.203,.012,.169,.728,.202,s*.28,'earPatch'+(s*j+s))
    for(let j=-1;j<=1;j++)piece(green,s*(.826+j*.012),-.782+j*j*.028,.013+j*.131,.118,.135,.096,s*.35)
   }
   if(id===8){
    pads.push(['ear',s*.329,.669,-.056,.128],['earTip',s*.467,.832,-.146,.078])
    for(let j=0;j<2;j++)piece(fur,s*(.444+.021*j),.171+j*.126,-.027,.068,.134,.079,-s*.786,'cat')
   }
   const x=id===7?.389:.437
   piece(fur,s*x,id===9?-.092:-.176,.023,.109,id===7?.224:.28,.111,s*.773,'paw','arm')
   if(id===7)piece(green,s*.492,-.291,.025,.095,.099,.106)
   if(id===8){
    piece(milk,s*.574,-.308,.089,.022,.041,.027,s*.5,'cat')
    piece(milk,s*.537,-.285,.124,.021,.033,.025,s*.3,'cat')
   }
   const hip=id===7?.195:id===9?.354:.256
   piece(fur,s*(id===9?.3:hip),-.56,-.013,.182,.257,.202,-s*.27)
   piece(fur,s*hip,id===9?-.803:-.75,.092,.177,id===9?.097:.139,.217,0,'foot','foot')
   if(id===7)piece(green,s*hip,-.797,.126,.159,.091,.199)
   if(id!==7)for(const j of id===8?[-.52,.52]:[-1,0,1])piece(milk,s*hip+j*.089,id===9?-.827:-.809,.288,.035,.031,.053)
  }else if(dog){
   piece(fur,.532*s,.606,.018,.156,.283,.183,s*.598,'paw','ear')
   piece(fur,.379*s,-.217,.071,.098,.196,.12,s*.59,'paw','arm')
   piece(fur,.167*s,-.781,.035,.127,.148,.144,-s*.05,'foot','foot')

  }else if(id===15){
   const a=-s*.488
   piece(fur,s*.423,.735,-.042,.168,.411,.104,a,'bunny','ear')
   piece(0x532f2a,s*.423,.735,.042,.118,.329,.042,a,'bunny')
   piece(fur,s*.185,-.536,.248,.133,.368,.144,s*.066,'paw','arm')
   piece(fur,s*.183,-.799,.247,.138,.101,.15,0,'flatFoot')
   piece(fur,s*.314,-.604,-.068,.17,.222,.223,0,'foot','foot')
   piece(fur,s*.365,-.775,-.012,.137,.093,.164,0,'foot')
   piece(cream,s*.239,-.14,.021,.243,.081,.307,-s*.471,'paw')
  }else if(id===22||id===23){
   const rabbit=id===22
   if(rabbit){
    piece(mint,s*.212,.725,-.05,.168,.414,.13,-s*.034,'mintEar','ear')
    piece(0xff822b,s*.212,.711,.051,.091,.265,.042,-s*.036,'flatFoot')
    for(const j of [1,3])piece(0xffdf72,s*.069*j,.503-j*.01,.339-.016*j,.096,.125,.094,-s*.11*j)
    piece(0x152746,s*.377,-.307,.018,.113,.021,.113,s*.88)
   }else{
    piece(fur,s*.434,.692,0,.167,.18,.116,0,'plain','ear')
    piece(0x8277ac,s*.447,.721,.082,.098,.105,.057)
   }
   piece(milk,s*.322,-.258,.016,.111,.181,.11,s*.88,'paw','arm')
   piece(rabbit?milk:cream,s*.437,-.361,.025,.078,.105,.083,s*.88)
   piece(rabbit?mint:fur,s*.139,-.703,0,.119,.228,.109,-s*.09,'foot','foot')
   piece(rabbit?milk:0xffdb82,s*.14,-.83,.008,.113,.092,.102)

  }else{
   const a=s*(lop?.286:.452)
   piece(fur,s*(lop?.598:.786),lop?-.013:.23,-.016,lop?.188:.252,lop?.748:.677,.238,a,lop?'flop':'paw','ear')
   if(lop){
    piece(0xeea6aa,s*.801,-.65,-.02,.204,.214,.231,a,'flop','earTip')
    for(let j=0;j<2;j++)piece(0xf1abb8,s*(.598+(.077+j*.202)*Math.tan(.286)),-.09-j*.202,-.016,.188,.748,.238,a,'earPatch'+(s*j+s))
    for(let j=-1;j<=1;j++)piece(0xeea6aa,s*.845,-.799+j*j*.025,-.02+j*.145,.124,.139,.102,a)
    piece(0xf5a6ad,s*.493,-.321,.083,.088,.078,.094,a)
   }
   piece(id===25?suit:fur,s*.389,-.223,.057,.096,.199,.118,s*.83,'paw','arm')
   piece(fur,s*.207,-.721,lop?.011:.033,.169,.184,.17,0,'flatFoot','foot')
   if(lop)piece(0xf4aaba,s*.207,-.837,.039,.154,.082,.153,0,'flatFoot')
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
  piece(cream,0,-.207,.303,.244,.161,.124,Math.PI,'bib')
  piece(cream,0,-.161,-.275,.223,.127,.15,Math.PI,'bib')
  piece(fur,0,-.512,-.553,.249,.29,.322,0,'paw','tail')
  piece(cream,0,-.277,-.778,.183,.233,.172,0,'cat','tail')
  for(let j=-1;j<=1;j++)piece(cream,j*.106,-.398,-.896,.061,.1,.043,Math.PI+j*.36,'cat')
  for(let i=-1;i<=1;i++)piece(fur,i*.112,i?.647:.683,.026,.074,.081,.063,0)
 }else if(id===22||id===23){
  piece(id===22?0x1b2740:milk,0,-.531,0,.304,.055,.259)
  if(id===22){
   piece(mint,0,-.5,-.294,.115,.108,.127,0,'plain','tail')
   piece(0xffdf72,0,.525,.292,.26,.129,.104)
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
 const {head,body,pieces,pads}=pattern(id)
 const loads=[]
 function load(x,y,z,w,h,d,density){
  loads.push({x,y,z,m:w*h*d*density,r2:2*(w*w+h*h+d*d)/15})
 }
 load(0,head[3],.025,head[0],head[1],head[2],.72)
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
  if(kind==='tail'&&y<-.36)load(x,y,z,r,.18,r,.91)
  if(kind==='ear'||kind==='earTip')load(x,y,z,r,.128,r,.62)
 }
 const volume=loads.reduce((v,p)=>v+p.m,0)
 const center=['x','y','z'].map(k=>loads.reduce((v,p)=>v+p.m*p[k],0)/volume)
 const inertia=loads.reduce((v,p)=>v+p.m*(p.r2+(p.x-center[0])**2+(p.y-center[1])**2+(p.z-center[2])**2),0)/volume
 return {center,inertia,volume}
}
