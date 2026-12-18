import type { Context } from '../_middleware'
import { sha256Hex, sameOrigin } from '../../../shared/server/auth'
import { json, type D1Database } from '../../../shared/server/d1'
import { roomSchema } from '../../src-migrations/rooms'

const lifetime = 45000, viewerTTL = 15000, maxBytes = 128 * 1024
const bad = () => json({error:'방 정보를 확인해 주세요.'},400)
const gone = () => json({error:'방이 닫혔거나 코드가 맞지 않아요.'},404)
const token = () => crypto.randomUUID().replaceAll('-','')
function roomCode(){
  // Discard the short final range so every eight-digit string is equiprobable.
  let n: number
  do { n=crypto.getRandomValues(new Uint32Array(1))[0] } while(n>=4200000000)
  return String(n%100000000).padStart(8,'0')
}

// The middleware also authenticates the session and checks the origin.
// Never put codes, credentials, or a player name in a URL.
export async function onRequest({request,env,data}:Context){
  if(request.method!=='POST')return json({error:'지원하지 않는 요청입니다.'},405)
  if(!data.session?.user)return json({error:'로그인이 필요합니다.'},401)
  if(!sameOrigin(request))return json({error:'다른 사이트에서는 사용할 수 없어요.'},403)
  return roomAction(request,env.DB!,data.session.user,false)
}

export async function roomAction(request:Request,db:D1Database,user:string,trial:boolean){
  const now=Date.now(),h=request.headers
  // Before cross-play, membership was promised. Old invitations stay member-only.
  const shared=trial||h.get('x-room-scope')==='shared'
  const invite=(code:string)=>sha256Hex(shared?'shared:'+code:code)
  const action=h.get('x-room-action'),id=h.get('x-room-id')??'',key=h.get('x-room-key')??''
  const length=Number(h.get('content-length')||0)
  if(length>maxBytes||length<0||!Number.isSafeInteger(length))return bad()
  const kicks=h.get('x-room-kicks')??'0'
  if(!/^[0-6]$/.test(kicks)||kicks!=='0'&&(!shared||!['publish','ping','watch'].includes(action??'')))return bad()
  if(action==='create'||action==='join'){
    if(length)return bad()
    if(action==='join'&&!/^[0-9]{8}$/.test(h.get('x-room-code')??''))return bad()
    await db.batch([...roomSchema.map(sql=>db.prepare(sql)),
      db.prepare('DELETE FROM minoclaw_room_kicks WHERE stamp<?').bind(now-3000)])
    if(trial){
      // Bound both creation and guessing across tabs. Only a short-lived
      // digest of the address is used. Expired guests never own saved games.
      const bucket='trial:'+await sha256Hex(h.get('cf-connecting-ip')||'local')
      if(!await allowAttempt(db,bucket,now))return json({error:'잠시 후 다시 입력해 주세요.'},429)
      await db.batch([
        db.prepare("DELETE FROM minoclaw_rooms WHERE user LIKE 'trial:%' AND expires<=?").bind(now),
        db.prepare("DELETE FROM minoclaw_viewers WHERE user LIKE 'trial:%' AND seen<?").bind(now-lifetime),
        db.prepare("DELETE FROM minoclaw_room_attempts WHERE user LIKE 'trial:%' AND start<?").bind(now-60000)
      ])
    }
    // Clean up this player's expired grants. Other accounts' records are private.
    await db.prepare('DELETE FROM minoclaw_viewers WHERE user=? AND seen<?').bind(user,now-lifetime).run()
    if(action==='create'){
      const code=roomCode(),host=token(),room=token()
      const row=await db.prepare(`INSERT INTO minoclaw_rooms(user,id,code_hash,host_hash,expires)
        VALUES(?,?,?,?,?) ON CONFLICT(code_hash) DO NOTHING
        ON CONFLICT(user) DO UPDATE SET id=excluded.id,code_hash=excluded.code_hash,
        host_hash=excluded.host_hash,expires=excluded.expires,packet=NULL,seq=0 RETURNING id`)
        .bind(user,room,await invite(code),await sha256Hex(host),now+lifetime).first()
      if(!row)return json({error:'새 코드를 다시 만들어 주세요.'},409)
      return json({code,id:room,key:host})
    }
    const code=h.get('x-room-code')??''
    // Rate-limit the join operation independently of hub sign-in.
    if(!trial&&!await allowAttempt(db,user,now))return json({error:'잠시 후 다시 입력해 주세요.'},429)
    const viewer=token()
    // The invitation grants access to one room only, never to the owner's data.
    const grant=await db.prepare(`INSERT INTO minoclaw_viewers(user,room,viewer_hash,seen)
      SELECT ?,id,?,? FROM minoclaw_rooms WHERE code_hash=? AND expires>?
      ON CONFLICT(user,room) DO UPDATE SET viewer_hash=excluded.viewer_hash,seen=excluded.seen RETURNING room`)
      .bind(user,await sha256Hex(viewer),now,await invite(code),now).first<{room:string}>()
    return grant?json({id:grant.room,key:viewer}):gone()
  }
  if(!/^[a-f0-9]{32}$/.test(id)||!/^[a-f0-9]{32}$/.test(key))return bad()
  const hash=await sha256Hex(key)
  if(action==='end'||action==='leave'){
    const remove=action==='end'?'DELETE FROM minoclaw_rooms WHERE user=? AND id=? AND host_hash=?':
      'DELETE FROM minoclaw_viewers WHERE user=? AND room=? AND viewer_hash=?'
    await db.prepare(remove).bind(user,id,hash).run()
    return json({ok:true})
  }
  const seq=Number(h.get('x-room-seq')??0)
  if(!Number.isSafeInteger(seq)||seq<0)return bad()
  // Commands carry only a capped hit count. The verified room and role
  // determine the recipient. Never send a player's identity to the peer.
  const inbox=shared?"(SELECT stamp||'.'||hits FROM minoclaw_room_kicks WHERE room=? AND recipient=? AND stamp>?)":"NULL"
  const params=shared?[id,hash,now-2500]:[]
  if(action==='publish'||action==='ping'){
    const write=action==='publish'
    if(write&&(!seq||length<32||h.get('content-type')!=='application/octet-stream'))return bad()
    const packet=write?await request.arrayBuffer():null
    if(packet&&packet.byteLength!==length)return bad()
    const row=await db.prepare(`UPDATE minoclaw_rooms SET expires=?,
      packet=CASE WHEN seq<? THEN ? ELSE packet END, seq=max(seq,?)
      WHERE user=? AND id=? AND host_hash=? AND expires>?
      RETURNING (SELECT count(*) FROM minoclaw_viewers WHERE room=? AND seen>?) AS viewers, ${inbox} AS hit`)
      .bind(now+lifetime,write?seq:0,packet,write?seq:0,user,id,hash,now,id,now-viewerTTL,...params)
      .first<{viewers:number;hit:string|null}>()
    if(!row)return gone()
    if(+kicks&&row.viewers===1){
      await db.prepare(`INSERT INTO minoclaw_room_kicks(room,recipient,stamp,hits)
        SELECT room,min(viewer_hash),?,? FROM minoclaw_viewers WHERE room=? AND seen>?
        GROUP BY room HAVING count(*)=1
        ON CONFLICT(room,recipient) DO UPDATE SET stamp=excluded.stamp,hits=excluded.hits WHERE stamp<?`)
        .bind(now,+kicks,id,now-viewerTTL,now-300).run()
    }
    return json({viewers:row.viewers},200,{'x-room-hit':row.hit??''})
  }
  if(action==='watch'){
    const row=await db.prepare(`SELECT r.seq,CASE WHEN r.seq>? THEN r.packet END AS packet,v.seen,${inbox} AS hit
      FROM minoclaw_viewers v JOIN minoclaw_rooms r ON r.id=v.room
      WHERE v.user=? AND v.room=? AND v.viewer_hash=? AND r.expires>?`)
      .bind(seq,...params,user,id,hash,now).first<{seq:number;hit:string|null;packet:ArrayBuffer|number[]|null;seen:number}>()
    if(!row)return gone()
    if(+kicks){
      await db.prepare(`INSERT INTO minoclaw_room_kicks(room,recipient,stamp,hits)
        SELECT id,host_hash,?,? FROM minoclaw_rooms WHERE id=? AND expires>?
        ON CONFLICT(room,recipient) DO UPDATE SET stamp=excluded.stamp,hits=excluded.hits WHERE stamp<?`)
        .bind(now,+kicks,id,now,now-300).run()
    }
    if(row.seen<now-5000)await db.prepare('UPDATE minoclaw_viewers SET seen=? WHERE user=? AND room=? AND viewer_hash=?')
      .bind(now,user,id,hash).run()
    const packet=Array.isArray(row.packet)?new Uint8Array(row.packet):row.packet
    return new Response(packet,{status:packet?200:204,headers:{
      'content-type':'application/octet-stream','cache-control':'private, no-store','x-room-seq':String(row.seq),'x-room-hit':row.hit??''
    }})
  }
  return bad()
}

async function allowAttempt(db:D1Database,user:string,now:number){
 const row=await db.prepare(`INSERT INTO minoclaw_room_attempts(user,start,attempts) VALUES(?,?,1)
   ON CONFLICT(user) DO UPDATE SET attempts=CASE WHEN start<? THEN 1 ELSE attempts+1 END,
   start=CASE WHEN start<? THEN excluded.start ELSE start END RETURNING attempts`)
   .bind(user,now,now-60000,now-60000).first<{attempts:number}>()
 return row&&row.attempts<=12
}
