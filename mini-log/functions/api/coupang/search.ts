import { json, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { cleanKeyword, coupangKey, searchProducts } from '../../_coupang';

// GET /api/coupang/search?q= → { items } : 내 파트너스 키로 쿠팡 공식 상품 검색(같은 검색어는 1시간 저장)
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const q = cleanKeyword(new URL(ctx.request.url).searchParams.get('q'));
  if (!q) return json({ error: '찾을 상품 이름을 적어 주세요.' }, 400);
  const key = await coupangKey(ctx.env, auth.db, auth.session.user);
  if (!key) return json({ error: '이 계정의 쿠팡 파트너스 키가 필요해요.', code: 'no_key' }, 409);
  const r = await searchProducts(ctx.env, auth.db, auth.session.user, key, q);
  return Array.isArray(r) ? json({ items: r }) : json({ error: r.error }, r.status);
};
