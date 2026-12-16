import {sizes,headX} from './panel-sizes.js'
import {embroidery,photoStyles} from './photo-plush.js'
import * as T from 'three'

// Surface coordinates follow the darts on a sewn plush. The front is at u=.25.
const pi=Math.PI
// Static studio renders retain full detail. The game uses these meshes only inside the cabinet.
const cabinet=typeof document!=='undefined'&&!!document.getElementById('scene')
const fabrics=['#fffaf0','#fffaf0','#ffe59d',...photoStyles.map(r=>'#'+r[1].toString(16).padStart(6,'0'))]
const faceIndex=id=>id<6?id%3:id-3
const makeSkin=(kind,belly=false)=>{
 const canvas=document.createElement('canvas')
 const factor=cabinet?(belly?.5:1):1.5
 canvas.width=1024*factor;canvas.height=512*factor
 const c=canvas.getContext('2d')
 c.scale(factor,factor)
 c.fillStyle=fabrics[kind]
 c.fillRect(0,0,1024,512)
 const ellipse=(x,y,w,h,color,turn=0)=>{
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,turn,0,pi*2);c.fill()
 }
 const line=(color,width,draw)=>{
  c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();draw();c.stroke()
 }
 if(belly){
  const k=kind-3
  const shades=['#fff9ee','#b9d580','#fff5dd','#ffe6ad','#f9dda1','#195291','#fff9f5','#ffca34','#ab8ade']
  const bib=new Path2D([
   'M192 0 Q106 240 146 372 Q256 524 366 372 Q406 240 320 0Z',
   'M105 0 Q256 495 407 0Z',
   'M200 0 Q132 260 151 358 Q256 483 361 358 Q380 260 312 0Z',
   'M207 0 Q107 237 119 430 L393 430 Q405 237 305 0Z',
   'M37 0H475V512H37Z',
   'M0 0H1024V512H0Z'
  ][k]??'M0 0H1024V512H0Z')
  c.fillStyle=shades[k];c.fill(bib)
  c.strokeStyle='#58281242';c.lineWidth=3;c.stroke(bib)
  c.setLineDash([3,4]);c.strokeStyle='#fffbdfab';c.lineWidth=1.6;c.stroke(bib);c.setLineDash([])
  if(k===4){
   for(const y of [194,288,378]){
    const seam=()=>{c.moveTo(38,y-46);c.quadraticCurveTo(256,y+46,474,y-46)}
    line('#6c351c44',10,seam);line('#895532',4,seam)
   }
   line('#74421d',4,()=>{c.moveTo(256,50);c.lineTo(256,467)})
  }
  if(k===7){
   c.fillStyle='#eaa42f';c.fillRect(0,335,1024,12)
   c.fillStyle='#fffdfa';c.font='bold 38px sans-serif';c.textAlign='center'
   c.fillText('Pochacco',256,268)
   c.fillStyle='#fffdfa';c.fillRect(0,348,1024,164)
  }
  if(k===5){
   c.fillStyle='#ec3544';c.fillRect(0,0,1024,208)
   c.fillStyle='#ffffff';for(const v of [105,166])c.fillRect(0,v,1024,31)
   c.fillStyle=shades[k];for(const x of [121,341])c.fillRect(x,0,50,230)
  }
 }else{
 if(kind===1){
  c.fillStyle='#81b4df'
  c.beginPath();c.moveTo(0,0);c.lineTo(1024,0);c.lineTo(1024,210);c.lineTo(512,210)
  c.bezierCurveTo(420,250,340,135,256,110)
  c.bezierCurveTo(172,135,92,250,0,210)
  c.closePath();c.fill()
 }
 // Fold shadows along the side and rear panels.
 for(const x of [0,512,768,1024]){
  const seam=c.createLinearGradient(x-7,0,x+7,0)
  for(const [v,a] of [[0,0],[.4,.07],[.5,.26],[.6,.07],[1,0]])seam.addColorStop(v,'rgba(96,59,38,'+a+')')
  c.fillStyle=seam;c.fillRect(x-7,0,14,512)
  c.setLineDash([3,4]);line('#fff7dc94',1,()=>{c.moveTo(x+2,45);c.lineTo(x+2,467)});c.setLineDash([])
 }
 // Curved crown darts pull the sides in where the ears meet the panel.
 for(const side of [-1,1]){
  const dart=()=>{
   c.moveTo(256+side*216,38)
   c.bezierCurveTo(256+side*162,99,256+side*158,140,256+side*191,189)
  }
  line('#5935280a',14,dart);line('#59352815',6,dart);line('#53332836',1.8,dart)
  c.save();c.translate(side*2,0);c.setLineDash([4,3])
  line('#fff7e493',1.3,dart);c.restore()
 }
 if(kind>=3)embroidery(kind-3,c,ellipse,line)
 else{
 const ink='#462d30'
 for(const side of [-1,1]){
  const x=256+side*65,y=269
  const blush=256+side*97
  ellipse(blush,298,34,20,'#ff9ba332')
  ellipse(blush,298,30,17,'#ffa4ae')
  for(let j=-1;j<2;j++){
   const sx=blush+12*j
   line(ink,4.7,()=>{c.moveTo(sx-1,292);c.lineTo(sx+1,303)})
  }
  if(kind===3){
   line(ink,7,()=>{c.moveTo(x-15,y);c.quadraticCurveTo(x,y+14,x+15,y)})
   continue
  }
  if(kind===4){
   ellipse(x,y,10,15,ink);ellipse(x-2,y-5,3,4,'#fff')
   continue
  }
  ellipse(x,y+1,17,22,'#7b494932')
  ellipse(x,y,15,20,ink)
  ellipse(x-3,y-8,6,5,'#fff')
  line('#fff3e9',3,()=>{c.moveTo(x-5,y+11);c.quadraticCurveTo(x,y+15,x+5,y+11)})
  const brow=256+side*59
  line(ink,5.4,()=>{c.moveTo(brow-13,217+side*2);c.quadraticCurveTo(brow,213,brow+12,218-side*2)})
 }
 if(kind===5)ellipse(256,279,10,7,ink)
 if(kind===2||kind===4){
  ellipse(256,306,10,13,ink);ellipse(256,309,7.3,8,'#f18583')
 }
 if(kind===3)ellipse(256,294,7,5,ink)
 else if(kind!==4)line(ink,5.7,()=>{
  c.moveTo(231,285);c.bezierCurveTo(234,301,248,298,256,287)
  c.bezierCurveTo(262,298,277,301,281,285)
 })
 }
 }
 // The seam runs over the crown and below the smile. It fades before
 // crossing the embroidery, like a centre panel joined with a hidden stitch.
 if(kind>=3){
  const join=(x,from,to)=>{
   const trace=()=>{c.moveTo(x,from);c.bezierCurveTo(x+2,from+14,x-2,to-19,x,to)}
   line('#693f2311',10,trace);line('#59352830',3,trace)
   c.save();c.translate(2,0);c.setLineDash([3,2]);line('#fffcec91',1.8,trace);c.restore()
  }
  if(!belly&&kind<8){
   join(256,0,kind===5?123:kind===7?182:155)
   join(256,kind===6?391:360,512)
  }
  if(belly)for(const x of [69,443])join(x,0,512)
 }
 // Bake the comb direction and embroidery relief once. Mipmaps keep the
 // short fibres from shimmering when the camera pulls back.
 const w=canvas.width,h=canvas.height
 const pix=c.getImageData(0,0,w,h),data=pix.data
 const relief=new Uint8Array(w*h)
 let seed=178
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)-.5
 const nap=new Float32Array(w)
 for(let y=0;y<h;y++){
  const tilt=.24*Math.sin(y*.031)
  for(let x=0;x<w;x++){
   const n=y*w+x,i=n*4
   const cloth=data[i+1]>100||data[i+2]>93||data[i]>142
   const wind=tilt+.23*Math.sin(x*.038+y*.019)
   const neighbour=nap[(x+(wind>0?1:w-1))%w]
   const tuft=nap[x]=.84*(nap[x]+(neighbour-nap[x])*Math.abs(wind))+random()
   const stitch=Math.sin((y+.36*x+Math.sin(x*.04)*2)*1.73)
   const clump=Math.sin(.042*x+.069*y+Math.sin(.031*x)*4)*Math.sin(.091*x-.026*y)
   const grain=cloth?tuft*16+random()*13+clump*4:stitch*24+random()*6
   relief[n]=cloth?Math.max(0,Math.min(175,80+tuft*38)):207+stitch*42
   for(let j=0;j<3;j++)data[i+j]+=grain
  }
 }
 c.putImageData(pix,0,0)
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 const bumpMap=new T.DataTexture(relief,w,h,T.RedFormat)
 bumpMap.flipY=true;bumpMap.generateMipmaps=true
 bumpMap.magFilter=T.LinearFilter;bumpMap.minFilter=T.LinearMipmapLinearFilter
 bumpMap.needsUpdate=true
 return {map:texture,bumpMap,bumpScale:.54}
}

function panel(head){
 const cols=cabinet?(head?26:18):56,rows=cabinet?(head?18:12):36
 const geo=new T.SphereGeometry(1,cols,rows)
 const pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  // Slight puckering along the joined panels, strongest near the side seam.
  const gather=.5+.5*Math.cos(y*38+2*x)
  const seam=Math.exp(-(z*z)*200)*(.021+.009*gather)
  const dart=head&&z>0&&y>.25?.016*Math.exp(-((Math.abs(x)-.78+.35*(y-.63))**2)*145-((y-.66)**2)*12):0
  const width=1-(head?.12:.145)*y+.065*y*y-seam
  const cheek=head&&z>0?.048*Math.exp(-((Math.abs(x)-.5)**2+(y+.22)**2)*13):0
  const eye=head&&z>0?.029*Math.exp(-((Math.abs(x)-.382)**2+(y+.08)**2)*72):0
  pos.setXYZ(i,x*width,y*(1.05-.05*y*y),z*(1-.068*y-seam+cheek-eye-dart))
 }
 geo.computeVertexNormals()
 // Weld the normal at the UV seam without wrapping the embroidery across it.
 const normals=geo.attributes.normal
 for(let j=0;j<=rows;j++){
  const i=j*(cols+1),u=i+cols
  const n=new T.Vector3().fromBufferAttribute(normals,i).add(new T.Vector3().fromBufferAttribute(normals,u)).normalize()
  for(const k of [i,u])normals.setXYZ(k,n.x,n.y,n.z)
 }
 const colors=[]
 for(let i=0;i<pos.count;i++){
  const x=Math.abs(pos.getX(i)),y=pos.getY(i),z=pos.getZ(i)
  const contact=(cx,cy,cz,r)=>Math.exp(-((x-cx)**2+(y-cy)**2+(z-cz)**2)/r)
  const shade=head?1-.24*contact(.64,.72,0,.066)-.18*contact(.48,-.86,.41,.09):
    1-.52*contact(.78,-.08,.67,.19)-.55*contact(.49,-.69,.56,.16)-.36*contact(.04,.19,1,.21)-.38*Math.max(0,y)
  colors.push(shade,shade**1.08,shade**1.15)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 return geo
}
const head=panel(true),body=panel(false)
const faces=fabrics.map((_,i)=>new T.MeshPhongMaterial({...makeSkin(i),vertexColors:true,shininess:6,specular:0x151010}))
const cloth=new T.MeshPhongMaterial({color:0xfffaf3,vertexColors:true,shininess:5,specular:0x100f0e})
const torsos=fabrics.map((color,i)=>i>=3?new T.MeshPhongMaterial({...makeSkin(i,true),vertexColors:true,shininess:5,specular:0x100f0e}):Object.assign(cloth.clone(),{color:new T.Color(color)}))
export function sew(parent,id){
 const kind=faceIndex(id)
 const face=new T.Mesh(head,faces[kind])
 face.position.y=.214;face.scale.set(.711,.613,.616)
 const torso=new T.Mesh(body,torsos[kind])
 torso.position.y=-.38;torso.scale.set(.49,.482,.443)
 if(id>=6){
  const [w,h,y,tw,th,ty]=sizes[id-6]
  face.scale.set(w,h,w*.905);face.position.y=y
  face.rotation.z=[-.073,-.121,.108,-.105,.065,-.045,.05,-.052,.032][id-6]
  face.position.z=.102
  if(id<=11){
   face.position.x=headX[id-6]
   face.rotation.x=[-.036,.02,-.049,-.047,.123,.071][id-6]
  }
  torso.scale.set(tw,th,tw*.98);torso.position.y=ty
 }
 parent.add(face,torso)
}
export function shadePlush(centers,jawShadows,jawSpan){
 for(const material of [...faces,...torsos,details]){
  material.onBeforeCompile=shader=>{
   shader.uniforms.centers={value:centers}
   shader.uniforms.jaws={value:jawShadows}
   shader.uniforms.jawSpan={value:jawSpan}
   shader.vertexShader='uniform vec4 centers[32],jaws[3];uniform vec3 jawSpan[3];varying float occlusion;varying vec3 thread;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    thread=position;
    vec3 p=(modelMatrix*vec4(position,1.)).xyz;
    vec3 n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    occlusion=1.;
    for(int i=0;i<32;i++){
     if(centers[i].w<=0.)break;
     vec3 delta=centers[i].xyz-p;
     float d=length(delta);
     if(d>centers[i].w+.86)continue;
     float f=max(0.,dot(delta/max(.001,d),n));
     float gap=d-centers[i].w;
     float overhead=max(0.,delta.y/max(d,.001));
     occlusion*=1.-.78*f*(1.-smoothstep(-.04,.56,gap));
     occlusion*=1.-.36*overhead*f*(1.-smoothstep(.0,.86,gap));
    }
    // Penumbra around each moving jaw, wider near the hinge.
    for(int i=0;i<3;i++){
     vec3 toTip=jaws[i].xyz-p;
     float along=clamp(dot(-toTip,jawSpan[i])/max(.0001,dot(jawSpan[i],jawSpan[i])),0.,1.);
     vec3 delta=toTip+along*jawSpan[i];
     float d=length(delta)/jaws[i].w;
     float facing=max(0.,dot(normalize(delta+vec3(.00001)),n));
     occlusion*=1.-(.22+.42*facing)*(1.-smoothstep(.025,.255+.085*along,d));
    }
   `)
   shader.fragmentShader='varying float occlusion;varying vec3 thread;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
    vec3 nap=fract(floor(thread*vec3(231.,171.,218.)+vec3(thread.y*17.,0.,thread.x*9.))*.1031);
    nap+=dot(nap,nap.yzx+33.33);
    float tuft=fract((nap.x+nap.y)*nap.z)-.5;
    float visiblePile=1.-smoothstep(.012,.04,length(fwidth(thread)));
    float pile=pow(clamp(grazing,0.,1.),2.8)*(.095+.09*tuft*visiblePile);
    float brushed=sin(34.*thread.y+8.*sin(thread.x*15.+thread.z*31.)+tuft*6.);
    float sheen=brushed*visiblePile*grazing*.028;
    vec3 bounce=vec3(1.,.94,.85)*(pile+sheen);
    outgoingLight=(outgoingLight*(.96+.166*tuft*visiblePile)+bounce)*max(.16,occlusion);
    #include <opaque_fragment>
   `)
  }
  material.needsUpdate=true
 }
}

// Each stuffed part is made from a single, continuous panel. Colour changes are
// sewn onto its surface so the inner ear cannot stick out in a profile view.
const details=new T.MeshPhongMaterial({vertexColors:true,shininess:4,specular:0x0a0908})
// Local occlusion is baked once per pattern. A socket is darkest where
// another stuffed piece presses against it and fades towards the cut edge.
const panels=new Map()
function shadeJoins(objects){
 const pads=objects.filter(o=>!o.userData.temporary&&o.scale.x>.077).map(o=>({
  mesh:o,inverse:o.matrix.clone().invert(),radius:Math.min(o.scale.x,o.scale.y,o.scale.z)
 }))
 const point=new T.Vector3(),local=new T.Vector3()
 for(const mesh of objects){
  const geo=mesh.geometry.clone(),{position,color}=geo.attributes
  mesh.geometry=geo
  if(mesh===objects[0]){
   // Stuffing swells behind the embroidered muzzle, with a small dart under the chin.
   const kind=faces.indexOf(mesh.material)
   const depth=[.084,.104,.249,.177,.144,.01,.046,.052,.054][kind-3]??.056
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    if(z<=0)continue
    const muzzle=Math.exp(-x*x*3-((y+.356)**2)*12)
    const chin=Math.exp(-x*x*286-((y+.77)**2)*33)
    const join=Math.exp(-x*x*255)*Math.max(0,Math.abs(y)-.46)
    const dimple=Math.exp(-((Math.abs(x)-.498)**2+(y+.054)**2)*67)
    position.setZ(i,z*(1+depth*muzzle-.042*chin-.048*join-.035*dimple))
   }
   geo.computeVertexNormals()
  }
  // Creases converge into high pressure areas at the hip and shoulder.
  if(mesh===objects[1]||(!mesh.userData.temporary&&mesh!==objects[0]&&mesh.scale.x>.127)){
   const bib=mesh===objects[1]
   for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const crease=bib?Math.abs(x)-.5+.52*(y+.59):z+.16*x+.06*Math.sin(3*y)
    const tension=bib?Math.exp(-((y+.46)**2)*12):.54+.46*Math.abs(y)
    const dent=Math.exp(-crease*crease*145)*.061+.025*Math.exp(-((crease-.16)**2)*201)
    const gain=1-tension*dent+.012*Math.sin(y*11+x*8)*Math.sin(z*7-x)
    position.setXYZ(i,x*gain,Math.max(-.924,y*gain),z*gain)
   }
   geo.computeVertexNormals()
  }
  for(let i=0;i<position.count;i++){
   point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrix)
   let light=1
   for(const pad of pads){
    if(pad.mesh===mesh)continue
    local.copy(point).applyMatrix4(pad.inverse)
    const d=local.lengthSq()
    if(d>4)continue
    const gap=Math.max(0,Math.sqrt(d)-1)*pad.radius
    light*=1-.43*Math.exp(-gap*17)
   }
   const gain=Math.max(.29,light)
   color.setXYZ(i,color.getX(i)*gain,color.getY(i)*gain,color.getZ(i)*gain)
  }
 }
}
const patterns=new Map(), decor=new Map(), fibers=new Map()
function pattern(part){
 if(patterns.has(part))return patterns.get(part)
 const n=part==='star'||part==='heart'||part==='patch'?(cabinet?20:60):part==='bead'?(cabinet?6:12):(cabinet?12:32)
 const geo=new T.SphereGeometry(1,n,n/2+(cabinet?1:4)),p=geo.attributes.position
 const colors=[]
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  let width=1,depth=1,tint=1
  if(part==='berry'){
   width=depth=1+.29*y
  }else if(part==='heart'){
   const notch=Math.exp(-x*x*15)*Math.max(0,y)
   width=1+.43*y
   p.setY(i,y-.55*notch+.17*Math.abs(x))
   depth=1+.24*y-.19*notch
  }else if(part==='star'||part==='patch'){
   const edge=Math.cos(5*Math.atan2(x,y))
   const strength=part==='star'?.245:.072
   const gain=1+strength*(edge+.215*edge*edge)*(x*x+y*y)
   p.setX(i,x*gain);p.setY(i,y*gain)
   const seam=1-.17*Math.exp(-z*z*58)
   colors.push(seam,seam,seam)
   continue
  }else if(part==='pouch'){
   const square=t=>Math.sign(t)*Math.pow(Math.abs(t),.57)
   p.setXYZ(i,square(x),square(y),z)
   colors.push(1,1,1)
   continue
  }
  if(part==='apple'){
   width=1+.18*y
   depth=1+.12*y
   const hollow=Math.exp(-18*(x*x+z*z))
   p.setY(i,y*(1-.2*hollow))
   p.setX(i,x*width)
   p.setZ(i,z*depth)
   colors.push(1,1,1)
   continue
  }
  if(part==='taper'){
   width=1-.6*y
   depth=1-.48*y
  }else if(part==='earfall'){
   width=1-.31*y+.19*y*y;depth=1-.28*y
  }else if(part==='cat'){
   width=1-.44*y-.08*y*y
   depth=1-.21*y
  }else if(part==='bunny'){
   width=1-.12*y
   depth=1-.08*y
  }else if(part==='bow'){
   width=1+.09*y
   depth=1-.34*Math.exp(-((y-.08)**2)*35)*(1-Math.abs(x))+.045*Math.sin(y*13+x*4)*(1-x*x)
  }else if(part==='paw'||part==='foot'){
   width=1-.11*y
   tint-=.20*Math.max(0,y)
   if(part==='foot')depth-=.047*Math.exp(-((Math.abs(x)-.29)**2)*85)*Math.max(0,y)
  }
  if(part!=='bead'){
   const seam=Math.exp(-((z+.02)**2)*180)
   width-=.022*seam;tint-=.14*seam
   if(part==='cat'||part==='bunny')tint-=.26*Math.max(0,.45-y)
  }
  p.setXYZ(i,x*width,p.getY(i),z*depth)
  const inner=part==='bunny'&&z>0?1-T.MathUtils.smoothstep((x/.49)**2+((y-.21)/.63)**2,.75,1.18):0
  colors.push(tint,tint*(1-.38*inner),tint*(1-.54*inner))
 }
 geo.computeVertexNormals()
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 patterns.set(part,geo)
 return geo
}

export function stuffed(parent,color,x,y,z,w,h=w,d=w,part='plain'){
 const item=new T.Mesh(pattern(w<.12&&part==='plain'?'bead':part),details)
 item.position.set(x,y,z);item.scale.set(w,h,d)
 item.userData.tint=new T.Color(color)
 parent.add(item)
 return item
}

// A reusable layer of short, combed fibers breaks up the silhouette without
// changing the collision shapes. Sample the panel, not its bounding sphere.
const strands=new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.22,depthWrite:false})
// Follow the nap when a toy rolls, so the underside never sparkles white.
strands.onBeforeCompile=shader=>{
 shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
  #include <color_vertex>
  vec3 napDirection=normalize(mat3(modelMatrix)*normal);
  float topLight=dot(napDirection,vec3(-.21,.91,.34));
  vColor.rgb*=.18+.79*smoothstep(-.65,.74,topLight);
 `)
}
function pile(parts,kind){
 const points=[],colors=[],directions=[]
 let seed=8401
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 for(const o of parts){
  const {position,normal}=o.geometry.attributes,index=o.geometry.index
  const count=o.material===faces[kind]?12500:o.material===torsos[kind]?2600:o.scale.x>.12?620:0
  const n=new T.Vector3(),v=new T.Vector3(),tmp=new T.Vector3()
  const matrix=new T.Matrix3().getNormalMatrix(o.matrix)
  for(let j=0;j<count;j++){
   const i=Math.floor(rand()*index.count/3)*3
   let u=rand(),w=rand()
   if(u+w>1){u=1-u;w=1-w}
   v.set(0,0,0);n.set(0,0,0)
   for(let k=0;k<3;k++){
    const t=k===0?u:k===1?w:1-u-w
    const q=index.getX(i+k)
    v.addScaledVector(tmp.fromBufferAttribute(position,q),t)
    n.addScaledVector(tmp.fromBufferAttribute(normal,q),t)
   }
   const headPart=o.material===faces[kind]
   if(headPart&&v.z>.42&&v.y<.4&&v.y>-.48)continue
   if(headPart&&(kind===9||kind===11)&&v.z>0&&v.y<.45)continue
   if(headPart&&(kind===3||kind===5)&&v.z>0&&v.y<0)continue
   const blue=kind===1&&v.y>(v.z>.1?.78-.43*Math.abs(v.x):.28)
   const tint=headPart?new T.Color(blue?0x9cc7ee:fabrics[kind]):o.userData.tint||o.material.color
   v.applyMatrix4(o.matrix);n.applyMatrix3(matrix).normalize()
   directions.push(n.x,n.y,n.z,n.x,n.y,n.z)
   const len=(.006+.012*rand())*(o.scale.x<.16?.45:1)
   points.push(v.x,v.y,v.z,v.x+n.x*len+.004*(rand()-.5),v.y+n.y*len-.005,v.z+n.z*len)
   const gain=.64+rand()*.45
   for(const f of [gain*.74,gain])colors.push(tint.r*f,tint.g*f,tint.b*f)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(directions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 return geo
}
// A folded fabric care label at the side seam. Bake it into the details
// mesh so a full machine needs no extra draw calls or texture lookups.
function careLabel(vertices,normals,colors,indices,side,small=false){
 const rows=cabinet?12:32,cols=cabinet?4:10
 for(const face of [-1,1]){
  const offset=vertices.length/3
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,t=j/rows,bend=t*1.18
   const x=(small?.323:.393)+.32*Math.sin(bend)+.038*(u-.5)
   const y=-.58-.195*(1-Math.cos(bend))+(small?.107:.036)*(u-.5)
   const z=(small?.045:.095)+(small?.117:.154)*(u-.5)+.04*t
   vertices.push(side*x,y,z)
   const tilt=.195/.32*Math.tan(bend)
   const gain=face/Math.hypot(1,tilt,.24)
   normals.push(gain*side*tilt,gain,-.24*gain)
   const printed=i>1&&i<cols-1&&((j>13&&j<23&&j%3===0)||(j===10&&i<7))
   const shade=printed?.14:j===26?.61:.93
   colors.push(shade,shade*.975,shade*.91)
   if(i===cols||j===rows)continue
   const a=offset+j*(cols+1)+i,b=a+cols+1
   if(face===side)indices.push(a,a+1,b,b,a+1,b+1)
   else indices.push(a,b,a+1,b,b+1,a+1)
  }
 }
}
export function finish(parent,id){
 const parts=parent.children.filter(item=>item.material===details)
 if(!decor.has(id)){
  const vertices=[],normals=[],colors=[],indices=[]
  parent.children.forEach(o=>o.updateMatrix())
  {
   const meshes=parent.children.filter(o=>o.isMesh)
   shadeJoins(meshes)
   if(!cabinet)fibers.set(id,pile(meshes,faceIndex(id)))
   panels.set(id,meshes.slice(0,2).map(o=>o.geometry))
  }
  for(const o of parts){
   const geo=o.geometry.clone().applyMatrix4(o.matrix)
   const offset=vertices.length/3,c=o.userData.tint
   vertices.push(...geo.attributes.position.array)
   normals.push(...geo.attributes.normal.array)
   for(const i of geo.index.array)indices.push(offset+i)
   const rgb=geo.attributes.color
   for(let i=0;i<rgb.count;i++)colors.push(rgb.getX(i)*c.r,rgb.getY(i)*c.g,rgb.getZ(i)*c.b)
   geo.dispose()
  }
  if(id<6)careLabel(vertices,normals,colors,indices,id%2?1:-1)
  else if(id<=11&&id!==7)careLabel(vertices,normals,colors,indices,id===11?1:-1,true)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  decor.set(id,geo)
 }
 panels.get(id).forEach((geometry,i)=>parent.children.filter(o=>o.isMesh)[i].geometry=geometry)
 for(const o of parts)if(o.userData.temporary)o.geometry.dispose()
 parent.remove(...parts)
 parent.add(new T.Mesh(decor.get(id),details))
 if(!cabinet)parent.add(new T.LineSegments(fibers.get(id),strands))
}

// Shape a closed panel around a curved centreline with varying cross sections.
export function sweep(parent,color,points,depth=1){
 const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)),false,'catmullrom')
 const radii=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p[3],0,0)),false,'catmullrom')
 const item=stuffed(parent,color,0,0,0,1)
 const geo=points.length>6?new T.SphereGeometry(1,cabinet?7:20,points.length*(cabinet?2:5)):item.geometry.clone(),pos=geo.attributes.position
 if(!geo.attributes.color)geo.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(pos.count*3).fill(1),3))
 for(let i=0;i<pos.count;i++){
  const t=Math.acos(-pos.getY(i))/Math.PI
  const center=curve.getPoint(t),axis=curve.getTangent(t)
  const across=new T.Vector3(axis.y,-axis.x,0).normalize()
  const out=new T.Vector3().crossVectors(across,axis)
  const angle=Math.atan2(pos.getZ(i),pos.getX(i)),r=radii.getPoint(t).x
  center.addScaledVector(across,r*Math.cos(angle)).addScaledVector(out,depth*r*Math.sin(angle))
  pos.setXYZ(i,center.x,center.y,center.z)
 }
 geo.computeVertexNormals()
 item.geometry=geo
 item.userData.temporary=true
}
