// 협찬 제안서 화면 공용: 타입과 기본 메일(규칙으로 만드는 초안, AI 없이)
export interface ProposalForm {
  blog_name: string; topic: string; intro: string; about: string; audience: string; strengths: string; offers: string; cases: string;
  price: string; show_price: boolean; contact_email: string; contact_extra: string;
}
export interface ProposalStats {
  blogs: string[]; posts_total: number; posts_per_month: number; avg_views: number | null; with_stats: number;
  top: { title: string; url: string; views: number; likes: number | null }[];
  tags: string[]; sponsor_done: number; brands: string[];
  /** 조회수 기록 중 가장 최근 날 */
  stats_on?: string | null;
}
/** 조회수 기록이 며칠 전 것인지(없으면 null) */
export const statsAge = (on: string | null | undefined, today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)) =>
  on ? Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${on}T00:00:00Z`)) / 86400000) : null;

/** 끝 글자 받침에 따라 '을/를'(한글이 아니면 '을(를)') */
export function eulReul(word: string) {
  const c = word.trim().slice(-1).charCodeAt(0);
  if (c < 0xac00 || c > 0xd7a3) return '을(를)';
  return (c - 0xac00) % 28 ? '을' : '를';
}

/** 한 줄 소개를 문장으로: 끝이 '요·다·.' 등이 아니면 '이에요/예요.'를 붙인다 */
export function sentence(text: string) {
  const t = text.trim().replace(/[.。]+$/, '');
  if (/[요다!?]$/.test(t)) return `${t}.`;
  return `${t}${eulReul(t) === '을' ? '이에요' : '예요'}.`;
}

const lines = (text: string) => text.split('\n').map(l => l.replace(/^[-•·]\s*/, '').trim()).filter(Boolean);
export const bullets = lines;

/** 단가 문장: 켜져 있고 적은 값이 있을 때만. '협의 가능'을 붙인다. */
export const priceLine = (f: ProposalForm) => (f.show_price && f.price.trim() ? `${f.price.trim()}${/협의/.test(f.price) ? '' : ' (협의 가능)'}` : '');

/** 제안서에 보여 줄 내 글(서버 /api/proposal의 posts) */
export interface PortfolioPost { key: string; title: string; url: string; published_on: string | null; summary: string; tags: string[]; views: number | null; likes: number | null; cover: string | null }
export interface PortfolioCase { brand: string; title: string; url: string; views: number | null; on: string | null }

const tokens = (t: string) => (t.toLowerCase().match(/[가-힣a-z0-9]{2,}/g) ?? []).filter(w => !/^(그리고|정말|너무|진짜|후기|리뷰|블로그|제품|서비스)$/.test(w));
/** 업체·제품·이유·주제와 겹치는 낱말이 많은 글 먼저(같으면 조회수 순). 한 글자 차이(조사)는 앞 두 글자로 비교 */
export function matchPosts(posts: PortfolioPost[], words: string) {
  const want = new Set(tokens(words).map(w => w.slice(0, 2)));
  const score = (p: PortfolioPost) => (want.size ? tokens(`${p.title} ${p.tags.join(' ')} ${p.summary}`).filter(w => want.has(w.slice(0, 2))).length : 0);
  return posts.map(p => ({ post: p, score: score(p) })).sort((a, b) => b.score - a.score || (b.post.views ?? -1) - (a.post.views ?? -1));
}

/** 메일을 어떻게 시작할지(업체마다 다르게, 최근에 보낸 방식은 피함) */
export type Angle = 'reason' | 'post' | 'reader' | 'numbers';
export const ANGLES: Record<Angle, string> = { reason: '왜 이 업체인지 먼저', post: '비슷한 내 글 먼저', reader: '내 독자 먼저', numbers: '숫자 먼저' };
/** 쓸 수 있는 방식 중 최근 제안에 안 쓴 것(모두 썼으면 가장 오래전 것) */
export function pickAngle(available: Angle[], recent: string[]): Angle {
  const order: Angle[] = ['reason', 'post', 'reader', 'numbers'];
  const ok = order.filter(a => available.includes(a));
  if (!ok.length) return 'reason';
  const last = recent.slice(0, 3);
  return ok.find(a => !last.includes(a)) ?? ok.sort((a, b) => last.lastIndexOf(b) - last.lastIndexOf(a))[0];
}
export const anglesFor = (f: ProposalForm, s: ProposalStats, posts: PortfolioPost[]): Angle[] =>
  ['reason', ...(posts.length ? ['post'] : []), ...(f.audience.trim() ? ['reader'] : []), ...(numbersLine(s) ? ['numbers'] : [])] as Angle[];
/** 메일 첫머리(인사 다음 줄부터 한 줄) — 다음 제안이 같은 말로 시작하지 않게 기록 */
export const openingOf = (body: string) => (body.split('\n').map(l => l.trim()).filter(Boolean)[1] ?? '').slice(0, 120);

/** 이번에 제안할 업체 정보(저장 안 함) */
export interface Pitch { brand: string; product: string; reason: string; schedule: string }
export const EMPTY_PITCH: Pitch = { brand: '', product: '', reason: '', schedule: '' };

const target = (p: Pitch) => (p.product ? `${p.product}${eulReul(p.product)}` : p.brand ? `${p.brand}${eulReul(p.brand)}` : '제품·서비스를');
export const numbersLine = (s: ProposalStats) => [
  s.avg_views ? `글 평균 조회수 ${s.avg_views.toLocaleString('ko-KR')}회` : '',
  s.posts_per_month ? `한 달에 글 ${s.posts_per_month}개 정도` : '',
  s.sponsor_done ? `협찬 진행 ${s.sponsor_done}건` : '',
].filter(Boolean).join(' · ');

/**
 * 기본 메일(규칙, AI 없이). 먼저 제안하는 글에서 답이 잘 오는 순서를 따른다:
 * 짧은 자기소개 → 왜 이 업체인지 → 업체가 얻는 것(독자·숫자·대표 글) → 제안 조건(방식·일정·비용) → 답장 방법.
 * '협업 요청드립니다' 같은 막연한 말 대신 구체적으로 쓴다.
 */
export function defaultMail(f: ProposalForm, s: ProposalStats, name: string, p: Pitch, o: { angle?: Angle; posts?: PortfolioPost[] } = {}) {
  const blog = f.blog_name || '제 블로그';
  const brand = p.brand || '귀사';
  const subject = `[블로그 리뷰 제안] ${p.brand ? `${p.brand} ` : ''}${p.product ? `${p.product} ` : ''}- ${f.topic ? `${f.topic} 블로거 ` : '블로거 '}${name}`.replace(/\s+/g, ' ');
  const offers = lines(f.offers);
  const price = priceLine(f);
  const nums = numbersLine(s);
  const top = s.top[0];
  const picked = (o.posts ?? []).slice(0, 3);
  const angle = o.angle ?? 'reason';
  const lead = picked[0];
  const rest = picked.slice(angle === 'post' && lead ? 1 : 0);
  const views = (n: number | null) => (n ? `(조회 ${n.toLocaleString('ko-KR')}회)` : '');
  // 시작 방식마다 첫 문단이 달라진다(업체마다 같은 글을 복사해 보내지 않게)
  const opener: (string | null)[] =
    angle === 'post' && lead ? [`최근 「${lead.title}」${views(lead.views)} 글을 쓴 ${f.topic ? `${f.topic} ` : ''}블로거 ${name}입니다. 「${blog}」${eulReul(blog) === '를' ? '를' : '을'} 운영하고 있어요.`, p.reason ? sentence(p.reason) : null]
    : angle === 'reader' && f.audience.trim() ? [`${sentence(`「${blog}」${eulReul(blog) === '를' ? '를' : '을'} 찾는 분들은 주로 ${f.audience.trim()}`)} 이 블로그를 운영하는 ${name}입니다.`, p.reason ? sentence(p.reason) : null]
    : angle === 'numbers' && nums ? [`${nums}인 ${f.topic ? `${f.topic} ` : ''}블로그 「${blog}」의 ${name}입니다.${f.intro ? ` ${sentence(f.intro)}` : ''}`, p.reason ? sentence(p.reason) : null]
    : [`${f.topic ? `${f.topic} 블로그 ` : '블로그 '}「${blog}」${eulReul(blog) === '를' ? '를' : '을'} 운영하는 ${name}입니다.${f.intro ? ` ${sentence(f.intro)}` : ''}`, '', p.reason ? sentence(p.reason) : null];
  const closing = { reason: '괜찮으시면 이 메일로 편하게 회신 주세요. 일정에 맞춰 진행할게요.', post: '위 글들을 보시고 괜찮으시면 회신 주세요. 일정은 맞춰 드릴게요.', reader: '궁금한 점이 있으시면 이 메일로 편하게 회신 주세요.', numbers: '검토해 보시고 편하실 때 회신 부탁드려요. 일정에 맞춰 진행할게요.' }[angle];
  // '' = 빈 줄, null = 이번엔 넣지 않는 줄
  const BR = '';
  const body = ([
    `안녕하세요, ${brand} 담당자님.`,
    ...opener,
    `${target(p)} 직접 경험하고 제 블로그 독자분들께 솔직한 후기로 소개하고 싶어 연락드렸습니다.`,
    BR,
    f.audience || nums || top || picked.length ? '업체에 도움이 되는 점' : null,
    f.audience && angle !== 'reader' ? `- 주요 독자: ${f.audience.replace(/[.。]$/, '')}` : null,
    nums && angle !== 'numbers' ? `- ${nums}` : null,
    !picked.length && top ? `- 대표 글: ${top.title}(조회 ${top.views.toLocaleString('ko-KR')}회)` : null,
    ...lines(f.strengths).slice(0, 2).map(l => `- ${l}`),
    BR,
    offers.length || p.schedule || price ? '제안 내용' : null,
    offers.length ? `- 방식: ${offers.join(', ')}` : null,
    p.schedule ? `- 일정: ${p.schedule}` : null,
    price ? `- 비용: ${price}` : null,
    offers.length || p.schedule || price ? '- 게시 후 조회수 등 결과를 정리해 공유드려요.' : null,
    BR,
    rest.length ? BR : null,
    rest.length ? (angle === 'post' ? '이런 글도 썼어요' : '비슷한 글을 이렇게 썼어요') : null,
    ...rest.map(x => `- ${x.title}${views(x.views)}: ${x.url}`),
    BR,
    `블로그 소개서(PDF)를 첨부했어요. ${closing}`,
    BR,
    `${name} 드림`,
    [f.contact_email, f.contact_extra].filter(Boolean).join(' · '),
  ] as (string | null)[]).filter((l): l is string => l !== null).filter((l, i, arr) => !(l === '' && (i === 0 || arr[i - 1] === ''))).join('\n').trim().replace(/\n{3,}/g, '\n\n');
  return { subject, body };
}

/** 메일 앱 열기 주소(본문이 너무 길면 일부 메일 앱이 자르므로 1,800자까지) */
export function mailtoHref(to: string, subject: string, body: string) {
  return `mailto:${encodeURIComponent(to.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.slice(0, 1800))}`;
}

/** 인스타 DM용 짧은 제안(규칙, 300자 안팎): 누구인지 → 왜 이 업체 → 숫자 한 줄 → 답장 방법 */
export function defaultDm(f: ProposalForm, s: ProposalStats, name: string, p: Pitch) {
  const blog = f.blog_name || '제 블로그';
  const nums = numbersLine(s);
  return [
    `안녕하세요, ${p.brand ? `${p.brand} ` : ''}담당자님!`,
    `${f.topic ? `${f.topic} 블로그 ` : '블로그 '}「${blog}」${eulReul(blog) === '를' ? '를' : '을'} 운영하는 ${name}입니다.`,
    p.reason ? sentence(p.reason) : '',
    `${target(p)} 직접 경험하고 블로그 후기로 소개하고 싶어 연락드렸어요.`,
    nums ? `(${nums})` : '',
    priceLine(f) ? `비용: ${priceLine(f)}` : '',
    f.contact_email ? `괜찮으시면 메일 주소를 알려 주시거나 ${f.contact_email}로 연락 주세요. 소개서를 보내 드릴게요.` : '괜찮으시면 답장 주세요. 소개서를 보내 드릴게요.',
    '감사합니다!',
  ].filter(Boolean).join('\n');
}

/** 인스타 아이디(@포함·주소도 됨) → DM 열기 주소. 형식이 틀리면 null */
export function instagramDmHref(handle: string) {
  const id = handle.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
  return /^[A-Za-z0-9._]{1,30}$/.test(id) ? `https://ig.me/m/${id}` : null;
}
