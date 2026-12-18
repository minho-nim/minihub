import { reveal } from './reveal';
import { COUPANG_PLAIN } from './publishGaps';
import { isPlacePost, publishGaps, type GapKey } from './publishGaps';
import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';
import type { Guide } from './GuideFill';

// 원고 점검: 연결된 체험단 가이드(키워드·해시태그·사진·글자 수·링크) + 기본 검색 노출 점검
export interface CheckItem { label: string; ok: boolean; hint?: string; /** 있으면 '고치기' 대신 '넣기'로 본문을 바로 채운다 */ fill?: GapKey }

const bodyChars = (body: string) => body.replace(/\[사진\s*\d+\]/g, '').replace(/\s/g, '').length;
const norm = (s: string) => s.replace(/\s/g, '').toLowerCase();

export function checkDraft(d: { title: string; body: string; hashtags: string[]; photos: number }, guide: Guide | null): CheckItem[] {
  const items: CheckItem[] = [];
  const all = norm(`${d.title}\n${d.body}`);
  const tags = d.hashtags.map(norm);
  const chars = bodyChars(d.body);
  if (guide) {
    for (const k of guide.keywords) items.push({ label: `키워드 '${k}'`, ok: all.includes(norm(k)), hint: '제목이나 본문에 넣어 주세요' });
    for (const h of guide.hashtags) items.push({ label: `해시태그 #${h}`, ok: tags.includes(norm(h)), hint: '해시태그 칸에 넣어 주세요' });
    if (guide.min_photos) items.push({ label: `사진 ${guide.min_photos}장 이상`, ok: d.photos >= guide.min_photos, hint: `지금 ${d.photos}장` });
    if (guide.min_chars) items.push({ label: `${guide.min_chars.toLocaleString('ko-KR')}자 이상(공백 빼고)`, ok: chars >= guide.min_chars, hint: `지금 ${chars.toLocaleString('ko-KR')}자` });
    for (const link of guide.links) items.push({ label: '링크 넣기', ok: d.body.includes(link), hint: link });
    for (const w of guide.avoid ?? []) items.push({ label: `쓰지 말 것 '${w}'`, ok: !all.includes(norm(w)), hint: '가이드에서 쓰지 말라고 한 말이에요' });
  }
  // 가이드가 없어도 보는 기본 점검
  const first = guide?.keywords[0];
  if (first) items.push({ label: '제목에 첫 키워드', ok: norm(d.title).includes(norm(first)), hint: `'${first}'을(를) 제목 앞쪽에` });
  items.push({ label: '제목 길이 25자 안팎(15~30자)', ok: d.title.trim().length >= 15 && d.title.trim().length <= 30, hint: `지금 ${d.title.trim().length}자 · 키워드·가게 이름은 빼지 말고 25자 안팎으로` });
  if (!guide?.min_chars) items.push({ label: '본문 1,000자 이상(공백 빼고)', ok: chars >= 1000, hint: `지금 ${chars.toLocaleString('ko-KR')}자` });
  if (!guide?.min_photos) items.push({ label: '사진 5장 이상', ok: d.photos >= 5, hint: `지금 ${d.photos}장` });
  items.push({ label: '해시태그 3개 이상', ok: d.hashtags.length >= 3, hint: `지금 ${d.hashtags.length}개` });
  return items;
}

// AI 글에 흔한 상투 표현(내 말투가 아닌 티가 나는 곳). 두 개 넘게 나오면 알려 준다.
export const CLICHES = ['결론적으로', '다양한', '소중한 시간', '특별한 경험', '완벽한', '에 대해 알아보', '마무리하며', '도움이 되셨', '많은 분들', '한마디로', '그야말로', '매력적인', '잊지 못할', '꼭 한번', '강력 추천'];
export const AD_WORDS = /제공받|협찬|광고|원고료|소정의|지원받/;
/** 표시 문구를 찾는 본문 앞부분 길이(글자) */
export const AD_FRONT = 300;
export const MONEY_PROMISE = /수익\s*보장|원금\s*보장|무조건\s*(수익|돈)|100%\s*수익|확정\s*수익|손실\s*없/;
const count = (text: string, word: string) => (word ? text.split(word).length - 1 : 0);
/** 핵심어 반복 기준: 공백 뺀 1,500자당 3~5번, 7번부터 스팸 의심(짧은 글은 비율대로, 최소 1~2번) */
export function keywordRange(chars: number) {
  const k = chars / 1500;
  const lo = Math.max(1, Math.round(3 * k)), hi = Math.max(2, Math.round(5 * k));
  return { lo, hi, spam: Math.max(hi + 2, Math.round(7 * k)) };
}
const AFFILIATE = /link\.coupang\.com|coupa\.ng|linkprice|adpick|s\.click\.aliexpress|ali\.ski|open\.kakao\.com/i;
const RISKY = /대출|보험\s*(가입|상품|추천)|완치|치료\s*효과|특효|부작용\s*없|살\s*빠지는\s*약/g;

/**
 * 작성 품질 점검(앱 기준). 네이버 공식 점수나 노출 보장이 아니라, 읽기 쉽고 빠뜨린 게 없는지 보는 체크리스트다.
 * keyword는 가이드 첫 키워드 → 고른 메인 키워드(K1) → 첫 해시태그 순으로 쓴다.
 */
/** 과장·감탄 표현(K3): 느낌표 여럿·'인생 맛집'·'대박' 같은 말 */
export const HYPE = /!{2,}|인생\s*(맛집|템|카페)|대박|역대급|미쳤|미친\s*맛|최고예요|최고였어요|완전\s*추천|강추|존맛|JMT/g;

/**
 * 본문 규칙(K3, 2026-12-05 소유자): 공백 빼고 1,350~1,700자, 한 문장마다 줄 바꾸지 않기(2~4문장 한 문단), 과장·감탄 줄이기.
 * 아직 짧은 글(300자 미만)에는 띄우지 않는다.
 */
export function bodyRules(body: string): CheckItem[] {
  const chars = bodyChars(body);
  if (chars < 300) return [];
  const items: CheckItem[] = [];
  items.push({ label: '본문 1,500자 안팎(1,350~1,700자)', ok: chars >= 1350 && chars <= 1700,
    hint: chars < 1350 ? `지금 ${chars.toLocaleString('ko-KR')}자 · 경험을 조금 더 채워 주세요` : chars > 1700 ? `지금 ${chars.toLocaleString('ko-KR')}자 · 겹치는 문단을 줄여 주세요` : `${chars.toLocaleString('ko-KR')}자` });
  // 한 줄에 한 문장만 있는 문단이 4줄 넘게 이어지면 '줄마다 끊긴 글'로 본다(사진·소제목·빈 줄은 끊는 자리)
  const lines = body.split('\n').map(l => l.trim());
  let run = 0, worst = 0;
  for (const l of lines) {
    if (!l) continue; // 빈 줄은 건너뛴다(문장마다 빈 줄을 넣어도 끊긴 글)
    const sentence = l.length > 25 || /[.!?~요다]$/.test(l);
    const single = sentence && !/^\[사진/.test(l) && (l.match(/[.!?~](\s|$)|[요다](\.|!|\?)?(\s|$)/g) ?? []).length <= 1;
    run = single ? run + 1 : 0;
    worst = Math.max(worst, run);
  }
  items.push({ label: '한 문장마다 줄 바꾸지 않기', ok: worst < 4, hint: worst >= 4 ? `한 문장짜리 줄이 ${worst}줄 이어져요 · 2~4문장을 한 문단으로 묶어 주세요` : '' });
  const hype = [...new Set(body.match(HYPE) ?? [])];
  const marks = (body.match(/!/g) ?? []).length;
  items.push({ label: '과장·감탄 줄이기', ok: hype.length <= 1 && marks <= 2,
    hint: hype.length > 1 || marks > 2 ? `${[...hype.slice(0, 4), ...(marks > 2 ? [`느낌표 ${marks}개`] : [])].join(', ')} · 본 것·값·시간 같은 사실로 바꿔 주세요` : '' });
  return items;
}

export function qualityCheck(d: { title: string; body: string; hashtags: string[]; photos: number; postType?: string; sponsored?: boolean; /** K1 고른 메인 키워드 */ keyword?: string }, guide: Guide | null): CheckItem[] {
  const items: CheckItem[] = [];
  const keyword = guide?.keywords[0] || d.keyword || d.hashtags[0] || '';
  const flat = norm(d.body);
  if (keyword && d.body.trim()) {
    const n = count(flat, norm(keyword));
    const r = keywordRange(bodyChars(d.body));
    items.push({ label: `핵심어 '${keyword}' 1,500자당 3~5번`, ok: n >= r.lo && n < r.spam,
      hint: n >= r.spam ? `${n}번: 같은 단어가 너무 많아 스팸으로 볼 수 있어요. 유의어로 나눠 주세요(이 길이면 ${r.lo}~${r.hi}번)` : `지금 ${n}번(이 길이면 ${r.lo}~${r.hi}번)` });
  }
  // 외부·제휴 링크와 위험 단어: 많거나 있으면만 보여 준다(없으면 항목을 늘리지 않음)
  const links = d.body.match(/https?:\/\/[^\s)\]]+/g) ?? [];
  const affiliate = links.filter(u => AFFILIATE.test(u));
  if (links.length > 3) items.push({ label: '외부 링크 3개 이하', ok: false, hint: `지금 ${links.length}개: 꼭 필요한 링크만 남겨 주세요` });
  if (affiliate.length) items.push({ label: '제휴 링크엔 대가성 문구', ok: /수수료|파트너스|제휴|대가/.test(d.body), hint: `제휴 링크 ${affiliate.length}개: "이 링크로 사면 수수료를 받을 수 있어요"를 링크 가까이에` });
  const risky = [...new Set(d.body.match(RISKY) ?? [])];
  if (risky.length) items.push({ label: '대출·보험·의료 효과 표현 없음', ok: false, hint: `${risky.join(', ')}: 블로그 점수가 떨어지거나 법에 걸릴 수 있어요` });
  const paragraphs = d.body.split(/\n\s*\n|\n/).map(p => p.trim()).filter(p => p && !/^\[사진/.test(p));
  const long = paragraphs.filter(p => p.replace(/\s/g, '').length > 300).length;
  if (paragraphs.length) items.push({ label: '긴 문단 없음(300자 넘는 문단)', ok: long === 0, hint: `${long}개: 휴대폰에서 읽기 힘들어요. 두세 줄로 나눠 주세요` });
  if (bodyChars(d.body) >= 1500) {
    const heads = d.body.split('\n').map(l => l.trim()).filter(l => l.length >= 2 && l.length <= 25 && !/[.!?~요다]$/.test(l) && !/^\[사진/.test(l) && !/^#/.test(l)).length;
    items.push({ label: '소제목 2개 이상(긴 글)', ok: heads >= 2, hint: '■ 메뉴, ■ 분위기처럼 짧은 줄로 나눠 주세요' });
  }
  if (d.photos > 0 && /\[사진\s*\d+\]/.test(d.body)) {
    const used = [...d.body.matchAll(/\[사진\s*(\d+)\]/g)].map(m => Number(m[1]));
    const missing = Array.from({ length: d.photos }, (_, i) => i + 1).filter(n => !used.includes(n));
    const twice = [...new Set(used.filter((n, i) => used.indexOf(n) !== i))];
    const over = [...new Set(used.filter(n => n > d.photos))];
    items.push({ label: '사진 자리 빠짐·겹침 없음', ok: !missing.length && !twice.length && !over.length,
      hint: [missing.length && `빠짐: 사진 ${missing.join(', ')}`, twice.length && `두 번: 사진 ${twice.join(', ')}`, over.length && `없는 사진: ${over.join(', ')}`].filter(Boolean).join(' · ') });
  }
  const sentences = d.body.split(/(?<=[.!?~])\s+|\n/).map(s => s.trim().replace(/[.!?~\s]+$/, '')).filter(s => s.length > 5);
  let run = 1, worst = 1, ending = '';
  for (let i = 1; i < sentences.length; i++) {
    const a = sentences[i - 1].slice(-3), b = sentences[i].slice(-3);
    run = a === b ? run + 1 : 1;
    if (run > worst) { worst = run; ending = b; }
  }
  if (sentences.length >= 5) items.push({ label: '같은 끝맺음 4번 연속 없음', ok: worst < 4, hint: `'~${ending}'로 ${worst}번 연속: 말끝을 섞어 주세요` });
  items.push(...bodyRules(d.body));
  const cliches = CLICHES.filter(w => d.body.includes(w));
  if (d.body.trim()) items.push({ label: 'AI 티 나는 상투 표현 2개 이하', ok: cliches.length <= 2, hint: cliches.join(', ') });
  // 후기 글은 칭찬만 있으면 광고처럼 읽힌다: 아쉬운 점 한 줄
  if (['food', 'cafe', 'product', 'beauty', 'fashion', 'sponsored'].includes(d.postType ?? '') && bodyChars(d.body) >= 200)
    items.push({ label: '아쉬운 점 한 줄(후기 글)', ok: /아쉬|단점|불편|별로|흠이라면/.test(d.body), hint: '예) 웨이팅이 길었어요, 주차가 불편했어요' });
  // 공정위 추천·보증 심사지침: 경제적 대가 표시는 제목이나 게시물 첫 부분에(뒤에만 있으면 알려 준다)
  if (d.postType === 'sponsored' || guide || d.sponsored) {
    const front = AD_WORDS.test(d.title) || AD_WORDS.test(d.body.slice(0, AD_FRONT));
    const back = !front && AD_WORDS.test(d.body);
    items.push({ label: '광고·협찬 표시 문구', ok: front, hint: back ? '뒤쪽에만 있어요. 제목이나 본문 첫 부분으로 옮겨 주세요(공정위 지침)' : '제목이나 본문 첫 부분에 넣어 주세요. 예) 업체로부터 제품을 제공받아 솔직하게 작성했어요', ...(back ? { fill: 'adtop' as const } : {}) });
  }
  // D-B: AI가 표시한 예약 링크 자리가 남아 있으면 링크를 넣거나 지우게
  const booking = d.body.split('[예약 링크 자리]').length - 1;
  if (booking) items.push({ label: '예약 링크 자리 채우기', ok: false, hint: `${booking}개 남음: 아래 '제휴 링크 넣기'에서 링크를 넣거나 그 줄을 지워 주세요` });
  // 쿠팡 일반 주소는 파트너스 수익으로 잡히지 않는다(파트너스에서 만든 링크만)
  const plainCoupang = d.body.match(COUPANG_PLAIN) ?? [];
  if (plainCoupang.length) items.push({ label: '쿠팡 링크는 파트너스 링크로', ok: false, hint: `일반 쿠팡 주소 ${plainCoupang.length}개 · 아래 '제휴 링크 넣기 › 쿠팡에서 상품 찾기'로 바꿔 주세요` });
  if (MONEY_PROMISE.test(d.body)) items.push({ label: '수익·원금 보장 표현 없음', ok: false, hint: '금융 글에 보장 표현은 쓰면 안 돼요' });
  const unsure = count(d.body, '[작성자 확인 필요]');
  if (unsure) items.push({ label: "'[작성자 확인 필요]' 모두 고치기", ok: false, hint: `${unsure}곳 남음` });
  return items;
}

/**
 * 사실 확인: 본문에 나온 가격·날짜·시간·대기 시간 중 경험 칸과 사진 메모에 없는 것을 찾는다.
 * AI가 지어냈을 수 있는 숫자라 사람이 맞는지 봐야 한다(틀렸다는 뜻은 아님).
 */
export function factCheck(body: string, sources: string): string[] {
  const src = sources.replace(/[\s,]/g, '');
  const patterns = [/\d[\d,]*\s*(?:만\s*)?원/g, /\d{1,2}\s*월\s*\d{1,2}\s*일/g, /\d{1,2}\s*시(?:\s*\d{1,2}\s*분)?/g, /\d+\s*분\s*(?:대기|기다|웨이팅|걸)/g, /\d{4}\s*년/g];
  const found = new Set<string>();
  for (const re of patterns) for (const m of body.matchAll(re)) {
    const raw = m[0].trim();
    const key = raw.replace(/[\s,]/g, '').replace(/(대기|기다|웨이팅|걸)$/, '');
    if (!src.includes(key)) found.add(raw.replace(/\s*(대기|기다|웨이팅|걸)$/, ''));
  }
  return [...found].slice(0, 12);
}

const STORY_STOP = new Set(['그리고', '하지만', '그래서', '정말', '너무', '진짜', '조금', '다시', '오늘', '이번', '우리', '제가', '저는', '나는', '같은', '있는', '없는', '그냥', '역시', '바로', '이렇게', '그렇게']);
const storyWords = (t: string) => (t.match(/[가-힣A-Za-z0-9]{2,}/g) ?? [])
  .map(w => w.replace(/(에서|으로|께서|은|는|이|가|을|를|에|로|도|만|와|과|의|께)$/, ''))
  .filter(w => w.length >= 2 && !STORY_STOP.has(w));

/**
 * 경험 문장 확인(점검 보강 1A): '~했다·~해 봤다·~였다'처럼 내 경험을 말하는 문장 중
 * 경험 칸·사진 메모와 낱말이 거의 안 겹치는 것. AI가 지어 넣었을 수 있어 사람이 본다(기기 안 계산).
 */
export function storyCheck(body: string, sources: string): string[] {
  if (sources.replace(/\s/g, '').length < 10) return [];
  const stem = (w: string) => w.slice(0, 2);
  const src = new Set(storyWords(sources).map(stem));
  const sents = body.replace(/\[사진\s*\d+\]/g, '\n').split(/(?<=[.!?…])\s+|\n+/).map(x => x.trim()).filter(Boolean);
  const out: string[] = [];
  for (const s of sents) {
    if (s.length < 8 || s.length > 140) continue;
    if (!/(았|었|였|했|셨|봤|갔|왔|줬|됐)(다|어요|어|습니다|더라고요|네요|죠)[.!?~…]*$/.test(s)) continue;
    const w = storyWords(s);
    if (w.length < 3) continue;
    const hit = w.filter(x => src.has(stem(x))).length;
    if (hit / w.length < 0.34) out.push(s);
  }
  return out.slice(0, 5);
}

export type MyPost = { id: string; title: string; url: string; hashtags: string[] };
/**
 * 같이 보면 좋은 내 글(점검 보강 2A): 게시 주소가 있는 내 글 중 제목·해시태그 낱말이 많이 겹치는 순서로 2개.
 * 거의 같은 글(재탕 70% 이상)과 본문에 이미 넣은 주소는 뺀다.
 */
export function relatedPosts(title: string, hashtags: string[], body: string, posts: MyPost[]): MyPost[] {
  const words = (t: string) => new Set(storyWords(t.toLowerCase()));
  const mine = words([title, ...hashtags].join(' '));
  if (mine.size === 0) return [];
  return posts
    .filter(p => /^https:\/\//.test(p.url) && !body.includes(p.url))
    .map(p => {
      const theirs = words([p.title, ...p.hashtags].join(' '));
      const shared = [...mine].filter(w => theirs.has(w)).length;
      const ratio = theirs.size ? shared / Math.min(mine.size, theirs.size) : 0;
      return { p, shared, ratio };
    })
    .filter(x => x.shared >= 1 && x.ratio < 0.7)
    .sort((a, b) => b.shared - a.shared || b.ratio - a.ratio)
    .slice(0, 2).map(x => x.p);
}

/** 본문에서 그 문장을 골라 보여 준다 */
function showInBody(text: string) {
  const el = document.getElementById('body');
  if (!(el instanceof HTMLTextAreaElement)) return;
  // 점검 단계에서 접혀 있는 본문을 열고(다른 단계면 그 단계로) 그 문장을 골라 준다
  reveal(el, () => { const at = el.value.indexOf(text); el.focus({ preventScroll: true }); if (at >= 0) el.setSelectionRange(at, at + text.length); });
}

/**
 * AI 요약(네이버 AI 브리핑·AI 검색 답변)에 인용되기 쉬운 글 모양을 본다. 미니로그 기준이며 네이버 공식 기준이 아니다.
 * 본문이 300자(공백 빼고) 넘을 때만 보고, 해당하는 글에만 항목을 더한다.
 */
export function briefingCheck(d: { body: string; postType?: string }, keyword: string): CheckItem[] {
  if (bodyChars(d.body) < 300) return [];
  const text = d.body.replace(/\[사진\s*\d+\]/g, '').trim();
  const items: CheckItem[] = [];
  if (keyword) items.push({ label: `첫 40자에 핵심어 '${keyword}'`, ok: norm(text.replace(/\s+/g, ' ').slice(0, 40)).includes(norm(keyword)), hint: '첫 문장에 무엇·어디·결론을 먼저 적어 주세요' });
  const longOnes = text.split(/(?<=[.!?~])\s+|\n/).map(s => s.trim()).filter(s => s.length > 60).length;
  items.push({ label: '긴 문장(60자 넘음) 3개 이하', ok: longOnes <= 3, hint: `${longOnes}개: 두 문장으로 나누면 읽기 쉬워요` });
  if (/\d[\d,]*\s*(?:만\s*)?원|영업\s*시간|운영\s*시간/.test(text))
    items.push({ label: '가격·영업시간에 기준일', ok: /기준|\d{4}\s*[.년]\s*\d{1,2}/.test(text), hint: '예) 2026년 11월 기준. 바뀔 수 있는 정보예요' });
  if (['food', 'cafe', 'travel', 'info', 'product'].includes(d.postType ?? '') && bodyChars(d.body) >= 800) {
    const rows = text.split('\n').filter(l => /^\s*([-•·▶✔]|\d+[.)])\s*\S/.test(l) || /^[^:：\n]{1,12}[:：]\s*\S/.test(l.trim())).length;
    items.push({ label: "정리 줄 3개 이상('항목: 값'·목록)", ok: rows >= 3, hint: '위치·가격·영업시간을 "가격: 4,500원"처럼 줄로 정리하면 요약에 잘 잡혀요' });
  }
  if (d.postType === 'info') items.push({ label: '정보 글 출처 표시', ok: /출처|참고\s*[:：]|https?:\/\//.test(text), hint: '예) 출처: 국세청 안내(2026.11)' });
  return items;
}

/** 재탕 경고: 낱말(2글자 이상)이 70% 넘게 겹치는 다른 원고 제목. 같은 글을 또 쓰면 블로그 품질이 떨어진다 */
export function similarTitle(title: string, others: string[]): string | null {
  const words = (t: string) => new Set((t.toLowerCase().match(/[가-힣a-z0-9]{2,}/g) ?? []));
  const mine = words(title);
  if (mine.size < 2) return null;
  for (const other of others) {
    const theirs = words(other);
    if (theirs.size < 2) continue;
    const shared = [...mine].filter(w => theirs.has(w)).length;
    if (shared / Math.min(mine.size, theirs.size) >= 0.7) return other;
  }
  return null;
}

/** 통과 비율을 도넛으로 */
function Ring({ done, total }: { done: number; total: number }) {
  const r = 22, c = 2 * Math.PI * r, pct = total ? done / total : 0;
  const color = pct === 1 ? 'var(--ok, #2E8B57)' : pct >= 0.6 ? 'var(--app-accent, #E4A11B)' : '#D0574B';
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" role="img" aria-label={`${total}개 중 ${done}개 통과`}>
      <circle cx="28" cy="28" r={r} fill="none" stroke="var(--app-soft, #eee)" strokeWidth="6" />
      <circle cx="28" cy="28" r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
        strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 28 28)" />
      <text x="28" y="32" textAnchor="middle" fontSize="13" fontWeight="700" fill="currentColor">{done}/{total}</text>
    </svg>
  );
}

/** 점검 항목을 고칠 칸으로 이동(해시태그·사진·제목·본문) */
function goFix(label: string) {
  const id = /해시태그/.test(label) ? 'tags' : /사진/.test(label) && !/자리/.test(label) ? 's1' : /제목/.test(label) && !/비슷한/.test(label) ? 'title' : 'body';
  // 한 단계씩 보기에서 사진 칸처럼 다른 단계에 있으면 그 단계로 넘겨서 데려간다
  reveal(document.getElementById(id), el => { if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.focus({ preventScroll: true }); });
}

export function DraftCheck({ draftId, title, body, hashtags, photos, postType, sources, otherTitles = [], canAi = false, captures = 0, aiPhotos = 0, experience = '', onFill, privacyPending = 0, recentPublished = [], myPosts = [], onAppend, keyword = '' }: { /** K1 고른 메인 키워드 */ keyword?: string; /** 게시 주소가 있는 내 글(같이 보면 좋은 글) */ myPosts?: MyPost[]; /** 본문 끝에 글 붙이기 */ onAppend?: (text: string) => void; /** 최근 게시한 내 글 id(최신 5개, 이 원고 빼고) */ recentPublished?: string[]; draftId: string; title: string; body: string; hashtags: string[]; photos: number; captures?: number; aiPhotos?: number; experience?: string; onFill?: (key: GapKey) => void; /** 개인정보 확인을 안 한 사진 수 */ privacyPending?: number; postType?: string; sources?: string; otherTitles?: string[]; canAi?: boolean }) {
  const [syn, setSyn] = useState<{ busy: boolean; words: string[]; error: string }>({ busy: false, words: [], error: '' });
  const [guide, setGuide] = useState<{ brand: string; guide: Guide } | null>(null);
  // 가이드가 없어도 협찬에 연결된 원고면 광고 표시 문구를 본다
  const [sponsored, setSponsored] = useState(false);
  // 후기 마감(시안 4A): 이 원고에 연결한 협찬의 마감일
  const [due, setDue] = useState<string | null>(null);
  // 내돈내산 비율(묶음 ①): 최근 게시한 글 중 협찬에 연결된 글 수
  const [recentSponsored, setRecentSponsored] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [relOff, setRelOff] = useState(false);
  useEffect(() => {
    let alive = true;
    api<{ campaigns: { brand: string; draft_id: string | null; guide: Guide | null; deadline: string | null; status: string }[] }>('/api/campaigns')
      .then(d => { const c = d.campaigns.find(x => x.draft_id === draftId && x.guide); if (alive) { setGuide(c?.guide ? { brand: c.brand, guide: c.guide } : null); setSponsored(d.campaigns.some(x => x.draft_id === draftId)); setDue(d.campaigns.find(x => x.draft_id === draftId && x.deadline && ['proposed', 'in_progress'].includes(x.status))?.deadline ?? null); const linked = new Set(d.campaigns.map(x => x.draft_id).filter(Boolean)); setRecentSponsored(recentPublished.filter(id => linked.has(id)).length); } })
      .catch(() => { /* 점검은 가이드 없이도 된다 */ });
    return () => { alive = false; };
  }, [draftId, recentPublished.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const basic = checkDraft({ title, body, hashtags, photos }, guide?.guide ?? null);
  const quality = qualityCheck({ title, body, hashtags, photos, postType, sponsored, keyword }, guide?.guide ?? null);
  const twin = title.trim() ? similarTitle(title, otherTitles) : null;
  const briefing = briefingCheck({ body, postType }, guide?.guide.keywords[0] || keyword || hashtags[0] || '');
  const items = [...basic, ...quality, ...briefing, ...(title.trim() && otherTitles.length ? [{ label: '비슷한 제목의 다른 원고 없음(재탕 방지)', ok: !twin, hint: twin ? `‘${twin}’과 많이 겹쳐요. 다른 관점이나 새 정보로 바꿔 주세요` : '' }] : [])];
  // 협찬 글이 몰리면 블로그 신뢰도가 떨어진다: 최근 5편 중 4편 이상 협찬이면 다음 글은 내돈내산 권하기
  if (sponsored && recentPublished.length >= 5 && recentSponsored >= 4) items.push({ label: '협찬 글 비율', ok: false, hint: `최근 글 ${recentPublished.length}편 중 협찬 ${recentSponsored}편 · 다음 글은 내돈내산 후기로 섞어 주세요` });
  if (due) {
    const left = Math.round((Date.parse(`${due}T00:00:00Z`) - Date.parse(`${new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)}T00:00:00Z`)) / 86400000);
    items.push({ label: `후기 마감 ${due.slice(5).replace('-', '/')}(${left === 0 ? '오늘' : left > 0 ? `D-${left}` : `${-left}일 지남`})`, ok: left >= 0, hint: left < 0 ? '마감이 지났어요. 업체에 먼저 알려 주세요' : left <= 2 ? '얼마 안 남았어요' : '' });
  }
  // 캡처·내려받은 그림은 중복 이미지로 볼 수 있어 손보게 하고, 직접 찍은 사진이 섞였는지 본다
  if (captures > 0) items.push({ label: `캡처 사진 ${captures}장 손보기`, ok: false, hint: '자르기·밝기 조정·글자나 화살표 넣기로 바꿔 올려 주세요' });
  if (photos > 0) items.push({ label: '직접 찍은 사진 1~2장 이상', ok: photos - captures >= Math.min(2, photos), hint: `직접 찍은 사진 ${photos - captures}장` });
  // AI 사진 'AI 활용' 표시·장소 지도 자리(시안 3A): '넣기'로 바로 채운다
  const gapItems = publishGaps({ body, postType, experience, aiPhotos });
  if (aiPhotos > 0) items.push({ label: "AI로 만든 사진에 'AI 활용' 표시", ok: !gapItems.some(g => g.key === 'ai'), hint: gapItems.find(g => g.key === 'ai')?.hint ?? '', fill: 'ai' });
  // 사진 개인정보 확인(시안 1A): 얼굴은 기기 안에서 찾고, 번호판·전화번호·주소는 칸을 그려 흐리게
  if (photos > 0) items.push({ label: '사진 개인정보 확인(얼굴·번호판·전화번호)', ok: privacyPending === 0, hint: privacyPending ? `확인 안 한 사진 ${privacyPending}장 · 얼굴은 이 기기 안에서 찾아요` : '', fill: 'privacy' });
  if (isPlacePost(postType, experience)) items.push({ label: '장소 지도 자리', ok: !gapItems.some(g => g.key === 'map'), hint: gapItems.find(g => g.key === 'map')?.hint ?? '', fill: 'map' });
  const facts = sources !== undefined && body.trim() ? factCheck(body, sources) : [];
  const stories = sources !== undefined && body.trim() ? storyCheck(body, sources) : [];
  const related = !relOff && onAppend && title.trim() ? relatedPosts(title, hashtags, body, myPosts) : [];
  const done = items.filter(i => i.ok).length;
  const kwItem = quality.find(i => i.label.startsWith('핵심어 ') && !i.ok && /스팸/.test(i.hint ?? ''));
  const kw = kwItem?.label.match(/'(.+)'/)?.[1] ?? '';
  async function askSynonyms() {
    setSyn({ busy: true, words: [], error: '' });
    try { const r = await api<{ words: string[] }>(`/api/drafts/${draftId}/synonyms`, { body: { word: kw } }); setSyn({ busy: false, words: r.words, error: r.words.length ? '' : '후보를 찾지 못했어요.' }); }
    catch (e) { setSyn({ busy: false, words: [], error: e instanceof Error ? e.message : '후보를 받지 못했어요.' }); }
  }
  const shown = showAll ? items : items.filter(i => !i.ok);
  // 사진·협찬 가이드가 있으면 빈 원고로 보지 않는다(개인정보 확인·가이드 줄은 늘 보이게)
  // 2026-12-06 점검: 사진만 올린 빈 원고에도 주황 할 일 7개가 뜨지 않게, 본문이 비면 한 줄로(개인정보 확인은 따로 늘 보임)
  const blank = !body.trim() && !guide;
  // 빈 원고여도 지금 바로 알아야 할 것(사진 개인정보·제목 재탕)은 한 줄로 접지 않고 보인다
  const privacyRows = items.filter(i => !i.ok && (i.fill === 'privacy' || i.label.startsWith('비슷한 제목')));
  return (
    <section className="card step" aria-labelledby="d-check">
      <div className="check-head">
        <Ring done={done} total={items.length} />
        <div style={{ minWidth: 0 }}>
          <h2 id="d-check" className="step-title" style={{ margin: 0 }}>원고 점검</h2>
          <p className="check-left" style={{ margin: 0 }}>{items.length - done ? <>{items.length - done}개 남았어요 <span className="muted">/ {items.length}개</span></> : <>다 지켰어요 · {items.length}개</>}</p>
          <div className="check-bar" aria-hidden="true"><i style={{ width: `${items.length ? Math.round(done / items.length * 100) : 0}%` }} /></div>
          <p className="muted small" style={{ margin: 0 }}>{guide ? `${guide.brand} 가이드 기준` : '기본 점검(협찬에 원고를 연결하면 가이드도 봐요)'}</p>
        </div>
        <button type="button" className="btn ghost small check-all" style={{ marginLeft: 'auto' }} onClick={() => setShowAll(v => !v)}>{showAll ? '못 지킨 것만' : '전체 보기'}</button>
      </div>
      {/* R3: 아직 제목·본문이 비었으면 주황 경고 대신 회색 '해 둘 일' 한 줄(누르면 펼침) */}
      {blank && !showAll && privacyRows.length > 0 && (
        <ul className="check-list">{privacyRows.map(i => (
          <li key={i.label} className="no"><span className="check-box" aria-hidden="true" /><span className="check-main"><span>{i.label}</span>{i.hint && <span className="muted small check-hint">{i.hint}</span>}</span>
            {i.fill === 'privacy' && onFill && <button type="button" className="btn small check-go" onClick={() => onFill('privacy')}>확인하기</button>}</li>
        ))}</ul>
      )}
      {blank && !showAll
        ? <button type="button" className="check-blank" onClick={() => setShowAll(true)}><span>해 둘 일 {items.length - done}개 · {items.filter(i => !i.ok).map(i => i.label.split(/[ (]/)[0]).slice(0, 4).join('·')}</span><span className="muted small">펼치기</span></button>
        : shown.length === 0
        ? <p className="small" style={{ margin: 0 }}>✓ 다 지켰어요.</p>
        : (
          <ul className="check-list">
            {shown.map((i, n) => (
              <li key={n} className={i.ok ? 'ok' : 'no'}>
                <span className="check-box" aria-hidden="true">{i.ok ? '✓' : ''}</span>
                <span className="check-main"><span id={`ck-${n}`}>{i.label}</span>{!i.ok && i.hint && <span className="muted small check-hint">{i.hint}</span>}</span>
                {!i.ok && (i.fill && onFill
                  ? <button type="button" className="btn small check-go" onClick={() => onFill(i.fill!)} aria-describedby={`ck-${n}`}>{i.fill === 'privacy' ? '확인하기' : i.fill === 'adtop' ? '위로 옮기기' : '넣기'}</button>
                  : <button type="button" className="btn soft small check-go" onClick={() => goFix(i.label)} aria-describedby={`ck-${n}`}>고치기</button>)}
              </li>
            ))}
          </ul>
        )}
      {kw && canAi && (
        <div className="ai-row syn-row" role="group" aria-label="유의어 후보">
          <button type="button" className="btn small ghost" onClick={() => { void askSynonyms(); }} disabled={syn.busy}>{syn.busy ? '찾는 중…' : `'${kw}' 대신 쓸 말 AI 후보`}</button>
          {syn.words.map(w => <span key={w} className="chip">{w}</span>)}
          {syn.error && <span className="muted small" role="status">{syn.error}</span>}
          {syn.words.length > 0 && <span className="muted small">본문 몇 곳을 골라 직접 바꿔 주세요.</span>}
        </div>
      )}
      {(facts.length > 0 || stories.length > 0) && (
        <div className="fact-check" aria-label="사실 확인">
          <p className="small" style={{ margin: '8px 0 4px', fontWeight: 700 }}>사실 확인 {facts.length + stories.length}곳</p>
          {facts.length > 0 && <>
            <p className="muted small" style={{ margin: '0 0 6px' }}>경험 칸·사진 메모에 없는 숫자예요. AI가 지어냈을 수 있으니 맞는지 봐 주세요.</p>
            <ul className="fact-list">{facts.map(f => <li key={f}>{f}</li>)}</ul>
          </>}
          {stories.length > 0 && <>
            <p className="muted small" style={{ margin: '8px 0 6px' }}>경험 칸에 없는 경험 문장이에요. 맞으면 그대로 두고, 아니면 고치거나 지워 주세요.</p>
            <ul className="story-list">{stories.map(t => (
              <li key={t}><span className="story-text">“{t}”</span><button type="button" className="btn small ghost" onClick={() => showInBody(t)}>본문에서 보기</button></li>
            ))}</ul>
          </>}
        </div>
      )}
      {related.length > 0 && (
        <div className="related-posts" aria-label="같이 보면 좋은 내 글">
          <p className="small" style={{ margin: '8px 0 4px', fontWeight: 700 }}>같이 보면 좋은 내 글 {related.length}</p>
          <ul className="story-list">{related.map(p => (
            <li key={p.id}><a className="story-text" href={p.url} target="_blank" rel="noopener noreferrer">{p.title}</a></li>
          ))}</ul>
          <div className="row" style={{ gap: 6, marginTop: 6 }}>
            <button type="button" className="btn small primary" onClick={() => onAppend?.(`\n\n함께 읽으면 좋은 글\n${related.map(p => `${p.title}\n${p.url}`).join('\n')}`)}>본문 끝에 넣기</button>
            <button type="button" className="btn small ghost" onClick={() => setRelOff(true)}>빼기</button>
          </div>
          <p className="muted small" style={{ margin: '4px 0 0' }}>넣으면 '함께 읽으면 좋은 글' 아래 제목과 주소가 붙어요.</p>
        </div>
      )}
      <p className="muted small" style={{ margin: '6px 0 0' }}>미니로그가 정한 작성 품질 기준이에요. 네이버 검색 점수나 상위 노출을 뜻하지 않아요.</p>
    </section>
  );
}
