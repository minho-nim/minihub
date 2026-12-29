import {finishPanel} from './barley-cloth.js'
import * as T from 'three'
import {sewing} from './sewing.js'

export const ringPivot=[-.183,-.441,.382]
export const armAngle=.48
// Rotate about the shoulder, keeping the spoon, fork and cuff on the paw.
export function openArm(x,y){
 const s=Math.sign(x),a=s*armAngle,dx=x-s*.25,dy=y+.29
 return [s*.25+dx*Math.cos(a)-dy*Math.sin(a),-.29+dx*Math.sin(a)+dy*Math.cos(a)]
}
export const barleyCut={
 barleyMel:{head:[.436,.346,.364,.082],body:[.295,.324,.243,-.511],fur:0xb66b3b,earX:.176,earY:.667,earH:.302,earW:.155},
 barleyMiffy:{head:[.512,.387,.411,.096],body:[.319,.318,.259,-.526],fur:0xfffdf6,earX:.18,earY:.686,earH:.362,earW:.146}
}

// Duplicate only the check boundaries. Adjacent checks share the surface
// normal, but keep their own yarn colour when the cloth is compressed.
function gingham(emit,name,cols,rows,point){
 const g=new T.PlaneGeometry(1,1,cols,rows),p=g.attributes.position
 const shades=new Float32Array(p.count)
 for(let i=0;i<p.count;i++){
  const u=(i%(cols+1))/cols,v=Math.floor(i/(cols+1))/rows
  const sample=point(u,v)
  shades[i]=sample.shade??1
  p.setXYZ(i,...(sample.point??sample))
 }
 g.computeVertexNormals()
 // Four corners per square, preserving the dye breaks without duplicating
 // the two shared vertices of each diagonal.
 const fabric=new T.BufferGeometry(),indices=[],corners=[]
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
  const a=row*(cols+1)+col,b=corners.length
  corners.push(a,a+cols+1,a+cols+2,a+1)
  indices.push(b,b+1,b+3,b+1,b+2,b+3)
 }
 for(const [key,attr] of Object.entries(g.attributes)){
  const dst=new T.BufferAttribute(new Float32Array(corners.length*attr.itemSize),attr.itemSize)
  corners.forEach((k,i)=>dst.copyAt(i,attr,k))
  fabric.setAttribute(key,dst)
 }
 fabric.setIndex(indices)
 g.dispose()
 const dye=[0x38281e,0x887255,0x826e55,0xf6e7c5].map(c=>new T.Color(c))
 emit(name,fabric,0xffffff,(x,y,z,color,i)=>{
  const k=Math.floor(i/4)
  color.copy(dye[(k%2)+2*(Math.floor(k/cols)%2)])
  const shade=shades[corners[i]]
  return shade*(.98+.065*Math.sin(31*x+4*z)+.045*Math.cos(55*y))
 })
}
// Vary the intake and length of individual gathers. The fabric fans out
// from the lower band and the furrows die away before reaching the crown.
function capFold(u,v){
 const {sin,cos,PI,exp}=Math
 const t=u*2*PI
 const a=t+.034*sin(5*t+.3)+.028*sin(8*t-v)+.026*v*sin(11*t+v)
 const phase=16*t+.72*sin(5*t)+.42*cos(7*t)+(.9-v)*(.4+1.6*sin(3*t))
 const wrap=Math.atan2(sin(phase),cos(phase))
 const depth=(.052+.012*sin(3*t)+.008*sin(7*t))*exp(-(((v-.78)/(.36+.09*sin(5*t)))**2))
 const crease=exp(-((wrap/.88)**2)),lip=exp(-(((wrap-1.48)/.88)**2))
 const row=Math.round(v*10)
 const dr=depth*(.21*lip-crease)+.016*sin(6*t+v)*sin(PI*v)+.009*sin(3*t-1.4*v)
 const r=[.055,.27,.416,.484,.523,.54,.536,.521,.486,.433,.263][row]+dr
 const y=[.497,.54,.542,.519,.478,.416,.35,.288,.247,.222,.249][row]
 const sag=.013*sin(4*t+v)+.009*cos(2*t)-.006*sin(9*t+2*v)+depth*(.21*crease-.12*lip)
 return {point:[r*sin(a),y+sag,r*.805*cos(a)],shade:1-depth*(6.9*crease-1.2*lip)}
}
// Flat woven straps follow the shoulder curve. One passes over the
// other at the crossing and both ends tuck inside the waistband.
function strap(side,depth,emit,apron,mel){
 const s=side
 const curve=new T.CatmullRomCurve3([
  [s*.163,-.493,.24],[s*.208,-.322,.164],[s*.216,mel?-.271:-.25,.055],
  [s*.202,mel?-.269:-.237,-.08],[s*.159,-.288,mel?-.151:-.162],[s*.08,-.354,-depth+.024],
  [0,-.406,-depth-(s>0?.023:.002)],[-s*.096,-.476,-depth+.008],
  [-s*.15,-.534,-depth+.04]
 ].map(v=>new T.Vector3(...v)))
 const n=36,m=12,pts=[],indices=[],uv=[]
 for(let i=0;i<=n;i++){
  const t=i/n,center=curve.getPoint(t),tangent=curve.getTangent(t)
  const across=new T.Vector3(1,0,0)
  across.addScaledVector(tangent,-tangent.x).normalize()
  const out=across.clone().cross(tangent).normalize()
  for(let j=0;j<m;j++){
   const a=2*Math.PI*j/m,b=Math.cos(a),h=Math.sin(a)
   const v=center.clone().addScaledVector(across,.043*Math.sign(b)*Math.abs(b)**.74).addScaledVector(out,.011*Math.sign(h)*Math.abs(h)**.53)
   pts.push(...v.toArray());uv.push(.5+.05*b,t)
   if(i){
    const k=(i-1)*m+j,l=(i-1)*m+(j+1)%m
    indices.push(k,k+m,l,l,k+m,l+m)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 emit('outfit',g,apron,(x,y,z,c,i)=>[1,5,7,11].includes(i%m)?(Math.floor(i/m)%2?1.62:1.19):1)
}
// A folded Peter Pan collar. Follow the neck from centre front to
// centre back, rolling the lower edge down over the shirt and straps.
function collar(side,emit,seam,cream){
 const path=rows=>new T.CatmullRomCurve3(rows.map(([x,y,z])=>new T.Vector3(side*x,y,z)))
 const inner=path([[0,-.226,.174],[.05,-.226,.173],[.1,-.218,.159],
  [.16,-.209,.125],[.206,-.203,.066],[.213,-.204,-.02],[.173,-.209,-.107],
  [.104,-.211,-.162],[0,-.212,-.177]])
 const outer=path([[.001,-.283,.235],[.031,-.314,.249],[.105,-.347,.245],
  [.19,-.339,.218],[.264,-.292,.156],[.267,-.257,.015],[.22,-.267,-.136],
  [.127,-.283,-.188],[0,-.284,-.211]])
 const point=(t,v)=>{
  const pos=inner.getPoint(t).lerp(outer.getPoint(t),v)
  const roll=.015*Math.sin(v*Math.PI)
  const shoulder=Math.exp(-(((t-.47)/.14)**2))
  const curl=Math.sin(13*t+side*.48)*v*v
  pos.y+=.005*curl-.013*shoulder*v
  pos.z+=.007*curl+.009*v*Math.exp(-(((t-.18)/.15)**2))
  pos.x-=side*.009*shoulder*v
  // Roll the tips inward and let the two leaves part at centre front.
  pos.x+=side*.004*v*v*Math.exp(-((t/.07)**2))
  pos.z-=.005*Math.pow(v,6)
  pos.y+=roll*.5
  pos.z+=roll*Math.cos(Math.PI*t)
  return pos.toArray()
 }
 const n=36,m=9,g=new T.PlaneGeometry(1,1,n,m)
 const p=g.attributes.position
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const t=side>0?i/n:1-i/n
  p.setXYZ(j*(n+1)+i,...point(t*t,j/m))
 }
 g.computeVertexNormals()
 emit('outfit',g,cream,(_,y,z,c,i)=>{
  const v=Math.floor(i/(n+1))/m
  return .8+.22*Math.sin(v*2.5)+.045*Math.cos(22*y+8*z)
 })
 const edge=[point(0,0),point(0,.45),point(0,.84)]
 for(let i=0;i<=n;i++)edge.push(point((i/n)**2,1))
 seam('outfit',0xe6d4b7,edge,.0033)
 // The turn-under has a real edge and a narrow line of shade at the seam.
 const turn=new T.PlaneGeometry(1,1,n,2),q=turn.attributes.position
 for(let i=0;i<=n;i++){
  const t=(side>0?i/n:1-i/n)**2
  const [x,y,z]=point(t,1)
  for(let j=0;j<3;j++)q.setXYZ(j*(n+1)+i,x*(1-.019*j),y-.004*Math.min(1,j),z*(1-.023*j))
 }
 turn.computeVertexNormals()
 emit('outfit',turn,0xdac7a5)
}
export function barleyOutfit(key,compact,submit){
 const mel=key==='barleyMel'
 const {head:[w,h,d,y],body:[bw,bh,bd,by],fur,earX,earY,earH,earW}=barleyCut[key]
 let bread=false,moving=false,button=false
 const emit=(name,g,c,paint)=>{
  if(!mel&&name==='paw'){
   g.computeBoundingBox()
   const mid=g.boundingBox.getCenter(new T.Vector3())
   const [x,y]=openArm(mid.x,mid.y)
   g.translate(-mid.x,-mid.y,0).rotateZ(Math.sign(mid.x)*armAngle).translate(x,y,0)
  }
  // Seat the whole button on the curved waistband, including rim and thread.
  if(button)g.translate(-.157,.531,-.292).rotateY(.405).translate(.157,-.531,.267)
  if(moving)name='charm'
  if(bread){
   // Scale the complete appliqué, including piping and embroidery.
   g.translate(.174,.686,-.37).scale(1.2,1.12,1).translate(-.177,-.683,.37)
  }
  const kind=c===fur?(mel?'velvet':'white'):c===ink||name==='thread'||c===0xfff8ec?'thread':
   c===0x95501f?'wood':c===cream||c===apron||paint||name==='body'?'linen':'felt'
  finishPanel(g,name==='eye'?'plastic':c===cream?'cotton':kind)
  // Slightly darker edges on the raised, toasted bread panels.
  if(c===0xe18b32||c===0x99471f){
   const normal=g.attributes.normal
   paint=(x,y,z,color,i)=>.68+.44*Math.max(0,normal.getZ(i))+.046*Math.cos(64*x+47*y)
  }
  if(name==='body'){
   // The shirt tucks into a dark lining below the waistband.
   const shirt=new T.Color(cream),lining=new T.Color(apron)
   paint=(x,y,z,color)=>{color.copy(y<-.64?lining:shirt);return 1}
  }
  submit(name,g,c,paint)
 }
 const {puff,seam,sections}=sewing(compact,emit)
 const ink=mel?0x201413:0x543124,cream=0xfff4dc,apron=mel?0x41312a:0x412c23
 const stitch=(name,c,a,b,r)=>seam(name,c,[a,b],r)
 puff('face',fur,0,y,0,w,h,d,0,0,.94)
 puff('body',cream,0,by,0,bw,bh,bd)
 // A pressed apron on Melanie, a gathered skirt with a turned hem on Miffy.
 const skirt=mel?
  [[-.797,.313,.294],[-.79,.324,.307],[-.765,.324,.301],[-.68,.316,.274],[-.55,.309,.264],[-.48,.314,.263]]:
  [[-.801,.252,.209],[-.785,.349,.289],[-.761,.358,.3],[-.708,.334,.283],[-.686,.331,.282],[-.65,.344,.287],[-.56,.341,.284],[-.48,.334,.279]]
 const dressPoint=([x,v,z],a,j)=>{
  const ripple=mel?.004*Math.sin(9*a):(.014*Math.cos(24*a)+.007*Math.cos(12*a+.6)+.005*Math.sin(7*a))*[.28,1,1,.4,.32,.27,.1,0][j]
  return [x+ripple*Math.sin(a),v+.22*ripple+.006*Math.cos(4*a+.4),z+ripple*Math.cos(a)]
 }
 sections('outfit',apron,skirt,dressPoint,mel?48:96)
 const hem=mel?2:4
 const [hy,hw,hd]=skirt[hem]
 const hemLine=Array.from({length:72},(_,i)=>{
  const a=i*Math.PI/36
  return dressPoint([(hw+.002)*Math.sin(a),hy,(hd+.002)*Math.cos(a)],a,hem)
 })
 seam('outfit',mel?0x725542:0x60402c,hemLine,.005,true)
 const ring=(w,d,y)=>Array.from({length:40},(_,i)=>{
  const a=Math.PI*i/20
  return [w*Math.sin(a),y,d*Math.cos(a)]
 })
 // Folded shirt neck and apron facing.
 if(!mel)sections('outfit',cream,[[-.288,.241,.182],[-.27,.251,.19],[-.235,.261,.194],[-.217,.237,.17]])
 if(!mel)seam('outfit',0xe0ccac,ring(.244,.185,-.281),.005,true)
 seam('outfit',apron,ring(bw+.019,bd+.02,-.478),.011,true)
 if(mel){
  // The cream shirt is visible down to the bread. The apron starts at
  // the waist and has no high bib on this version.
  sections('outfit',cream,[[-.508,.293,.253],[-.449,.292,.248],[-.376,.277,.231],[-.308,.25,.204],[-.241,.221,.177]],
   ([x,v,z],a)=>[x,v,z+.005*Math.sin(13*a+.8)*Math.cos(a)],44)
  seam('outfit',0xe1cda8,[[0,-.32,.223],[.005,-.39,.235],[.006,-.465,.253]],.003)
 }else puff('outfit',apron,0,-.486,.176,.258,.235,.102,0,0,.76)
 for(const s of [-1,1]){
  puff('ear',fur,s*earX,earY,0,earW,earH,earW*.88,-s*.045,0,.78)
  puff('foot',fur,s*.146,-.829,.064,.139,.134,.168,0,0,.86)
  puff('paw',cream,s*.29,-.377,.055,.126,.162,.14,s*.32,-.45)
  puff('paw',cream,s*.289,-.446,.141,.132,.053,.131,s*.16,-.67)
  puff('paw',fur,s*.272,-.5,.207,.112,.119,.143,-s*.39,-.69)
  strap(s,bd,emit,apron,mel)
  // Rolled sleeve edge in the same rotated cut as the cuff.
  const cuff=new T.TorusGeometry(.125,.006,5,32)
  cuff.rotateX(Math.PI/2).translate(0,-.017,0).rotateZ(s*.16).rotateX(-.67).translate(s*.289,-.446,.141)
  emit('paw',cuff,0xe4cca4)
  if(mel)collar(s,emit,seam,cream)
 }
 // Folded lower edge of the waistband, sitting flush on the skirt.
 sections('outfit',apron,[[-.547,bw+.017,bd+.022],[-.54,bw+.026,bd+.03],[-.493,bw+.024,bd+.027],[-.476,bw+.019,bd+.019]],null,48)
 seam('outfit',0x76523c,ring(bw+.025,bd+.029,-.534),.0035,true)
 const ex=mel?.236:.276,ey=mel?.046:-.009,my=mel?-.074:-.151
 const surface=(x,v)=>d*(1-Math.abs(x/w)**(2/.94)-Math.abs((v-y)/h)**(2/.94))**.47
 for(const s of [-1,1]){
  // Low convex lens with the rim set into the pile. The middle vertex
  // is the attachment point used by the deformer.
  const cols=6,rows=12,eye=new T.PlaneGeometry(1,1,cols,rows)
  const pos=eye.attributes.position
  for(let j=0;j<=rows;j++){
   const v=Math.cos(Math.PI*(j+.08)/(rows+.16))
   for(let k=0;k<=cols;k++){
    const u=(2*k/cols-1)*Math.sqrt(1-v*v)
    const x=s*ex+u*(mel?.033:.031)+s*v*(mel?.002:.005)
    const cy=ey+v*(mel?.044:.045)
    const relief=.018*Math.sqrt(Math.max(0,1-u*u-v*v))-.004
    pos.setXYZ(j*(cols+1)+k,x,cy,surface(x,cy)+relief)
   }
  }
  eye.computeVertexNormals()
  emit('eye',eye,mel?0x160e0d:0x40251d)
  const mouth=Array.from({length:7},(_,i)=>{
   const t=i/3-1,x=t*(mel?.057:.068),cy=my+t*s*.025+.003*t*t
   return [x,cy,surface(x,cy)+.001]
  })
  seam('mouth',ink,mouth,.0085)
 }
 if(mel){
  gingham(emit,'head',96,10,capFold)
  puff('head',0x654736,0,.488,0,.369,.057,.298)
  sections('head',0x65503b,[[.192,.417,.36],[.204,.449,.368],[.238,.452,.377],[.27,.417,.357]],
   ([x,v,z],a)=>[x,v+.007*Math.sin(5*a),z],64)
  for(const s of [-1,1]){
   const pts=[]
   for(let i=0;i<10;i++){
    const b=(i-5)*.205
    pts.push([s*w*.754*Math.cos(b),y+h*Math.sin(b),d*.656*Math.cos(b)])
   }
   seam('head',0x93532f,pts,.003)
  }
  seam('head',0x674732,ring(.414,.335,.221),.009,true)
  // A felt Boris appliqué with a toasted rim.
  for(const s of [-1,1])puff('outfit',0xe2a257,s*.164,-.538,.339,.078,.079,.039)
  puff('outfit',0xf1b765,0,-.602,.343,.192,.149,.043)
  for(const s of [-1,1])puff('outfit',0x985020,s*.165,-.538,.368,.053,.054,.018)
  puff('outfit',0x99471f,0,-.602,.369,.17,.128,.027)
  for(const s of [-1,1]){
   puff('outfit',ink,s*.083,-.6,.394,.011,.013,.007)
   stitch('outfit',ink,[0,-.628,.396],[s*.026,-.647,.394],.004)
  }
  // Running stitches around the appliqué, seated on the felt.
  for(let i=0;i<20;i++){
   const point=a=>[.157*Math.cos(a),-.602+.117*Math.sin(a),.38]
   stitch('outfit',0xc78342,point(i*Math.PI/10),point(i*Math.PI/10+.165),.0034)
  }
  puff('outfit',ink,0,-.625,.396,.021,.013,.007)
 }else{
  const bib=(u,v)=>{
   const a=2*u-1
   return [(.249-.043*v*v)*a,-.286+.012*a*a-v*(.207-.094*a*a),.324-.069*a*a-.033*(1-v)**2-.071*a*a*(1-v)**2+.005*Math.sin(13*a+v)*v]
  }
  // Turn the checked panel back into the straps on both sides.
  for(const side of [0,1]){
   const facing=new T.PlaneGeometry(1,1,3,6),pos=facing.attributes.position
   for(let i=0;i<pos.count;i++){
    const u=side?i%4/3:1-i%4/3,v=Math.floor(i/4)/6
    const [x,y,z]=bib(side,v)
    pos.setXYZ(i,x*(1-.14*u),y-.019*u,z-.077*u)
   }
   facing.computeVertexNormals()
   emit('outfit',facing,cream)
  }
  gingham(emit,'outfit',16,6,bib)
  const neckline=Array.from({length:17},(_,i)=>bib(i/16,0))
  for(const s of [-1,1]){
   const fold=[[s*.243,-.277,.158],[s*.228,-.28,.122],[s*.215,-.28,.084]]
   if(s<0)neckline.unshift(...fold.reverse())
   else neckline.push(...fold)
  }
  seam('outfit',apron,neckline,.014)
  seam('outfit',0xf9e9c7,Array.from({length:17},(_,i)=>bib(i/16,.94)),.004)
  for(const edge of [0,1])seam('outfit',cream,[bib(edge,0),bib(edge,.5),bib(edge,1)],.009)
  seam('outfit',cream,Array.from({length:17},(_,i)=>bib(i/16,1)),.012)
  {
   button=true
   puff('outfit',0xfff8ec,.157,-.531,.292,.054,.054,.019)
   seam('outfit',0xf4e2c7,Array.from({length:16},(_,i)=>[.157+.042*Math.sin(i*Math.PI/8),-.531+.042*Math.cos(i*Math.PI/8),.304]),.005,true)
   for(const side of [-1,1])puff('outfit',0x705137,.157+side*.014,-.531,.311,.006,.006,.003)
   seam('outfit',0xd0b693,[[.143,-.531,.312],[.157,-.53,.316],[.171,-.531,.312]],.0038)
   button=false
  }
  // Side-mounted bread. The backing and tab are sewn to the apron,
  // leaving the spoon and fork on the paw rig.
  const toast=0xe18b32,crust=0xa55720
  // Sewn loop, split ring and smaller link emerging between the ears.
  // Bake a warm metal reflection into the shared mesh. Keep nap off it.
  function link(x,y,z,rx,ry,wire,yaw,pitch){
   const g=new T.TorusGeometry(1,wire/rx,10,32)
   g.scale(rx,ry,rx).rotateY(yaw).rotateX(pitch).translate(x,y,z)
   const normal=g.attributes.normal
   const low=new T.Color(0x321b16),high=new T.Color(0xffefd9)
   finishPanel(g,'thread')
   for(let i=0;i<normal.count;i++)g.attributes.napRest.setW(i,0)
   submit(moving?'charm':'outfit',g,0xffffff,(x,y,z,color,i)=>{
    const n=normal.getY(i)+.33*normal.getX(i)
    const glint=Math.exp(-(((n-.45)/.145)**2))+.6*Math.exp(-(((n+.63)/.115)**2))
    color.copy(low).lerp(high,Math.min(1,.006+.038*(n+1)+1.13*glint))
    return 1
   })
  }
  seam('outfit',0x623a29,[[-.193,-.348,.236],[-.19,-.369,.309],[-.183,-.382,.352],[-.177,-.368,.364],[-.177,-.348,.271]],.012)
  link(-.183,-.411,.369,.041,.045,.009,-.24,-.44)
  moving=true
  link(-.188,-.472,.394,.023,.036,.006,1.04,-.24)
  link(-.191,-.525,.417,.018,.031,.006,-.36,.14)
  seam('outfit',0x834021,[[-.191,-.547,.418],[-.19,-.557,.382],[-.18,-.582,.379]],.009)
  bread=true
  puff('outfit',crust,-.174,-.686,.339,.145,.114,.032,.08)
  puff('outfit',0xffbd60,-.174,-.686,.348,.146,.115,.039,.08)
  puff('outfit',toast,-.174,-.686,.37,.144,.114,.053,.08,0,.9)
  for(const side of [-1,1]){
   const x=-.187+side*.058
   puff('outfit',crust,x,-.556,.357,.05,.11,.034,.086,0,.8)
   puff('outfit',toast,x,-.556,.385,.047,.106,.031,.086,0,.8)
   puff('outfit',ink,-.174+side*.067,-.69+side*.005,.418,.009,.011,.005)
   stitch('outfit',ink,[-.19,-.738+side*.008,.418],[-.154,-.738-side*.008,.418],.004)
  }
  bread=false;moving=false
  const wood=0x95501f
  for(const s of [-1,1]){
   const x=s*.316
   sections('paw',wood,[[-.661,.003,.003,x,.316],[-.653,.021,.015,x,.316],
    [-.62,.025,.016,x,.316],[-.501,.019,.017,x,.323],
    [-.436,.016,.014,x,.332],[-.39,.022,.013,x,.333]],null,12)
   // A small wrap of the mitten lies over the handle.
   puff('paw',fur,s*.284,-.514,.316,.044,.045,.036,-s*.29)
   seam('paw',0xf4e9d8,[[s*.286,-.506,.33],[s*.315,-.515,.344],[s*.338,-.514,.328],[s*.343,-.501,.307]],.005)
  }
  // Rounded outside and recessed bowl, joined at the rolled rim.
  const bowl=new T.LatheGeometry([[0,-.022],[.028,-.018],[.05,-.006],
   [.057,.01],[.055,.016],[.049,.016],[.041,.005],[.025,-.003],[0,-.007]]
   .map(([r,z])=>new T.Vector2(r,z)),24)
  bowl.rotateX(Math.PI/2).scale(1,1.4,1).translate(-.316,-.346,.339)
  emit('paw',bowl,wood)
  seam('paw',0xbd7639,Array.from({length:20},(_,i)=>{
   const a=Math.PI*i/10
   return [-.316+.052*Math.sin(a),-.346+.073*Math.cos(a),.354]
  }),.0035,true)
  puff('paw',wood,.316,-.396,.333,.053,.039,.021)
  for(const i of [-1,0,1])puff('paw',wood,.316+i*.038,-.348,.333,.013,.057,.016,-i*.045,0,.68)
 }
}
