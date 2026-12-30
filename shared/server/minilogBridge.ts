import { requireSession, sessionFor, sha256Hex, startSession, type UserName } from './auth';
import { json, readJson, type HubContext, type D1Database } from './d1';
import { ensureHubSchema } from './schema';

const hub='https://minihub.pages.dev';
const log='https://mini-log.pages.dev';
const hex = (v: unknown): v is string => typeof v==='string' && /^[0-9a-f]{64}$/.test(v);
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n=>n.toString(16).padStart(2,'0')).join('');
const cookie = (key: string) => `__Host-miniLogFlow=${key}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${key?180:0}`;
const trusted = (r: Request, site: string) => new URL(r.url).origin===site && r.headers.get('origin')===site;
const denied = () => json({error:'로그인을 다시 시작해 주세요.'},403);

async function prepare(db:D1Database) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS hub_minilog_grants (
    digest TEXT PRIMARY KEY, challenge TEXT NOT NULL, user TEXT NOT NULL, expires INTEGER NOT NULL
  )`).run();
}

// 허브 세션으로만 발급한다. 주소에는 원문 세션이나 로그인 코드를 싣지 않는다.
export async function issueForLog(ctx:HubContext) {
  if(!trusted(ctx.request,hub)) return denied();
  const auth=await requireSession(ctx,'hub');
  if(auth instanceof Response) return auth.status===401 ? json({code:null}) : auth;
  const challenge=(await readJson(ctx.request))?.challenge;
  if(!hex(challenge)) return denied();
  const {session,db}=auth;
  const code=random();
  await prepare(db);
  await db.batch([
    db.prepare('DELETE FROM hub_minilog_grants WHERE user=? AND expires<=?').bind(session.user,Date.now()),
    db.prepare('INSERT INTO hub_minilog_grants VALUES(?,?,?,?)').bind(await sha256Hex(code),challenge,session.user,Date.now()+60000)
  ]);
  return json({code});
}

export async function logBridge({request,env}:HubContext) {
  if(!trusted(request,log)||!env.DB) return denied();
  const body=await readJson(request);
  if(body?.action==='start'){
    const key=random();
    return json({challenge:await sha256Hex(key)},200,{'set-cookie':cookie(key)});
  }
  const key=request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-miniLogFlow=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(body?.action!=='finish'||!key||!hex(body.code)) return denied();
  const db=env.DB;
  await ensureHubSchema(db);
  await prepare(db);
  const grant=await db.prepare('DELETE FROM hub_minilog_grants WHERE digest=? AND challenge=? AND expires>? RETURNING user')
    .bind(await sha256Hex(body.code),await sha256Hex(key),Date.now()).first<{user:UserName}>();
  if(!grant||!['C','D'].includes(grant.user)) return denied();
  const current=await sessionFor(request,db,'minilog');
  // 다른 탭에서 먼저 로그인한 경우 계정을 바꾸지 않는다.
  if(current && current.user!==grant.user) return json({error:'다른 계정이 열려 있어요. 먼저 로그아웃하세요.'},409);
  const response=current ? json({user:current.user}) : await startSession(db,request,grant.user,'minilog');
  response.headers.append('set-cookie',cookie(''));
  return response;
}
