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
export type GapKey = 'ai' | 'map' | 'privacy';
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
  const text = body.replace(/\s+$/, '');
  if (key === 'ai') return text ? `${text}\n\n${AI_NOTE}` : AI_NOTE;
  const at = text.indexOf('\n\n');
  return at < 0 ? (text ? `${text}\n\n${MAP_MARK}` : MAP_MARK) : `${text.slice(0, at)}\n\n${MAP_MARK}${text.slice(at)}`;
}
