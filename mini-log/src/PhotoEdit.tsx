import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { askConfirm } from './confirm';
import { Modal } from './Modal';
import { COLORS, fontCss, layerRect, uid, type Layer, type TextBg } from './thumbDraw';
import { findSpots, gridFromImage } from './thumbSpot';
import { listFonts, type MyFont } from './myFonts';
import { loadFontKey } from './fontKit';
import { DecoPicker } from './DecoPicker';
import { decoPatch } from './textDeco';
import { cropGeom, FILTERS, isStart, mergeEdit, readEdit, renderEdit, RATIOS, START, TONES, type EditState, type Part, type ToneKey } from './photoEditCore';

// 원고 사진 고치기(소유자 요청 2026-11-29: 실제 편집 앱처럼, 인스타 게시물 고치듯 편하게).
// 탭: 자르기(비율·돌리기·기울기·끌어서 위치·두 손가락 확대) · 보정 · 필터 · 글자(끌어 옮기기·두 손가락 크기·굵게·색·바탕·맞춤).
// 원본은 서버에 따로 남고, 설정을 저장해 두었다가 다시 열면 원본에 이어서 고친다. '여러 장에 적용'은 고른 사진에만, 고른 부분만.

export interface EditPhoto { id: string; name: string; edit?: string; has_orig?: number }
const BG_NAMES: [TextBg, string][] = [['none', '바탕 없음'], ['box', '상자'], ['band', '띠'], ['pill', '테두리']];
const FONT_NAMES: [Layer['font'], string][] = [['sans', '기본'], ['hand', '손글씨'], ['serif', '명조']];
const ALIGN_NAMES: [NonNullable<Layer['align']>, string][] = [['center', '가운데'], ['left', '왼쪽'], ['right', '오른쪽']];
const PALETTE = [...new Set([...COLORS, '#000000', '#3BAA5C'])];
const next = <T,>(list: [T, string][], v: T) => list[(list.findIndex(x => x[0] === v) + 1) % list.length];
type Tab = 'crop' | 'tone' | 'filter' | 'text';

async function loadImage(url: string) {
  const r = await fetch(url, { cache: 'no-store', credentials: 'same-origin' });
  if (!r.ok) throw new Error('사진을 불러오지 못했어요.');
  const src = URL.createObjectURL(await r.blob());
  try {
    return await new Promise<HTMLImageElement>((res, rej) => { const el = new Image(); el.onload = () => res(el); el.onerror = () => rej(new Error('사진을 열지 못했어요.')); el.src = src; });
  } finally { window.setTimeout(() => URL.revokeObjectURL(src), 1000); }
}

/** 고친 그림을 올리고 설정을 저장한다(원본은 서버가 처음 한 번 따로 남김) */
async function upload(id: string, img: HTMLImageElement, s: EditState, hadOrig: boolean) {
  const send = async (init: RequestInit) => {
    let r: Response;
    try { r = await fetch(`/api/photos/${id}`, { credentials: 'same-origin', ...init }); } catch { throw new Error('인터넷 연결을 확인해 주세요.'); }
    const data = await r.json().catch(() => ({})) as { photo?: Record<string, unknown>; error?: string };
    if (!r.ok) throw new Error(data.error ?? '사진을 저장하지 못했어요.');
    return data;
  };
  let photo: Record<string, unknown> | undefined;
  if (isStart(s)) {
    if (hadOrig) photo = (await send({ method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ restore: true }) })).photo;
  } else {
    const { canvas } = renderEdit(img, s, { max: 1600 });
    const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', 0.9));
    if (!blob) throw new Error('사진을 만들지 못했어요.');
    photo = (await send({ method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: blob })).photo;
    await send({ method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ edit: JSON.stringify(s) }) });
    photo = { ...photo, edit: JSON.stringify(s) };
  }
  await fetch(`/api/photos/${id}`, { cache: 'reload', credentials: 'same-origin' }).catch(() => undefined); // 브라우저에 남은 예전 그림을 새로
  return photo;
}

export function PhotoEdit({ photos, startId, onClose, onSaved }: {
  photos: EditPhoto[]; startId: string; onClose: () => void;
  /** 저장한 사진(서버 정보). 목록·미리보기를 새로 그린다 */
  onSaved: (photo: Record<string, unknown> & { id: string }) => void;
}) {
  const [curId, setCurId] = useState(startId);
  const index = Math.max(0, photos.findIndex(p => p.id === curId));
  const photo = photos[index];
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState('');
  const [s, setS] = useState<EditState>(() => readEdit(photo?.edit));
  const [base, setBase] = useState<EditState>(() => readEdit(photo?.edit));
  const undo = useRef<EditState[]>([]), redo = useRef<EditState[]>([]);
  const [, bump] = useState(0);
  const [tab, setTab] = useState<Tab>('crop');
  const [toneKey, setToneKey] = useState<ToneKey>('exposure');
  const [sel, setSel] = useState<string | null>(null);
  const [typing, setTyping] = useState<string | null>(null);
  const [compare, setCompare] = useState(false);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [batch, setBatch] = useState(false);
  // 내 글씨체(같이 쓰는 다른 계정 것 포함): 글자 탭에서 고르고, 쓰인 글씨체는 불러온 뒤 다시 그린다
  const [myFonts, setMyFonts] = useState<MyFont[]>([]);
  const [fontTick, setFontTick] = useState(0);
  useEffect(() => { void listFonts().then(setMyFonts); }, []);
  const fontChoices: [Layer['font'], string][] = [...FONT_NAMES, ...myFonts.map(f => [`my:${f.id}` as Layer['font'], f.name] as [Layer['font'], string])];
  const usedFonts = [...new Set(s.texts.map(t => t.font).filter(f => f.startsWith('my:') || f.startsWith('kit:')))].join(',');
  useEffect(() => {
    if (!usedFonts) return;
    let alive = true;
    void Promise.all(usedFonts.split(',').map(loadFontKey)).then(r => { if (alive) { setFontTick(t => t + 1); if (r.includes(false)) setMessage({ kind: 'error', text: '글씨체를 불러오지 못해 기본 글씨로 보여요.' }); } });
    return () => { alive = false; };
  }, [usedFonts]);
  const view = useRef<HTMLCanvasElement>(null);
  const geo = useRef({ k: 1, H: 1080, boxes: [] as { id: string; x: number; y: number; w: number; h: number }[] });
  const guides = useRef({ v: false, h: false });
  const sRef = useRef(s); sRef.current = s;
  const dirty = JSON.stringify(s) !== JSON.stringify(base);

  // 사진 바꾸면(이전·다음) 원본과 저장된 설정을 새로 읽는다
  useEffect(() => {
    if (!photo) return;
    let alive = true;
    setImg(null); setLoadError(''); setSel(null); setTyping(null); undo.current = []; redo.current = [];
    const saved = readEdit(photo.edit); setS(saved); setBase(saved);
    loadImage(`/api/photos/${photo.id}?orig=1`).then(el => { if (alive) setImg(el); }).catch(e => { if (alive) setLoadError(e instanceof Error ? e.message : '사진을 불러오지 못했어요.'); });
    return () => { alive = false; };
  }, [photo?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  /** 바꾸기(되돌리기 기록 남김). record=false는 끄는 중(슬라이더·끌기 중간) */
  const update = useCallback((fn: (cur: EditState) => EditState, record = true) => {
    if (record) { undo.current.push(sRef.current); if (undo.current.length > 60) undo.current.shift(); redo.current = []; bump(n => n + 1); }
    setS(cur => fn(cur));
  }, []);
  const snapshot = () => { undo.current.push(sRef.current); redo.current = []; bump(n => n + 1); };
  const doUndo = () => { const p = undo.current.pop(); if (!p) return; redo.current.push(sRef.current); setS(p); bump(n => n + 1); };
  const doRedo = () => { const p = redo.current.pop(); if (!p) return; undo.current.push(sRef.current); setS(p); bump(n => n + 1); };
  const setText = (id: string, patch: Partial<Layer>, record = true) => update(cur => ({ ...cur, texts: cur.texts.map(t => (t.id === id ? { ...t, ...patch } : t)) }), record);
  const selText = s.texts.find(t => t.id === sel) ?? null;
  // 글자 추천 자리(시안 A·C와 같은 계산): 글자 없이 그린 사진을 칸으로 읽어, 고른 글자를 위아래로 옮길 빈 곳 3곳
  const photoKey = JSON.stringify({ ...s, texts: [] });
  const spotGrid = useMemo(() => {
    if (!img) return null;
    const r = renderEdit(img, { ...s, texts: [] }, { max: 240 });
    return { grid: gridFromImage(r.canvas, r.canvas.width, r.canvas.height), H: r.H };
  }, [img, photoKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const textSpots = (() => {
    if (!selText || !spotGrid?.grid) return [];
    const r = layerRect(selText, spotGrid.H);
    return r ? findSpots(spotGrid.grid, { x: r.x / 1080, y: r.y / spotGrid.H, w: r.w / 1080, h: r.h / spotGrid.H }, null, '1:1') : [];
  })();

  // 미리보기(작게 그려 빠르게) + 고르기 상자·맞춤선·삼등분선
  useEffect(() => {
    if (!img || !view.current) return;
    const id = requestAnimationFrame(() => {
      const c = view.current; if (!c) return;
      const shown = compare ? { ...s, filter: 'none' as const, tone: START.tone, texts: [] } : { ...s, texts: s.texts.filter(t => t.id !== typing) };
      const r = renderEdit(img, shown, { max: 960, canvas: c });
      geo.current = { k: r.k, H: r.H, boxes: r.boxes };
      const ctx = c.getContext('2d')!;
      const u = c.width / 1080;
      ctx.save(); ctx.setTransform(u, 0, 0, u, 0, 0);
      if (tab === 'crop' && !compare) {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2 / u * 0.6;
        for (const f of [1 / 3, 2 / 3]) { ctx.beginPath(); ctx.moveTo(1080 * f, 0); ctx.lineTo(1080 * f, r.H); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, r.H * f); ctx.lineTo(1080, r.H * f); ctx.stroke(); }
      }
      if (guides.current.v || guides.current.h) {
        ctx.strokeStyle = '#E6007E'; ctx.lineWidth = 3;
        if (guides.current.v) { ctx.beginPath(); ctx.moveTo(540, 0); ctx.lineTo(540, r.H); ctx.stroke(); }
        if (guides.current.h) { ctx.beginPath(); ctx.moveTo(0, r.H / 2); ctx.lineTo(1080, r.H / 2); ctx.stroke(); }
      }
      const b = r.boxes.find(x => x.id === sel);
      if (b && !compare) { ctx.setLineDash([14, 9]); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4; ctx.strokeRect(b.x, b.y, b.w, b.h); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineDashOffset = 14; ctx.strokeRect(b.x, b.y, b.w, b.h); }
      ctx.restore();
    });
    return () => cancelAnimationFrame(id);
  }, [img, s, sel, tab, compare, typing, fontTick]);

  // 필터 미리보기 작은 그림(사진이 바뀌거나 자르기가 바뀔 때만)
  const cropKey = JSON.stringify([s.rot, s.angle, s.flip, s.ratio, s.zoom, s.cx, s.cy]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!img || tab !== 'filter') return;
    const t = window.setTimeout(() => {
      const out: Record<string, string> = {};
      for (const f of FILTERS) out[f.key] = renderEdit(img, { ...sRef.current, filter: f.key, strength: 100, tone: START.tone, texts: [] }, { max: 120 }).canvas.toDataURL('image/jpeg', 0.7);
      setThumbs(out);
    }, 60);
    return () => window.clearTimeout(t);
  }, [img, tab, cropKey]);

  // 키보드: Ctrl+Z 되돌리기, Ctrl+Shift+Z·Ctrl+Y 다시, Delete 고른 글자 지우기
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (typing || (e.target as HTMLElement)?.closest('input[type=text], textarea')) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); }
      else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); doRedo(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !(e.target as HTMLElement)?.closest('input, select')) { e.preventDefault(); removeText(sel); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  /* ---------- 손가락·마우스 ---------- */
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ mode: 'text' | 'pan' | 'pinch' | null; id?: string; start?: EditState; d0?: number; size0?: number; zoom0?: number; moved?: boolean }>({ mode: null });
  const lastTap = useRef({ id: '', t: 0 });
  const toUnits = (e: { clientX: number; clientY: number }) => {
    const r = view.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 1080, y: ((e.clientY - r.top) / r.height) * geo.current.H, r };
  };
  const hitText = (x: number, y: number) => [...geo.current.boxes].reverse().find(b => x >= b.x - 12 && x <= b.x + b.w + 12 && y >= b.y - 12 && y <= b.y + b.h + 12)?.id ?? null;

  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!img || compare) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { mode: 'pinch', id: sel ?? undefined, start: sRef.current, d0: Math.hypot(a.x - b.x, a.y - b.y), size0: selText?.size, zoom0: sRef.current.zoom };
      snapshot();
      return;
    }
    const p = toUnits(e);
    const hit = hitText(p.x, p.y);
    if (hit) {
      // 같은 글자를 빨리 두 번 누르면 글자 고치기
      const now = Date.now();
      if (lastTap.current.id === hit && now - lastTap.current.t < 320) { setTyping(hit); lastTap.current = { id: '', t: 0 }; return; }
      lastTap.current = { id: hit, t: now };
      setSel(hit); setTab('text');
      gesture.current = { mode: 'text', id: hit, start: sRef.current, moved: false };
    } else if (tab === 'crop') {
      gesture.current = { mode: 'pan', start: sRef.current, moved: false };
    } else {
      setSel(null);
      gesture.current = { mode: null };
    }
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !img) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (g.mode === 'pinch' && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const f = Math.hypot(a.x - b.x, a.y - b.y) / (g.d0 || 1);
      if (g.id && g.size0) setText(g.id, { size: Math.round(Math.min(400, Math.max(16, g.size0 * f))) }, false);
      else if (tab === 'crop') update(cur => ({ ...cur, zoom: Math.min(4, Math.max(1, (g.zoom0 ?? 1) * f)) }), false);
      return;
    }
    const r = view.current!.getBoundingClientRect();
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    if (!dx && !dy) return;
    if (!g.moved && (g.mode === 'text' || g.mode === 'pan')) { g.moved = true; snapshot(); }
    if (g.mode === 'text' && g.id) {
      const t = sRef.current.texts.find(x => x.id === g.id); if (!t) return;
      let x = t.x + dx / r.width, y = t.y + dy / r.height;
      guides.current = { v: Math.abs(x - 0.5) < 0.012, h: Math.abs(y - 0.5) < 0.012 };
      if (guides.current.v) x = 0.5; if (guides.current.h) y = 0.5;
      setText(g.id, { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) }, false);
    } else if (g.mode === 'pan') {
      // 손가락을 따라 사진이 움직인다(자를 곳은 반대로)
      update(cur => {
        const geom = cropGeom(img.width, img.height, cur);
        const scale = (view.current!.width / r.width) / geo.current.k;
        const a = (-cur.angle * Math.PI) / 180;
        const sx = (dx * Math.cos(a) - dy * Math.sin(a)) * scale, sy = (dx * Math.sin(a) + dy * Math.cos(a)) * scale;
        return { ...cur, cx: Math.min(1, Math.max(0, (geom.cx - sx) / geom.W)), cy: Math.min(1, Math.max(0, (geom.cy - sy) / geom.H)) };
      }, false);
    }
  }
  function up(e: React.PointerEvent<HTMLCanvasElement>) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      gesture.current = { mode: null };
      if (guides.current.v || guides.current.h) { guides.current = { v: false, h: false }; setS(cur => ({ ...cur })); }
      // 끝난 자리를 실제 범위 안으로(자르기는 화면 밖으로 못 나가게)
      if (img) setS(cur => { const g = cropGeom(img.width, img.height, cur); return { ...cur, cx: g.cx / g.W, cy: g.cy / g.H }; });
    }
  }
  function wheel(e: React.WheelEvent<HTMLCanvasElement>) {
    if (!img) return;
    const f = e.deltaY < 0 ? 1.06 : 1 / 1.06;
    if (selText) setText(selText.id, { size: Math.round(Math.min(400, Math.max(16, selText.size * f))) }, false);
    else if (tab === 'crop') update(cur => ({ ...cur, zoom: Math.min(4, Math.max(1, cur.zoom * f)) }), false);
  }

  /* ---------- 글자 ---------- */
  function addText() {
    const id = uid();
    update(cur => ({ ...cur, texts: [...cur.texts, { id, text: '', x: 0.5, y: 0.5, size: 84, color: '#FFFFFF', bg: 'none', font: 'sans', bold: true, align: 'center' }] }));
    setSel(id); setTab('text'); setTyping(id);
  }
  function removeText(id: string) { update(cur => ({ ...cur, texts: cur.texts.filter(t => t.id !== id) })); setSel(null); }
  function doneTyping() {
    const t = sRef.current.texts.find(x => x.id === typing);
    if (t && !t.text.trim()) setS(cur => ({ ...cur, texts: cur.texts.filter(x => x.id !== t.id) }));
    setTyping(null);
  }

  /* ---------- 저장·이동·닫기 ---------- */
  async function save(): Promise<boolean> {
    if (!img || !photo) return false;
    if (!dirty) return true;
    setBusy('save'); setMessage(null);
    try {
      const saved = await upload(photo.id, img, s, photo.has_orig === 1 || !isStart(base));
      if (saved) onSaved({ ...(saved as Record<string, unknown>), id: photo.id, edit: isStart(s) ? '' : JSON.stringify(s) });
      setBase(s);
      setMessage({ kind: 'info', text: isStart(s) ? '원본으로 되돌렸어요.' : `사진 ${index + 1}을 저장했어요.` });
      return true;
    } catch (e) { setMessage({ kind: 'error', text: e instanceof Error ? e.message : '저장하지 못했어요.' }); return false; }
    finally { setBusy(''); }
  }
  async function go(to: number) {
    if (to < 0 || to >= photos.length || busy) return;
    if (dirty && !(await save())) return;
    setCurId(photos[to].id);
  }
  async function close() {
    if (typing) { doneTyping(); return; }
    if (dirty && !await askConfirm('저장하지 않은 고친 내용이 있어요. 닫을까요?')) return;
    onClose();
  }

  const toneVal = s.tone[toneKey];
  const toneDef = TONES.find(t => t.key === toneKey)!;
  const typed = s.texts.find(t => t.id === typing) ?? null;

  return (
    <Modal title={`사진 ${index + 1}/${photos.length} 고치기`} onClose={close} wide className="photo-edit">
      <div className="pe-bar">
        <div className="pe-nav" role="group" aria-label="사진 고르기">
          <button type="button" className="btn ghost small" onClick={() => { void go(index - 1); }} disabled={index === 0 || !!busy} aria-label="이전 사진">‹</button>
          <button type="button" className="btn ghost small" onClick={() => { void go(index + 1); }} disabled={index === photos.length - 1 || !!busy} aria-label="다음 사진">›</button>
        </div>
        <div className="pe-nav" role="group" aria-label="되돌리기">
          <button type="button" className="btn ghost small" onClick={doUndo} disabled={!undo.current.length} aria-label="되돌리기" title="되돌리기(Ctrl+Z)">↶</button>
          <button type="button" className="btn ghost small" onClick={doRedo} disabled={!redo.current.length} aria-label="다시 하기" title="다시 하기(Ctrl+Shift+Z)">↷</button>
          <button type="button" className="btn ghost small" aria-pressed={compare} disabled={!img}
            onPointerDown={() => setCompare(true)} onPointerUp={() => setCompare(false)} onPointerLeave={() => setCompare(false)}
            onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') setCompare(true); }} onKeyUp={() => setCompare(false)}
            aria-label="누르고 있으면 원본 보기" title="누르고 있으면 원본">원본 비교</button>
        </div>
        <button type="button" className="btn ghost small" onClick={() => update(() => START)} disabled={isStart(s) || !!busy} title="고친 것을 모두 지우고 원본으로">원본으로</button>
      </div>

      <div className="pe-grid">
        <div className="pe-stage">
          {loadError ? <p className="error">{loadError}</p>
            : img ? <canvas ref={view} className={tab === 'crop' ? 'movable' : ''} role="img" aria-label="고친 사진 미리보기"
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel}
              onDoubleClick={e => { const p = toUnits(e); const hit = hitText(p.x, p.y); if (hit) { setSel(hit); setTyping(hit); } }} />
            : <p className="muted small" role="status">사진을 불러오는 중…</p>}
          {typed && (
            <div className="pe-typing" role="group" aria-label="글자 쓰기">
              <div className="pe-type-tools">
                <button type="button" className="chip-btn small" onClick={() => setText(typed.id, { font: next(fontChoices, typed.font)[0] })}>Aa {fontChoices.find(f => f[0] === typed.font)?.[1] ?? '내 글씨체'}</button>
                <button type="button" className="chip-btn small" aria-pressed={typed.bold} onClick={() => setText(typed.id, { bold: !typed.bold })}><b>B</b> 굵게</button>
                <button type="button" className="chip-btn small" onClick={() => setText(typed.id, { bg: next(BG_NAMES, typed.bg)[0] })}>{BG_NAMES.find(b => b[0] === typed.bg)?.[1]}</button>
                <button type="button" className="chip-btn small" onClick={() => setText(typed.id, { align: next(ALIGN_NAMES, typed.align ?? 'center')[0] })}>≡ {ALIGN_NAMES.find(a => a[0] === (typed.align ?? 'center'))?.[1]}</button>
                <button type="button" className="btn primary small" onClick={doneTyping}>완료</button>
              </div>
              <textarea autoFocus aria-label="사진에 넣을 글자" value={typed.text} maxLength={200} rows={3} placeholder="글자를 적어요"
                style={{ fontFamily: fontCss(typed.font), fontWeight: typed.bold ? 800 : 500, color: typed.color, textAlign: typed.align ?? 'center' }}
                onChange={e => setText(typed.id, { text: e.target.value }, false)} />
              <div className="pe-colors" role="group" aria-label="글자 색">
                {PALETTE.map(c => <button key={c} type="button" className="pe-color" style={{ background: c }} aria-label={`색 ${c}`} aria-pressed={typed.color === c} onClick={() => setText(typed.id, { color: c })} />)}
              </div>
            </div>
          )}
        </div>

        <div className="pe-tools">
          {batch ? (
            <BatchPanel photos={photos} current={photo?.id ?? ''} state={s} onBack={() => setBatch(false)} onSaved={onSaved}
              beforeApply={async () => (dirty ? save() : true)} />
          ) : (
            <>
              <div className="pe-tabs" role="tablist" aria-label="고치기 도구">
                {([['crop', '자르기'], ['tone', '보정'], ['filter', '필터'], ['text', '글자']] as [Tab, string][]).map(([k, name]) => (
                  <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{name}</button>
                ))}
              </div>

              {tab === 'crop' && (
                <div className="pe-panel" role="tabpanel" aria-label="자르기">
                  <div className="pe-row" role="group" aria-label="자르기 비율">
                    {RATIOS.map(([r, name]) => <button key={r} type="button" className="chip-btn small" aria-pressed={s.ratio === r} onClick={() => update(cur => ({ ...cur, ratio: r, cx: 0.5, cy: 0.5 }))}>{name}</button>)}
                  </div>
                  <div className="pe-row" role="group" aria-label="돌리기">
                    <button type="button" className="btn small" onClick={() => update(cur => ({ ...cur, rot: ((cur.rot + 270) % 360) as EditState['rot'] }))}>⟲ 왼쪽으로</button>
                    <button type="button" className="btn small" onClick={() => update(cur => ({ ...cur, rot: ((cur.rot + 90) % 360) as EditState['rot'] }))}>⟳ 오른쪽으로</button>
                    <button type="button" className="btn small" aria-pressed={s.flip} onClick={() => update(cur => ({ ...cur, flip: !cur.flip }))}>좌우 뒤집기</button>
                  </div>
                  <Slider name="기울기" unit="°" min={-45} max={45} step={0.5} value={s.angle} onStart={snapshot} onChange={v => update(cur => ({ ...cur, angle: v }), false)} />
                  <Slider name="확대" unit="배" min={1} max={4} step={0.05} value={s.zoom} fixed={2} onStart={snapshot} onChange={v => update(cur => ({ ...cur, zoom: v }), false)} />
                  <p className="muted small pe-hint">사진을 끌어 자를 자리를 옮기고, 두 손가락(마우스 휠)으로 확대해요.</p>
                </div>
              )}

              {tab === 'tone' && (
                <div className="pe-panel" role="tabpanel" aria-label="보정">
                  <div className="pe-strip" role="group" aria-label="보정 항목">
                    {TONES.map(t => (
                      <button key={t.key} type="button" className={`pe-tool${s.tone[t.key] ? ' on' : ''}`} aria-pressed={toneKey === t.key} onClick={() => setToneKey(t.key)}>
                        <span>{t.name}</span><b>{s.tone[t.key] > 0 ? `+${s.tone[t.key]}` : s.tone[t.key]}</b>
                      </button>
                    ))}
                  </div>
                  <Slider name={toneDef.name} min={toneDef.min} max={100} step={1} value={toneVal} onStart={snapshot} onChange={v => update(cur => ({ ...cur, tone: { ...cur.tone, [toneKey]: v } }), false)} onReset={() => update(cur => ({ ...cur, tone: { ...cur.tone, [toneKey]: 0 } }))} />
                  <p className="muted small pe-hint">막대를 두 번 누르면 0으로 돌아가요.</p>
                </div>
              )}

              {tab === 'filter' && (
                <div className="pe-panel" role="tabpanel" aria-label="필터">
                  <div className="pe-strip" role="group" aria-label="필터">
                    {FILTERS.map(f => (
                      <button key={f.key} type="button" className="pe-filter" aria-pressed={s.filter === f.key} onClick={() => update(cur => ({ ...cur, filter: f.key, strength: cur.filter === f.key ? cur.strength : 100 }))}>
                        {thumbs[f.key] ? <img src={thumbs[f.key]} alt="" /> : <span className="pe-filter-blank" />}
                        <span>{f.name}</span>
                      </button>
                    ))}
                  </div>
                  {s.filter !== 'none' && <Slider name="필터 세기" unit="%" min={0} max={100} step={1} value={s.strength} onStart={snapshot} onChange={v => update(cur => ({ ...cur, strength: v }), false)} />}
                </div>
              )}

              {tab === 'text' && (
                <div className="pe-panel" role="tabpanel" aria-label="글자">
                  <button type="button" className="btn primary" onClick={addText} disabled={s.texts.length >= 12}>+ 글자 넣기</button>
                  {selText ? (
                    <div className="pe-text-tools">
                      <div className="pe-row">
                        <button type="button" className="btn small" onClick={() => setTyping(selText.id)}>글자 고치기</button>
                        <button type="button" className="chip-btn small" aria-pressed={selText.bold} onClick={() => setText(selText.id, { bold: !selText.bold })}><b>B</b> 굵게</button>
                        <button type="button" className="btn ghost small" onClick={() => removeText(selText.id)}>지우기</button>
                      </div>
                      <div className="pe-row" role="group" aria-label="글씨체">
                        {fontChoices.map(([f, n]) => <button key={f} type="button" className="chip-btn small" style={{ fontFamily: fontCss(f) }} aria-pressed={selText.font === f} onClick={() => setText(selText.id, { font: f })}>{n}</button>)}
                      </div>
                      <DecoPicker value={selText.deco} onPick={id => setText(selText.id, decoPatch(id))} font={selText.font} onFont={k => setText(selText.id, { font: k })} myFonts={myFonts} />
                      <div className="pe-row" role="group" aria-label="글자 바탕">
                        {BG_NAMES.map(([b, n]) => <button key={b} type="button" className="chip-btn small" aria-pressed={selText.bg === b} onClick={() => setText(selText.id, { bg: b })}>{n}</button>)}
                      </div>
                      <div className="pe-row" role="group" aria-label="글자 맞춤">
                        {ALIGN_NAMES.map(([a, n]) => <button key={a} type="button" className="chip-btn small" aria-pressed={(selText.align ?? 'center') === a} onClick={() => setText(selText.id, { align: a })}>{n}</button>)}
                        <button type="button" className="chip-btn small" onClick={() => setText(selText.id, { x: 0.5 })}>가로 가운데로</button>
                      </div>
                      <div className="pe-colors" role="group" aria-label="글자 색">
                        {PALETTE.map(c => <button key={c} type="button" className="pe-color" style={{ background: c }} aria-label={`색 ${c}`} aria-pressed={selText.color === c} onClick={() => setText(selText.id, { color: c })} />)}
                      </div>
                      <Slider name="글자 크기" min={16} max={400} step={1} value={selText.size} onStart={snapshot} onChange={v => setText(selText.id, { size: v }, false)} />
                      <Slider name="글자 기울기" min={-30} max={30} step={1} unit="°" value={selText.rot ?? 0} onStart={snapshot} onChange={v => setText(selText.id, { rot: v || undefined }, false)} onReset={() => setText(selText.id, { rot: undefined })} />
                      {textSpots.length > 0 && (
                        <div className="pe-row" role="group" aria-label="글자 추천 자리">
                          <span className="small muted">추천 자리</span>
                          {textSpots.map((sp, i) => <button key={sp.y.toFixed(2)} type="button" className="chip-btn small" aria-pressed={Math.abs(sp.dy) < 0.011} onClick={() => setText(selText.id, { y: Math.min(0.98, Math.max(0.02, selText.y + sp.dy)) })}>{i === 0 ? '가장 빈 곳 · ' : ''}{sp.where}</button>)}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="muted small pe-hint">{s.texts.length ? '사진 위 글자를 누르면 고를 수 있어요. 끌어서 옮기고, 두 손가락(휠)으로 크기를 바꾸고, 두 번 누르면 글자를 고쳐요.' : '글자를 넣고 사진 위에서 끌어 자리를 정해요.'}</p>
                  )}
                </div>
              )}
            </>
          )}

          {message && <p className={message.kind === 'error' ? 'error small' : 'muted small'} role={message.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{message.text}</p>}
          {!batch && (
            <div className="pe-foot">
              <button type="button" className="btn ghost small" onClick={() => setBatch(true)} disabled={photos.length < 2 || !img || !!busy}>여러 장에 적용</button>
              <button type="button" className="btn primary" onClick={() => { void save(); }} disabled={!img || !dirty || !!busy}>{busy === 'save' ? '저장하는 중…' : '저장'}</button>
            </div>
          )}
          <p className="muted small pe-hint">원본은 따로 남아요. 다시 열면 이어서 고치고, '원본으로'를 누른 뒤 저장하면 처음 사진으로 돌아가요. 순서·사진 메모·본문 [사진 n]은 그대로예요.</p>
        </div>
      </div>
    </Modal>
  );
}

function Slider({ name, min, max, step, value, unit = '', fixed = 0, onStart, onChange, onReset }: {
  name: string; min: number; max: number; step: number; value: number; unit?: string; fixed?: number;
  onStart: () => void; onChange: (v: number) => void; onReset?: () => void;
}) {
  const shown = fixed ? value.toFixed(fixed) : String(Math.round(value * 10) / 10);
  return (
    <label className="pe-slider">
      <span>{name} <b>{value > 0 && min < 0 ? '+' : ''}{shown}{unit}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={name}
        onPointerDown={onStart} onKeyDown={e => { if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') onStart(); }}
        onChange={e => onChange(Number(e.target.value))} onDoubleClick={() => (onReset ? onReset() : onChange(min < 0 ? 0 : min))} />
    </label>
  );
}

/** 여러 장에 적용: 사진을 골라(전체 선택 가능) 보정·필터 / 자르기 / 글자 중 고른 것만 덮어쓴다 */
function BatchPanel({ photos, current, state, onBack, onSaved, beforeApply }: {
  photos: EditPhoto[]; current: string; state: EditState; onBack: () => void;
  onSaved: (photo: Record<string, unknown> & { id: string }) => void; beforeApply: () => Promise<boolean>;
}) {
  const others = photos.filter(p => p.id !== current);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(others.map(p => p.id)));
  const [parts, setParts] = useState<Part[]>(['tone']);
  const [done, setDone] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const all = picked.size === others.length;
  const togglePart = (p: Part) => setParts(cur => (cur.includes(p) ? cur.filter(x => x !== p) : [...cur, p]));

  async function apply() {
    setError(''); setRunning(true); setDone(0);
    try {
      if (!(await beforeApply())) return;
      let n = 0;
      for (const p of others.filter(x => picked.has(x.id))) {
        const img = await loadImage(`/api/photos/${p.id}?orig=1`);
        const merged = mergeEdit(readEdit(p.edit), state, parts);
        const saved = await upload(p.id, img, merged, p.has_orig === 1);
        onSaved({ ...(saved ?? {}), id: p.id, edit: isStart(merged) ? '' : JSON.stringify(merged) });
        setDone(++n);
      }
    } catch (e) { setError(e instanceof Error ? e.message : '적용하지 못했어요.'); }
    finally { setRunning(false); }
  }

  return (
    <div className="pe-panel pe-batch" aria-label="여러 장에 적용">
      <div className="row-between">
        <b>여러 장에 적용</b>
        <button type="button" className="btn ghost small" onClick={onBack} disabled={running}>‹ 돌아가기</button>
      </div>
      <div className="pe-row" role="group" aria-label="적용할 것">
        <label className="chip-check"><input type="checkbox" checked={parts.includes('tone')} onChange={() => togglePart('tone')} /> 보정·필터</label>
        <label className="chip-check"><input type="checkbox" checked={parts.includes('crop')} onChange={() => togglePart('crop')} /> 자르기 비율·돌리기·기울기</label>
        <label className="chip-check"><input type="checkbox" checked={parts.includes('text')} onChange={() => togglePart('text')} /> 글자({state.texts.length}개)</label>
      </div>
      <div className="row-between">
        <span className="small">적용할 사진 <b>{picked.size}</b>장</span>
        <button type="button" className="btn ghost small" onClick={() => setPicked(all ? new Set() : new Set(others.map(p => p.id)))}>{all ? '모두 해제' : '모두 선택'}</button>
      </div>
      <ul className="pe-pick" aria-label="적용할 사진">
        {others.map(p => {
          const i = photos.indexOf(p);
          const on = picked.has(p.id);
          return (
            <li key={p.id}>
              <label className={on ? 'on' : ''}>
                <input type="checkbox" checked={on} aria-label={`사진 ${i + 1} 고르기`} onChange={() => setPicked(cur => { const n = new Set(cur); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); return n; })} />
                <img src={`/api/photos/${p.id}`} alt="" loading="lazy" />
                <span>사진 {i + 1}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {error && <p className="error small" role="alert" style={{ margin: 0 }}>{error}</p>}
      {done !== null && !error && <p className="muted small" role="status" style={{ margin: 0 }}>{running ? `${done}/${picked.size}장 적용 중…` : `${done}장에 적용했어요.`}</p>}
      <button type="button" className="btn primary" onClick={() => { void apply(); }} disabled={running || !picked.size || !parts.length}>{running ? '적용하는 중…' : `${picked.size}장에 적용`}</button>
      <p className="muted small pe-hint">지금 사진의 고친 것을 고른 사진에 덮어써요. 사진마다 원본이 남아 있어서 나중에 따로 고치거나 원본으로 되돌릴 수 있어요.</p>
    </div>
  );
}
