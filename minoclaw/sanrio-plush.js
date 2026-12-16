// Seated prize patterns from the supplied group photo. Colour boundaries on
// the hood follow the stitch line around the white face panel.
const white=0xfffcf6,rose=0xff94b7,dark=0x272432,lilac=0xa68add
export function sanrioFace(k,c,ellipse,line){
 const ink='#31212a'
 const sew=(d,fill,edge,width=3)=>{
  const panel=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(panel)}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';c.stroke(panel)}
 }
 if(k!==7){
  const d=k===6?'M256 182 C108 182 46 248 89 342 C116 415 396 415 423 342 C466 248 404 182 256 182Z':
   'M256 249 C217 222 164 157 102 211 C53 257 83 351 143 384 Q256 425 369 384 C429 351 459 257 410 211 C348 157 295 222 256 249Z'
  sew(d,null,'#37223140',11)
  sew(d,'#fffcf4','#e3cbbd',3)
 }
 for(const s of [-1,1]){
  const x=256+s*(k===6?65:k===7?77:71),y=k===7?272:293
  if(k===8){
   c.save();c.translate(x,y);c.scale(s,1)
   sew('M-18 10 Q2 5 16 -17 Q21 1 11 12 Q-5 26 -18 10',ink,ink)
   sew('M-16 10 Q8 2 24 -24 M14 -10 L28 -14',null,ink,5)
   c.restore()
  }else ellipse(x,y,k===6?10:11,k===6?16:17,ink)
  if(k!==7){
   const blush=c.createRadialGradient(x+s*24,y+27,0,x+s*24,y+27,29)
   blush.addColorStop(0,'#ff90957e');blush.addColorStop(1,'#ffb1c100')
   ellipse(x+s*24,y+27,31,15,blush)
  }
 }
 if(k===6){
  ellipse(256,304,11,7,'#f9b931')
  sew('M241 319 Q256 333 271 319',null,ink,3.6)
 }else if(k===7){
  ellipse(256,303,14,9,ink)
 }else{
  ellipse(256,311,9,5,'#fa7298')
  sew('M234 323 Q249 340 277 318 L273 332 L268 325',null,ink,3.6)
  ellipse(256,154,53,33,'#ff86af')
  for(const s of [-1,1]){
   ellipse(256+s*21,158,9,9,'#352637')
   ellipse(256+s*9,184,7,11,'#ff86af')
  }
  ellipse(256,183,6,13,'#ff86af')
 }
}
export function sanrioSuit(k,dot,sweep){
 const bow=(x,y,z,r,color,theta)=>{
  for(const s of [-1,1]){
   const loop=dot(color,x+s*r*Math.cos(theta),y+s*r*Math.sin(theta),z,.99*r,1.03*r,.61*r,'bow')
   loop.rotation.z=theta-s*.25
   dot(0xd44b77,x+s*.81*r*Math.cos(theta),y+s*.81*r*Math.sin(theta),z+.53*r,.48*r,.32*r,.094*r).rotation.z=theta
  }
  dot(color,x,y,z+.56*r,.635*r,.675*r,.438*r)
 }
 for(const s of [-1,1]){
  const arch=(color,points,d)=>sweep(color,points.map(([x,...p])=>[x*s,...p]),d)
  if(k===6){
   if(s===1)arch(rose,[[.273,.427,-.11,0],[.42,.635,-.082,.161],[.571,.744,-.04,.172],[.724,.72,.023,.164],[.84,.6,.105,.155],[.867,.463,.171,.149],[.845,.375,.21,.117],[.815,.335,.229,.071],[.795,.314,.238,0]],.78)
   else arch(rose,[[.215,.524,-.11,0],[.332,.745,-.09,.19],[.38,.975,-.074,.184],[.397,1.127,-.072,.13],[.403,1.173,-.073,.075],[.404,1.188,-.072,0]],.84)
  }
  if(k===7){
   arch(dark,[[.411,.554,-.074,0],[.621,.418,-.012,.116],[.761,.18,.022,.16],[.799,-.048,.105,.185],[.775,-.201,.118,.128],[.756,-.233,.121,.084],[.743,-.252,.124,0]],.76)
   dot(0xffc542,s*.405,-.337,.079,.174,.205,.195,'paw').rotation.z=s*.74
  }
  if(k===8){
   arch(0x352d44,[[.258,.466,-.16,0],[.463,.59,-.09,.263],[.663,.806,-.095,.148],[.789,1.016,-.088,0]],.73)
   dot(dark,s*.798,1.012,-.083,.094)
   dot(lilac,s*.353,-.229,.142,.208,.086,.246).rotation.z=s*.2
   dot(0xf1d6ff,s*.487,-.235,.276,.056)
  }
  // Curving paw with a separate sole turned towards the camera.
  arch(white,[[.229,-.231,.037,0],[.366,-.329,.159,.139],[.387,-.406,.323,.147],[.333,-.445,.46,.135],[.252,-.477,.547,.139],[.195,-.49,.587,.115],[.16,-.497,.616,.071],[.146,-.503,.63,0]],.97)
  const foot=dot(white,s*.251,-.695,.259,.213,.215,.272,k===7?'foot':'seatedPaw')
  if(k===7)foot.rotation.set(.38,s*.38,-s*.29)
  else foot.rotation.set(-.08,s*.28,-s*.12)
  if(k===7){
   for(let j=-1;j<=1;j++)dot(dark,s*.303+j*.068,-.628+j*.012*s,.517,.026,.036,.018)
   dot(dark,s*.304,-.717,.515,.063,.055,.019)
  }
 }
 if(k===6){
  bow(-.383,.639,.475,.141,0xff6599,.27)
  bow(0,-.307,.385,.096,0xf87aba,-.06)
 }
 if(k===7){
  for(const s of [-1,0,1])dot(dark,s*.083,.81,.016,.047,.115-Math.abs(s)*.016,.056,'cat').rotation.z=-s*.51
  dot(0xf4a932,0,-.226,.072,.384,.071,.324)
 }
 if(k===8)bow(.015,-.324,.421,.114,0xe486b9,.02)
}
