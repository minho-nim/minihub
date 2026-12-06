// 파트너스(제휴 링크) 넣기(시안 2A): 링크는 사람이 파트너스 화면에서 직접 만들어 붙이고(계정 연결 없음),
// 넣을 때 대가성 문구(공정위 추천·보증 심사지침)를 링크 바로 위에 같이 넣는다.
export const AFFILIATE_KINDS = {
  coupang: { label: '쿠팡 파트너스', text: '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.', host: /(^|\.)(link\.)?coupang\.com$|(^|\.)coupa\.ng$/ },
  naver: { label: '네이버 쇼핑 커넥트', text: '이 포스팅은 네이버 쇼핑 커넥트 활동의 일환으로, 판매 발생 시 수수료를 제공받습니다.', host: /(^|\.)naver\.(com|me)$/ },
  // D-B(2026-12-06 소유자): 여행 제휴. 링크는 사람이 각 파트너 화면에서 만들어 붙인다(공식 API 연결 없음)
  travel: { label: '여행(트립닷컴·아고다·클룩)', text: '이 포스팅은 여행 제휴 활동의 일환으로, 예약 시 일정액의 수수료를 제공받습니다.', host: /(^|\.)(trip\.com|agoda\.com|klook\.com)$/ },
  other: { label: '그 밖의 제휴', text: '이 글에는 제휴 링크가 있어, 링크로 구매하면 일정액의 수수료를 받을 수 있습니다.', host: /./ },
} as const;
export type AffiliateKind = keyof typeof AFFILIATE_KINDS;

/** 붙여 넣은 주소 검사: https만, 종류에 맞는 주소인지(다르면 안내). 맞으면 정리한 주소 */
export function readAffiliateUrl(raw: string, kind: AffiliateKind): { url: string } | { error: string } {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return { error: '주소를 확인해 주세요(https://로 시작).' }; }
  if (u.protocol !== 'https:') return { error: 'https:// 주소만 넣을 수 있어요.' };
  if (!AFFILIATE_KINDS[kind].host.test(u.hostname)) return { error: `${AFFILIATE_KINDS[kind].label} 주소가 아닌 것 같아요. 종류를 바꾸거나 주소를 확인해 주세요.` };
  return { url: u.toString() };
}

/** 본문 끝에 문구+링크를 넣은 새 본문. 같은 링크가 이미 있으면 그대로(두 번 넣지 않음) */
export function appendAffiliate(body: string, kind: AffiliateKind, url: string, label = ''): string {
  if (body.includes(url)) return body;
  const block = [AFFILIATE_KINDS[kind].text, label.trim() ? `${label.trim().slice(0, 40)} ${url}` : url].join('\n');
  return `${body.replace(/\s+$/, '')}${body.trim() ? '\n\n' : ''}${block}\n`;
}

/** 여행 제휴 파트너 화면 바로가기(가입·링크 만들기는 사람이 직접) */
export const TRAVEL_PARTNERS = [
  { label: '트립닷컴 파트너', url: 'https://www.trip.com/partners/index' },
  { label: '아고다 파트너', url: 'https://partners.agoda.com/' },
  { label: '클룩 파트너', url: 'https://affiliate.klook.com/' },
] as const;

/** AI 초안이 표시한 예약 링크 자리(D-B) */
export const BOOKING_MARK = '[예약 링크 자리]';

/**
 * 링크 넣기: 본문에 [예약 링크 자리]가 있으면 첫 자리에 넣고(대가성 문구는 아직 없을 때 링크 바로 위에 한 번),
 * 없으면 본문 끝에 문구와 함께 넣는다.
 */
export function insertAffiliate(body: string, kind: AffiliateKind, url: string, label = ''): string {
  if (body.includes(url)) return body;
  const at = body.indexOf(BOOKING_MARK);
  if (at < 0) return appendAffiliate(body, kind, url, label);
  const line = label.trim() ? `${label.trim().slice(0, 40)} ${url}` : url;
  const text = AFFILIATE_KINDS[kind].text;
  return body.slice(0, at) + (body.includes(text) ? line : `${text}\n${line}`) + body.slice(at + BOOKING_MARK.length);
}
