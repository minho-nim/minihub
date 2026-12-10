import { json, readJson, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { credReady } from '../../_creds';
import { readSearchAdKey, saveSearchAdKey, searchAdKey } from '../../_kwScore';

// 네이버 검색광고 API 키(K-A, 계정별): GET → { connected, from, can_save } · PUT { customer_id, access_license, secret_key } · DELETE.
// 키 값은 돌려주지 않는다. 비밀 키는 암호화해 이 계정에만 저장한다.
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const key = await searchAdKey(ctx.env, auth.db, auth.session.user);
  return json({ connected: !!key, from: key?.from ?? null, can_save: await credReady(ctx.env) });
};
export const onRequestPut = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const body = await readJson(ctx.request);
  const k = readSearchAdKey(body?.customer_id, body?.access_license, body?.secret_key);
  if (!k) return json({ error: '고객 ID(숫자)·액세스라이선스·비밀키를 검색광고 API 화면에서 그대로 복사해 넣어 주세요.' }, 400);
  if (!(await saveSearchAdKey(ctx.env, auth.db, auth.session.user, k))) return json({ error: '키를 안전하게 저장할 설정(CRED_KEY)이 아직 없어요.' }, 503);
  return json({ connected: true, from: 'saved', can_save: true });
};
export const onRequestDelete = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const user = auth.session.user;
  await auth.db.prepare("DELETE FROM minilog_creds WHERE user = ? AND provider = 'naversearchad'").bind(user).run();
  await auth.db.prepare('DELETE FROM minilog_kw_cache WHERE user = ?').bind(user).run();
  await auth.db.prepare('DELETE FROM minilog_kw_daily WHERE user = ?').bind(user).run();
  const key = await searchAdKey(ctx.env, auth.db, user);
  return json({ connected: !!key, from: key?.from ?? null, can_save: await credReady(ctx.env) });
};
