import { json,readJson } from '../../../shared/server/d1';
import { studioSchema } from '../../src-migrations/studio';
import type { Context } from '../_middleware';

const valid=(v:unknown)=>typeof v==='string'&&/^data:image\/(png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(v);
const numeric=(v:unknown,max:number)=>typeof v==='number'&&v>=0&&v<=max;

export async function onRequest({env,data,request}:Context){
 const user=data.session.user,db=env.DB!;
 const url=new URL(request.url);
 if(url.searchParams.get('user')!==user)return json({error:'다시 로그인해 주세요.'},403);
 await db.prepare(studioSchema).run();
 const id=url.searchParams.get('id');
 if(!id&&request.method==='GET'){
  const list=await db.prepare('SELECT id,name FROM minoclaw_studio WHERE user=? ORDER BY created DESC').bind(user).all();
  return json({items:list.results});
 }
 if(!id||!/^[a-f0-9-]{36}$/.test(id))return json({error:'잘못된 인형 번호예요.'},400);
 if(request.method==='GET'){
  const row=await db.prepare('SELECT design FROM minoclaw_studio WHERE user=? AND id=?').bind(user,id).first<{design:string}>();
  return row?json(JSON.parse(row.design)):json({error:'인형을 찾을 수 없어요.'},404);
 }
 if(request.headers.get('origin')!==url.origin)return json({error:'출처를 확인해 주세요.'},403);
 if(request.method==='DELETE'){
  await db.prepare('DELETE FROM minoclaw_studio WHERE user=? AND id=?').bind(user,id).run();
  return json({ok:true});
 }
 if(request.method!=='PUT')return json({error:'지원하지 않는 요청이에요.'},405);
 const size=Number(request.headers.get('content-length'));
 if(!size||size>1700000)return json({error:'인형 파일이 너무 커요.'},413);
 const {name,amount,volume,src,mask,rank,views}=await readJson(request)??{};
 if(typeof name!=='string'||!name.trim()||name.length>40||!numeric(amount,.15)||!numeric(volume,1.35)||
    !numeric(rank,4)||!Number.isInteger(rank)||!valid(src)||!valid(mask)||(views!==undefined&&!valid(views)))
  return json({error:'인형 데이터를 확인해 주세요.'},400);
 const design=JSON.stringify({id,name,amount,volume,src,mask,rank,views});
 await db.prepare('INSERT INTO minoclaw_studio(user,id,name,design,created) VALUES(?,?,?,?,?) ON CONFLICT(user,id) DO UPDATE SET design=excluded.design,name=excluded.name,created=excluded.created')
  .bind(user,id,name,design,Date.now()).run();
 return json({ok:true});
}
