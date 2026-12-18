import { useRef, useState, type PointerEvent as RPE } from 'react';
import { Modal } from './Modal';
import { blurBoxes, findFaces, type Box } from './privacy';

// 사진 개인정보 확인(소유자 결정 2026-11-30, 시안 1A): 이 기기 안에서 얼굴을 찾고, 사람이 골라 흐리게. 번호판·전화번호·주소는 칸을 그려서.
// 흐리게 하면 '사진 고치기'와 같은 길(PUT /api/photos/:id)로 바꿔 저장해 원본은 남는다(사진 고치기에서 '원본으로').
interface P { id: string; name: string }
const pct = (v: number) => `${(v * 100).toFixed(2)}%`;

export function PrivacyCheck({ photos, ver, onSaved, onChecked, onClose }: { photos: P[]; ver: Record<string, number>; onSaved: (id: string) => void; onChecked: (ids: string[]) => void; onClose: () => void }) {
  const [boxes, setBoxes] = useState<Record<string, Box[]>>({});
  const [scanned, setScanned] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const drag = useRef<{ id: string; x: number; y: number; el: HTMLElement } | null>(null);
  const [draft, setDraft] = useState<{ id: string; box: Box } | null>(null);
  // 2026-12-18 소유자 '흐리게는 취소 기능이 없네': 흐리게 하기 전 사진을 이 창이 열려 있는 동안 기억해 한 번씩 되돌린다
  const undo = useRef<Record<string, { blob: Blob; boxes: Box[] }[]>>({});
  const [undoN, setUndoN] = useState<Record<string, number>>({});
  const src = (id: string) => `/api/photos/${id}${ver[id] ? `?v=${ver[id]}` : ''}`;

  async function scan() {
    setMsg(null);
    let faces = 0;
    for (const [i, p] of photos.entries()) {
      setBusy(`얼굴 찾는 중 ${i + 1}/${photos.length}`);
      try { const found = await findFaces(src(p.id)); faces += found.length; setBoxes(b => ({ ...b, [p.id]: [...(b[p.id] ?? []).filter(x => x.manual), ...found] })); setScanned(s => ({ ...s, [p.id]: true })); }
      catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '얼굴을 찾지 못했어요.' }); break; }
    }
    setBusy('');
    onChecked(photos.map(p => p.id));
    setMsg(m => m ?? { kind: 'info', text: faces ? `얼굴 ${faces}개를 찾았어요. 맞으면 '흐리게', 아니면 칸을 눌러 지워요.` : '찾은 얼굴이 없어요. 작은 얼굴·옆얼굴은 놓칠 수 있어요.' });
  }
  async function blur(id: string) {
    const list = boxes[id] ?? [];
    if (!list.length) return;
    setBusy('흐리게 하는 중'); setMsg(null);
    try {
      const before = await fetch(src(id)).then(r => (r.ok ? r.blob() : null)).catch(() => null);
      const blob = await blurBoxes(src(id), list);
      await put(id, blob);
      if (before) { undo.current[id] = [...(undo.current[id] ?? []), { blob: before, boxes: list }]; setUndoN(n => ({ ...n, [id]: undo.current[id].length })); }
      setBoxes(b => ({ ...b, [id]: [] })); onSaved(id);
      setMsg({ kind: 'info', text: `${list.length}칸을 흐리게 했어요. 마음에 안 들면 '흐리게 취소'를 눌러요.` });
    } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '흐리게 하지 못했어요.' }); }
    finally { setBusy(''); }
  }
  async function put(id: string, blob: Blob) {
    const r = await fetch(`/api/photos/${id}`, { method: 'PUT', body: blob, headers: { 'content-type': blob.type || 'image/jpeg' } });
    if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error || '저장하지 못했어요.');
  }
  async function revert(id: string) {
    const stack = undo.current[id] ?? [];
    const last = stack[stack.length - 1];
    if (!last) return;
    setBusy('되돌리는 중'); setMsg(null);
    try {
      await put(id, last.blob);
      setBoxes(b => ({ ...b, [id]: last.boxes }));
      undo.current[id] = stack.slice(0, -1); setUndoN(n => ({ ...n, [id]: undo.current[id].length }));
      onSaved(id);
      setMsg({ kind: 'info', text: '흐리게 하기 전으로 되돌렸어요. 칸을 고쳐 다시 흐리게 할 수 있어요.' });
    } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '되돌리지 못했어요.' }); }
    finally { setBusy(''); }
  }
  const at = (e: RPE, el: HTMLElement) => { const r = el.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }; };
  const down = (id: string) => (e: RPE<HTMLDivElement>) => { if ((e.target as HTMLElement).closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); const p = at(e, e.currentTarget); drag.current = { id, ...p, el: e.currentTarget }; };
  const move = (e: RPE<HTMLDivElement>) => { const d = drag.current; if (!d) return; const p = at(e, d.el); setDraft({ id: d.id, box: { x1: Math.min(d.x, p.x), y1: Math.min(d.y, p.y), x2: Math.max(d.x, p.x), y2: Math.max(d.y, p.y), manual: true } }); };
  const up = () => { const d = drag.current; drag.current = null; if (d && draft && draft.box.x2 - draft.box.x1 > 0.02 && draft.box.y2 - draft.box.y1 > 0.02) setBoxes(b => ({ ...b, [d.id]: [...(b[d.id] ?? []), draft.box] })); setDraft(null); };

  return (
    <Modal title="사진 개인정보 확인" wide onClose={onClose}>
      <div className="stack" style={{ gap: 10 }}>
        <div className="kit-buttons">
          <button type="button" className="btn small primary" disabled={!!busy || !photos.length} onClick={() => { void scan(); }}>얼굴 찾기</button>
          <span className="muted small">{busy || '이 기기 안에서 찾아요(사진을 밖으로 보내지 않아요). 번호판·전화번호·주소는 사진 위에 칸을 끌어 그려 흐리게 해요.'}</span>
        </div>
        <ul className="privacy-list" aria-label="사진별 개인정보">
          {photos.map((p, i) => {
            const list = boxes[p.id] ?? [], faces = list.filter(b => !b.manual).length;
            return (
              <li key={p.id} className="privacy-item">
                <div className="privacy-pic" onPointerDown={down(p.id)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label={`사진 ${i + 1}에 칸 그리기`}>
                  <img src={src(p.id)} alt={`사진 ${i + 1}: ${p.name}`} draggable={false} />
                  {list.map((b, k) => <button key={k} type="button" className={`privacy-box${b.manual ? ' manual' : ''}`} style={{ left: pct(b.x1), top: pct(b.y1), width: pct(b.x2 - b.x1), height: pct(b.y2 - b.y1) }}
                    aria-label={`사진 ${i + 1} ${b.manual ? '그린 칸' : '얼굴'} ${k + 1} 지우기`} onClick={() => setBoxes(x => ({ ...x, [p.id]: list.filter((_, j) => j !== k) }))} />)}
                  {draft?.id === p.id && <span className="privacy-box manual" style={{ left: pct(draft.box.x1), top: pct(draft.box.y1), width: pct(draft.box.x2 - draft.box.x1), height: pct(draft.box.y2 - draft.box.y1) }} />}
                </div>
                <div className="kit-buttons">
                  <span className="small">사진 {i + 1}{scanned[p.id] ? ` · 얼굴 ${faces}개` : ''}{list.length - faces ? ` · 그린 칸 ${list.length - faces}개` : ''}</span>
                  {list.length > 0 && <button type="button" className="btn small ghost" disabled={!!busy} onClick={() => setBoxes(b => ({ ...b, [p.id]: [] }))}>칸 모두 지우기</button>}
                  {(undoN[p.id] ?? 0) > 0 && <button type="button" className="btn small ghost" disabled={!!busy} onClick={() => { void revert(p.id); }}>흐리게 취소</button>}
                  <button type="button" className="btn small" disabled={!!busy || !list.length} onClick={() => { void blur(p.id); }}>흐리게{list.length ? ` (${list.length}칸)` : ''}</button>
                </div>
              </li>
            );
          })}
        </ul>
        {msg && <p className={msg.kind === 'error' ? 'error' : 'muted small'} role={msg.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{msg.text}</p>}
      </div>
    </Modal>
  );
}
