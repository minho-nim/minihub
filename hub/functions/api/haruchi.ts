import { requireSession, sha256Hex } from '../../../shared/server/auth';
import { json, readJson, type HubContext, type D1Database } from '../../../shared/server/d1';

const hub = 'https://minihub.pages.dev';
const wallet = 'https://haruchi.pages.dev';
const hex = /^[a-f0-9]{64}$/;
async function prepare(db: D1Database) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS hub_haruchi_codes (
    digest TEXT PRIMARY KEY, user TEXT NOT NULL, challenge TEXT NOT NULL, purpose TEXT NOT NULL, expires INTEGER NOT NULL
  )`).run();
}

// 브라우저의 로그인 쿠키는 허브에서만 사용한다. 하루치 서버는 일회용 코드와 검증값을 함께 제시한다.
export const onRequestPost = async (ctx: HubContext) => {
  const { request, env } = ctx;
  if (new URL(request.url).origin !== hub || !env.DB) return json({ error: '운영 허브에서 열어주세요.' }, 403);
  const body = await readJson(request);
  if (body?.action === 'redeem') {
    const { code, verifier, purpose } = body;
    if (request.headers.has('Origin') || typeof code !== 'string' || !hex.test(code) ||
      typeof verifier !== 'string' || !hex.test(verifier) || !['login','summary'].includes(String(purpose))) return json({},403);
    const row = await env.DB.prepare(`DELETE FROM hub_haruchi_codes WHERE digest=? AND purpose=? AND challenge=? AND expires>? RETURNING user`)
      .bind(await sha256Hex(code),purpose,await sha256Hex(verifier),Date.now()).first<{user:string}>();
    return row ? json({user:row.user}) : json({},403);
  }
  const auth = await requireSession(ctx,'hub');
  if (auth instanceof Response) return auth;
  const { db, session } = auth;
  const purpose = body?.action;
  if (request.headers.get('Origin') !== hub || (purpose !== 'login' && purpose !== 'summary') ||
    body?.user !== session.user) return json({error:'계정을 다시 확인해 주세요.'},403);
  const verifier = crypto.randomUUID().replaceAll('-','') + crypto.randomUUID().replaceAll('-','');
  const challenge = purpose === 'summary' ? await sha256Hex(verifier) : body.challenge;
  if (typeof challenge !== 'string' || !hex.test(challenge)) return json({error:'연결을 다시 시작하세요.'},400);
  await prepare(db);
  const code = crypto.randomUUID().replaceAll('-','') + crypto.randomUUID().replaceAll('-','');
  await db.batch([
    db.prepare('DELETE FROM hub_haruchi_codes WHERE user=? AND expires<=?').bind(session.user,Date.now()),
    db.prepare('INSERT INTO hub_haruchi_codes VALUES(?,?,?,?,?)').bind(await sha256Hex(code), session.user, challenge, purpose, Date.now()+60000)
  ]);
  if (purpose === 'login') return json({code});
  try {
    const response = await fetch(wallet+'/api/hub/summary',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{'Content-Type':'application/json'},body:JSON.stringify({code,verifier})});
    if (!response.ok) throw Error();
    const data = await response.json() as Record<string, unknown>;
    if (data.linked === false) return json({linked:false});
    if (data.linked !== true || !Number.isSafeInteger(data.remaining) || !Number.isSafeInteger(data.pending) ||
        typeof data.week !== 'boolean') throw Error();
    return json({linked:true,week:data.week,remaining:data.remaining,pending:data.pending});
  } catch { return json({error:'하루치에 연결하지 못했어요. 잠시 뒤 다시 시도하세요.'},503); }
};
