// 네이버 검색어 트렌드(소유자 결정 2026-11-30, 시안 5B 기반 + 5A): 계정(C·D)마다 자기 네이버 API 키.
// 키: 화면에서 넣은 값(minilog_creds 'naverapi', 비밀은 암호화) → 없으면 Cloudflare 비밀값 NAVER_API_C·D("클라이언트ID:클라이언트시크릿").
// 키가 없으면 앱은 데이터랩 바로가기만 보여 준다. 같은 주제는 하루 한 번만 부르고(minilog_trend_cache), 숫자는 상대값(가장 많은 때 = 100).
// 주소·머리: NAVER API HUB 문서(POST https://naverapihub.apigw.ntruss.com/search-trend/v1/search, X-NCP-APIGW-API-KEY-ID·X-NCP-APIGW-API-KEY).
import type { D1Database, HubEnv } from '../../shared/server/d1';
import type { UserName } from '../../shared/server/auth';
import { sealWith, unsealWith } from './_creds';

export const TREND_LIMITS = { topics: 5, topic: 30, cacheMs: 24 * 3600000, weeks: 12 };
const HUB = 'https://naverapihub.apigw.ntruss.com';

export interface NaverKey { id: string; secret: string; from: 'saved' | 'secret' }

export function readKeyPair(raw: unknown): { id: string; secret: string } | null {
  if (typeof raw !== 'string') return null;
  const i = raw.indexOf(':');
  if (i < 1) return null;
  const id = raw.slice(0, i).trim(), secret = raw.slice(i + 1).trim();
  return /^[A-Za-z0-9_-]{4,80}$/.test(id) && /^[A-Za-z0-9_\-+/=]{4,120}$/.test(secret) ? { id, secret } : null;
}

export async function naverKey(env: HubEnv, db: D1Database, user: UserName): Promise<NaverKey | null> {
  const row = await db.prepare("SELECT login, secret FROM minilog_creds WHERE user = ? AND provider = 'naverapi'").bind(user).first<{ login: string; secret: string }>();
  if (row) { const secret = await unsealWith(env, `${user}:naverapi`, row.secret); if (secret) return { id: row.login, secret, from: 'saved' }; }
  const env1 = readKeyPair(env[`NAVER_API_${user}`]);
  return env1 ? { ...env1, from: 'secret' } : null;
}

export async function saveNaverKey(env: HubEnv, db: D1Database, user: UserName, id: string, secret: string) {
  const sealed = await sealWith(env, `${user}:naverapi`, secret);
  if (!sealed) return false;
  await db.prepare("INSERT INTO minilog_creds (user, provider, login, secret, updated_at) VALUES (?, 'naverapi', ?, ?, ?) ON CONFLICT(user, provider) DO UPDATE SET login = excluded.login, secret = excluded.secret, updated_at = excluded.updated_at")
    .bind(user, id, sealed, Date.now()).run();
  await db.prepare('DELETE FROM minilog_trend_cache WHERE user = ?').bind(user).run();
  return true;
}

export interface TrendPoint { period: string; ratio: number }
export interface Trend { topic: string; points: TrendPoint[]; rising: boolean }

export const cleanTopic = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f,]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, TREND_LIMITS.topic) : '');

/** 최근 4주 평균이 그 앞 4주보다 20% 넘게 높으면 '오르는 중' */
export function isRising(points: TrendPoint[]) {
  if (points.length < 8) return false;
  const avg = (a: TrendPoint[]) => a.reduce((n, p) => n + p.ratio, 0) / a.length;
  const last = avg(points.slice(-4)), before = avg(points.slice(-8, -4));
  return last > 0 && last > before * 1.2;
}

const ymd = (ms: number) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10);

/** 주제 여러 개(5개까지)의 최근 12주 주간 검색량(상대값). 캐시에 있으면 부르지 않는다 */
export async function trends(env: HubEnv, db: D1Database, user: UserName, key: NaverKey, topics: string[], now = Date.now()): Promise<Trend[] | { error: string; status: number }> {
  const out = new Map<string, Trend>();
  const cached = topics.length ? (await db.prepare(`SELECT topic, data, fetched_at FROM minilog_trend_cache WHERE user = ? AND topic IN (${topics.map(() => '?').join(', ')})`).bind(user, ...topics).all<{ topic: string; data: string; fetched_at: number }>()).results : [];
  for (const c of cached) if (now - c.fetched_at < TREND_LIMITS.cacheMs) { try { const points = JSON.parse(c.data) as TrendPoint[]; out.set(c.topic, { topic: c.topic, points, rising: isRising(points) }); } catch { /* 다시 부른다 */ } }
  const need = topics.filter(t => !out.has(t));
  if (need.length) {
    const base = typeof env.NAVER_API_TEST_BASE === 'string' && env.NAVER_API_TEST_BASE ? env.NAVER_API_TEST_BASE : HUB;
    const body = { startDate: ymd(now - TREND_LIMITS.weeks * 7 * 86400000), endDate: ymd(now - 86400000), timeUnit: 'week', keywordGroups: need.map(t => ({ groupName: t, keywords: [t] })) };
    let res: Response;
    try {
      res = await fetch(`${base}/search-trend/v1/search`, { method: 'POST', headers: { 'content-type': 'application/json', 'X-NCP-APIGW-API-KEY-ID': key.id, 'X-NCP-APIGW-API-KEY': key.secret }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    } catch { return { error: '네이버 검색량을 불러오지 못했어요. 잠시 뒤 다시 해 주세요.', status: 502 }; }
    if (res.status === 401 || res.status === 403) return { error: '네이버 API 키가 맞지 않거나 검색어 트렌드 사용 신청이 안 됐어요. 키를 다시 확인해 주세요.', status: 400 };
    if (res.status === 429) return { error: '오늘 네이버 검색량을 너무 많이 불렀어요. 내일 다시 해 주세요.', status: 429 };
    if (!res.ok) { console.error(`naver trend ${res.status}`); return { error: '네이버 검색량을 불러오지 못했어요.', status: 502 }; }
    const data = await res.json().catch(() => null) as { results?: { title?: unknown; data?: { period?: unknown; ratio?: unknown }[] }[] } | null;
    for (const r of data?.results ?? []) {
      const topic = cleanTopic(r.title);
      if (!need.includes(topic)) continue;
      const points = (r.data ?? []).filter(d => typeof d.period === 'string' && typeof d.ratio === 'number').map(d => ({ period: String(d.period).slice(0, 10), ratio: Math.round(Number(d.ratio) * 10) / 10 })).slice(-TREND_LIMITS.weeks - 2);
      out.set(topic, { topic, points, rising: isRising(points) });
      await db.prepare('INSERT INTO minilog_trend_cache (user, topic, data, fetched_at) VALUES (?, ?, ?, ?) ON CONFLICT(user, topic) DO UPDATE SET data = excluded.data, fetched_at = excluded.fetched_at').bind(user, topic, JSON.stringify(points), now).run();
    }
  }
  return topics.map(t => out.get(t) ?? { topic: t, points: [], rising: false });
}
