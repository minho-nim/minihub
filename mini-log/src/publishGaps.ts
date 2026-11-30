// 올리기 전에 빠지기 쉬운 두 가지(소유자 결정 2026-11-30, 시안 3A·3B):
// ① AI로 만든 사진이 있으면 'AI 활용' 표시. 네이버 블로그는 편집기의 'AI 활용 표시'로 밝히는 방식이고 블로그는 권장(쇼핑 광고만 의무, 2026-07 보도 기준).
//    앱은 본문 문구를 넣어 주고, 편집기 표시는 사람이 켠다.
// ② 맛집·카페·여행처럼 장소 글이면 지도 자리. 앱은 [지도] 자리만 넣고, 실제 지도는 네이버 편집기에서 붙인다.
export const AI_NOTE = '※ 이 글의 사진 일부는 AI로 만들었어요.';
export const MAP_MARK = '[지도]';
const PLACE_TYPES = new Set(['food', 'cafe', 'travel']);

export const hasAiNote = (body: string) => /AI\s*(로|를)?\s*(만든|만들었|생성|활용)/i.test(body);
export const hasMap = (body: string) => /\[\s*지도\s*\]/.test(body);
/** 장소 글: 글 종류가 맛집·카페·여행이거나, 경험 칸에 가게 정보(주소)가 있다 */
export const isPlacePost = (postType: string | undefined, experience: string) => PLACE_TYPES.has(postType ?? '') || /(^|\n)\s*주소\s*[:：]/.test(experience);

/** privacy: 사진 개인정보 확인 창을 연다(본문은 안 바꿈) */
/** adtop: 뒤쪽에 있는 광고·협찬 표시 문단을 맨 앞으로 옮긴다(공정위 지침: 제목이나 첫 부분) */
export type GapKey = 'ai' | 'map' | 'privacy' | 'adtop';
export const AD_LINE = /제공받|협찬|광고|원고료|소정의|지원받|수수료|파트너스/;
/** 쿠팡 일반 상품 주소(파트너스 링크가 아니라 수익이 잡히지 않음) */
export const COUPANG_PLAIN = /https?:\/\/(?:www\.|m\.)?coupang\.com\/(?:vp|np)\/[^\s)\]]*/g;
export interface Gap { key: GapKey; label: string; hint: string }

export function publishGaps(d: { body: string; postType?: string; experience: string; aiPhotos: number }): Gap[] {
  const gaps: Gap[] = [];
  if (d.aiPhotos > 0 && !hasAiNote(d.body)) gaps.push({ key: 'ai', label: `AI 사진 ${d.aiPhotos}장 · 'AI 활용' 표시 문구가 본문에 없어요`, hint: "본문 끝에 표시 문구를 넣어요. 네이버 편집기에서 올릴 때 'AI 활용 표시'도 켜 주세요" });
  if (isPlacePost(d.postType, d.experience) && !hasMap(d.body)) gaps.push({ key: 'map', label: '장소 글인데 지도 자리가 없어요', hint: '[지도] 자리를 넣어요. 실제 지도는 네이버 편집기에서 붙여 주세요' });
  return gaps;
}

/** 빠진 것을 본문에 넣는다. 지도는 첫 문단 뒤(위치 소개 근처), 표시 문구는 맨 끝 */
export function fillGap(body: string, key: GapKey): string {
  if (key === 'privacy') return body;
  if (key === 'adtop') {
    const paras = body.split(/\n{2,}/);
    const i = paras.findIndex((x, n) => n > 0 && AD_LINE.test(x) && x.length <= 300);
    if (i < 0) return body;
    const [moved] = paras.splice(i, 1);
    return [moved.trim(), ...paras].join('\n\n');
  }
  const text = body.replace(/\s+$/, '');
  if (key === 'ai') return text ? `${text}\n\n${AI_NOTE}` : AI_NOTE;
  const at = text.indexOf('\n\n');
  return at < 0 ? (text ? `${text}\n\n${MAP_MARK}` : MAP_MARK) : `${text.slice(0, at)}\n\n${MAP_MARK}${text.slice(at)}`;
}
