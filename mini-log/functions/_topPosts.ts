// 상위 글 참고(시안 ⑤A): 계정의 네이버 API 키로 블로그 검색(공식 API)만 부른다. 페이지를 긁지 않는다.
// 글 원문은 저장하지 않고, 제목 길이·자주 나온 말만 계산해 보여 준다(따라 쓰기용이 아니라 참고용).
import type { HubEnv } from '../../shared/server/d1';
import type { NaverKey } from './_naverApi';

const HUB = 'https://naverapihub.apigw.ntruss.com';
export const TOP_LIMITS = { query: 40, display: 10, words: 8 };

export interface TopPost { title: string; link: string; blogger: string; date: string }
export interface TopStats { count: number; /** 네이버가 알려 준 전체 블로그 글 수 */ total: number; avgTitle: number; words: { word: string; n: number }[]; posts: TopPost[] }

const ENT: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'" };
/** 검색 결과 제목의 <b> 같은 태그·글자 표기를 걷어낸 평문 */
export const plain = (s: unknown) => (typeof s === 'string' ? s.replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|#39|apos);/g, m => ENT[m] ?? m).replace(/\s+/g, ' ').trim().slice(0, 200) : '');
export const cleanTopQuery = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, TOP_LIMITS.query) : '');
const STOP = new Set(['후기', '리뷰', '추천', '정보', '방법', '그리고', '진짜', '정말', '이번', '내돈내산']);

/** 제목들의 평균 글자 수와 자주 나온 말(검색어 자체·한 글자·흔한 말 빼고) */
export function titleStats(titles: string[], q: string) {
  const qWords = new Set(q.split(' ').map(w => w.toLowerCase()));
  const count = new Map<string, number>();
  for (const t of titles) {
    const seen = new Set<string>();
    for (const raw of t.split(/[\s,·|/()[\]!?~"'.:]+/)) {
      const w = raw.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
      if (w.length < 2 || qWords.has(w) || STOP.has(w) || /^\d+$/.test(w) || seen.has(w)) continue;
      seen.add(w); count.set(w, (count.get(w) ?? 0) + 1);
    }
  }
  const words = [...count].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, TOP_LIMITS.words).map(([word, n]) => ({ word, n }));
  const avgTitle = titles.length ? Math.round(titles.reduce((s, t) => s + t.length, 0) / titles.length) : 0;
  return { avgTitle, words };
}

export async function topPosts(env: HubEnv, key: NaverKey, q: string): Promise<TopStats> {
  const base = typeof env.NAVER_API_TEST_BASE === 'string' && env.NAVER_API_TEST_BASE ? env.NAVER_API_TEST_BASE : HUB;
  const res = await fetch(`${base}/search/v1/blog?query=${encodeURIComponent(q)}&display=${TOP_LIMITS.display}&sort=sim`, { headers: { 'X-NCP-APIGW-API-KEY-ID': key.id, 'X-NCP-APIGW-API-KEY': key.secret }, signal: AbortSignal.timeout(10000) });
  if (res.status === 401 || res.status === 403) throw Object.assign(new Error('key'), { code: 'key' });
  if (res.status === 429) throw Object.assign(new Error('limit'), { code: 'limit' });
  if (!res.ok) throw new Error(`naver blog ${res.status}`);
  const data = await res.json().catch(() => null) as { total?: unknown; items?: { title?: unknown; link?: unknown; bloggername?: unknown; postdate?: unknown }[] } | null;
  const posts = (data?.items ?? []).slice(0, TOP_LIMITS.display).map(r => {
    const link = typeof r.link === 'string' && /^https:\/\//.test(r.link) ? r.link.slice(0, 500) : '';
    const d = typeof r.postdate === 'string' && /^\d{8}$/.test(r.postdate) ? `${r.postdate.slice(0, 4)}-${r.postdate.slice(4, 6)}-${r.postdate.slice(6)}` : '';
    return { title: plain(r.title), link, blogger: plain(r.bloggername).slice(0, 40), date: d };
  }).filter(p => p.title);
  const total = typeof data?.total === 'number' && Number.isFinite(data.total) ? Math.max(0, Math.round(data.total)) : posts.length;
  return { count: posts.length, total, ...titleStats(posts.map(p => p.title), q), posts };
}
