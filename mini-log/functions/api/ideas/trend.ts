import { json, readJson, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { cleanTopic, naverKey, readKeyPair, saveNaverKey, trends, TREND_LIMITS } from '../../_naverApi';
import { credReady } from '../../_creds';

// GET /api/ideas/trend?topics=a,b → { connected, from, trends } · 키가 없으면 connected:false(화면은 데이터랩 바로가기)
// PUT { client_id, client_secret } → 이 계정 키 저장(암호화) · DELETE → 화면에서 넣은 키 지우기(비밀값으로 돌아감)
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const key = await naverKey(ctx.env, auth.db, auth.session.user);
  if (!key) return json({ connected: false, can_save: await credReady(ctx.env), trends: [] });
  const raw = new URL(ctx.request.url).searchParams.get('topics') ?? '';
  const topics = [...new Set(raw.split(',').map(cleanTopic).filter(Boolean))].slice(0, TREND_LIMITS.topics);
  const r = await trends(ctx.env, auth.db, auth.session.user, key, topics);
  if ('error' in r) return json({ connected: true, from: key.from, error: r.error }, r.status);
  return json({ connected: true, from: key.from, trends: r });
};

export const onRequestPut = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const body = await readJson(ctx.request);
  const pair = readKeyPair(`${typeof body?.client_id === 'string' ? body.client_id.trim() : ''}:${typeof body?.client_secret === 'string' ? body.client_secret.trim() : ''}`);
  if (!pair) return json({ error: 'Client ID와 Client Secret을 확인해 주세요.' }, 400);
  if (!(await saveNaverKey(ctx.env, auth.db, auth.session.user, pair.id, pair.secret))) return json({ error: '키를 저장할 준비가 안 됐어요(서버 암호화 키 없음).' }, 503);
  return json({ ok: true });
};

export const onRequestDelete = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  await auth.db.prepare("DELETE FROM minilog_creds WHERE user = ? AND provider = 'naverapi'").bind(auth.session.user).run();
  await auth.db.prepare('DELETE FROM minilog_trend_cache WHERE user = ?').bind(auth.session.user).run();
  return json({ ok: true });
};
