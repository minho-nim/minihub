import typeNames from './type-names.json' with {type:'json'}

const cache=new Map()

export async function lookup(id){
 if(cache.has(id))return cache.get(id)
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),5000)
 try{
  const res=await fetch('https://pokeapi.co/api/v2/pokemon/'+id+'/',{signal:controller.signal,referrerPolicy:'no-referrer'})
  if(!res.ok)throw Error()
  const data=await res.json()
  const types=data.types.map(t=>typeNames[t.type.url.split('/').filter(Boolean).pop()]).filter(Boolean)
  if(data.id!==id||!types.length||![data.height,data.weight].every(Number.isFinite))throw Error()
  const info=types.join(' · ')+'  /  '+data.height/10+' m  /  '+data.weight/10+' kg'
  cache.set(id,info)
  return info
 }finally{clearTimeout(timeout)}
}
