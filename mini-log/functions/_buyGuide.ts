// 구매·예약으로 이어지는 글(E-B 2026-12-06 소유자): 글 종류는 그대로 두고, 고른 것만 AI 초안 마무리에 넣는다.
// 여행 제휴(D-B): 여행 글이면 예약할 곳 소개 뒤에 [예약 링크 자리]만 표시한다. 링크는 사람이 넣는다.
export const BUY_GUIDE = {
  who: { label: '추천 대상', rule: '이런 사람에게 맞는지·안 맞는지 한두 문장' },
  price: { label: '가격·예약 방법', rule: '가격과 사거나 예약하는 방법(자료에 있는 것만, 없으면 [작성자 확인 필요])' },
  compare: { label: '비교표', rule: '자료에 나온 선택지끼리 "항목: 값" 줄로 짧게 비교(선택지가 하나면 넣지 않음)' },
} as const;
export type BuyGuideKey = keyof typeof BUY_GUIDE;
export const BOOKING_MARK = '[예약 링크 자리]';

/** 화면이 보낸 고른 항목 검사: 아는 것만, 같은 것은 한 번 */
export function cleanBuyGuide(v: unknown): BuyGuideKey[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((k): k is BuyGuideKey => typeof k === 'string' && k in BUY_GUIDE))];
}

export function buyGuideBlock(keys: BuyGuideKey[]) {
  if (!keys.length) return '';
  return `마무리 문단에 독자가 사거나 예약하는 데 도움이 되는 안내를 넣는다: ${keys.map(k => BUY_GUIDE[k].rule).join(' / ')}. 광고 문구처럼 부풀리지 않는다.`;
}

/** 여행 글: 예약할 수 있는 곳 소개 뒤에 링크 자리만(3개까지) */
export function bookingRule(typeKey: string) {
  if (typeKey !== 'travel') return '';
  return `숙소·투어·입장권·교통편처럼 예약할 수 있는 곳을 소개한 문단 바로 뒤에 ${BOOKING_MARK}를 한 줄로 넣는다(글 전체에 3개까지). 링크 주소는 쓰지 않는다. 자료에 예약할 곳이 없으면 넣지 않는다.`;
}
