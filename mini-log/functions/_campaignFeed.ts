// 새 공고(방법 1): 체험단 사이트의 '공개' 목록 화면을 읽어 공고 카드로 만든다.
// 지금은 디너의여왕만: robots.txt가 일반 수집기를 막지 않고(검색 쿼리 주소만 일부 봇에 막음), 로그인 없이 목록이 서버에서 그려진다.
// 리뷰노트는 robots.txt가 /campaigns/를 막아서, 레뷰는 목록을 내부 API로만 불러와서 넣지 않는다(2026-11-29 확인).
// 모든 사용자가 같은 공개 목록을 보므로 사이트에 부담을 주지 않게 6시간에 한 번만 읽고 D1에 담아 둔다.
export interface FeedItem {
  /** dinnerqueen | mail · from: 화면에 보일 출처(메일 · 레뷰 등) */
  source: string; from?: string; id: string; url: string; title: string; brand: string; region: string;
  provided: string; tags: string[]; days_left: number | null; applied: number | null; quota: number | null;
  /** 이 공고를 처음 본 때(아침 알림 '새 공고'에 씀). 처음 읽은 목록은 0 */
  seen_at?: number;
}
export const FEED_TTL = 6 * 3600000;
export const FEED_SOURCES = {
  dinnerqueen: { name: '디너의여왕', list: 'https://dinnerqueen.net/taste', item: (id: string) => `https://dinnerqueen.net/taste/${id}` },
  // 미블: robots.txt가 모두 허용(2026-11-30 확인). 목록 화면은 로그인이 필요해 공개 첫 화면의 공고 카드만 읽는다. 상세도 로그인이라 열기만.
  mrblog: { name: '미블', list: 'https://www.mrblog.net/', item: (id: string) => `https://www.mrblog.net/campaigns/${id}` },
  // 스토리앤미디어: robots.txt 제한 없음, 공개 목록·상세(2026-11-30 확인)
  storyn: { name: '스토리앤미디어', list: 'https://www.storyn.kr/review_campaign_list.php', item: (id: string) => `https://www.storyn.kr/review_campaign.php?cp_id=${id}` },
  // 리뷰플레이스: robots.txt가 첫 화면만 허용(상세 /pr 막음) → 첫 화면 카드만 읽고 상세는 사람이 열기만
  reviewplace: { name: '리뷰플레이스', list: 'https://www.reviewplace.co.kr/', item: (id: string) => `https://www.reviewplace.co.kr/pr/?id=${id}` },
};
const TAGS = ['방문', '배송', '포장', '구매평', '기자단', '릴스', '클립', '쇼츠', '랜덤픽', '맛집', '카페', '뷰티', '생활', '여행', '숙박', '패션', '식품', '육아', '반려동물', '디지털', '문화'];

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ');
const clean = (s: string, max: number) => decode(s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
/** 태그를 지운 글자 조각들(빈 것 빼고) */
const tokens = (html: string) => decode(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '')).split(/<[^>]*>/).map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean);

/** 디너의여왕 /taste 목록 HTML → 공고(최대 60개). 모양이 바뀌어 못 읽으면 빈 목록 */
export function parseDinnerQueen(html: string): FeedItem[] {
  const out: FeedItem[] = [];
  const seen = new Set<string>();
  const re = /<a class="qz-dq-card__link[^"]*" href="\/taste\/(\d{1,12})" title="([^"]{1,300})"/g;
  const hits = [...html.matchAll(re)];
  hits.forEach((m, i) => {
    const id = m[1];
    if (seen.has(id) || out.length >= 60) return;
    seen.add(id);
    const seg = html.slice(m.index!, hits[i + 1]?.index ?? Math.min(html.length, m.index! + 8000));
    const title = clean(m[2].replace(/\s*신청하기\s*$/, ''), 120);
    const brackets = [...title.matchAll(/\[([^\]]{1,30})\]/g)].map(b => b[1].trim());
    const region = brackets.find(b => /\s/.test(b) || /(서울|경기|인천|부산|대구|대전|광주|울산|세종|강원|충북|충남|전북|전남|경북|경남|제주)/.test(b)) ?? '';
    // 지역·종류가 아닌 대괄호(예: [이탈리코])는 브랜드 이름이라 앞에 붙인다
    const extra = brackets.filter(b => b !== region && !TAGS.includes(b) && !/^(프리미엄|기자단|이벤트)$/.test(b));
    const brand = clean([...extra, title.replace(/\[[^\]]*\]/g, '')].join(' '), 60);
    const provided = clean(seg.match(/<p class="qz-caption-kr[^"]*\bellipsis\b[^"]*">([\s\S]{0,600}?)<\/p>/)?.[1]?.replace(/<[^>]*>/g, ' ') ?? '', 200);
    const flat = tokens(seg).join('|');
    const days = flat.match(/(\d{1,3})\|?일 남음/);
    const today = /오늘 마감/.test(flat);
    const counts = flat.match(/신청\|?\s*(\d{1,6})\s*\|?\s*\/\s*\|?\s*(\d{1,6})/);
    const tags = TAGS.filter(t => flat.split('|').some(x => x === t || brackets.includes(t)));
    if (!brand) return;
    out.push({ source: 'dinnerqueen', id, url: FEED_SOURCES.dinnerqueen.item(id), title, brand, region, provided, tags,
      days_left: days ? Number(days[1]) : today ? 0 : null, applied: counts ? Number(counts[1]) : null, quota: counts ? Number(counts[2]) : null });
  });
  return out;
}

/** 내 지역·분야로 거르기(띄어쓰기 무시, 둘 다 비면 그대로) */
export function matchFeed(items: FeedItem[], region: string, topic: string) {
  const norm = (s: string) => s.replace(/\s/g, '').toLowerCase();
  const words = (s: string) => s.split(/[,\s]+/).map(norm).filter(Boolean);
  const r = words(region), t = words(topic);
  return items.filter(it => {
    const hay = norm(`${it.title} ${it.region} ${it.provided} ${it.tags.join(' ')}`);
    return (!r.length || r.some(w => hay.includes(w))) && (!t.length || t.some(w => hay.includes(w)));
  });
}

/** 미블 첫 화면 HTML → 공고(최대 60개). 카드: 지역(또는 배송)·업체·제공 내용·D-n·신청 n명 / 모집 m명 */
export function parseMrBlog(html: string): FeedItem[] {
  const out: FeedItem[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(/<a href="https:\/\/www\.mrblog\.net\/campaigns\/(\d{1,12})" class="campaign_item">([\s\S]{0,4000}?)<\/a>/g)) {
    const id = m[1], card = m[2];
    if (seen.has(id) || out.length >= 60) continue;
    seen.add(id);
    const pick = (re: RegExp) => clean((card.match(re)?.[1] ?? '').replace(/<[^>]*>/g, ' '), 120);
    const area = pick(/<span class="area">([\s\S]*?)<\/span>\s*<strong/);
    const brand = pick(/<strong class="subject">([\s\S]*?)<\/strong>/).slice(0, 60);
    const provided = pick(/<p class="desc">([\s\S]*?)<\/p>/).slice(0, 200);
    const d = card.match(/class="d_day">\s*D-(Day|\d{1,3})/);
    const cnt = card.match(/신청\s*<strong>([\d,]{1,7})명<\/strong><\/span>\s*\/\s*모집\s*([\d,]{1,6})명/);
    if (!brand) continue;
    const delivery = /배송|구매|기자단/.test(area);
    const tags = [delivery ? (area.includes('기자단') ? '기자단' : '배송') : '방문', ...(/sns_icon instagram/.test(card) ? ['인스타'] : []), ...(/sns_icon (youtube|shorts)/.test(card) ? ['쇼츠'] : [])];
    out.push({ source: 'mrblog', from: '미블', id: `mb-${id}`, url: FEED_SOURCES.mrblog.item(id), title: `${delivery ? '' : `[${area}] `}${brand}`.slice(0, 120), brand, region: delivery ? '' : area, provided, tags,
      days_left: d ? (d[1] === 'Day' ? 0 : Number(d[1])) : null, applied: cnt ? Number(cnt[1].replace(/,/g, '')) : null, quota: cnt ? Number(cnt[2].replace(/,/g, '')) : null });
  }
  return out;
}

const REGION_RE = /(서울|경기|인천|부산|대구|대전|광주|울산|세종|강원|충북|충남|전북|전남|경북|경남|제주)/;
/** 제목 앞 대괄호에서 지역·종류를 떼어 낸다: '[경기 김포] 아구어' → 지역 '경기 김포', 업체 '아구어' */
function splitTitle(raw: string) {
  const brackets = [...raw.matchAll(/\[([^\]]{1,30})\]/g)].map(b => b[1].trim());
  const region = brackets.find(b => REGION_RE.test(b)) ?? '';
  const kinds = brackets.filter(b => b !== region);
  return { region, kinds, brand: clean(raw.replace(/\[[^\]]*\]/g, ' '), 60) };
}

/** 스토리앤미디어 공개 목록 HTML → 공고(최대 60개) */
export function parseStoryN(html: string): FeedItem[] {
  const out: FeedItem[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(/<a href="review_campaign\.php\?cp_id=(\d{1,15})">\s*<div class="it_info">([\s\S]{0,3000}?)<\/a>/g)) {
    const id = m[1], card = m[2];
    if (seen.has(id) || out.length >= 60) continue;
    seen.add(id);
    const pick = (re: RegExp) => clean((card.match(re)?.[1] ?? '').replace(/<[^>]*>/g, ' '), 120);
    const name = pick(/<span class="it_name">([\s\S]*?)<\/span>/);
    const { region, brand } = splitTitle(name);
    if (!brand) continue;
    const kind = pick(/<div class="option2">\s*<span>([\s\S]*?)<\/span>/);
    const sns = pick(/<span class="sns[^"]*">([\s\S]*?)<\/span>/);
    const d = card.match(/class="dday">\s*D-Day\s*(\d{1,3})?/);
    const cnt = card.match(/신청\s*([\d,]{1,7})\s*\/\s*모집\s*<b[^>]*>([\d,]{1,6})<\/b>/);
    const tags = [...new Set([kind.replace(/형$/, ''), sns.replace(/^N/, '')].filter(t => t && t.length <= 6))];
    out.push({ source: 'storyn', from: '스토리앤미디어', id: `sn-${id}`, url: FEED_SOURCES.storyn.item(id), title: name, brand, region, provided: pick(/<span class="it_description">([\s\S]*?)<\/span>/).slice(0, 200), tags,
      days_left: d ? (d[1] ? Number(d[1]) : 0) : null, applied: cnt ? Number(cnt[1].replace(/,/g, '')) : null, quota: cnt ? Number(cnt[2].replace(/,/g, '')) : null });
  }
  return out;
}

/** 리뷰플레이스 첫 화면 HTML → 공고(최대 60개) */
export function parseReviewPlace(html: string): FeedItem[] {
  const out: FeedItem[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(/<a href='\/pr\/\?id=(\d{1,12})[^']*'>([\s\S]{0,6000}?)<\/a>/g)) {
    const id = m[1], card = m[2].replace(/<svg[\s\S]*?<\/svg>/g, '');
    if (seen.has(id) || out.length >= 60) continue;
    seen.add(id);
    const pick = (re: RegExp) => clean((card.match(re)?.[1] ?? '').replace(/<[^>]*>/g, ' '), 120);
    const title = pick(/<p class='tit'>([\s\S]*?)<\/p>/);
    const { region, kinds, brand } = splitTitle(title);
    if (!brand) continue;
    const d = card.match(/<p class='date'>[\s\S]{0,60}?-\s*(\d{1,3}|Day)/);
    const cnt = card.match(/신청\s*([\d,]{1,7})\s*<span>\s*\/\s*([\d,]{1,6})명/);
    out.push({ source: 'reviewplace', from: '리뷰플레이스', id: `rp-${id}`, url: FEED_SOURCES.reviewplace.item(id), title, brand, region, provided: pick(/<p class='txt'>([\s\S]*?)<\/p>/).slice(0, 200),
      tags: [...new Set([...kinds.filter(k => k.length <= 6), region ? '방문' : ''].filter(Boolean))],
      days_left: d ? (d[1] === 'Day' ? 0 : Number(d[1])) : null, applied: cnt ? Number(cnt[1].replace(/,/g, '')) : null, quota: cnt ? Number(cnt[2].replace(/,/g, '')) : null });
  }
  return out;
}
