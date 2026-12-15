import * as T from 'three'

// Surface coordinates follow the darts on a sewn plush. The front is at u=.25.
const pi=Math.PI
const makeSkin=(kind)=>{
 const canvas=document.createElement('canvas')
 canvas.width=1536;canvas.height=768
 const c=canvas.getContext('2d')
 c.scale(1.5,1.5)
 c.fillStyle=['#fffaf0','#fffaf0','#ffe59d'][kind]
 c.fillRect(0,0,1024,512)
 const ellipse=(x,y,w,h,color,turn=0)=>{
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,turn,0,pi*2);c.fill()
 }
 const line=(color,width,draw)=>{
  c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();draw();c.stroke()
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
  ellipse(x,y+1,17,22,'#7b494932')
  ellipse(x,y,15,20,ink)
  ellipse(x-3,y-8,6,5,'#fff')
  line('#fff3e9',3,()=>{c.moveTo(x-5,y+11);c.quadraticCurveTo(x,y+15,x+5,y+11)})
  const brow=256+side*59
  line(ink,5.4,()=>{c.moveTo(brow-13,217+side*2);c.quadraticCurveTo(brow,213,brow+12,218-side*2)})
 }
 if(kind===2){
  ellipse(256,306,10,13,ink);ellipse(256,309,7.3,8,'#f18583')
 }
 line(ink,5.7,()=>{
  c.moveTo(231,285);c.bezierCurveTo(234,301,248,298,256,287)
  c.bezierCurveTo(262,298,277,301,281,285)
 })
 // Embroidered threads and a shorter pile in the printed areas.
 const pix=c.getImageData(0,0,canvas.width,canvas.height)
 let seed=178
 for(let i=0;i<pix.data.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const fiber=(seed/4294967296-.5)*14+(pix.data[i]<100?Math.sin(i*.32)*9:0)
  for(let j=0;j<3;j++)pix.data[i+j]+=fiber
 }
 c.putImageData(pix,0,0)
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 return texture
}

function panel(head){
 const geo=new T.SphereGeometry(1,56,36)
 const pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  const seam=Math.exp(-(z*z)*350)*.014
  const width=1-(head?.12:.145)*y+.065*y*y-seam
  const cheek=head&&z>0?.048*Math.exp(-((Math.abs(x)-.5)**2+(y+.22)**2)*13):0
  const eye=head&&z>0?.029*Math.exp(-((Math.abs(x)-.382)**2+(y+.08)**2)*72):0
  pos.setXYZ(i,x*width,y*(1.05-.05*y*y),z*(1-.068*y-seam+cheek-eye))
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
const faces=[0,1,2].map(i=>new T.MeshPhongMaterial({map:makeSkin(i),vertexColors:true,shininess:6,specular:0x151010}))
const cloth=new T.MeshPhongMaterial({color:0xfffaf3,vertexColors:true,shininess:5,specular:0x100f0e})
const yellow=cloth.clone();yellow.color.setHex(0xffe49e)
export function sew(parent,kind){
 const face=new T.Mesh(head,faces[kind])
 face.position.y=.214;face.scale.set(.711,.613,.616)
 const torso=new T.Mesh(body,kind===2?yellow:cloth)
 torso.position.y=-.38;torso.scale.set(.49,.482,.443)
 parent.add(face,torso)
}
export function shadePlush(centers){
 for(const material of [...faces,cloth,yellow,details]){
  material.onBeforeCompile=shader=>{
   shader.uniforms.centers={value:centers}
   shader.vertexShader='uniform vec4 centers[32];varying float occlusion;varying vec3 thread;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    thread=position;
    vec3 p=(modelMatrix*vec4(position,1.)).xyz;
    vec3 n=normalize(mat3(modelMatrix)*normal);
    occlusion=1.;
    for(int i=0;i<32;i++){
     vec3 delta=centers[i].xyz-p;
     float d=length(delta);
     if(d>centers[i].w+.48)continue;
     float f=max(0.,dot(delta/max(.001,d),n));
     occlusion*=1.-.68*f*(1.-smoothstep(-.04,.48,d-centers[i].w));
    }
   `)
   shader.fragmentShader='varying float occlusion;varying vec3 thread;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
    vec3 v=fract(floor(thread*215.)*.1031);
    v+=dot(v,v.yzx+33.33);
    float fleck=fract((v.x+v.y)*v.z)-.5;
    vec3 nap=fract(floor(thread*vec3(67.,32.,73.)+vec3(thread.y*13.,0.,thread.x*9.))*.1031);
    nap+=dot(nap,nap.yzx+33.33);
    float tuft=fract((nap.x+nap.y)*nap.z)-.5;
    float pile=pow(grazing,2.5)*(.19+.12*fleck);
    outgoingLight=(outgoingLight*(.94+.135*fleck+.07*tuft)+vec3(1.,.96,.92)*pile)*occlusion;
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
const strands=new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.25,depthWrite:false})
function pile(parts,kind){
 const points=[],colors=[]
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
   const tint=headPart?new T.Color(blue?0x9cc7ee:kind===2?0xffe29a:0xfff8ee):o.userData.tint||o.material.color
   v.applyMatrix4(o.matrix);n.applyMatrix3(matrix).normalize()
   const len=(.004+.007*rand())*(o.scale.x<.16?.45:1)
   points.push(v.x,v.y,v.z,v.x+n.x*len+.004*(rand()-.5),v.y+n.y*len-.003,v.z+n.z*len)
   const gain=.64+rand()*.45
   for(const f of [gain*.74,gain])colors.push(tint.r*f,tint.g*f,tint.b*f)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 return geo
}
export function finish(parent,id){
 const parts=parent.children.filter(item=>item.material===details)
 if(!decor.has(id)){
  const vertices=[],normals=[],colors=[],indices=[]
  parent.children.forEach(o=>o.updateMatrix())
  fibers.set(id,pile(parent.children.filter(o=>o.isMesh),id%3))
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
