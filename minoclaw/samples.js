import bouquet from './assets/bouquet.png'
import heart from './assets/heart.png'
import {inflate} from './workshop.js'

// Coordinates in each square product shot. Each bump follows the photographed
// muzzle, feet, paws and accessory, independent of the overall silhouette.
const details=[
 [[.50,.35,.15,.12],[.50,.66,.24,.28],[.29,.67,.105,.09],[.66,.67,.105,.09],[.17,.86,.14,.14],[.81,.86,.14,.14]],
 [[.50,.50,.13,.09],[.50,.72,.235,.18],[.28,.68,.09,.09],[.72,.68,.09,.09],[.29,.89,.11,.1],[.71,.89,.11,.1]]
]
export async function examples(){
 return Promise.all([bouquet,heart].map(async (src,i)=>{
  const im=new Image();im.src=src;await im.decode()
  const mask=document.createElement('canvas');mask.width=mask.height=512
  const c=mask.getContext('2d')
  for(const [x,y,w,h] of details[i]){
   c.save();c.translate(512*x,512*y);c.scale(w*512,h*512)
   const grad=c.createRadialGradient(0,0,0,0,0,1)
   grad.addColorStop(0,'#000');grad.addColorStop(.55,'#000b');grad.addColorStop(1,'#0000')
   c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore()
  }
  return inflate(im,mask,.155,1.14,88)
 }))
}
