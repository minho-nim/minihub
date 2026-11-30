// 사용자가 준 공개 페이지 주소를 서버가 읽을 때 쓰는 공용 도구(미니어리 링크 카드·미니로그 관심 공고 담기).
// 공개 https만, 리디렉트도 한 번씩 다시 검사, 크기·시간 제한. 읽은 글은 데이터로만 쓰고 HTML로 넣지 않는다.

/** 밖에서 열 수 있는 https 주소만(내부·사설 주소, IP 직접 입력, 포트 지정은 거절). */
export const isPublicHttps = (u: URL) => {
  const host = u.hostname.replace(/\.+$/, '');
  return u.protocol === 'https:' && !u.port && !u.username && !u.password && host.includes('.')
    && !/^(localhost|.*\.localhost|.*\.local|.*\.internal|\d+\.\d+\.\d+\.\d+|\[.*\])$/i.test(host);
};

/** 응답 본문을 max바이트까지만 읽는다 */
export async function readCapped(res: Response, max: number) {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < max) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
  }
  await reader.cancel().catch(() => {});
  const all = new Uint8Array(Math.min(size, max));
  let offset = 0;
  for (const chunk of chunks) {
    const part = chunk.subarray(0, all.length - offset);
    all.set(part, offset);
    offset += part.byteLength;
    if (offset >= all.length) break;
  }
  return new TextDecoder().decode(all);
}

/** 공개 https 페이지의 HTML 앞부분(max바이트)만. 막히면 null. testOrigin은 시험용 가짜 서버만 허용. */
export async function fetchPublicHtml(raw: string, max = 300_000, testOrigin = ''): Promise<{ html: string; url: URL } | null> {
  try {
    let next = new URL(raw);
    const allowed = (u: URL) => isPublicHttps(u) || (!!testOrigin && u.origin === testOrigin);
    for (let hop = 0; hop < 4; hop++) {
      if (!allowed(next)) return null;
      const res = await fetch(next.toString(), { headers: { 'user-agent': 'Mozilla/5.0 (minihub link reader)', accept: 'text/html' }, redirect: 'manual', signal: AbortSignal.timeout(8000) });
      const location = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
      if (location) { await res.body?.cancel(); next = new URL(location, next); continue; }
      if (!res.ok || !(res.headers.get('content-type') ?? '').includes('html')) { await res.body?.cancel(); return null; }
      return { html: await readCapped(res, max), url: next };
    }
    return null;
  } catch { return null; }
}

const decode = (s: string) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(parseInt(n, 16), 0x10ffff)))
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
const clean = (s: string | undefined, max: number) => decode(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const meta = (html: string, key: string) => {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  return tag?.match(/content=["']([^"']*)["']/i)?.[1];
};

export interface PageMeta { title: string; description: string; site: string }
/** HTML에서 제목·설명·사이트 이름만 글자로 뽑는다(태그·제어 문자 제거, 길이 제한) */
export function pageMeta(html: string, url: URL): PageMeta {
  const title = clean(meta(html, 'og:title') ?? html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1], 120);
  return { title, description: clean(meta(html, 'og:description') ?? meta(html, 'description'), 200), site: clean(meta(html, 'og:site_name'), 40) || url.hostname.replace(/^www\./, '') };
}
