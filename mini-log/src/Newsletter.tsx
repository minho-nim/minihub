import { useMemo, useState } from 'react';
import { api } from '../../shared/client/api';
import { Modal } from './Modal';

// 이달의 글 소식 초안(소유자 결정 2026-11-30, 시안 4B): 그달 게시한 글을 골라 메일 소식이나 이웃 공지 글 초안을 만든다.
// 앱이 보내거나 올리지 않는다. 고쳐서 복사한 뒤 직접 보낸다/올린다.
interface Post { id: string; title: string; status: string; published_at: number | null; published_url?: string }
interface News { kind: 'mail' | 'notice'; subject: string; intro: string; outro: string; items: { id: string; title: string; url: string; line: string }[] }
const MAX = 6;
const kstMonth = (ms: number) => new Date(ms + 9 * 3600000).toISOString().slice(0, 7);
const shift = (m: string, d: number) => { const [y, mo] = m.split('-').map(Number); const t = new Date(Date.UTC(y, mo - 1 + d, 1)); return t.toISOString().slice(0, 7); };
const label = (m: string) => `${Number(m.slice(0, 4))}년 ${Number(m.slice(5))}월`;

export function newsText(n: News) {
  const body = n.items.map((x, i) => `${i + 1}. ${x.title}${x.line ? `\n   ${x.line}` : ''}${x.url ? `\n   ${x.url}` : ''}`).join('\n\n');
  return [n.kind === 'mail' ? `제목: ${n.subject}` : n.subject, n.intro, body, n.outro].filter(Boolean).join('\n\n');
}

export function Newsletter({ posts, onClose }: { posts: Post[]; onClose: () => void }) {
  const [month, setMonth] = useState(() => kstMonth(Date.now()));
  const list = useMemo(() => posts.filter(p => p.status === 'published' && p.published_at && kstMonth(p.published_at) === month).sort((a, b) => (b.published_at ?? 0) - (a.published_at ?? 0)), [posts, month]);
  const [picked, setPicked] = useState<Set<string>>(() => new Set());
  const chosen = list.filter(p => picked.has(p.id));
  const [kind, setKind] = useState<'mail' | 'notice'>('mail');
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const toggle = (id: string) => setPicked(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else if (n.size < MAX) n.add(id); return n; });
  const go = (d: number) => { setMonth(m => shift(m, d)); setPicked(new Set()); setText(''); setMsg(null); };
  async function make() {
    setBusy(true); setMsg(null);
    try { const r = await api<News>('/api/newsletter', { body: { draft_ids: chosen.map(p => p.id), kind, month } }); setText(newsText(r)); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '초안을 만들지 못했어요.' }); }
    finally { setBusy(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(text); setMsg({ kind: 'info', text: kind === 'mail' ? '복사했어요. 메일에 붙여 넣어 직접 보내 주세요.' : '복사했어요. 블로그 공지 글에 붙여 넣어 주세요.' }); }
    catch { setMsg({ kind: 'error', text: '복사하지 못했어요. 글을 직접 선택해 복사해 주세요.' }); }
  }
  return (
    <Modal title="이달의 글 소식" onClose={onClose}>
      <div className="news stack" style={{ gap: 10 }}>
        <div className="news-month">
          <button type="button" className="btn small ghost" onClick={() => go(-1)} aria-label="이전 달">‹</button>
          <b>{label(month)}</b>
          <button type="button" className="btn small ghost" onClick={() => go(1)} aria-label="다음 달" disabled={month >= kstMonth(Date.now())}>›</button>
          <span className="muted small">게시한 글 {list.length}개 중 {chosen.length}개 고름(최대 {MAX})</span>
        </div>
        {list.length === 0 ? <p className="muted small" style={{ margin: 0 }}>이달에 게시 완료로 기록한 글이 없어요.</p> : (
          <ul className="news-list" aria-label="소식에 넣을 글">
            {list.map(p => (
              <li key={p.id}><label><input type="checkbox" checked={picked.has(p.id)} onChange={() => toggle(p.id)} disabled={!picked.has(p.id) && picked.size >= MAX} /><span>{p.title.trim() || '제목 없는 글'}</span></label></li>
            ))}
          </ul>
        )}
        <div className="kit-buttons">
          <div className="seg" role="radiogroup" aria-label="소식 종류">
            <button type="button" role="radio" aria-checked={kind === 'mail'} onClick={() => setKind('mail')}>메일 소식</button>
            <button type="button" role="radio" aria-checked={kind === 'notice'} onClick={() => setKind('notice')}>이웃 공지 글</button>
          </div>
          <button type="button" className="btn small primary" onClick={() => { void make(); }} disabled={busy || !chosen.length}>{busy ? '쓰는 중…' : '초안 만들기'}</button>
        </div>
        {text && (
          <>
            <label htmlFor="news-text" className="sr-only">소식 초안</label>
            <textarea id="news-text" className="textarea" rows={12} value={text} onChange={e => setText(e.target.value)} />
            <div className="kit-buttons">
              <button type="button" className="btn small primary" onClick={() => { void copy(); }}>복사</button>
              <span className="muted small">앱이 보내지 않아요. 고친 뒤 복사해서 직접 보내거나 올려 주세요.</span>
            </div>
          </>
        )}
        {msg && <p className={msg.kind === 'error' ? 'error' : 'muted small'} role={msg.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{msg.text}</p>}
      </div>
    </Modal>
  );
}
