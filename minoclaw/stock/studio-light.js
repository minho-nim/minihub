import {loadStitches} from '../tailoring.js'
window.loadStitches=loadStitches
import * as T from 'three';import {buildPlush} from '../plush.js';const canvas=document.createElement('canvas');const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});function group(p){const g=new T.Group();p.add(g);return g}function put(p,o,x,y,z){o.position.set(x,y,z);p.add(o)}
export function studio(view=0){
 const room=new T.Scene(),cam=new T.OrthographicCamera(-1.1,1.1,1.13,-1.07,.1,20)
 const figure=group(room)
 room.add(new T.HemisphereLight(0xfffaf6,0xfff8ef,1.92))
 put(room,new T.DirectionalLight(0xfff7ee,1.43),-3,6,5)
 put(room,new T.DirectionalLight(0xe9efff,1.33),5,5,-5)
 cam.position.set(0,view===null?.12:0,4);cam.lookAt(0,0,0)
 return {room,cam,figure,renderer}
}
function portrait(id,size=512,view=null){
 const {room,cam,figure}=studio(view)
 buildPlush(figure,id)
 figure.rotation.y=[-.19,.15,-.13,.17,-.1,.14,-.22,0,0,0,-.48,.14,-.15,.15,-.18][id]||0
 if(view!==null)figure.rotation.y=view
 const bounds=new T.Box3().setFromObject(figure,true)
 const factor=Math.min(2.01/(view===null?bounds.max.x-bounds.min.x:Math.max(bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z)),1.935/(bounds.max.y-bounds.min.y))
 figure.scale.setScalar(factor)
 figure.position.set(-factor*(bounds.max.x+bounds.min.x)/2,(id===7?-.91:-.96)-factor*bounds.min.y,0)
 renderer.setSize(size,size,false);renderer.render(room,cam)
 return canvas.toDataURL('image/webp',.94)
}
window.picture=portrait

// All three panels share the same orthographic scale and floor line.
window.turnaround=(id,size=448)=>{
 const sheet=document.createElement('canvas')
 sheet.width=size*3;sheet.height=size
 const ctx=sheet.getContext('2d')
 for(const [i,angle] of [0,-Math.PI/2,Math.PI].entries()){
  portrait(id,size,angle)
  ctx.drawImage(canvas,i*size,0)
 }
 return sheet.toDataURL('image/webp',.93)
}
