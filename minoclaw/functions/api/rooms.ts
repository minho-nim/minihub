import type { Context } from '../_middleware'
import { sha256Hex, sameOrigin } from '../../../shared/server/auth'
import { json } from '../../../shared/server/d1'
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
  const db=env.DB!,user=data.session.user,now=Date.now(),h=request.headers
  const action=h.get('x-room-action'),id=h.get('x-room-id')??'',key=h.get('x-room-key')??''
  const length=Number(h.get('content-length')||0)
  if(length>maxBytes||length<0||!Number.isSafeInteger(length))return bad()
  if(action==='create'||action==='join'){
    await db.batch(roomSchema.map(sql=>db.prepare(sql)))
    // Clean up this player's expired grants. Other accounts' records are private.
    await db.prepare('DELETE FROM minoclaw_viewers WHERE user=? AND seen<?').bind(user,now-lifetime).run()
    if(action==='create'){
      const code=roomCode(),host=token(),room=token()
      const row=await db.prepare(`INSERT INTO minoclaw_rooms(user,id,code_hash,host_hash,expires)
        VALUES(?,?,?,?,?) ON CONFLICT(code_hash) DO NOTHING
        ON CONFLICT(user) DO UPDATE SET id=excluded.id,code_hash=excluded.code_hash,
        host_hash=excluded.host_hash,expires=excluded.expires,packet=NULL,seq=0 RETURNING id`)
        .bind(user,room,await sha256Hex(code),await sha256Hex(host),now+lifetime).first()
      if(!row)return json({error:'새 코드를 다시 만들어 주세요.'},409)
      return json({code,id:room,key:host})
    }
    const code=h.get('x-room-code')??''
    if(!/^[0-9]{8}$/.test(code))return bad()
    // Rate-limit the join operation independently of hub sign-in.
    const attempt=await db.prepare(`INSERT INTO minoclaw_room_attempts(user,start,attempts) VALUES(?,?,1)
      ON CONFLICT(user) DO UPDATE SET attempts=CASE WHEN start<? THEN 1 ELSE attempts+1 END,
      start=CASE WHEN start<? THEN excluded.start ELSE start END RETURNING attempts`)
      .bind(user,now,now-60000,now-60000).first<{attempts:number}>()
    if(!attempt||attempt.attempts>12)return json({error:'잠시 후 다시 입력해 주세요.'},429)
    const viewer=token()
    // The invitation grants access to one room only, never to the owner's data.
    const grant=await db.prepare(`INSERT INTO minoclaw_viewers(user,room,viewer_hash,seen)
      SELECT ?,id,?,? FROM minoclaw_rooms WHERE code_hash=? AND expires>?
      ON CONFLICT(user,room) DO UPDATE SET viewer_hash=excluded.viewer_hash,seen=excluded.seen RETURNING room`)
      .bind(user,await sha256Hex(viewer),now,await sha256Hex(code),now).first<{room:string}>()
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
  if(action==='publish'||action==='ping'){
    const write=action==='publish'
    if(write&&(!seq||length<32||h.get('content-type')!=='application/octet-stream'))return bad()
    const packet=write?await request.arrayBuffer():null
    if(packet&&packet.byteLength!==length)return bad()
    const row=await db.prepare(`UPDATE minoclaw_rooms SET expires=?,
      packet=CASE WHEN seq<? THEN ? ELSE packet END, seq=max(seq,?)
      WHERE user=? AND id=? AND host_hash=? AND expires>?
      RETURNING (SELECT count(*) FROM minoclaw_viewers WHERE room=? AND seen>?) AS viewers`)
      .bind(now+lifetime,write?seq:0,packet,write?seq:0,user,id,hash,now,id,now-viewerTTL).first()
    return row?json(row):gone()
  }
  if(action==='watch'){
    const row=await db.prepare(`SELECT r.seq,CASE WHEN r.seq>? THEN r.packet END AS packet,v.seen
      FROM minoclaw_viewers v JOIN minoclaw_rooms r ON r.id=v.room
      WHERE v.user=? AND v.room=? AND v.viewer_hash=? AND r.expires>?`)
      .bind(seq,user,id,hash,now).first<{seq:number;packet:ArrayBuffer|number[]|null;seen:number}>()
    if(!row)return gone()
    if(row.seen<now-5000)await db.prepare('UPDATE minoclaw_viewers SET seen=? WHERE user=? AND room=? AND viewer_hash=?')
      .bind(now,user,id,hash).run()
    const packet=Array.isArray(row.packet)?new Uint8Array(row.packet):row.packet
    return new Response(packet,{status:packet?200:204,headers:{
      'content-type':'application/octet-stream','cache-control':'private, no-store','x-room-seq':String(row.seq)
    }})
  }
  return bad()
}
