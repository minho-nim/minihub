import {useEffect, useMemo, useState} from 'react';
import {ExternalLink, Link2} from 'lucide-react';
import {syncEngine} from '../../sync/syncEngine';
import {noteLinks} from '../../utils/noteLinks';

// 링크 미리보기 카드(시안 3A): 메모 본문의 https 주소를 제목·사이트 카드로 보여 준다.
// 제목은 서버가 공개 페이지에서 글자로만 읽어 오고(로그인했을 때), 이 기기에만 기억한다(메모 데이터·동기화에는 넣지 않음).
export interface LinkMeta { title: string; description: string; site: string }
const KEY = 'minially.linkPreviews';
const MAX_CACHE = 300;

function readCache(): Record<string, LinkMeta> { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; } }
function writeCache(url: string, meta: LinkMeta) {
  try {
    const cache = readCache(); delete cache[url]; cache[url] = meta;
    const keys = Object.keys(cache); for (const old of keys.slice(0, Math.max(0, keys.length - MAX_CACHE))) delete cache[old];
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch { /* 기억 못 해도 카드는 주소로 보인다 */ }
}
const text = (value: unknown, max: number) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';

async function loadPreview(url: string): Promise<LinkMeta | null> {
  const code = syncEngine.code;
  if (!code || (typeof navigator !== 'undefined' && navigator.onLine === false)) return null;
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}api/link-preview`, { method: 'POST', cache: 'no-store', headers: { authorization: `Bearer ${code}`, 'content-type': 'application/json' }, body: JSON.stringify({ url }) });
    if (!res.ok) return null;
    const body = await res.json().catch(() => null);
    return { title: text(body?.title, 120), description: text(body?.description, 200), site: text(body?.site, 40) };
  } catch { return null; }
}

export function NoteLinkCards({body}: {body: string}) {
  const links = useMemo(() => noteLinks(body), [body]);
  const [metas, setMetas] = useState<Record<string, LinkMeta>>(() => readCache());
  const key = links.join('\n');
  useEffect(() => {
    const missing = links.filter(url => !metas[url]);
    if (!missing.length) return;
    let alive = true;
    // 쓰는 중에는 기다렸다가 한 번에(주소를 다 쓴 뒤에만 읽는다)
    const timer = setTimeout(() => { void (async () => {
      for (const url of missing) {
        const meta = await loadPreview(url);
        if (!alive) return;
        if (meta && (meta.title || meta.site)) { writeCache(url, meta); setMetas(prev => ({...prev, [url]: meta})); }
      }
    })(); }, 1200);
    return () => { alive = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!links.length) return null;
  return <ul aria-label="메모 속 링크" className="px-4 sm:px-6 pt-1 pb-2 grid gap-1.5 sm:grid-cols-2">
    {links.map(url => {
      const meta = metas[url]; let host = url; try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { /* 주소 그대로 */ }
      return <li key={url} className="min-w-0">
        <a href={url} target="_blank" rel="noopener noreferrer" className="flex items-start gap-2 min-w-0 rounded-xl border border-app-line bg-white/80 px-3 py-2 hover:border-app-accent">
          <Link2 aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0 text-app-accent-ink"/>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-app-ink truncate">{meta?.title || host}</span>
            {meta?.description && <span className="block text-[11px] text-app-muted line-clamp-2 break-words">{meta.description}</span>}
            <span className="block text-[11px] text-app-muted truncate">{meta?.site || host}{!meta && ' · 붙여 넣은 링크'}</span>
          </span>
          <ExternalLink aria-hidden="true" className="w-3.5 h-3.5 mt-0.5 shrink-0 text-app-muted"/>
        </a>
      </li>;
    })}
  </ul>;
}
