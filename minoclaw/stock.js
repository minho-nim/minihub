import {balance} from './sewn-patterns.js'
import {loadStitches} from './tailoring.js'
import pile from './stock/cloth/16.webp'
import tears from './stock/cloth/20.webp'
import {stockAdditions} from './lineup.js'
import * as T from 'three'
import approved from './stock/approved.json' with {type:'json'}
import {inflate} from './workshop.js'
import {styles} from './plush.js'

// Existing cabinet outfits keep their meshes and collection names.
export const legacyCount=styles.length
export const stock=[...styles.map(([name,fur,,mass],id)=>({
 name,fur,mass,reward:[10,10,15,10,15,15][id]??15,patternId:id,src:null,model:null
})),...stockAdditions.map((name,i)=>({name,patternId:legacyCount+i,src:null,fur:0xffffff,reward:15,mass:Math.max(.76,Math.min(1.32,Math.sqrt(balance(legacyCount+i).volume/.17))),model:null})),...approved.map(item=>({...item,fur:0xffffff,mass:1,model:null}))]
export async function prepareStock(items=stock){
 await Promise.all([loadStitches(16,pile),tears&&loadStitches(20,tears)])
 const blank=document.createElement('canvas')
 const names=new Set()
 for(const item of items){
  if(names.has(item.name))throw Error('중복된 기본 인형 이름')
  names.add(item.name)
  if(!item.src)continue
  const photo=new Image()
  photo.src=item.src
  await photo.decode()
  item.model=inflate(photo,blank,0,item.volume,80)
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
