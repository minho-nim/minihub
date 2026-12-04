// 체험단 규칙(시안 3AB·5AB, 소유자 결정 2026-11-30): 제외 품목 거르기, 신청 전 확인, 이번 주 여유.
// 모두 화면에서만 계산한다(공고 사이트에 신청·로그인하지 않는다).

/** 제외 품목 묶음: 칩 하나 = 공고 제목·내용에서 찾을 말들 */
export const EXCLUDE_GROUPS: { key: string; label: string; words: string[] }[] = [
  { key: 'health', label: '건강식품', words: ['건강식품', '유산균', '영양제', '비타민', '홍삼', '콜라겐', '오메가3', '프로바이오틱스'] },
  { key: 'baby', label: '유아용품', words: ['유아', '아기', '육아', '기저귀', '키즈', '분유', '이유식'] },
  { key: 'pet', label: '반려동물', words: ['반려동물', '반려견', '반려묘', '강아지', '고양이', '펫', '사료'] },
  { key: 'alcohol', label: '술', words: ['주류', '와인', '맥주', '소주', '위스키', '막걸리', '전통주', '하이볼'] },
  { key: 'medical', label: '의료기기', words: ['의료기기', '혈압계', '체온계', '보청기', '혈당'] },
  { key: 'diet', label: '다이어트', words: ['다이어트', '체중', '감량', '슬리밍', '식욕'] },
];
export interface Excludes { groups: string[]; words: string[] }
export const EXCLUDE_LIMITS = { words: 20, word: 20 };
export const emptyExcludes = (): Excludes => ({ groups: [], words: [] });

export function readExcludes(v: unknown): Excludes {
  const o = (v ?? {}) as Partial<Excludes>;
  const groups = Array.isArray(o.groups) ? o.groups.filter(g => EXCLUDE_GROUPS.some(x => x.key === g)) : [];
  const words = Array.isArray(o.words) ? o.words.filter((w): w is string => typeof w === 'string').map(w => w.replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, EXCLUDE_LIMITS.word)).filter(Boolean) : [];
  return { groups: [...new Set(groups)], words: [...new Set(words)].slice(0, EXCLUDE_LIMITS.words) };
}

const norm = (s: string) => s.replace(/\s/g, '').toLowerCase();
/** 제외 품목에 걸리면 이유(어느 칩·어느 말), 아니면 null */
export function excludedBy(text: string, ex: Excludes): { label: string; word: string } | null {
  const hay = norm(text);
  for (const g of EXCLUDE_GROUPS) if (ex.groups.includes(g.key)) {
    const w = g.words.find(x => hay.includes(norm(x)));
    if (w) return { label: g.label, word: w };
  }
  const w = ex.words.find(x => hay.includes(norm(x)));
  return w ? { label: w, word: w } : null;
}

/** 쇼핑몰 체험단 바로가기(시안 1A): 로그인이 필요한 곳은 긁지 않고 그 사이트를 열어 준다.
 *  체험단 메뉴 위치는 사이트마다 자주 바뀌어서 첫 화면과 '○○ 체험단' 검색을 같이 준다. */
export const MALLS: { name: string; url: string }[] = [
  { name: '카카오 선물하기', url: 'https://gift.kakao.com/' },
  { name: '29CM', url: 'https://www.29cm.co.kr/' },
  { name: '무신사', url: 'https://www.musinsa.com/' },
  { name: '11번가', url: 'https://www.11st.co.kr/' },
  { name: 'SSG닷컴', url: 'https://www.ssg.com/' },
  { name: '아모레몰', url: 'https://www.amoremall.com/' },
  { name: '롯데ON', url: 'https://www.lotteon.com/' },
];
export const mallSearch = (name: string) => `https://search.naver.com/search.naver?query=${encodeURIComponent(`${name} 체험단 모집`)}`;

// ── 신청 전 확인·이번 주 여유(시안 5A·5B) ──
export interface LoadCampaign { id: string; status: string; deadline: string | null; apply_by?: string | null; brand: string; title: string }
const DAY = 86400000;
const parse = (d: string) => Date.parse(d + 'T00:00:00Z');
const fmt = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** 그 날짜가 든 주(월요일 시작)의 [월, 일] */
export function weekOf(date: string): [string, string] {
  const t = parse(date), dow = (new Date(t).getUTCDay() + 6) % 7;
  return [fmt(t - dow * DAY), fmt(t + (6 - dow) * DAY)];
}
/** 아직 후기를 안 쓴(선정·진행 중) 마감 */
const ACTIVE = ['proposed', 'in_progress'];
export function deadlinesInWeek(list: LoadCampaign[], date: string, exceptId?: string) {
  const [from, to] = weekOf(date);
  return list.filter(c => c.id !== exceptId && ACTIVE.includes(c.status) && c.deadline && c.deadline >= from && c.deadline <= to);
}

/** 지난 8주 동안 한 주에 평균 몇 편 올렸는지(게시일 목록에서). 4편보다 적게 올렸으면 null(판단하기 이름) */
export function weeklyPace(postedDays: string[], today: string): number | null {
  const from = fmt(parse(today) - 56 * DAY);
  const recent = postedDays.filter(d => d >= from && d <= today);
  if (recent.length < 4) return null;
  return Math.round((recent.length / 8) * 10) / 10;
}

export type Signal = 'ok' | 'tight' | 'over' | 'unknown';
export interface WeekLoad { from: string; to: string; due: number; writing: number; pace: number | null; signal: Signal; text: string }
/** 이번 주(today가 든 주) 후기 여유 신호등: 마감 수 + 쓰는 중인 원고 수를 평소 속도와 견준다 */
export function weekLoad(list: LoadCampaign[], writing: number, postedDays: string[], today: string): WeekLoad {
  const [from, to] = weekOf(today);
  const due = deadlinesInWeek(list, today).length;
  const pace = weeklyPace(postedDays, today);
  const need = due + writing;
  let signal: Signal = 'unknown', text = '기록이 적어서 판단하기 일러요. 몇 주 더 쓰면 알려 줄게요.';
  if (pace !== null) {
    const cap = Math.max(1, Math.round(pace));
    if (need <= cap - 1) { signal = 'ok'; text = '여유 있어요. 새 신청을 해도 괜찮아요.'; }
    else if (need <= cap) { signal = 'tight'; text = '빠듯해요. 새 신청은 다음 주 마감으로 고르기를 권해요.'; }
    else { signal = 'over'; text = '평소보다 많아요. 이번 주 마감 신청은 쉬어 가요.'; }
  }
  return { from, to, due, writing, pace, signal, text };
}

export interface PreCheck { label: string; ok: boolean | null; hint: string }
/** 신청 전 확인 한 장(시안 5A): 제외 품목·후기 마감 주에 몰린 마감·캘린더 겹침·후기 조건·대가 표시 */
export function preApplyCheck(c: LoadCampaign & { provided?: string; guide?: { min_photos: number | null; min_chars: number | null } | null }, all: LoadCampaign[], ex: Excludes, busyDays: string[]): PreCheck[] {
  const items: PreCheck[] = [];
  const hit = excludedBy(`${c.brand} ${c.title} ${c.provided ?? ''}`, ex);
  items.push(hit ? { label: '제외 품목이에요', ok: false, hint: `${hit.label}('${hit.word}')` } : { label: '제외 품목 아님', ok: true, hint: '' });
  if (c.deadline) {
    const same = deadlinesInWeek(all, c.deadline, c.id);
    items.push({ label: `후기 마감 ${c.deadline.slice(5).replace('-', '/')}`, ok: same.length < 2, hint: same.length ? `그 주에 이미 마감 ${same.length}건` : '그 주에 다른 마감 없음' });
    const [from, to] = weekOf(c.deadline);
    const clash = busyDays.filter(d => d >= from && d <= to).length;
    items.push({ label: '캘린더', ok: clash < 3, hint: clash ? `그 주 일정 ${clash}일 있어요` : '그 주 일정 없음' });
  } else items.push({ label: '후기 마감', ok: null, hint: '공고에서 마감을 확인해 적어 주세요' });
  const g = c.guide;
  items.push(g && (g.min_photos || g.min_chars)
    ? { label: `조건: ${[g.min_photos ? `사진 ${g.min_photos}장` : '', g.min_chars ? `${g.min_chars.toLocaleString('ko-KR')}자` : ''].filter(Boolean).join('·')}`, ok: null, hint: '쓸 수 있는지 한 번 더 보세요' }
    : { label: '조건', ok: null, hint: '가이드를 정리하면 사진·글자 수가 보여요' });
  items.push({ label: '대가 표시 문구', ok: true, hint: '원고에 넣을 수 있어요(원고 점검이 챙겨요)' });
  return items;
}

/** 체험단 자동 담기 설정: 아침마다 내 조건에 맞는 새 공고를 '관심'에 담는다(신청은 사람이 직접). 없으면 켬·하루 5개 */
export interface AutoPick { on: boolean; per_day: 3 | 5 | 10 }
export const AUTO_PER_DAY = [3, 5, 10] as const;
export function readAutoPick(v: unknown): AutoPick {
  const o = (v ?? {}) as Record<string, unknown>;
  return { on: o.on !== false, per_day: (AUTO_PER_DAY as readonly unknown[]).includes(o.per_day) ? o.per_day as AutoPick['per_day'] : 5 };
}
