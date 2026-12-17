import rooftop from './rooftop.webp'
import {lightAt,weatherAt} from './sky.js'

export function arcade(host){
 // The trial starts as soon as its script is ready. Late weather only
 // updates the background, never the game or the current pile.
 const read=()=>JSON.parse(host.dataset.seoul||document.getElementById('trialForecast')?.dataset.seoul||'[]')
 let forecast=read()
 if(!forecast.length&&document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',()=>{forecast=read();refresh()},{once:true})
 }
 const shop=document.createElement('div')
 shop.className='rooftop'
 host.append(shop)
 function refresh(){
  if(document.hidden)return
  const now=Date.now()
  const {day,gold,morning}=lightAt(now)
  const {cloud,fall,fog,intensity}=weatherAt(forecast,now)
  const warm=gold*(1-cloud)
  const sky=morning?'255,196,152':'252,129,84'
  const tint=(r,g,b,a)=>'rgba('+[r,g,b,a].join(',')+')'
  const light=tint(99,175,229,.61*day*(1-warm))
  const shade=tint(6,17,54,.62*(1-day)*(1-warm))
  const mist=tint(161,176,190,cloud*(fog?.56:.3)*(.5+day*.5))
  const glow='rgba('+sky+','+warm*.22+')'
  shop.style.backgroundImage='linear-gradient(#1014278c,transparent 24%,transparent 58%,#080d2399),'+
   'linear-gradient(transparent,'+mist+' 50%,transparent 88%),'+
   'linear-gradient('+light+','+glow+' 48%,transparent 73%),'+
   'linear-gradient('+shade+','+shade+'),url("'+rooftop+'")'
  shop.style.filter='blur(3px) saturate('+(.78-cloud*.49)+') brightness('+(.74+.19*day-.07*cloud)+')'
  host.dataset.fall=fall
  host.style.setProperty('--fall',String(.15+intensity*.23))
 }
 refresh()
 setInterval(refresh,60000)
 document.addEventListener('visibilitychange',refresh)
}
