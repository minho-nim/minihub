// 올리기 보조: 네이버·티스토리 글쓰기에 붙여 넣을 글과 사진 파일 이름을 만든다.

/** 본문의 [사진 n] 표시를 붙여 넣은 뒤 눈에 잘 띄는 '📷 사진 n'으로 바꾼다(그 자리에 사진을 넣으면 됨). */
export const pasteBody = (body: string) => body.replace(/\[사진\s*(\d+)\]/g, '📷 사진 $1').trim();
export const hashtagLine = (tags: string[]) => tags.map(t => `#${t}`).join(' ');
export const fullText = (title: string, body: string, tags: string[]) => [title.trim(), pasteBody(body), hashtagLine(tags)].filter(Boolean).join('\n\n');

/** 사진 파일 이름: 'minilog_20261124_01.jpg'. 번호 순서 = 글 순서.
 *  한글 이름은 일부 브라우저(헤드리스 Chrome 등)에서 'download'로 바뀌어 영문·숫자만 쓴다. */
export function photoFileName(index: number, now = Date.now()) {
  const day = new Date(now + 9 * 3600000).toISOString().slice(0, 10).replace(/-/g, '');
  return `minilog_${day}_${String(index + 1).padStart(2, '0')}.jpg`;
}

/** 인스타그램 글(규칙): 제목 한 줄 + 본문(사진 표시 빼고, 문단 사이 빈 줄) + 해시태그 30개까지. 인스타 글자 한도 2,200자 안으로. */
export function instagramText(title: string, body: string, tags: string[], caption?: string) {
  const strip = (t: string) => t.replace(/[ \t]*\[사진\s*\d*\][ \t]*/g, '').split('\n').map(l => l.trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const text = strip(caption ?? [title.trim(), body].filter(Boolean).join('\n\n'));
  const line = [...new Set(tags.map(t => t.replace(/^#+/, '').replace(/\s+/g, '')).filter(Boolean))].slice(0, 30).map(t => `#${t}`).join(' ');
  const room = 2200 - (line ? line.length + 2 : 0);
  const cut = text.length > room ? `${text.slice(0, Math.max(0, room - 1)).trimEnd()}…` : text;
  return [cut, line].filter(Boolean).join('\n\n');
}

/** 본문을 짧은 글용으로: 사진 표시·빈 줄 정리, 문장 단위로 자른다 */
function shortBody(title: string, body: string) {
  return [title.trim(), body.replace(/[ \t]*\[사진\s*\d*\][ \t]*/g, '').replace(/\n{2,}/g, '\n').trim()].filter(Boolean).join('\n\n');
}
function cutTo(text: string, fits: (t: string) => boolean) {
  if (fits(text)) return text;
  const parts = text.split(/(?<=[.!?~요다])\s+/);
  let out = '';
  for (const p of parts) { const next = out ? `${out} ${p}` : p; if (!fits(`${next}…`)) break; out = next; }
  if (!out) { out = text; while (out && !fits(`${out}…`)) out = out.slice(0, -1); }
  return `${out.trimEnd()}…`;
}

/** 스레드: 500자, 주제 태그 1개 권장. 글 주소가 있으면 끝에 붙인다 */
export const THREADS_LIMIT = 500;
export function threadsText(title: string, body: string, tags: string[], url = '', draft?: string) {
  const tag = tags.map(t => t.replace(/^#+/, '').replace(/\s+/g, '')).find(Boolean);
  const tail = [url.trim(), tag ? `#${tag}` : ''].filter(Boolean).join('\n');
  const room = THREADS_LIMIT - (tail ? tail.length + 2 : 0);
  return [cutTo((draft ?? shortBody(title, body)).trim(), t => t.length <= room), tail].filter(Boolean).join('\n\n');
}

/** X 글자 수: 한글·한자·일본어는 2, 주소는 23으로 센다(X 기준) */
export function xLength(text: string) {
  let n = 0;
  const rest = text.replace(/https?:\/\/\S+/g, () => { n += 23; return ''; });
  for (const ch of rest) n += /[ᄀ-ᇿ　-鿿가-힯豈-﫿＀-￯]/.test(ch) ? 2 : 1;
  return n;
}
export const X_LIMIT = 280;
export function xText(title: string, body: string, tags: string[], url = '', draft?: string) {
  const tag = tags.map(t => t.replace(/^#+/, '').replace(/\s+/g, '')).find(Boolean);
  const tail = [url.trim(), tag ? `#${tag}` : ''].filter(Boolean).join(' ');
  const room = X_LIMIT - (tail ? xLength(tail) + 1 : 0);
  return [cutTo((draft ?? title.trim()) || shortBody(title, body), t => xLength(t) <= room), tail].filter(Boolean).join('\n');
}

/** 글이 채워진 채로 여는 작성 화면 주소(게시는 사람이 그 앱에서 누른다) */
export const composeUrl = (where: 'threads' | 'x', text: string) =>
  where === 'threads' ? `https://www.threads.net/intent/post?text=${encodeURIComponent(text)}` : `https://x.com/intent/post?text=${encodeURIComponent(text)}`;

/**
 * 인스타 캡션 점검(Later·Planoly처럼): 피드에는 첫 125자 안팎만 보이고 '더 보기'로 접힌다.
 * 첫 줄은 짧게(40자 안) 눈길을 끌고, 해시태그는 3~5개만 고르는 것을 권장한다.
 */
export function instaCheck(text: string) {
  const body = text.replace(/\r/g, '');
  const first = body.split('\n').find(l => l.trim()) ?? '';
  const tags = body.match(/#[^\s#]+/g) ?? [];
  return {
    preview: body.replace(/\n+/g, ' ').slice(0, 125),
    items: [
      { label: '첫 줄 40자 안(피드에서 눈에 띄게)', ok: first.trim().length > 0 && first.trim().length <= 40, hint: `지금 ${first.trim().length}자` },
      { label: '해시태그 3~5개', ok: tags.length >= 3 && tags.length <= 5, hint: `지금 ${tags.length}개` },
      { label: '2,200자 안', ok: body.length <= 2200, hint: `지금 ${body.length.toLocaleString('ko-KR')}자` },
    ],
  };
}

/**
 * 카드뉴스 7장 글(Canva 카드뉴스처럼, 규칙으로): 1장 표지(제목) → 2~6장 문단마다 첫 문장(소제목이 있으면 소제목+첫 문장) → 7장 마무리.
 * 문장은 장마다 60자 안으로 자르고, 사람이 고쳐 쓸 수 있다.
 */
export function cardSlides(title: string, body: string): string[] {
  const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
  const lines = body.replace(/[ \t]*\[사진\s*\d*\][ \t]*/g, '').split('\n').map(l => l.trim()).filter(Boolean);
  const points: string[] = [];
  for (let i = 0; i < lines.length && points.length < 5; i++) {
    const line = lines[i];
    const isHead = line.length <= 25 && !/[.!?~요다]$/.test(line);
    if (isHead && lines[i + 1]) { points.push(`${line.replace(/^[■●▶◆#\s]+/, '')}\n${cut(lines[i + 1].split(/(?<=[.!?~요다])\s/)[0], 60)}`); i++; }
    else points.push(cut(line.split(/(?<=[.!?~요다])\s/)[0], 60));
  }
  while (points.length < 5) points.push('');
  return [cut(title.trim() || '제목', 40), ...points, '자세한 이야기는 블로그에서\n저장해 두고 필요할 때 보세요'];
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** 줄 안 표기: **굵게** */
const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
/**
 * 서식째 복사(소유자 결정 2026-11-30, 시안 1A): 본문 표기를 네이버 편집기에 붙여 넣으면 서식이 남는 HTML로.
 * '## 소제목'·'■ 소제목' → 굵은 큰 글씨, '**굵게**' → 굵게, '> 인용' → 인용, '---' → 구분선, [사진 n] → 사진 자리 표시.
 * 사용자 글은 모두 글자로 바꿔(escape) 넣고, 태그는 이 함수가 만든 것만 쓴다.
 */
export function richHtml(title: string, body: string, tags: string[]) {
  const out: string[] = [];
  if (title.trim()) out.push(`<p><span style="font-size:24px"><b>${inline(title.trim())}</b></span></p>`);
  for (const raw of body.replace(/\r/g, '').split('\n')) {
    const line = raw.trimEnd();
    if (!line.trim()) { out.push('<p><br></p>'); continue; }
    const photo = line.match(/^\s*\[사진\s*(\d+)\]\s*$/);
    if (photo) { out.push(`<p>📷 사진 ${photo[1]}</p>`); continue; }
    if (/^\s*(-{3,}|_{3,}|\*{3,})\s*$/.test(line)) { out.push('<hr>'); continue; }
    const head = line.match(/^\s*(#{1,3}|■)\s*(.+)$/);
    if (head) { out.push(`<p><span style="font-size:19px"><b>${inline(head[2])}</b></span></p>`); continue; }
    const quote = line.match(/^\s*>\s?(.*)$/);
    if (quote) { out.push(`<blockquote><p>${inline(quote[1])}</p></blockquote>`); continue; }
    out.push(`<p>${inline(line).replace(/\[사진\s*(\d+)\]/g, '📷 사진 $1')}</p>`);
  }
  const tagLine = hashtagLine(tags);
  if (tagLine) out.push('<p><br></p>', `<p>${esc(tagLine)}</p>`);
  return out.join('');
}
/** 서식째 복사할 때 함께 넣는 글자판(표기는 지운 것) */
export const richPlain = (title: string, body: string, tags: string[]) =>
  fullText(title, body.replace(/^\s*(#{1,3}|■)\s*/gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*>\s?/gm, '').replace(/^\s*(-{3,}|_{3,}|\*{3,})\s*$/gm, '────────'), tags);

/** 릴스·클립 대본 묶음(묶음 ② A): 블로그 검색형 제목 + 인스타 첫 장 후킹 + 20초 대본. AI가 없으면 원고에서 기본 틀을 만든다 */
export interface ReelsPack { search_title: string; hook: string; script: string[] }
export function reelsDefault(title: string, body: string): ReelsPack {
  const lines = pasteBody(body).replace(/📷 사진 \d+/g, '').split(/\n+/).map(l => l.replace(/^#+\s*|^■\s*|^>\s*/, '').trim()).filter(l => l.length >= 8);
  const heads = body.split('\n').filter(l => /^(##|■)\s*/.test(l)).map(l => l.replace(/^(##|■)\s*/, '').trim()).filter(Boolean);
  const points = (heads.length ? heads : lines).slice(0, 3);
  return {
    search_title: title.trim(),
    hook: lines[0] ? `${lines[0].slice(0, 30)}${lines[0].length > 30 ? '…' : ''}` : title.trim(),
    script: [lines[0] ?? title.trim(), ...points.map((p, i) => `${i + 1}. ${p.slice(0, 40)}`), '자세한 건 프로필 링크 블로그에서'],
  };
}
export const reelsText = (p: ReelsPack) => [`[블로그 검색형 제목]\n${p.search_title}`, `[인스타 첫 장]\n${p.hook}`, `[릴스·클립 대본 20초]\n${p.script.join('\n')}`].join('\n\n');

// ── 올린 뒤 챙기기(시안 ③A): 글자만 만들고 보내기는 사람이 한다 ──
/** 본문에 나온 순서대로 https 링크(같은 것은 한 번) + 맨 위에 게시 주소 */
export function linkList(body: string, publishedUrl = ''): string[] {
  const found = body.match(/https:\/\/[^\s)\]<>"']+/g) ?? [];
  const clean = found.map(u => u.replace(/[.,!?。]+$/, ''));
  return [...new Set([publishedUrl, ...clean].filter(u => /^https:\/\//.test(u)))];
}
export const storyText = (title: string, url: string) => [`새 글 올렸어요: ${title.trim() || '새 글'}`, url].filter(Boolean).join('\n');
/** 마무리 문구 후보 3개(본문 끝에 붙일 말). 글 종류에 따라 첫 문장만 바꾼다 */
export function closingLines(title: string, postType = ''): string[] {
  const t = title.replace(/^\[[^\]]*\]\s*/, '').trim() || '이번 글';
  const lead = /맛집|카페|food|cafe/i.test(postType) ? '다녀오실 분들께' : /여행|travel/i.test(postType) ? '여행 준비하시는 분들께' : '고민하시는 분들께';
  return [
    `${lead} 조금이라도 도움이 되었으면 좋겠어요. 궁금한 점은 댓글로 남겨 주세요!`,
    `${t} 이야기는 여기까지예요. 다음 글에서 또 만나요 :)`,
    `직접 써 보고 느낀 그대로 적었어요. 공감과 이웃 추가는 큰 힘이 돼요!`,
  ];
}
