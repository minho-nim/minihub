import * as T from 'three'

// Surface coordinates follow the darts on a sewn plush. The front is at u=.25.
const pi=Math.PI
const fabrics=['#fffaf0','#fffaf0','#ffe59d','#ffe8b6','#fff1da','#fff5e9']
const faceIndex=id=>id<6?id%3:id-3
const makeSkin=(kind)=>{
 const canvas=document.createElement('canvas')
 canvas.width=1536;canvas.height=768
 const c=canvas.getContext('2d')
 c.scale(1.5,1.5)
 c.fillStyle=fabrics[kind]
 c.fillRect(0,0,1024,512)
 const ellipse=(x,y,w,h,color,turn=0)=>{
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,turn,0,pi*2);c.fill()
 }
 const line=(color,width,draw)=>{
  c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();draw();c.stroke()
 }
 if(kind===5){
  c.fillStyle='#968887'
  c.beginPath();c.moveTo(0,0);c.lineTo(1024,0);c.lineTo(1024,228);c.lineTo(450,228)
  c.bezierCurveTo(366,228,313,158,256,163)
  c.bezierCurveTo(198,157,160,228,0,228);c.fill()
 }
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
 if(kind===4){
  ellipse(256,287,14,10,ink)
  line(ink,4,()=>{c.moveTo(256,291);c.lineTo(256,300)})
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
   const cloth=data[i+1]>100
   const wind=tilt+.23*Math.sin(x*.038+y*.019)
   const neighbour=nap[(x+(wind>0?1:w-1))%w]
   const tuft=nap[x]=.84*(nap[x]+(neighbour-nap[x])*Math.abs(wind))+random()
   const stitch=Math.sin((y+.36*x)*1.73)
   const grain=cloth?tuft*9+random()*10:stitch*10+random()*6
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
 const geo=new T.SphereGeometry(1,56,36)
 const pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  const seam=Math.exp(-(z*z)*200)*.023
  const dart=head&&z>0&&y>.25?.016*Math.exp(-((Math.abs(x)-.78+.35*(y-.63))**2)*145-((y-.66)**2)*12):0
  const width=1-(head?.12:.145)*y+.065*y*y-seam
  const cheek=head&&z>0?.048*Math.exp(-((Math.abs(x)-.5)**2+(y+.22)**2)*13):0
  const eye=head&&z>0?.029*Math.exp(-((Math.abs(x)-.382)**2+(y+.08)**2)*72):0
  pos.setXYZ(i,x*width,y*(1.05-.05*y*y),z*(1-.068*y-seam+cheek-eye-dart))
 }
 geo.computeVertexNormals()
 // Weld the normal at the UV seam without wrapping the embroidery across it.
 const normals=geo.attributes.normal
 for(let j=0;j<=36;j++){
  const i=j*57,u=i+56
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
const faces=fabrics.slice(0,document.body.hasAttribute('data-trial')?6:3).map((_,i)=>new T.MeshPhongMaterial({...makeSkin(i),vertexColors:true,shininess:6,specular:0x151010}))
const cloth=new T.MeshPhongMaterial({color:0xfffaf3,vertexColors:true,shininess:5,specular:0x100f0e})
const torsos=fabrics.map(color=>{const m=cloth.clone();m.color.set(color);return m})
export function sew(parent,id){
 const kind=faceIndex(id)
 const face=new T.Mesh(head,faces[kind])
 face.position.y=.214;face.scale.set(.711,.613,.616)
 const torso=new T.Mesh(body,torsos[kind])
 torso.position.y=-.38;torso.scale.set(.49,.482,.443)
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
    vec3 nap=fract(floor(thread*vec3(83.,38.,77.)+vec3(thread.y*17.,0.,thread.x*9.))*.1031);
    nap+=dot(nap,nap.yzx+33.33);
    float tuft=fract((nap.x+nap.y)*nap.z)-.5;
    float visiblePile=1.-smoothstep(.012,.04,length(fwidth(thread)));
    float pile=pow(clamp(grazing,0.,1.),2.8)*(.14+.06*tuft*visiblePile);
    vec3 bounce=vec3(1.,.94,.85)*pile;
    outgoingLight=(outgoingLight*(.93+.085*tuft*visiblePile)+bounce)*max(.16,occlusion);
    #include <opaque_fragment>
   `)
  }
  material.needsUpdate=true
 }
}

// Each stuffed part is made from a single, continuous panel. Colour changes are
// sewn onto its surface so the inner ear cannot stick out in a profile view.
const details=new T.MeshPhongMaterial({vertexColors:true,shininess:4,specular:0x0a0908})
const patterns=new Map(), decor=new Map(), fibers=new Map()
function pattern(part){
 if(patterns.has(part))return patterns.get(part)
 const n=part==='bead'?12:32
 const geo=new T.SphereGeometry(1,n,n/2+4),p=geo.attributes.position
 const colors=[]
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  let width=1,depth=1,tint=1
  if(part==='heart'){
   const u=Math.abs(x)
   p.setXYZ(i,x*(.87+.49*y),y*.86+.27*u-.39*Math.exp(-35*x*x)*Math.max(y,0)-.12*y*y,z*.92)
   colors.push(1,1,1)
   continue
  }
  if(part==='cat'){
   width=1-.44*y-.08*y*y
   depth=1-.21*y
  }else if(part==='bunny'){
   width=1-.12*y
   depth=1-.08*y
  }else if(part==='bow'){
   width=1+.09*y
   depth=1-.34*Math.exp(-((y-.08)**2)*35)*(1-Math.abs(x))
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
  p.setXYZ(i,x*width,y,z*depth)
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
  const count=o.geometry===head?5300:o.geometry===body?1400:o.scale.x>.12?350:0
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
   const headPart=o.geometry===head
   if(headPart&&v.z>.42&&v.y<.4&&v.y>-.48)continue
   const blue=kind===1&&v.y>(v.z>.1?.78-.43*Math.abs(v.x):.28)
   const tint=headPart?new T.Color(blue?0x9cc7ee:fabrics[kind]):o.userData.tint||o.material.color
   v.applyMatrix4(o.matrix);n.applyMatrix3(matrix).normalize()
   directions.push(n.x,n.y,n.z,n.x,n.y,n.z)
   const len=(.005+.010*rand())*(o.scale.x<.16?.45:1)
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
function careLabel(vertices,normals,colors,indices,side){
 const rows=32,cols=10
 for(const face of [-1,1]){
  const offset=vertices.length/3
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,t=j/rows,bend=t*1.18
   const x=.393+.32*Math.sin(bend)+.038*(u-.5)
   const y=-.595-.195*(1-Math.cos(bend))+.036*(u-.5)
   const z=.095+.154*(u-.5)+.04*t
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
  fibers.set(id,pile(parent.children.filter(o=>o.isMesh),faceIndex(id)))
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
  careLabel(vertices,normals,colors,indices,id%2?1:-1)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  decor.set(id,geo)
 }
 parent.remove(...parts)
 parent.add(new T.Mesh(decor.get(id),details),new T.LineSegments(fibers.get(id),strands))
}
