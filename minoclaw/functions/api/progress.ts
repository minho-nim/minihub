import { json, readJson } from '../../../shared/server/d1';
import type { Context } from '../_middleware';

const integer=(x:unknown,max:number)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=max;
const machine=(x:unknown)=>integer(x,3);
function parse(value:unknown){
  if(!value||typeof value!=='object')return;
  const {points,owned,selected,collection,lighting,skins}=value as Record<string,unknown>;
  if(!integer(points,100000000)||!Array.isArray(owned)||owned.length>4||!owned.every(machine)||
    !owned.includes(0)||!owned.includes(selected)||!machine(selected))return;
  if(!Array.isArray(skins)||skins.length>4||!skins.every(machine)||!skins.includes(0)||
    !skins.includes(lighting)||!machine(lighting))return;
  if(!Array.isArray(collection)||collection.length>500)return;
  const entries=[];
  for(const entry of collection){
    if(!Array.isArray(entry)||entry.length!==2)return;
    const [name,count]=entry;
    if(typeof name!=='string'||!name.length||name.length>48||/[<>&"'\x00-\x1f]/.test(name)||
      !integer(count,10000000)||!count)return;
    entries.push([name,count]);
  }
  const state={points,owned,selected,collection:entries,lighting,skins};
  const {shelves}=value as Record<string,unknown>;
  if(shelves===undefined)return state;
  if(!Array.isArray(shelves)||!shelves.length||shelves.length>520||shelves.length%20)return;
  const counts=entries.map(entry=>Number(entry[1]));
  for(const i of shelves){
    if(i===-1)continue;
    if(!integer(i,entries.length-1)||--counts[i]<0)return;
  }
  return {...state,shelves};
}

export async function onRequest({request,data,env}:Context){
  const db=env.DB!, user=data.session.user;
  await db.prepare('CREATE TABLE IF NOT EXISTS minoclaw_progress (user TEXT PRIMARY KEY, revision INTEGER NOT NULL, state TEXT NOT NULL)').run();
  if(request.method==='GET'){
    const row=await db.prepare('SELECT revision,state FROM minoclaw_progress WHERE user=?')
      .bind(user).first<{revision:number;state:string}>();
    return json({user,revision:row?.revision??0,state:row?JSON.parse(row.state):null});
  }
  if(request.method!=='PUT')return json({error:'지원하지 않는 요청입니다.'},405);
  if(Number(request.headers.get('content-length'))>60000)return json({error:'저장 용량 초과'},413);
  const body=await readJson(request);
  if(body?.forUser!==user)return json({error:'계정이 바뀌었어요.'},403);
  const state=parse(body.state);
  if(!state||!integer(body.revision,1e9))return json({error:'저장 기록을 확인해 주세요.'},400);
  const result=await (body.revision===0
    ?db.prepare('INSERT INTO minoclaw_progress(user,revision,state) VALUES (?,1,?) ON CONFLICT(user) DO NOTHING RETURNING revision').bind(user,JSON.stringify(state))
    :db.prepare('UPDATE minoclaw_progress SET state=?, revision=revision+1 WHERE user=? AND revision=? RETURNING revision').bind(JSON.stringify(state),user,body.revision)
  ).first();
  return result?json(result):json({error:'다른 기기에 더 최근 기록이 있어요.'},409);
}
