// Store facts only. Refresh the bundle only when every identity matches.
import {writeFile,rename} from 'node:fs/promises'
import targets from './candidates.json' with {type:'json'}
const rows=[]
for(const {provider,id,name,sourceName} of targets){
 const pokemon=provider==='pokeapi'
 const endpoint=(pokemon?'https://pokeapi.co/api/v2/pokemon/':'https://digi-api.com/api/v1/digimon/')+id
 try{
  const res=await fetch(endpoint,{signal:AbortSignal.timeout(12000)})
  if(!res.ok)throw Error('HTTP '+res.status)
  const data=await res.json()
  if(data.id!==id||data.name!==sourceName)throw Error('식별자와 이름 확인 필요')
  const hasImage=!!(pokemon?data.sprites?.other?.['official-artwork']?.front_default:data.images?.[0]?.href)
  const info=pokemon?{
   types:data.types.map(t=>t.type.name),heightM:data.height/10,weightKg:data.weight/10
  }:{
   types:data.types.map(t=>t.type),levels:data.levels.map(t=>t.level),attributes:data.attributes.map(t=>t.attribute)
  }
  if(!info.types.length||Object.values(info).some(v=>Array.isArray(v)?!v.length||v.some(s=>typeof s!=='string'||!s):!Number.isFinite(v)))throw Error('기본 정보가 비어 있어요.')
  const row={provider,id,name,sourceName,endpoint,hasImage,...info}
  rows.push(row)
  console.log(JSON.stringify(row))
 }catch(error){console.error(name,error.message);process.exitCode=1}
}
if(process.argv.includes('--write')&&rows.length===targets.length){
 const output=new URL('./candidates.json',import.meta.url)
 const temp=new URL('./candidates.tmp',import.meta.url)
 await writeFile(temp,JSON.stringify(rows,null,2)+'\n')
 await rename(temp,output)
}
