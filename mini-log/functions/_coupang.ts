// 쿠팡 파트너스 공식 Open API(소유자 결정 2026-11-30): 계정(C·D)마다 자기 파트너스 키(Access Key·Secret Key, 파트너스 화면에서 무료 발급).
// 쿠팡 사이트는 긁지 않는다(약관·robots). 상품 검색 결과의 링크는 이미 내 파트너스 링크라 그대로 원고에 넣고, 대가성 문구를 같이 붙인다.
// 키: 화면에서 넣은 값(minilog_creds 'coupang', 비밀은 암호화) → 없으면 Cloudflare 비밀값 COUPANG_C·D("AccessKey:SecretKey").
// 인증: Authorization: CEA algorithm=HmacSHA256, access-key=…, signed-date=yyMMddTHHmmssZ(UTC), signature=hex(HMAC-SHA256(secret, 날짜+메서드+경로+쿼리)).
// 검색 API는 시간당 부를 수 있는 횟수가 적어서 같은 검색어는 1시간 동안 저장해 둔 결과를 쓴다(minilog_coupang_cache).
import type { D1Database, HubEnv } from '../../shared/server/d1';
import type { UserName } from '../../shared/server/auth';
import { sealWith, unsealWith } from './_creds';

const BASE = 'https://api-gateway.coupang.com';
const SEARCH = '/v2/providers/affiliate_open_api/apis/openapi/products/search';
export const COUPANG_LIMITS = { keyword: 40, items: 10, cacheMs: 3600000 };

export interface CoupangKey { access: string; secret: string; from: 'saved' | 'secret' }
export interface CoupangItem { name: string; price: number; url: string; rocket: boolean; category: string }

export function readCoupangPair(access: unknown, secret: unknown): { access: string; secret: string } | null {
  const a = typeof access === 'string' ? access.trim() : '', s = typeof secret === 'string' ? secret.trim() : '';
  return /^[A-Za-z0-9-]{8,80}$/.test(a) && /^[A-Za-z0-9]{8,120}$/.test(s) ? { access: a, secret: s } : null;
}

export async function coupangKey(env: HubEnv, db: D1Database, user: UserName): Promise<CoupangKey | null> {
  const row = await db.prepare("SELECT login, secret FROM minilog_creds WHERE user = ? AND provider = 'coupang'").bind(user).first<{ login: string; secret: string }>();
  if (row) { const secret = await unsealWith(env, `${user}:coupang`, row.secret); if (secret) return { access: row.login, secret, from: 'saved' }; }
  const raw = (env as Record<string, unknown>)[`COUPANG_${user}`];
  if (typeof raw === 'string' && raw.includes(':')) { const p = readCoupangPair(raw.slice(0, raw.indexOf(':')), raw.slice(raw.indexOf(':') + 1)); if (p) return { ...p, from: 'secret' }; }
  return null;
}

export async function saveCoupangKey(env: HubEnv, db: D1Database, user: UserName, access: string, secret: string) {
  const sealed = await sealWith(env, `${user}:coupang`, secret);
  if (!sealed) return false;
  await db.prepare("INSERT INTO minilog_creds (user, provider, login, secret, updated_at) VALUES (?, 'coupang', ?, ?, ?) ON CONFLICT(user, provider) DO UPDATE SET login = excluded.login, secret = excluded.secret, updated_at = excluded.updated_at")
    .bind(user, access, sealed, Date.now()).run();
  await db.prepare('DELETE FROM minilog_coupang_cache WHERE user = ?').bind(user).run();
  return true;
}

/** yyMMddTHHmmssZ (UTC) */
export const signedDate = (now = Date.now()) => new Date(now).toISOString().replace(/^\d{2}(\d{2})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2}).*$/, '$1$2$3T$4$5$6Z');
export async function authorization(key: { access: string; secret: string }, method: string, path: string, query: string, now = Date.now()) {
  const date = signedDate(now);
  const mac = await crypto.subtle.importKey('raw', new TextEncoder().encode(key.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', mac, new TextEncoder().encode(`${date}${method}${path}${query}`)));
  return `CEA algorithm=HmacSHA256, access-key=${key.access}, signed-date=${date}, signature=${[...sig].map(b => b.toString(16).padStart(2, '0')).join('')}`;
}

export const cleanKeyword = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, COUPANG_LIMITS.keyword) : '');
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** 상품 검색(10개까지). 링크는 쿠팡 https 주소만 남긴다 */
export async function searchProducts(env: HubEnv, db: D1Database, user: UserName, key: CoupangKey, keyword: string, now = Date.now()): Promise<CoupangItem[] | { error: string; status: number }> {
  const cached = await db.prepare('SELECT data, fetched_at FROM minilog_coupang_cache WHERE user = ? AND keyword = ?').bind(user, keyword).first<{ data: string; fetched_at: number }>();
  if (cached && now - cached.fetched_at < COUPANG_LIMITS.cacheMs) { try { return JSON.parse(cached.data) as CoupangItem[]; } catch { /* 다시 부른다 */ } }
  const query = `keyword=${encodeURIComponent(keyword)}&limit=${COUPANG_LIMITS.items}`;
  const base = typeof env.COUPANG_API_TEST_BASE === 'string' && env.COUPANG_API_TEST_BASE ? env.COUPANG_API_TEST_BASE : BASE;
  let res: Response;
  try { res = await fetch(`${base}${SEARCH}?${query}`, { headers: { authorization: await authorization(key, 'GET', SEARCH, query, now), 'content-type': 'application/json;charset=UTF-8' }, signal: AbortSignal.timeout(10000) }); }
  catch { return { error: '쿠팡 파트너스에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.', status: 502 }; }
  const body = await res.json().catch(() => null) as { rCode?: string; rMessage?: string; data?: { productData?: Record<string, unknown>[] } } | null;
  if (res.status === 401 || res.status === 403) return { error: '쿠팡 파트너스 키가 맞지 않아요. 파트너스 화면의 Access Key·Secret Key를 다시 넣어 주세요.', status: 409 };
  if (res.status === 429) return { error: '쿠팡 검색 한도를 넘었어요(시간당 횟수 제한). 조금 뒤 다시 해 주세요.', status: 429 };
  if (!res.ok || !body || (body.rCode && body.rCode !== '0')) { console.error(`coupang search ${res.status} ${String(body?.rMessage ?? '').slice(0, 200)}`); return { error: '쿠팡 검색 결과를 받지 못했어요.', status: 502 }; }
  const items: CoupangItem[] = (body.data?.productData ?? []).flatMap(p => {
    const url = text(p.productUrl, 500);
    let host = '';
    try { const u = new URL(url); host = u.protocol === 'https:' ? u.hostname : ''; } catch { /* 버림 */ }
    if (!/(^|\.)coupang\.com$|(^|\.)coupa\.ng$/.test(host)) return [];
    return [{ name: text(p.productName, 120), price: Number(p.productPrice) || 0, url, rocket: p.isRocket === true, category: text(p.categoryName, 40) }];
  }).slice(0, COUPANG_LIMITS.items);
  await db.prepare('INSERT INTO minilog_coupang_cache (user, keyword, data, fetched_at) VALUES (?, ?, ?, ?) ON CONFLICT(user, keyword) DO UPDATE SET data = excluded.data, fetched_at = excluded.fetched_at')
    .bind(user, keyword, JSON.stringify(items), now).run();
  return items;
}
