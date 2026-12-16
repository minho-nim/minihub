import * as T from 'three'
import flower from './stock/flower.png'
import ribbon from './stock/ribbon.png'
import bunny from './stock/bunny.png'
import approved from './stock/approved.json' with {type:'json'}
import {inflate} from './workshop.js'
import {styles} from './plush.js'

// Existing cabinet outfits keep their meshes and collection names.
export const references=[flower,ribbon,bunny]
export const legacyCount=styles.length
export const stock=[...styles.map(([name,fur,,mass],id)=>({
 name,fur,mass,reward:[10,10,15,10,15,15][id],src:references[id],model:null
})),...approved.map(item=>({...item,fur:0xffffff,mass:1,model:null}))]
export async function prepareStock(){
 const blank=document.createElement('canvas')
 const names=new Set(styles.map(s=>s[0]))
 for(const item of stock.slice(legacyCount)){
  if(names.has(item.name))throw Error('중복된 기본 인형 이름')
  names.add(item.name)
  const photo=new Image()
  photo.src=item.src
  await photo.decode()
  item.model=inflate(photo,blank,0,item.volume,96)
  item.mass=item.model.userData.mass
 }
}
export function instance(template){
 // Share immutable geometry and textures, never the per-prize springs.
 const model=new T.Mesh(template.geometry,template.material)
 model.userData={...template.userData,pads:template.userData.pads.map(p=>({
  ...p,world:p.world.clone(),delta:p.delta.clone(),load:p.load.clone(),v:p.v.clone()
 }))}
 return model
}
