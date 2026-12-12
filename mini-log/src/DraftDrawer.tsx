import { useEffect, useRef, useState } from 'react';

// 2026-12-12 소유자 '1가': 원고를 쓰다가 다른 원고로 바로 넘어가는 왼쪽 서랍(예전 옆 메뉴 원고 목록을 대신함)
export interface DrawerDraft { id: string; title: string; body: string; status: string; planned_on: string | null; updated_at: number; published_at?: number | null }
const GROUPS: { key: string; label: string }[] = [{ key: 'draft', label: '쓰는 중' }, { key: 'approved', label: '올릴 준비' }, { key: 'published', label: '게시됨(최근 5편)' }];
// 2026-12-12 소유자 '서랍에 폭 조절만'(옛 옆 메뉴의 폭 조절을 서랍으로): 오른쪽 끝을 끌거나 화살표 키로 260~560px, 두 번 누르면 처음 폭
const W_KEY = 'minilog.drawer.w';
const W_MIN = 260, W_MAX = 560, W_DEF = 340;
const clampW = (n: number) => Math.min(W_MAX, Math.max(W_MIN, Math.round(n)));
const readW = () => { try { const n = Number(localStorage.getItem(W_KEY)); return n ? clampW(n) : W_DEF; } catch { return W_DEF; } };
const md = (ms: number) => { const d = new Date(ms + 9 * 3600000); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };

export function DraftDrawer({ drafts, current, onPick, onClose }: { drafts: DrawerDraft[]; current: string | null; onPick: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const [w, setW] = useState(readW);
  const drag = useRef<number | null>(null);
  const keep = (n: number) => { const v = clampW(n); setW(v); try { localStorage.setItem(W_KEY, String(v)); } catch { /* 기억 못 해도 된다 */ } };
  useEffect(() => {
    input.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const needle = q.trim().toLowerCase();
  const match = (d: DrawerDraft) => !needle || `${d.title} ${d.body.slice(0, 400)}`.toLowerCase().includes(needle);
  const sub = (d: DrawerDraft) => d.status === 'published' && d.published_at ? `${md(d.published_at)} 게시` : d.planned_on ? `${Number(d.planned_on.slice(5, 7))}/${Number(d.planned_on.slice(8))} 게시 예정` : `${md(d.updated_at)} 고침`;
  const lists = GROUPS.map(g => {
    let list = drafts.filter(d => d.status === g.key && match(d)).sort((a, b) => (b.published_at ?? b.updated_at) - (a.published_at ?? a.updated_at));
    if (g.key === 'published') list = list.slice(0, 5);
    return { ...g, list };
  });
  const empty = lists.every(g => g.list.length === 0);
  return (
    <div className="dd-wrap no-print">
      <button type="button" className="dd-backdrop" aria-label="원고 서랍 닫기" tabIndex={-1} onClick={onClose} />
      <section className="dd" role="dialog" aria-modal="true" aria-labelledby="dd-title" style={{ width: `min(${w}px, 86vw)` }}>
        <div className="dd-resize" role="separator" aria-orientation="vertical" aria-label="서랍 폭 조절" aria-valuemin={W_MIN} aria-valuemax={W_MAX} aria-valuenow={w} tabIndex={0} title="끌어서 폭 조절 · 두 번 누르면 처음 폭"
          onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = e.currentTarget.parentElement!.getBoundingClientRect().left; }}
          onPointerMove={e => { if (drag.current !== null) setW(clampW(e.clientX - drag.current)); }}
          onPointerUp={e => { if (drag.current === null) return; keep(e.clientX - drag.current); drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}
          onDoubleClick={() => keep(W_DEF)}
          onKeyDown={e => { const d = e.key === 'ArrowLeft' ? -20 : e.key === 'ArrowRight' ? 20 : 0; if (d) { e.preventDefault(); keep(w + d); } }} />
        <div className="dd-head"><h2 id="dd-title">원고</h2><button type="button" className="dd-close" aria-label="닫기" onClick={onClose}>✕</button></div>
        <input ref={input} className="input" type="search" aria-label="원고 제목 찾기" placeholder="제목·내용 찾기" value={q} onChange={e => setQ(e.target.value)} />
        <div className="dd-body">
          {empty && <p className="muted small">{needle ? '찾는 원고가 없어요.' : '아직 원고가 없어요.'}</p>}
          {lists.filter(g => g.list.length > 0).map(g => (
            <div key={g.key} className="dd-group">
              <h3 className="dd-label">{g.label} <span>{g.list.length}</span></h3>
              <ul>
                {g.list.map(d => (
                  <li key={d.id}>
                    <button type="button" className="dd-item" aria-current={d.id === current ? 'true' : undefined} onClick={() => { onPick(d.id); onClose(); }}>
                      <b>{d.title.trim() || '제목 없는 원고'}</b><small>{sub(d)}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
