// Metadata only. No artwork downloads or automatic publication.
const targets=[
 ['pokeapi',25,'피카츄'],['pokeapi',7,'꼬부기'],['pokeapi',133,'이브이'],
 ['digi-api','Agumon','아구몬'],['digi-api','Gabumon','파피몬'],['digi-api','Patamon','파닥몬']
]
for(const [provider,slug,name] of targets){
 const url=provider==='pokeapi'?'https://pokeapi.co/api/v2/pokemon/':'https://digi-api.com/api/v1/digimon/'
 try{
  const res=await fetch(url+slug,{signal:AbortSignal.timeout(12000)})
  if(!res.ok)throw Error('HTTP '+res.status)
  const data=await res.json()
  const art=provider==='pokeapi'?data.sprites?.other?.['official-artwork']?.front_default:data.images?.[0]?.href
  if(!Number.isInteger(data.id)||!data.name)throw Error('응답 형식 확인 필요')
  console.log(JSON.stringify({provider,id:data.id,name,sourceName:data.name,hasImage:!!art}))
 }catch(error){console.error(name,error.message);process.exitCode=1}
}
