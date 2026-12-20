// 다음 말 추천(2026-12-20 소유자): 내가 예전에 쓴 일정 제목·일정 메모·메모 본문만 보고 다음 낱말을 맞힌다.
// AI·서버 없이 이 기기 안에서만 센다. 두 번 넘게 이어 쓴 말만 띄운다(한 번 쓴 말은 띄우지 않음).
// 버튼은 최대 3개. 지금 쓰는 낱말이 덜 끝났으면 그 낱말을 채우고, 띄어쓰기 뒤면 다음 낱말을 띄운다.

export interface NextWordModel {
  /** 앞 낱말 → (다음 낱말 → 횟수) */
  bi: Map<string, Map<string, number>>;
  /** 앞 두 낱말 → (다음 낱말 → 횟수) */
  tri: Map<string, Map<string, number>>;
  /** 낱말 → 쓴 횟수(덜 쓴 낱말 채우기용) */
  uni: Map<string, number>;
}

/** 몇 번 이상 이어 쓴 말만 띄울지 */
export const MIN_COUNT = 2;
const MAX_WORD = 20;
const START = '\u0002';

const clean = (w: string) => w.replace(/^[("'‘“[]+|[)"'’”\].,!?~…:;]+$/g, '');
const key = (w: string) => clean(w).toLowerCase();
const usable = (w: string) => w.length > 0 && w.length <= MAX_WORD && !/^https?:|^www\.|@/.test(w) && !/^[\d\s.,:/-]+$/.test(w);

function bump(map: Map<string, Map<string, number>>, k: string, w: string) {
  let m = map.get(k);
  if (!m) { m = new Map(); map.set(k, m); }
  m.set(w, (m.get(w) ?? 0) + 1);
}

/** 글 묶음으로 모델을 만든다. 줄을 넘어 이어 붙이지 않는다 */
export function buildNextWordModel(texts: Iterable<string>): NextWordModel {
  const model: NextWordModel = { bi: new Map(), tri: new Map(), uni: new Map() };
  for (const text of texts) {
    if (typeof text !== 'string' || !text.trim()) continue;
    for (const line of text.slice(0, 20000).split(/\r?\n/)) {
      const words = line.split(/\s+/).map(clean).filter(usable);
      let prev2 = '', prev = START;
      for (const w of words) {
        const k = w.toLowerCase();
        model.uni.set(w, (model.uni.get(w) ?? 0) + 1);
        bump(model.bi, prev, w);
        if (prev2) bump(model.tri, prev2 + ' ' + prev, w);
        prev2 = prev === START ? '' : prev; prev = k;
      }
    }
  }
  return model;
}

export interface NextWordSuggestion {
  /** 버튼에 보일 낱말 */
  words: string[];
  /** 덜 쓴 낱말(채우면 이 부분을 바꾼다). 띄어쓰기 뒤면 '' */
  partial: string;
}

const ranked = (m: Map<string, number> | undefined, partial: string, min: number) =>
  [...(m?.entries() ?? [])]
    .filter(([w, n]) => n >= min && (!partial || (w.toLowerCase().startsWith(partial.toLowerCase()) && w.length > partial.length)))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([w]) => w);

/** 커서 앞 글(before)을 보고 추천 낱말을 고른다. 확실하지 않으면 빈 목록 */
export function suggestNextWords(model: NextWordModel, before: string, max = 3): NextWordSuggestion {
  const line = before.split(/\r?\n/).pop() ?? '';
  if (!line.trim()) return { words: [], partial: '' };
  const ended = /\s$/.test(line);
  const tokens = line.trim().split(/\s+/);
  const partial = ended ? '' : clean(tokens.pop() ?? '');
  if (!ended && !partial) return { words: [], partial: '' };
  const prev = tokens.length ? key(tokens[tokens.length - 1]) : START;
  const prev2 = tokens.length >= 2 ? key(tokens[tokens.length - 2]) : '';
  const out: string[] = [];
  const add = (list: string[]) => { for (const w of list) if (out.length < max && !out.includes(w)) out.push(w); };
  if (prev2) add(ranked(model.tri.get(prev2 + ' ' + prev), partial, MIN_COUNT));
  add(ranked(model.bi.get(prev), partial, MIN_COUNT));
  // 낱말을 쓰는 중인데 앞 낱말로 못 맞히면, 자주 쓴 낱말 중 앞이 같은 것(두 글자부터, 세 번 넘게 쓴 것)
  if (partial && partial.length >= 2 && out.length < max) add(ranked(model.uni, partial, MIN_COUNT + 1));
  return { words: out, partial };
}

/** 추천 낱말을 넣은 새 글과 커서 자리 */
export function applyNextWord(value: string, caret: number, partial: string, word: string): { value: string; caret: number } {
  const start = caret - partial.length;
  const after = value.slice(caret);
  const insert = word + (after.startsWith(' ') ? '' : ' ');
  return { value: value.slice(0, start) + insert + after, caret: start + insert.length };
}

// 얼마나 맞히는지(이 기기에만): 띄운 횟수와 누른 횟수
const STATS = 'minially.nextWord.stats';
export function recordNextWord(kind: 'shown' | 'used') {
  try {
    const raw = JSON.parse(localStorage.getItem(STATS) || '{}');
    const stats = { shown: Number(raw.shown) || 0, used: Number(raw.used) || 0 };
    stats[kind] += 1;
    localStorage.setItem(STATS, JSON.stringify(stats));
  } catch { /* 기록만 못 함 */ }
}
export function nextWordStats(): { shown: number; used: number } {
  try { const raw = JSON.parse(localStorage.getItem(STATS) || '{}'); return { shown: Number(raw.shown) || 0, used: Number(raw.used) || 0 }; } catch { return { shown: 0, used: 0 }; }
}
