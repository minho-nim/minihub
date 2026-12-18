// Cloudflare Pages streams the public Seoul forecast into the two game
// documents. The trial retains connect-src 'none' and never needs location.
declare class HTMLRewriter {
  on(selector:string,handler:{element(el:{setAttribute(key:string,value:string):void}):void}):HTMLRewriter
  transform(response:Response):Response
}
const source='https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&current=weather_code,cloud_cover,precipitation&hourly=weather_code,cloud_cover,precipitation&timezone=Asia%2FSeoul&forecast_hours=24&timeformat=unixtime'
type Weather={time:number,weather_code:number,cloud_cover:number,precipitation:number}
type Forecast={current:Weather,hourly:{[K in keyof Weather]:number[]}}
export function readings({current,hourly}:Forecast){
  const rows:number[][]=[]
  function add(time:number,code:number,cover:number,mm:number){
    if(Number.isSafeInteger(time)&&Number.isInteger(code)&&code>=0&&code<=99&&
       Number.isFinite(cover)&&cover>=0&&cover<=100&&Number.isFinite(mm)&&mm>=0)
      rows.push([time,code,cover,mm])
  }
  add(current.time,current.weather_code,current.cloud_cover,current.precipitation*4)
  for(let i=0;i<Math.min(24,hourly.time.length);i++){
    const time=hourly.time[i]
    if(time>current.time)add(time,hourly.weather_code[i],hourly.cloud_cover[i],hourly.precipitation[i])
  }
  return rows
}
async function forecast(){
  try{
    // Workers accepts manual and follow only. Reject 3xx via data.ok.
    const init:RequestInit & {cf:object}={
      signal:AbortSignal.timeout(1500),redirect:'manual',
      cf:{cacheEverything:true,cacheTtlByStatus:{'200-299':900,'400-599':0}}
    }
    const data=await fetch(source,init)
    return data.ok ? readings(await data.json() as Forecast) : []
  }catch{
    // A weather outage should leave the local sun cycle and game intact.
    return []
  }
}
export async function withSeoulSky(response:Response,stream=false){
  if(typeof HTMLRewriter==='undefined'||!response.ok||!response.headers.get('content-type')?.includes('text/html'))return response
  const pending=forecast()
  if(stream){
    // The header and async game script can stream before the forecast.
    // Await only at the last element, after all interactive markup.
    return new HTMLRewriter().on('#trialForecast',{async element(el){
      const rows=await pending
      if(rows.length)el.setAttribute('data-seoul',JSON.stringify(rows))
    }}).transform(response)
  }
  const rows=await pending
  if(!rows.length)return response
  return new HTMLRewriter().on('#sky',{element(el){
    el.setAttribute('data-seoul',JSON.stringify(rows))
  }}).transform(response)
}
