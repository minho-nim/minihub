// The build reads reviewed, local API outputs only. Network access is never
// necessary to build the game, open a machine or restock a prize.
import sharp from 'sharp'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'

export async function pack(root){
 const rows=JSON.parse(await readFile(join(root,'approved.json'),'utf8'))
 if(!Array.isArray(rows)||rows.length>32)throw Error('기본 인형 목록을 확인해 주세요.')
 const seen=new Set(),names=new Set(),packed=[]
 let bytes=0
 for(const {provider,id,name,file,volume=1,reward=10} of rows){
  const key=provider+':'+id
  if(!['pokeapi','digi-api'].includes(provider)||!Number.isSafeInteger(id)||id<1||
   seen.has(key)||names.has(name)||typeof name!=='string'||!name.trim()||name.trim()!==name||
   name.length>48||/[<>&"'\x00-\x1f]/.test(name)||![10,15].includes(reward)||
   !Number.isFinite(volume)||volume<.65||volume>1.35||file!==provider+'-'+id+'.png')
    throw Error('기본 인형 정보 오류 '+key)
  seen.add(key);names.add(name)
  const image=sharp(await readFile(join(root,file)),{limitInputPixels:4096**2})
  const meta=await image.metadata()
  if(meta.format!=='png'||!meta.hasAlpha||meta.width!==meta.height||meta.width<256)
   throw Error(key+' 정사각형 투명 PNG가 필요해요.')
  const mask=await image.clone().resize(96,96).extractChannel('alpha').raw().toBuffer()
  const solid=mask.filter(x=>x>=66).length
  if(solid<200||solid>8200||mask.some((x,i)=>x>65&&(i<96||i>=96*95||i%96===0||i%96===95)))
   throw Error(key+' 인형 주위에 투명 여백이 필요해요.')
  const png=await image.resize(512).png().toBuffer()
  bytes+=png.length
  if(bytes>12*1024*1024)throw Error('기본 인형 파일 크기를 줄여 주세요.')
  packed.push({provider,id,name,volume,reward,src:'data:image/png;base64,'+png.toString('base64')})
 }
 return packed
}
