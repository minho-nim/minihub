import { json, readJson, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { coupangKey, readCoupangPair, saveCoupangKey } from '../../_coupang';

// 쿠팡 파트너스 키(계정별) — GET → { connected, from } · PUT { access_key, secret_key } · DELETE. 키 값은 돌려주지 않는다.
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const key = await coupangKey(ctx.env, auth.db, auth.session.user);
  return json({ connected: !!key, from: key?.from ?? null });
};
export const onRequestPut = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const body = await readJson(ctx.request);
  const pair = readCoupangPair(body?.access_key, body?.secret_key);
  if (!pair) return json({ error: 'Access Key와 Secret Key를 파트너스 화면에서 그대로 복사해 넣어 주세요.' }, 400);
  if (!(await saveCoupangKey(ctx.env, auth.db, auth.session.user, pair.access, pair.secret))) return json({ error: '키를 안전하게 저장할 설정(CRED_KEY)이 아직 없어요.' }, 503);
  return json({ connected: true, from: 'saved' });
};
export const onRequestDelete = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  await auth.db.prepare("DELETE FROM minilog_creds WHERE user = ? AND provider = 'coupang'").bind(auth.session.user).run();
  await auth.db.prepare('DELETE FROM minilog_coupang_cache WHERE user = ?').bind(auth.session.user).run();
  const key = await coupangKey(ctx.env, auth.db, auth.session.user);
  return json({ connected: !!key, from: key?.from ?? null });
};
