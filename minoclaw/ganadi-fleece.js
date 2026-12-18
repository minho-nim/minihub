import * as T from 'three'

// One tile for all colours. Short strokes lean together in small bunches.
// The mip chain averages the strokes before they shrink below a pixel.
let swatch
function pileTexture(){
 if(swatch)return swatch
 const n=128,data=new Uint8Array(n*n),noise=new Float32Array(n*n)
 let seed=319
 for(let i=0;i<noise.length;i++)noise[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5
 const sample=(x,y)=>noise[((y+n)%n)*n+(x+n)%n]
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const slant=.78*Math.sin((x*3+y)*Math.PI*2/n)+.3*Math.sin((x-y*4)*Math.PI*2/n)
  let stroke=0
  for(let j=-3;j<=3;j++){
   const u=x+j*slant,k=Math.floor(u)
   stroke+=((1-u+k)*sample(k,y+j)+(u-k)*sample(k+1,y+j))*(4-Math.abs(j))
  }
  data[y*n+x]=T.MathUtils.clamp(128+stroke*23+sample(x,y)*54,0,255)
 }
 swatch=new T.DataTexture(data,n,n,T.RedFormat)
 swatch.wrapS=swatch.wrapT=T.RepeatWrapping
 swatch.magFilter=T.LinearFilter;swatch.minFilter=T.LinearMipmapLinearFilter
 swatch.generateMipmaps=true;swatch.needsUpdate=true
 return swatch
}

const coats=new WeakMap()
function coat(material,pattern){
 const prepare=material.onBeforeCompile.bind(material)
 const base=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>base+'-ganadi-'+pattern
 material.onBeforeCompile=(shader,renderer)=>{
  prepare(shader,renderer)
  shader.uniforms.puppyPile={value:pileTexture()}
  const vary='varying vec4 coatRest; varying vec3 coatAxis; varying float coatScale;\n'
  shader.vertexShader=vary+(pattern?'attribute vec4 napRest;\n':'')+
   shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    coatRest=${pattern?'napRest':'vec4(position,.6)'};
    coatAxis=normal;
    coatScale=projectionMatrix[1][1]*length(modelMatrix[0].xyz)/max(1.,-(viewMatrix*modelMatrix[3]).z);
   `)
  shader.fragmentShader=vary+'uniform sampler2D puppyPile;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 axis=coatAxis*coatAxis;
   axis/=max(.0001,dot(axis,vec3(1.)));
   vec3 at=coatRest.xyz*${pattern?'1.54':'0.91'};
   // Use the undeformed cut, so the pile moves with the ears and paws.
   // At a distance the fine mip is nearly uniform. Fade just the
   // microscopic grain while retaining both broad layers of nap.
   float detail=smoothstep(.055,.115,coatScale);
   float grain=0.;
   if(detail>0.){
    grain=detail*(dot(axis,vec3(texture2D(puppyPile,at.zy).r,
     texture2D(puppyPile,at.xz).r,texture2D(puppyPile,at.xy).r))-.502);
   }
   float clumps=texture2D(puppyPile,vec2(at.x+.48*at.z,at.y-.46*at.z)*.32).r-.502;
   float pileMask=coatRest.a;
   ${pattern?'':'pileMask*=smoothstep(.22,.76,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));'}
   // Broad, directional tufts stay visible after the fine fibres mip out.
   float tufts=texture2D(puppyPile,vec2(at.x-.33*at.z,at.y+.29*at.z)*.14).r-.502;
   diffuseColor.rgb*=1.+pileMask*(.76*grain+.34*clumps+.21*tufts);
  `)
 }
 material.userData.ganadiPile=pattern
 return material
}
export function brushedGanadi(source,pattern){
 if(!coats.has(source))coats.set(source,new Map())
 const byCut=coats.get(source)
 if(!byCut.has(pattern)){
  const m=source.clone()
  m.onBeforeCompile=source.onBeforeCompile
  byCut.set(pattern,coat(m,pattern))
 }
 return byCut.get(pattern)
}

// A rotating prize shares the nap, but never the other machine's jaw uniforms.
export function hangingFabric(source){
 const m=source.clone(),pattern=source.userData.ganadiPile
 return pattern===undefined?m:coat(m,pattern)
}
