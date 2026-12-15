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
  const fiber=(seed/4294967296-.5)*22+(pix.data[i]<100?Math.sin(i*.32)*9:0)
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
  const width=1-(head?.112:.165)*y+.05*y*y-seam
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
 return geo
}
const head=panel(true),body=panel(false)
const faces=[0,1,2].map(i=>new T.MeshPhongMaterial({map:makeSkin(i),shininess:6,specular:0x151010}))
const cloth=new T.MeshPhongMaterial({color:0xfffaf3,shininess:5,specular:0x100f0e})
const yellow=cloth.clone();yellow.color.setHex(0xffe49e)
export function sew(parent,kind){
 const face=new T.Mesh(head,faces[kind])
 face.position.y=.214;face.scale.set(.711,.613,.616)
 const torso=new T.Mesh(body,kind===2?yellow:cloth)
 torso.position.y=-.38;torso.scale.set(.49,.482,.443)
 parent.add(face,torso)
}
export function shadePlush(centers){
 for(const material of [...faces,cloth,yellow]){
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
    vec3 v=fract(floor(thread*192.)*.1031);
    v+=dot(v,v.yzx+33.33);
    float fleck=fract((v.x+v.y)*v.z)-.5;
    float pile=pow(grazing,2.6)*(.30+.17*fleck);
    outgoingLight=(outgoingLight*(.94+.16*fleck)+vec3(1.,.96,.92)*pile)*occlusion;
    #include <opaque_fragment>
   `)
  }
  material.needsUpdate=true
 }
}
