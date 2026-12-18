import { sha256Hex } from '../../../shared/server/auth'
import { json, type HubContext } from '../../../shared/server/d1'
import { roomAction } from './rooms'

// Anonymous guests have a per-worker identity, never a hub session. Each
// operation also requires the invitation or the role key issued for that room.
export async function onRequest({request,env}:HubContext){
 const h=request.headers
 if(request.method!=='POST')return json({error:'지원하지 않는 요청입니다.'},405)
 if(h.get('origin')!==new URL(request.url).origin)return json({error:'같은 사이트에서만 사용할 수 있어요.'},403)
 const guest=h.get('x-trial-guest')??''
 if(!/^[a-f0-9]{64}$/.test(guest)||h.has('cookie'))return json({error:'체험판에서 다시 시도해 주세요.'},403)
 if(!env.DB)return json({error:'잠시 후 다시 시도해 주세요.'},503)
 return roomAction(request,env.DB,'trial:'+await sha256Hex(guest),true)
}
