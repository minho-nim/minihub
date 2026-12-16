import {loadStitches} from '../tailoring.js'
window.loadStitches=loadStitches
import * as T from 'three';import {buildPlush} from '../plush.js';const canvas=document.createElement('canvas');const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});function group(p){const g=new T.Group();p.add(g);return g}function put(p,o,x,y,z){o.position.set(x,y,z);p.add(o)}
function portrait(id,size=512){
 const room=new T.Scene(),cam=new T.OrthographicCamera(-1.1,1.1,1.13,-1.07,.1,20)
 const figure=group(room)
 room.add(new T.HemisphereLight(0xfffaf6,0xfff8ef,1.92))
 put(room,new T.DirectionalLight(0xfff7ee,1.43),-3,6,5)
 put(room,new T.DirectionalLight(0xe9efff,1.33),5,5,-5)
 cam.position.set(0,.12,4);cam.lookAt(0,0,0)
 buildPlush(figure,id)
 figure.rotation.y=[-.19,.15,-.13,.17,-.1,.14,-.22,0,0,0,-.48,.14,-.15,.15,-.18][id]||0
 const bounds=new T.Box3().setFromObject(figure,true)
 const factor=Math.min(2.01/(bounds.max.x-bounds.min.x),1.935/(bounds.max.y-bounds.min.y))
 figure.scale.setScalar(factor)
 figure.position.set(-factor*(bounds.max.x+bounds.min.x)/2,(id===7?-.91:-.96)-factor*bounds.min.y,0)
 renderer.setSize(size,size,false);renderer.render(room,cam)
 return canvas.toDataURL('image/webp',.94)
}
window.picture=portrait
