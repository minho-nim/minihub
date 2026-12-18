// This worker is created only on "create" or "join". The guest proof lives
// only in this tab. Neither account cookies nor arbitrary URLs are accepted.
const guest=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('')
self.onmessage=async (event:MessageEvent)=>{
 const port=event.ports[0]
 const {headers,body}=event.data
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),8500)
 try{
  const r=await fetch('/api/trial-rooms',{method:'POST',credentials:'omit',mode:'same-origin',redirect:'error',
   cache:'no-store',headers:{...headers,'x-trial-guest':guest},body,signal:controller.signal,
   keepalive:['end','leave'].includes(headers['x-room-action'])})
  const bytes=await r.arrayBuffer()
  port.postMessage({bytes,status:r.status,seq:r.headers.get('x-room-seq'),hit:r.headers.get('x-room-hit')},[bytes])
 }catch{port.postMessage(null)}
 finally{clearTimeout(timer);port.close()}
}
export {}
