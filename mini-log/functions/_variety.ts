// 원고가 비슷비슷해지지 않게(소유자 요청 2026-11-29): 글마다 시작·전개·마무리 방식을 바꿔 고르고(최근 원고에 쓴 것은 피함),
// 최근 내 원고의 첫 문장·자주 반복된 표현을 '피할 것'으로 넘기고, 다 쓴 뒤 최근 원고와 얼마나 겹치는지 잰다.
import type { D1Database } from '../../shared/server/d1';
import type { UserName } from '../../shared/server/auth';

export const OPENINGS = {
  scene: { label: '장면으로 시작', guide: '그날 본 장면 하나(자료에 있는 것)로 바로 시작한다.' },
  verdict: { label: '한 줄 평 먼저', guide: '한 줄 평(좋았던 점이나 아쉬운 점)을 먼저 말하고 이유를 풀어 간다.' },
  question: { label: '질문으로 시작', guide: '독자가 궁금해할 질문 하나로 시작한다.' },
  why: { label: '계기로 시작', guide: '왜 가게(쓰게) 됐는지 계기로 시작한다. 자료에 계기가 없으면 장면으로 시작한다.' },
  fact: { label: '사실 하나로 시작', guide: '자료에 적힌 구체적인 사실(메뉴·시간·양 등) 하나로 시작한다.' },
  contrast: { label: '기대와 다른 점으로 시작', guide: '기대와 달랐던 점(좋게든 아쉽게든)으로 시작한다. 자료에 없으면 한 줄 평으로 시작한다.' },
} as const;
export const FLOWS = {
  time: { label: '시간 순서', guide: '도착부터 끝까지 겪은 순서대로 쓴다.' },
  rank: { label: '좋았던 순서', guide: '가장 좋았던 것부터 순서대로 쓰고, 아쉬운 점은 뒤에 한 번 모아 쓴다.' },
  compare: { label: '기대와 실제', guide: '기대한 것과 실제로 겪은 것을 대목마다 비교하며 쓴다.' },
  qna: { label: '묻고 답하기', guide: '독자가 물을 법한 질문을 소제목처럼 두고(3~4개) 그 아래에 답하듯 쓴다.' },
  who: { label: '상황별 추천', guide: '누구와·언제 오면 좋은지 상황별로 나눠 쓴다.' },
} as const;
export const CLOSINGS = {
  revisit: { label: '다시 갈지', guide: '다시 갈지(쓸지)와 이유 한 줄로 끝낸다.' },
  tip: { label: '팁 하나', guide: '다음 사람을 위한 팁 하나로 끝낸다(자료에 있는 것만).' },
  who: { label: '추천 대상', guide: '이런 사람에게 맞는다는 한두 줄로 끝낸다.' },
  short: { label: '짧은 총평', guide: '짧은 한 줄 총평으로 끝낸다.' },
  ask: { label: '독자에게 질문', guide: '독자에게 가벼운 질문 하나로 끝낸다.' },
} as const;
export type Opening = keyof typeof OPENINGS;
export type Flow = keyof typeof FLOWS;
export type Closing = keyof typeof CLOSINGS;
export interface Variety { o: Opening; f: Flow; c: Closing }
export const isFlow = (v: unknown): v is Flow => typeof v === 'string' && v in FLOWS;

/** 최근에 쓴 것을 빼고 고른다(다 썼으면 가장 오래전 것부터). rand는 시험용 */
function pickFresh<K extends string>(all: K[], recent: K[], rand: () => number): K {
  const fresh = all.filter(k => !recent.includes(k));
  const pool = fresh.length ? fresh : [recent[recent.length - 1]];
  return pool[Math.floor(rand() * pool.length) % pool.length];
}
export function pickVariety(recent: Partial<Variety>[], opts: { flow?: Flow; rand?: () => number } = {}): Variety {
  const rand = opts.rand ?? Math.random;
  const last = recent.slice(0, 3);
  const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T & string)[];
  return {
    o: pickFresh(keys(OPENINGS), last.map(v => v.o).filter((x): x is Opening => !!x && x in OPENINGS), rand),
    f: opts.flow ?? pickFresh(keys(FLOWS), last.map(v => v.f).filter((x): x is Flow => !!x && x in FLOWS), rand),
    c: pickFresh(keys(CLOSINGS), last.map(v => v.c).filter((x): x is Closing => !!x && x in CLOSINGS), rand),
  };
}
export const readVariety = (raw: string | null | undefined): Partial<Variety> => {
  try { const v = raw ? JSON.parse(raw) : null; return v && typeof v === 'object' ? v : {}; } catch { return {}; }
};
export const varietyLabel = (v: Variety, homefeed = false) =>
  [homefeed ? '' : OPENINGS[v.o].label, FLOWS[v.f].label, homefeed ? '' : CLOSINGS[v.c].label].filter(Boolean).join(' · ');

/** 첫 문장(사진 자리·빈 줄은 건너뜀, 60자까지) */
export function firstSentence(body: string) {
  const line = body.split('\n').map(l => l.trim()).find(l => l && !/^\[사진/.test(l)) ?? '';
  return (line.match(/^.+?[.!?。~]/)?.[0] ?? line).slice(0, 60);
}
const words = (t: string) => t.replace(/\[[^\]]*\]/g, ' ').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
const grams = (t: string, n: number) => { const w = words(t); const out = new Set<string>(); for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(' ')); return out; };

/** 최근 원고 여러 편에 되풀이된 세 어절 표현(3편 이상, 많은 순 8개) */
export function repeatedPhrases(bodies: string[], min = 3, max = 8) {
  const count = new Map<string, number>();
  for (const b of bodies) for (const g of grams(b, 3)) if (g.replace(/\s/g, '').length >= 6) count.set(g, (count.get(g) ?? 0) + 1);
  return [...count].filter(([, n]) => n >= min).sort((a, b) => b[1] - a[1]).slice(0, max).map(([g]) => g);
}
/** 두 글이 얼마나 겹치는지(두 어절 묶음 겹침 비율 0~1) */
export function overlap(a: string, b: string) {
  const A = grams(a, 2), B = grams(b, 2);
  if (!A.size || !B.size) return 0;
  let same = 0;
  for (const g of A) if (B.has(g)) same++;
  return same / Math.min(A.size, B.size);
}

export interface RecentDraft { id: string; title: string; body: string; variety: string | null }
/** 이 원고를 뺀 최근 원고 20편(본문 있는 것) */
export async function recentDrafts(db: D1Database, user: UserName, exceptId: string): Promise<RecentDraft[]> {
  return (await db.prepare("SELECT id, title, COALESCE(NULLIF(body, ''), ai_body, '') AS body, variety FROM minilog_drafts WHERE user = ? AND id != ? AND COALESCE(NULLIF(body, ''), ai_body, '') != '' ORDER BY updated_at DESC LIMIT 20")
    .bind(user, exceptId).all<RecentDraft>()).results;
}

/** AI에게 넘길 '이번 글 방식'과 '피할 것' */
export function varietyBlock(v: Variety, recent: RecentDraft[], homefeed: boolean) {
  const firsts = [...new Set(recent.slice(0, 8).map(r => firstSentence(r.body)).filter(s => s.length >= 6))];
  const phrases = repeatedPhrases(recent.slice(0, 10).map(r => r.body));
  return [
    '[이번 글 방식] 작성자의 다른 글과 비슷해지지 않게 이번에는 아래 방식으로 쓴다(사실은 자료에 있는 것만).',
    homefeed ? '' : `- 시작: ${OPENINGS[v.o].guide}`,
    `- 전개: ${FLOWS[v.f].guide}`,
    homefeed ? '' : `- 마무리: ${CLOSINGS[v.c].guide}`,
    firsts.length ? `- 작성자의 최근 글 첫 문장들이다. 이렇게 시작하지 않는다:\n${firsts.map(s => `  · ${s}`).join('\n')}` : '',
    phrases.length ? `- 최근 글에 자주 되풀이된 표현이다. 이번 글에서는 쓰지 않는다: ${phrases.map(p => `"${p}"`).join(', ')}` : '',
  ].filter(Boolean).join('\n');
}

/** 다 쓴 글이 최근 원고와 많이 겹치면 알려 준다(35% 이상) */
export function mostSimilar(body: string, recent: RecentDraft[], limit = 0.35) {
  let best: { id: string; title: string; percent: number } | null = null;
  for (const r of recent) {
    const p = overlap(body, r.body);
    if (p >= limit && (!best || p * 100 > best.percent)) best = { id: r.id, title: r.title || '제목 없는 원고', percent: Math.round(p * 100) };
  }
  return best;
}
