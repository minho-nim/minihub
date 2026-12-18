import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { api } from '../../shared/client/api';
import { listFonts, type MyFont } from './myFonts';
import { KIT, loadFontKey } from './fontKit';
import { DecoPicker } from './DecoPicker';
import { decoPatch } from './textDeco';
import {
  COLORS, KNOCK_BGS, PAPER_BOX, PAPER_COLORS, PHOTO, RATIOS, TEMPLATES, W, boxPx, cleanState, corners, drawThumb, fitCutBox, fitLayer, framed, height, imageRect, photoRect, reorder, toBox, uid,
  type Align, type FontKey, type Hit, type KnockBg, type Layer, type PhotoSrc, type Rect, type ThumbState, type ThumbText,
} from './thumbDraw';
import { autoMask, blankMask, brushLine, copyMask, cutFor, fitsImage, floodErase, loadMask, refreshCut, remeasure, saveMask, type Mask } from './thumbCutout';
import { makeDrafts, makeReelsDrafts, type Draft, pickMyFont, withMyFont, type MyDraftFont } from './thumbDrafts';
import { DraftCard } from './ThumbDraftCard';
import { autoColors, cutArea, findSpots, fitDrafts, groupRect, readGrid, shiftLayers, type Grid, type Spot } from './thumbSpot';
import { canReadClipboard, imagesFromPaste, readClipboardImages } from './clipboardPhotos';

// 썸네일 편집기: 내가 올린 사진 위에 글자를 얹어 블로그 대표 이미지(1:1·4:5·4:3)를 브라우저에서 만든다(그림 생성·서버 저장 없음).
// 글자·사진을 눌러 고르고, 끌어 옮기고, 모서리 동그라미(또는 두 손가락)로 크기를 바꾼다. 되돌리기·다시, 가운데 맞춤선.
// 배경 지우기: 자동 오려내기(이 기기 안 모델)·색 눌러 지우기·지우개/되살리기 붓. AI 시안: AI는 글자만, 배치는 디자인 공식(thumbDrafts).
// 만들던 것은 이 기기에 남겨 다시 열면 이어서 고친다(글자·배치는 localStorage, 오려낸 모양은 IndexedDB).

type Snap = { s: ThumbState; masks: Record<string, Mask> };
type Tool = 'move' | 'wand' | 'erase' | 'restore';
type Pt = { x: number; y: number };
type Gesture =
  | { kind: 'move'; id: string; p0: Pt; r0: Rect; s0: ThumbState }
  | { kind: 'pan'; p0: Pt; ox: number; oy: number }
  | { kind: 'resize'; id: string; anchor: Pt; d0: number; s0: ThumbState }
  | { kind: 'pinch'; id: string | null; d0: number; s0: ThumbState }
  | { kind: 'brush'; last: Pt; on: boolean }
  /** 크게 편집에서 두 손가락: 화면 확대·이동(그림은 그대로) */
  | { kind: 'view'; d0: number; mid0: Pt; r0: DOMRect; v0: View };
/** 크게 편집 화면 확대(k)와 이동(x, y: 화면 px) */
type View = { k: number; x: number; y: number };

const KEY = 'minilog-thumb:';
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const clampN = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 단색 바탕으로 바꿀 때: 흰 글씨·띠는 흰 바탕에서 안 보이니 진한 글씨로 */
function toSolid(s: ThumbState): ThumbState {
  if (framed(s)) return s;
  return { ...s, paper: 'poster', bgColor: s.bgColor ?? '#FFFFFF', box: undefined, dim: 0, photoAt: 0,
    layers: s.layers.map(l => (l.bg === 'box' ? l : { ...l, color: l.color === '#FFFFFF' ? '#1C1C22' : l.color, bg: l.bg === 'band' ? 'none' : l.bg })) };
}
/** 고른 것을 k배로(anchor가 있으면 그 점은 그대로) */
function scaleAbout(s: ThumbState, id: string, k: number, anchor: Pt | null): ThumbState {
  const H = height(s.ratio);
  if (id === PHOTO) {
    if (!framed(s)) return { ...s, zoom: clampN(s.zoom * k, 1, 3) };
    const r = boxPx(s);
    const kk = clampN(k, (W * 0.06) / r.w, (W * 3) / r.w);
    const a = anchor ?? { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    return { ...s, box: toBox({ x: a.x + (r.x - a.x) * kk, y: a.y + (r.y - a.y) * kk, w: r.w * kk, h: r.h * kk }, H) };
  }
  return { ...s, layers: s.layers.map(l => {
    if (l.id !== id) return l;
    const size = Math.round(clampN(l.size * k, 16, 260)), kk = size / l.size;
    if (!anchor) return { ...l, size };
    return { ...l, size, x: (anchor.x + (l.x * W - anchor.x) * kk) / W, y: (anchor.y + (l.y * H - anchor.y) * kk) / H };
  }) };
}
function moveBy(s: ThumbState, id: string, dx: number, dy: number): ThumbState {
  const H = height(s.ratio);
  if (id === PHOTO) {
    if (!framed(s)) return s;
    const b = s.box ?? PAPER_BOX[s.paper as 'grid' | 'poster'];
    return { ...s, box: { ...b, cx: clampN(b.cx + dx / W, -0.5, 1.5), cy: clampN(b.cy + dy / H, -0.5, 1.5) } };
  }
  const c = (v: number) => clampN(v, 0.02, 0.98);
  return { ...s, layers: s.layers.map(l => (l.id === id ? { ...l, x: c(l.x + dx / W), y: c(l.y + dy / H) } : l)) };
}

export function ThumbnailMaker({ photos, title, onMessage, initialPhotoId = null, draftId, canAi = false, onAddPhoto, preset }: { photos: { id: string; name: string }[]; title: string; onMessage: (m: { kind: 'error' | 'info'; text: string }) => void; initialPhotoId?: string | null; draftId?: string; canAi?: boolean;
  /** 자동으로 준비해 둔 시안(시안 1A): 열자마자 이 시안을 넣는다 */
  preset?: { text: Partial<ThumbText> | null; pick: number; font?: MyDraftFont | null };
  /** 휴대폰 사진을 바로 골라 원고에 올린다(올린 사진을 돌려줌) */
  onAddPhoto?: (file: File) => Promise<{ id: string } | null> }) {
  const startTitle = title.trim() || '제목을 적어 주세요';
  const [restored] = useState(() => {
    const ids = photos.map(p => p.id);
    let s: ThumbState | null = null;
    try { const raw = draftId ? localStorage.getItem(KEY + draftId) : null; s = raw ? cleanState(JSON.parse(raw), ids) : null; } catch { s = null; }
    if (s && initialPhotoId && ids.includes(initialPhotoId)) s = { ...s, photoId: initialPhotoId };
    return s;
  });
  const fresh = (): ThumbState => ({ photoId: (initialPhotoId && photos.some(p => p.id === initialPhotoId) ? initialPhotoId : photos[0]?.id) ?? null, ratio: '1:1', zoom: 1, ox: 0, oy: 0, guide: true, ...TEMPLATES[0].make(startTitle) });
  const [hist, setHist] = useState<{ past: Snap[]; now: Snap; future: Snap[] }>(() => ({ past: [], now: { s: restored ?? fresh(), masks: {} }, future: [] }));
  const state = hist.now.s;
  const [selected, setSelected] = useState<string | null>(state.layers[0]?.id ?? null);
  const [img, setImg] = useState<{ el: HTMLImageElement; w: number; h: number } | null>(null);
  /** 이 기기에 저장해 둔 오려낸 모양(되돌리기 기록 밖) */
  const [base, setBase] = useState<Record<string, Mask>>({});
  const [tool, setTool] = useState<Tool>('move');
  const [brush, setBrush] = useState(36);
  const [tol, setTol] = useState(36);
  const [busy, setBusy] = useState('');
  const [drafts, setDrafts] = useState<{ list: Draft[]; src: PhotoSrc | null } | null>(null);
  const [withCut, setWithCut] = useState(false); // 배경 있는 사진도 괜찮다(소유자): 오려내기는 원할 때만
  // 시안 종류: 블로그 썸네일(8장) · 릴스 커버(9:16, 글씨 여러 개, 8장) — 마지막 한 장은 자막 레시피 꾸미기
  const [draftKind, setDraftKind] = useState<'blog' | 'reels'>('blog');
  const [tpl, setTpl] = useState(0);
  const [fonts, setFonts] = useState<MyFont[]>([]);
  const [aiText, setAiText] = useState<Partial<ThumbText> | null>(null);
  const [fontTick, setFontTick] = useState(0);
  /** 크게 편집(전체 화면): 휴대폰에서 캔버스를 꽉 채우고 도구는 엄지 닿는 아래에 */
  const [full, setFull] = useState(false);
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  // 도구 칸(2026-12-18 소유자 '버튼이 많아요' → 2차 시안 확인): 시작·글자·사진 세 칸, 자주 안 쓰는 것은 접어 둔다(기능은 그대로)
  const [tab, setTab] = useState<'start' | 'text' | 'photo'>(preset ? 'text' : 'start');
  const [tplOpen, setTplOpen] = useState(false);
  const [moreText, setMoreText] = useState(false);
  const [morePhoto, setMorePhoto] = useState(false);
  const viewRef = useRef(view); viewRef.current = view;
  const screen = useRef(new Map<number, Pt>());
  const frame = useRef(0);
  const dirtyAll = useRef<Rect | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hits = useRef<Hit[]>([]);
  const gesture = useRef<Gesture | null>(null);
  const gestureStart = useRef<Snap | null>(null);
  const pointers = useRef(new Map<number, Pt>());
  const guides = useRef<{ v: boolean; h: boolean } | null>(null);
  const brushAt = useRef<{ x: number; y: number; r: number } | null>(null);
  const work = useRef<Mask | null>(null);
  const unit = useRef(2.6);
  const lastKey = useRef<{ key: string; t: number } | null>(null);
  const nowRef = useRef(hist.now); nowRef.current = hist.now;
  const imgRef = useRef(img); imgRef.current = img;
  const baseRef = useRef(base); baseRef.current = base;
  const selRef = useRef(selected); selRef.current = selected;
  const toolRef = useRef(tool); toolRef.current = tool;
  const fullRef = useRef(full); fullRef.current = full;
  const H = height(state.ratio);
  const pid = state.photoId;
  const mask = pid ? hist.now.masks[pid] ?? base[pid] : undefined;
  const hasCut = framed(state) && !!state.cut && !!mask;

  useEffect(() => { void listFonts().then(setFonts); }, []);
  // 크게 편집 중에는 뒤 화면이 스크롤되지 않게, Esc로 닫기
  useEffect(() => {
    if (!full) { setView({ k: 1, x: 0, y: 0 }); return; }
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    window.addEventListener('keydown', esc);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', esc); };
  }, [full]);
  // 내 글씨체를 쓰는 글자가 있으면 먼저 불러온 뒤 다시 그린다(못 읽으면 기본 글씨)
  const usedFonts = [...new Set(state.layers.flatMap(l => [l.font, l.accentFont ?? l.font]).filter(f => f.startsWith('my:') || f.startsWith('kit:')))].join(',');
  useEffect(() => {
    if (!usedFonts) return;
    let alive = true;
    void Promise.all(usedFonts.split(',').map(loadFontKey)).then(r => { if (alive) { setFontTick(t => t + 1); if (r.includes(false)) onMessage({ kind: 'error', text: '글씨체를 불러오지 못해 기본 글씨로 보여요.' }); } });
    return () => { alive = false; };
  }, [usedFonts, onMessage]);

  useEffect(() => {
    if (!pid) { setImg(null); return; }
    const el = new Image();
    el.onload = () => setImg({ el, w: el.naturalWidth, h: el.naturalHeight });
    el.onerror = () => onMessage({ kind: 'error', text: '사진을 불러오지 못했어요.' });
    el.src = `/api/photos/${pid}`;
  }, [pid, onMessage]);
  // 열자마자 시안 8장(원고 제목으로, AI·모델 기다림 없이). 지난번 작업을 이어 보는 중이면 띄우지 않는다
  const autoDrafts = useRef(!!restored && !preset);
  useEffect(() => {
    if (!img || autoDrafts.current) return;
    autoDrafts.current = true;
    // shortcut: 편집기를 열자마자 만드는 시안은 글씨체 목록이 아직 안 왔을 수 있어 '내 글씨체' 시안이 빠질 수 있음. 'AI 시안' 버튼을 누르면 들어감
    const src = { img: img.el, w: img.w, h: img.h, cut: null };
    // 시안 B: 사진 꽉 시안의 글자가 음식·얼굴 위에 있으면 빈 곳으로(준비된 썸네일과 같은 계산이라 고른 시안 그대로 들어간다)
    const list = fitDrafts(withMyFont(makeDrafts(startTitle, preset?.text ?? null, nowRef.current.s.ratio, null), preset?.font ?? pickMyFont(fonts)), nowRef.current.s, src);
    setDrafts({ list, src });
    // 자동으로 준비해 둔 시안을 골라 왔으면 바로 넣는다(AI를 다시 부르지 않음)
    if (preset) { if (preset.text) setAiText(preset.text); const d = list[preset.pick] ?? list[0]; if (d) pickDraft(d); }
  }, [img, startTitle]); // eslint-disable-line react-hooks/exhaustive-deps
  // 시안 A 바로 자리 잡기: 새로 열면 제목을 사진의 가장 빈 곳에, 글자색은 바탕 밝기에 맞춰(그림자 글자). 고친 적이 있으면 건드리지 않는다
  const placed = useRef(!!restored || !!preset);
  useEffect(() => {
    if (!img || placed.current) return;
    placed.current = true;
    setHist(h => {
      if (h.past.length || h.now.s.paper !== 'photo' || h.now.s.layers.length !== 1) return h;
      const s = h.now.s, Hh = height(s.ratio);
      const src = { img: img.el, w: img.w, h: img.h, cut: null };
      const g = readGrid(src, s);
      if (!g) return h;
      let layers = [fitLayer({ ...s.layers[0], bg: 'none', auto: true, size: 92 }, W * 0.86)];
      const r = groupRect(layers, Hh);
      const best = r ? findSpots(g, r, null, s.ratio)[0] : undefined;
      if (best) layers = shiftLayers(layers, best.dy);
      return { ...h, now: { ...h.now, s: { ...s, layers: autoColors(layers, g, Hh) } } };
    });
  }, [img]); // eslint-disable-line react-hooks/exhaustive-deps
  // 이 사진을 전에 오려 둔 모양이 있으면 불러온다
  useEffect(() => {
    if (!pid || !img || baseRef.current[pid] || nowRef.current.masks[pid]) return;
    let alive = true;
    void loadMask(pid).then(m => { if (alive && m && fitsImage(m, img.w, img.h)) setBase(b => ({ ...b, [pid]: m })); });
    return () => { alive = false; };
  }, [pid, img]);
  // 저장: 글자·배치(localStorage), 고친 오려낸 모양(IndexedDB)
  useEffect(() => {
    if (!draftId) return;
    const t = setTimeout(() => { try { localStorage.setItem(KEY + draftId, JSON.stringify(state)); } catch { /* 저장 공간이 없으면 이번에만 */ } }, 400);
    return () => clearTimeout(t);
  }, [state, draftId]);
  const edited = pid ? hist.now.masks[pid] : undefined;
  useEffect(() => {
    if (!pid || !edited) return;
    const t = setTimeout(() => { void saveMask(pid, edited); }, 600);
    return () => clearTimeout(t);
  }, [pid, edited]);

  /** 지금 그릴 사진(붓질 중이면 고치는 중인 지도) */
  const srcOf = useCallback((n: Snap, m?: Mask | null): PhotoSrc | null => {
    const im = imgRef.current;
    if (!im) return null;
    const id = n.s.photoId;
    const mm = m ?? (id ? n.masks[id] ?? baseRef.current[id] : undefined);
    return { img: im.el, w: im.w, h: im.h, cut: mm && fitsImage(mm, im.w, im.h) ? cutFor(im.el, im.w, im.h, mm) : null };
  }, []);
  const drawNow = useCallback(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const n = nowRef.current;
    hits.current = drawThumb(ctx, srcOf(n, work.current), n.s, { selected: selRef.current, editing: toolRef.current !== 'move', guides: guides.current, brush: brushAt.current, unit: unit.current });
    // 고른 것의 자리(px): 시험·보조 기술이 읽는다
    const sel = hits.current.find(h => h.id === selRef.current);
    ctx.canvas.dataset.sel = sel ? [sel.x, sel.y, sel.w, sel.h].map(Math.round).join(',') : '';
  }, [srcOf]);
  useEffect(() => {
    drawNow();
    void document.fonts?.ready.then(drawNow); // 손글씨 글꼴이 늦게 오면 다시
  }, [hist.now, img, base, selected, tool, fontTick, H, drawNow]);

  /* ---------- 되돌리기 ---------- */
  /** 바꾸기: 되돌리기 한 칸을 남긴다(같은 key로 0.8초 안에 또 바꾸면 한 칸으로 합침) */
  const edit = (fn: (n: Snap) => Snap, key?: string) => {
    const t = Date.now();
    const merge = !!key && lastKey.current?.key === key && t - lastKey.current.t < 800;
    lastKey.current = key ? { key, t } : null;
    setHist(h => { const next = fn(h.now); return next === h.now ? h : { past: merge ? h.past : [...h.past.slice(-29), h.now], now: next, future: [] }; });
  };
  const live = (fn: (n: Snap) => Snap) => setHist(h => ({ ...h, now: fn(h.now) }));
  const finish = () => {
    const start = gestureStart.current;
    gestureStart.current = null; lastKey.current = null;
    if (start) setHist(h => (h.now === start ? h : { past: [...h.past.slice(-29), start], now: h.now, future: [] }));
  };
  const undo = () => setHist(h => (h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future] } : h));
  const redo = () => setHist(h => (h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) } : h));
  const set = (patch: Partial<ThumbState>, key?: string) => edit(n => ({ ...n, s: { ...n.s, ...patch } }), key);
  const layer = state.layers.find(l => l.id === selected) ?? null;
  // 꾸미기(자막 레시피)가 들어간 글자를 고르면 '더 꾸미기'를 펼쳐 보여 준다
  useEffect(() => { if (layer?.deco) setMoreText(true); }, [layer?.id, layer?.deco]);
  const setLayer = (patch: Partial<Layer>, key?: string) => edit(n => ({ ...n, s: { ...n.s, layers: n.s.layers.map(l => (l.id === selected ? { ...l, ...patch } : l)) } }), key);
  /* ---------- 글자 자리 찾기(시안 A·C) ---------- */
  // 사진 꽉 바탕일 때 사진을 칸으로 읽어 둔다(확대·옮김·어둡게가 바뀌면 다시). 오려낸 제품이 있으면 그 테두리는 피한다
  const spotView = useMemo(() => {
    if (!img || framed(state) || state.paper === 'note') return null;
    const src = srcOf(hist.now);
    return { grid: readGrid(src, state), avoid: cutArea(src, state) };
  }, [img, mask, state.ratio, state.zoom, state.ox, state.oy, state.dim, state.paper]); // eslint-disable-line react-hooks/exhaustive-deps
  const gridRef = useRef<Grid | null>(null); gridRef.current = spotView?.grid ?? null;
  const spotTarget = layer ? [layer] : state.layers;
  const spotRect = spotView?.grid && spotTarget.length ? groupRect(spotTarget, H) : null;
  const spots: Spot[] = spotView?.grid && spotRect ? findSpots(spotView.grid, spotRect, spotView.avoid, state.ratio) : [];
  /** 추천 자리로: 고른 글자(없으면 글자 전부)를 위아래로 옮기고, 글자색 자동인 글자는 새 자리 밝기에 맞춘다 */
  const toSpot = (sp: Spot) => edit(n => ({ ...n, s: { ...n.s, layers: autoColors(shiftLayers(n.s.layers, sp.dy, layer?.id ?? null), gridRef.current, height(n.s.ratio)) } }));
  /** 옮긴 뒤: 글자색 자동인 글자를 새 자리에 맞춘다(되돌리기 한 칸에 같이 들어감) */
  const recolor = () => setHist(h => { const layers = autoColors(h.now.s.layers, gridRef.current, height(h.now.s.ratio)); return layers === h.now.s.layers || layers.every((l, i) => l === h.now.s.layers[i]) ? h : { ...h, now: { ...h.now, s: { ...h.now.s, layers } } }; });

  /* ---------- 배경 지우기 ---------- */
  /** 오려낸 모양 켜기: 제품이 지금 사진 자리에 꽉 차게 상자를 맞춘다(사진 꽉 바탕이면 단색 바탕으로) */
  const withMask = (n: Snap, m: Mask): Snap => {
    const im = imgRef.current;
    if (!im || !n.s.photoId) return n;
    const wasCut = framed(n.s) && n.s.cut && !!srcOf(n)?.cut;
    const s = toSolid(n.s);
    const target = wasCut ? photoRect(s, srcOf(n)) : boxPx(s);
    const box = fitCutBox(target, cutFor(im.el, im.w, im.h, m).bbox, im.w, im.h, height(s.ratio));
    return { s: { ...s, cut: true, box, zoom: 1, ox: 0, oy: 0 }, masks: { ...n.masks, [n.s.photoId]: m } };
  };
  async function runAuto(): Promise<Mask | null> {
    const im = imgRef.current;
    if (!im || !pid) return null;
    setBusy('제품만 오려내는 중… 처음 한 번은 모델(약 20MB)을 받아요');
    try {
      const m = await autoMask(im.el, im.w, im.h);
      edit(n => withMask(n, m));
      setSelected(PHOTO);
      return m;
    } catch {
      onMessage({ kind: 'error', text: '자동 오려내기를 하지 못했어요. 색 눌러 지우기나 지우개로 지워 주세요.' });
      return null;
    } finally { setBusy(''); }
  }
  function pickTool(t: Tool) {
    const im = imgRef.current;
    if (t !== 'move' && im && pid && !hasCut) edit(n => withMask(n, mask ?? blankMask(im.w, im.h)));
    setTool(t);
    setSelected(PHOTO);
  }
  /** 캔버스 점 → 지도 칸 */
  const toMask = (p: Pt, m: Mask) => {
    const n = nowRef.current, src = srcOf(n);
    if (!src) return null;
    const r = imageRect(n.s, src);
    return { x: ((p.x - r.x) / r.w) * m.w, y: ((p.y - r.y) / r.h) * m.h, k: m.w / r.w };
  };

  /* ---------- 캔버스 조작 ---------- */
  const point = (e: PointerEvent<HTMLCanvasElement>): Pt => {
    const r = e.currentTarget.getBoundingClientRect();
    unit.current = W / Math.max(1, r.width);
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  function down(e: PointerEvent<HTMLCanvasElement>) {
    const p = point(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, p);
    screen.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const n = nowRef.current;
    // 크게 편집: 지우는 중이거나 아무것도 안 골랐으면 두 손가락은 화면 확대·이동
    if (pointers.current.size === 2 && fullRef.current && (toolRef.current !== 'move' || !selRef.current)) {
      if (gesture.current?.kind === 'brush') { work.current = null; gestureStart.current = null; brushAt.current = null; drawNow(); } // 한 손가락으로 시작한 붓질은 버린다
      else finish();
      const [a, b] = [...screen.current.values()];
      gesture.current = { kind: 'view', d0: Math.max(1, dist(a, b)), mid0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, r0: e.currentTarget.getBoundingClientRect(), v0: viewRef.current };
      return;
    }
    if (pointers.current.size === 2 && toolRef.current === 'move') {
      const [a, b] = [...pointers.current.values()];
      const id = selRef.current ?? (framed(n.s) ? null : PHOTO);
      if (!gestureStart.current) gestureStart.current = n;
      gesture.current = id ? { kind: 'pinch', id, d0: Math.max(1, dist(a, b)), s0: n.s } : null;
      guides.current = null;
      return;
    }
    if (pointers.current.size > 1) return;
    const id = n.s.photoId;
    const m = id ? n.masks[id] ?? baseRef.current[id] : undefined;
    if (toolRef.current !== 'move') {
      const im = imgRef.current;
      if (!im || !id || !m) return;
      const q = toMask(p, m);
      if (!q) return;
      if (toolRef.current === 'wand') {
        const r = floodErase(im.el, m, q.x, q.y, tol);
        if (r.count) edit(x => ({ ...x, masks: { ...x.masks, [id]: r.mask } }));
        return;
      }
      gestureStart.current = n;
      work.current = copyMask(m);
      cutFor(im.el, im.w, im.h, work.current);
      gesture.current = { kind: 'brush', last: p, on: toolRef.current === 'restore' };
      paintTo(p);
      return;
    }
    const u = unit.current;
    const selHit = hits.current.find(h => h.id === selRef.current);
    if (selHit && !(selHit.id === PHOTO && !framed(n.s))) {
      const cs = corners(selHit);
      const i = cs.findIndex(([x, y]) => dist(p, { x, y }) <= 24 * u);
      if (i >= 0) {
        const [ax, ay] = cs[(i + 2) % 4];
        gestureStart.current = n;
        gesture.current = { kind: 'resize', id: selHit.id, anchor: { x: ax, y: ay }, d0: Math.max(1, dist(p, { x: ax, y: ay })), s0: n.s };
        return;
      }
    }
    const hit = [...hits.current].reverse().find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    setSelected(hit?.id ?? null);
    if (!hit) return;
    // 캔버스에서 누른 것에 맞는 칸으로(글자 → 글자 칸, 사진 → 사진 칸의 배경 지우기)
    if (hit.id === PHOTO) { setTab('photo'); setMorePhoto(true); } else setTab('text');
    gestureStart.current = n;
    gesture.current = hit.id === PHOTO && !framed(n.s)
      ? { kind: 'pan', p0: p, ox: n.s.ox, oy: n.s.oy } // 사진 꽉 바탕: 끌면 사진이 보이는 곳을 옮긴다
      : { kind: 'move', id: hit.id, p0: p, r0: hit, s0: n.s };
  }
  function paintTo(p: Pt) {
    const g = gesture.current, m = work.current, im = imgRef.current;
    if (!g || g.kind !== 'brush' || !m || !im) return;
    const a = toMask(g.last, m), b = toMask(p, m);
    if (!a || !b) return;
    const r = brush / viewRef.current.k; // 확대해 보면 붓도 그만큼 가늘게(세밀하게)
    const d = brushLine(m, a.x, a.y, b.x, b.y, r * b.k, g.on);
    g.last = p;
    brushAt.current = { x: p.x, y: p.y, r };
    // 휴대폰에서 버벅이지 않게: 고친 곳을 모아 화면 그리기 한 번에 한 번만 다시 칠한다
    const q = dirtyAll.current;
    dirtyAll.current = !q ? d : (() => { const x = Math.min(q.x, d.x), y = Math.min(q.y, d.y); return { x, y, w: Math.max(q.x + q.w, d.x + d.w) - x, h: Math.max(q.y + q.h, d.y + d.h) - y }; })();
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const mm = work.current, dd = dirtyAll.current;
      dirtyAll.current = null;
      if (mm && dd && imgRef.current) refreshCut(imgRef.current.el, imgRef.current.w, imgRef.current.h, mm, dd);
      drawNow();
    });
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const p = point(e);
    if (pointers.current.has(e.pointerId)) { pointers.current.set(e.pointerId, p); screen.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }
    const g = gesture.current;
    if (g?.kind === 'view') {
      const [a, b] = [...screen.current.values()];
      if (!a || !b) return;
      const k = clampN(g.v0.k * (dist(a, b) / g.d0), 1, 5), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      // 처음 두 손가락 가운데 있던 곳이 지금 손가락 가운데에 오게
      const left = mid.x - (k * (g.mid0.x - g.r0.left)) / g.v0.k, top = mid.y - (k * (g.mid0.y - g.r0.top)) / g.v0.k;
      setView({ k, x: k === 1 ? 0 : g.v0.x + left - g.r0.left, y: k === 1 ? 0 : g.v0.y + top - g.r0.top });
      return;
    }
    if (!g) {
      if (toolRef.current === 'erase' || toolRef.current === 'restore') { brushAt.current = { x: p.x, y: p.y, r: brush / viewRef.current.k }; drawNow(); }
      return;
    }
    if (g.kind === 'brush') { paintTo(p); return; }
    if (g.kind === 'pinch') {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const k = dist(a, b) / g.d0;
      live(n => ({ ...n, s: scaleAbout(g.s0, g.id!, k, null) }));
      return;
    }
    if (g.kind === 'pan') {
      const im = imgRef.current;
      if (!im) return;
      const scale = Math.max(W / im.w, H / im.h) * nowRef.current.s.zoom;
      const slackX = Math.max(1, im.w * scale - W), slackY = Math.max(1, im.h * scale - H);
      const c = (v: number) => clampN(v, -1, 1);
      live(n => ({ ...n, s: { ...n.s, ox: c(g.ox - ((p.x - g.p0.x) * 2) / slackX), oy: c(g.oy - ((p.y - g.p0.y) * 2) / slackY) } }));
      return;
    }
    if (g.kind === 'resize') {
      const k = dist(p, g.anchor) / g.d0;
      live(n => ({ ...n, s: scaleAbout(g.s0, g.id, k, g.anchor) }));
      return;
    }
    // 옮기기: 가운데에 가까우면 맞춤선에 붙인다
    let dx = p.x - g.p0.x, dy = p.y - g.p0.y;
    const snap = 8 * unit.current;
    const cx = g.r0.x + g.r0.w / 2 + dx, cy = g.r0.y + g.r0.h / 2 + dy;
    const v = Math.abs(cx - W / 2) < snap, h = Math.abs(cy - H / 2) < snap;
    if (v) dx += W / 2 - cx;
    if (h) dy += H / 2 - cy;
    guides.current = v || h ? { v, h } : null;
    live(n => ({ ...n, s: moveBy(g.s0, g.id, dx, dy) }));
  }
  function up(e: PointerEvent<HTMLCanvasElement>) {
    pointers.current.delete(e.pointerId);
    screen.current.delete(e.pointerId);
    const g = gesture.current;
    if (g?.kind === 'view') { if (!pointers.current.size) gesture.current = null; return; }
    if (g?.kind === 'pinch' && pointers.current.size === 1) { gesture.current = null; return; }
    if (pointers.current.size) return;
    gesture.current = null;
    guides.current = null;
    if (g?.kind === 'brush' && work.current) {
      if (frame.current) { cancelAnimationFrame(frame.current); frame.current = 0; }
      if (dirtyAll.current && imgRef.current) { refreshCut(imgRef.current.el, imgRef.current.w, imgRef.current.h, work.current, dirtyAll.current); dirtyAll.current = null; }
      const m = work.current, id = nowRef.current.s.photoId, start = gestureStart.current;
      work.current = null; gestureStart.current = null;
      remeasure(m);
      if (id && start) setHist(h => ({ past: [...h.past.slice(-29), start], now: { ...h.now, masks: { ...h.now.masks, [id]: m } }, future: [] }));
      return;
    }
    finish();
    if (g?.kind === 'move' || g?.kind === 'resize' || g?.kind === 'pinch') recolor();
    drawNow();
  }
  function leave() { if (brushAt.current && !gesture.current) { brushAt.current = null; drawNow(); } }
  function key(e: KeyboardEvent<HTMLCanvasElement>) {
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && k === 'y') { e.preventDefault(); redo(); return; }
    if (e.key === 'Escape') { setTool('move'); setSelected(null); return; }
    if (!selected) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && selected !== PHOTO) { e.preventDefault(); removeLayer(); return; }
    const step = e.shiftKey ? 40 : 6;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (d) { e.preventDefault(); edit(n => ({ ...n, s: moveBy(n.s, selected, d[0], d[1]) }), 'nudge'); }
  }

  /* ---------- 글자·틀·시안 ---------- */
  function addText() {
    const l: Layer = { id: uid(), text: '글자', x: 0.5, y: 0.2, size: 60, color: framed(state) && state.bgColor !== '#1C1C22' ? '#1C1C22' : '#FFFFFF', bg: framed(state) ? 'none' : 'box', font: 'sans', bold: true };
    edit(n => ({ ...n, s: { ...n.s, layers: [...n.s.layers, l], photoAt: n.s.photoAt } }));
    setSelected(l.id);
    setTab('text');
  }
  function removeLayer() {
    edit(n => {
      const i = n.s.layers.findIndex(l => l.id === selected);
      if (i < 0) return n;
      return { ...n, s: { ...n.s, layers: n.s.layers.filter(l => l.id !== selected), photoAt: Math.max(0, (n.s.photoAt ?? 0) - (i < (n.s.photoAt ?? 0) ? 1 : 0)) } };
    });
    setSelected(null);
  }
  function duplicate() {
    if (!layer) return;
    const copy: Layer = { ...layer, id: uid(), x: Math.min(0.98, layer.x + 0.03), y: Math.min(0.98, layer.y + 0.04) };
    edit(n => ({ ...n, s: { ...n.s, layers: [...n.s.layers, copy] } }));
    setSelected(copy.id);
  }
  function applyTemplate(i: number, text: Partial<ThumbText> | null = aiText) {
    const t = TEMPLATES[i].make(startTitle, text ?? undefined);
    const layers = t.layers.map(l => fitLayer(l, W * 0.92));
    edit(n => ({ ...n, s: { ...n.s, ...t, layers, zoom: 1, ox: 0, oy: 0, box: undefined, photoAt: 0, cut: t.paper === 'poster' ? n.s.cut : false } }));
    setTpl(i);
    setTool('move');
    setSelected(layers.find(l => l.accent)?.id ?? layers[0]?.id ?? null);
  }
  // AI로 글자 짜기: 원고에서 제목(2줄)·강조 단어·설명·가게 이름을 받아 지금 틀(아래 띠·가운데면 T1)에 넣는다
  async function aiCompose() {
    if (!draftId) return;
    setBusy('글자 짜는 중…');
    try {
      const r = await api<ThumbText>(`/api/drafts/${draftId}/thumb-text`, { body: {} });
      setAiText(r);
      applyTemplate(tpl >= 2 ? tpl : 2, r);
      onMessage({ kind: 'info', text: '글자를 짰어요. 누르면 고치고 끌어서 옮길 수 있어요.' });
    } catch (e) { onMessage({ kind: 'error', text: e instanceof Error ? e.message : '글자를 짜지 못했어요.' }); }
    finally { setBusy(''); }
  }
  // 시안 8장: (원하면) 제품을 먼저 오려 내고, AI가 짠 글자를 디자인 공식대로 여러 배치에 넣는다
  async function makeAll() {
    setDrafts(null);
    const im = imgRef.current;
    let m = mask ?? null;
    if (withCut && im && !m) m = await runAuto();
    let text = aiText;
    if (canAi && draftId) {
      setBusy('AI가 글자 짜는 중…');
      try { text = await api<ThumbText>(`/api/drafts/${draftId}/thumb-text`, { body: {} }); setAiText(text); }
      catch (e) { onMessage({ kind: 'error', text: `${e instanceof Error ? e.message : '글자를 짜지 못했어요.'} 제목으로 시안을 만들었어요.` }); }
      finally { setBusy(''); }
    }
    const cutInfo = withCut && im && m ? { bbox: cutFor(im.el, im.w, im.h, m).bbox, w: im.w, h: im.h } : null;
    const src = im ? { img: im.el, w: im.w, h: im.h, cut: m ? cutFor(im.el, im.w, im.h, m) : null } : null;
    const made = withMyFont(draftKind === 'reels' ? makeReelsDrafts(startTitle, text, cutInfo) : makeDrafts(startTitle, text, state.ratio, cutInfo), pickMyFont(fonts));
    // 시안 B·C: 사진 꽉 시안은 글자를 사진의 빈 곳으로(오려낸 제품이 있으면 피해서)
    setDrafts({ list: fitDrafts(made, state, src), src });
  }
  function pickDraft(d: Draft) {
    edit(n => ({ ...n, s: { ...n.s, ...d.s, layers: d.s.layers ?? n.s.layers } }));
    setTool('move');
    setSelected(d.s.layers?.find(l => l.size === Math.max(...d.s.layers!.map(x => x.size)))?.id ?? null);
    onMessage({ kind: 'info', text: '시안을 넣었어요. 글자·사진을 눌러 직접 고쳐요.' });
  }
  const photoInput = useRef<HTMLInputElement>(null);
  /** 휴대폰 앨범·카메라에서 바로 고른 사진을 올리고, 그 사진으로 시안을 다시 띄운다 */
  async function addPhoto(files: FileList | File[] | null) {
    const file = files?.[0];
    if (photoInput.current) photoInput.current.value = '';
    if (!file || !onAddPhoto) return;
    setBusy('사진 올리는 중…');
    try {
      const p = await onAddPhoto(file);
      if (!p) return;
      setTool('move');
      autoDrafts.current = false;
      setDrafts(null);
      set({ photoId: p.id, zoom: 1, ox: 0, oy: 0, cut: false });
      setSelected(PHOTO);
    } finally { setBusy(''); }
  }
  // 편집기가 열려 있을 때 복사한 사진(Ctrl+V)은 이 썸네일에 바로 쓴다(원고 사진에도 들어감)
  const addPhotoRef = useRef(addPhoto); addPhotoRef.current = addPhoto;
  useEffect(() => {
    if (!onAddPhoto) return;
    const onPaste = (e: ClipboardEvent) => { const files = imagesFromPaste(e); if (files.length) { e.preventDefault(); e.stopImmediatePropagation(); void addPhotoRef.current(files); } };
    window.addEventListener('paste', onPaste, true);
    return () => window.removeEventListener('paste', onPaste, true);
  }, [onAddPhoto]);
  async function pastePhoto() {
    try {
      const files = await readClipboardImages();
      if (!files.length) { onMessage({ kind: 'error', text: '복사한 사진이 없어요. 사진을 길게 눌러 복사한 뒤 다시 눌러 주세요.' }); return; }
      await addPhoto(files);
    } catch { onMessage({ kind: 'error', text: '복사한 사진을 읽지 못했어요. 붙여넣기를 허용해 주세요.' }); }
  }
  const addPhotoButton = onAddPhoto && photos.length < 20 && (<>
    <label className={`btn small${busy ? ' disabled' : ''}`}>
      휴대폰 사진 고르기
      <input ref={photoInput} type="file" accept="image/*" className="sr-only" onChange={e => { void addPhoto(e.target.files); }} />
    </label>
    {canReadClipboard() && <button type="button" className="btn small" disabled={!!busy} onClick={() => { void pastePhoto(); }}>복사한 사진 붙여넣기</button>}
  </>);
  // 투명자막(글자 속 사진): 바깥을 바꾸면 작은 글자색도 맞추고, 위치는 큰 글자 기준으로 모두 옮긴다
  function setKnockBg(bg: KnockBg) {
    const ink = bg === 'white' ? '#2B2233' : '#FFFFFF', old = bg === 'white' ? '#FFFFFF' : '#2B2233';
    edit(n => ({ ...n, s: { ...n.s, knockBg: bg, layers: n.s.layers.map(l => (!l.knock && l.color === old ? { ...l, color: ink } : l)) } }));
  }
  const knockMain = state.layers.filter(l => l.knock).sort((a, b) => b.size - a.size)[0];
  const knockLow = state.ratio === '9:16' ? 0.66 : 0.78; // 9:16은 아래 설명에 가리지 않게 조금 위
  function setKnockPos(pos: 'center' | 'bottom') {
    if (!knockMain) return;
    const d = (pos === 'center' ? 0.52 : knockLow) - knockMain.y;
    edit(n => ({ ...n, s: { ...n.s, layers: n.s.layers.map(l => ({ ...l, y: Math.round((l.y + d) * 1000) / 1000 })) } }));
  }
  function setPaper(paper: 'photo' | 'poster' | 'grid') {
    edit(n => {
      if (paper === 'poster') return { ...n, s: framed(n.s) ? { ...n.s, paper } : toSolid(n.s) };
      if (paper === 'grid') return { ...n, s: { ...(framed(n.s) ? n.s : toSolid(n.s)), paper: 'grid' } };
      return { ...n, s: { ...n.s, paper: 'photo', photoAt: 0 } };
    });
  }
  const fontChoices: [FontKey, string][] = [['sans', '기본'], ['hand', '손글씨'], ['serif', '명조'], ...fonts.map(f => [`my:${f.id}` as FontKey, f.name] as [FontKey, string])];
  const fileName = () => `minilog_thumbnail_${new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10).replace(/-/g, '')}.jpg`;
  async function makeJpg() {
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    drawThumb(out.getContext('2d')!, srcOf(nowRef.current), nowRef.current.s, { export: true });
    return new Promise<Blob | null>(r => out.toBlob(r, 'image/jpeg', 0.92));
  }
  /** 휴대폰: 공유 창에서 '이미지 저장'(사진 앱)이나 다른 앱으로 바로. 공유를 못 하는 기기는 내려받기 */
  const canShare = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && (() => { try { return navigator.canShare({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] }); } catch { return false; } })();
  /** 손가락으로 쓰는 기기이고 공유로 파일을 넘길 수 있으면 '사진 앱에 저장' */
  const toPhotos = canShare && typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  async function shareJpg() {
    const blob = await makeJpg();
    if (!blob) { onMessage({ kind: 'error', text: '그림을 만들지 못했어요.' }); return; }
    try {
      await navigator.share({ files: [new File([blob], fileName(), { type: 'image/jpeg' })] });
      onMessage({ kind: 'info', text: "'이미지 저장'을 눌렀다면 사진 앱에 들어갔어요. 블로그 글의 첫 사진(대표 이미지)으로 올리세요." });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      await exportJpg();
    }
  }
  async function exportJpg() {
    const blob = await makeJpg();
    if (!blob) { onMessage({ kind: 'error', text: '그림을 만들지 못했어요.' }); return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onMessage({ kind: 'info', text: '썸네일을 받았어요. 블로그 글의 첫 사진(대표 이미지)으로 올리세요.' });
  }
  const box = boxPx(state);
  const paper = state.paper ?? 'photo';

  return (
    <div className={full ? 'thumb-maker full' : 'thumb-maker'} role={full ? 'dialog' : undefined} aria-modal={full || undefined} aria-label={full ? '썸네일 크게 편집' : undefined}>
      <div className="thumb-stage">
        {full && (
          <div className="thumb-full-top">
            <strong>크게 편집</strong>
            {view.k > 1 && <button type="button" className="btn ghost small" onClick={() => setView({ k: 1, x: 0, y: 0 })}>화면 원래대로</button>}
            <button type="button" className="btn primary small" onClick={() => { setTool('move'); setFull(false); }}>다 했어요</button>
          </div>
        )}
        <div className="thumb-view">
          <canvas ref={canvas} width={W} height={H} role="img" tabIndex={0} aria-label={`썸네일 미리보기: ${state.layers.map(l => l.text).join(' / ')}`}
            aria-describedby="thumb-keys" data-view={`${state.zoom.toFixed(2)},${state.ox.toFixed(2)},${state.oy.toFixed(2)}`} data-cut={hasCut ? 'on' : 'off'} data-selected={selected ?? ''}
            data-box={`${Math.round(box.x)},${Math.round(box.y)},${Math.round(box.w)},${Math.round(box.h)}`} data-tool={tool}
            className={tool === 'move' ? undefined : 'erasing'} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={leave} onKeyDown={key}
            onWheel={e => {
              // PC 크게 편집: 휠로 화면 확대·축소(마우스 자리를 기준으로)
              if (!full) return;
              const v = viewRef.current, r = e.currentTarget.getBoundingClientRect();
              const k = clampN(v.k * Math.exp(-e.deltaY * 0.0015), 1, 5);
              const left = e.clientX - (k * (e.clientX - r.left)) / v.k, top = e.clientY - (k * (e.clientY - r.top)) / v.k;
              setView(k === 1 ? { k: 1, x: 0, y: 0 } : { k, x: v.x + left - r.left, y: v.y + top - r.top });
            }}
            onDoubleClick={() => { if (selRef.current && selRef.current !== PHOTO) (document.getElementById(fullRef.current ? 'thumb-quick-text' : 'thumb-text') as HTMLTextAreaElement | null)?.focus(); }}
            style={{ aspectRatio: `${W} / ${H}`, touchAction: 'none', transform: view.k > 1 ? `translate(${view.x}px, ${view.y}px) scale(${view.k})` : undefined }} />
          {/* 되돌리기·다시·크게 편집은 썸네일 위 작은 아이콘으로(2차 시안) */}
          <div className="thumb-icons" role="group" aria-label="되돌리기">
            <button type="button" aria-label="↶ 되돌리기" title="되돌리기" onClick={undo} disabled={!hist.past.length}>↶</button>
            <button type="button" aria-label="다시 ↷" title="다시" onClick={redo} disabled={!hist.future.length}>↷</button>
            {!full && <button type="button" aria-label="크게 편집" title="크게 편집" onClick={() => setFull(true)}>⤢</button>}
          </div>
        </div>
        {busy && <p className="small muted thumb-busy" role="status">{busy}</p>}
        {tool === 'move' && spots.length > 0 && (
          <div className="thumb-spots" role="group" aria-label="추천 자리">
            <span className="small muted">{layer ? '고른 글자' : '글자'} 추천 자리{spotView?.avoid ? ' · 오려낸 제품은 피해요' : ''}</span>
            {spots.map((sp, i) => <button key={sp.y.toFixed(2)} type="button" className="btn small ghost" aria-pressed={Math.abs(sp.dy) < 0.011} onClick={() => toSpot(sp)}>{i === 0 ? '가장 빈 곳 · ' : ''}{sp.where}</button>)}
          </div>
        )}
        {full && (
          <div className="thumb-full-bar">
            <div className="style-tabs" role="group" aria-label="편집 도구">
              <button type="button" aria-pressed={tool === 'move'} onClick={() => setTool('move')}>옮기기</button>
              {([['wand', '색 지우기'], ['erase', '지우개'], ['restore', '되살리기']] as const).map(([k, v]) => <button key={k} type="button" aria-pressed={tool === k} disabled={!img} onClick={() => pickTool(k)}>{v}</button>)}
              <button type="button" disabled={!img || !!busy} onClick={() => { void runAuto(); }}>자동 오려내기</button>
            </div>
            {tool === 'wand' && <label className="small thumb-range">비슷한 색 범위<input type="range" min={8} max={100} value={tol} onChange={e => setTol(Number(e.target.value))} /></label>}
            {(tool === 'erase' || tool === 'restore') && <label className="small thumb-range">붓 크기<input type="range" min={8} max={120} value={brush} onChange={e => setBrush(Number(e.target.value))} /></label>}
            {tool === 'move' && layer && (
              <div className="thumb-quick" role="group" aria-label="글자 빨리 고치기">
                <textarea id="thumb-quick-text" className="textarea" aria-label="고른 글자 내용" rows={1} value={layer.text} maxLength={60} onChange={e => setLayer({ text: e.target.value }, 'text')} />
                <div className="ai-row">
                  <label className="small thumb-range">크기<input type="range" min={16} max={260} value={layer.size} onChange={e => setLayer({ size: Number(e.target.value) }, 'size')} /></label>
                  <TiltRange value={layer.rot ?? 0} onChange={v => setLayer({ rot: v || undefined }, 'rot')} />
                  <FontSelect value={layer.font} choices={fontChoices} onChange={f => setLayer({ font: f, deco: undefined })} />
                  <div className="thumb-colors" role="group" aria-label="고른 글자 색">
                    {COLORS.map(c => <button key={c} type="button" aria-label={`글자 색 ${c}`} aria-pressed={layer.color === c} style={{ background: c }} onClick={() => setLayer({ color: c, auto: undefined })} />)}
                  </div>
                </div>
              </div>
            )}
            {tool === 'move' && <div className="ai-row"><button type="button" className="btn small" onClick={addText}>+ 글자</button>{layer && <button type="button" className="btn ghost small" onClick={removeLayer}>글자 지우기</button>}</div>}
          </div>
        )}
        <p id="thumb-keys" className={full && tool === 'move' ? 'visually-hidden' : 'muted small thumb-hint'}>
          {tool === 'wand' ? '지울 배경을 누르세요. 비슷한 색으로 이어진 곳이 지워져요.' : tool === 'erase' ? '지울 곳을 문질러요. 흐린 부분이 지워진 곳이에요.' : tool === 'restore' ? '되살릴 곳을 문질러요.'
            : '누르면 고르고, 끌면 옮겨요. 모서리 동그라미나 두 손가락으로 크기를 바꿔요. 가운데에 가까우면 분홍 선에 붙어요.'}
          {full && tool !== 'move' && ' 두 손가락으로 벌리거나(휴대폰) 마우스 휠을 굴리면(PC) 화면이 커져 더 꼼꼼히 지울 수 있어요.'}
        </p>
      </div>
      <div className="thumb-tools">
        <div className="style-tabs thumb-tabs" role="tablist" aria-label="편집 칸">
          {([['start', '시작'], ['text', '글자'], ['photo', '사진']] as const).map(([k, v]) => <button key={k} type="button" role="tab" id={`thumb-tab-${k}`} aria-selected={tab === k} aria-controls="thumb-panel" onClick={() => setTab(k)}>{v}</button>)}
        </div>
        <div className="thumb-panel" id="thumb-panel" role="tabpanel" aria-labelledby={`thumb-tab-${tab}`}>
          {tab === 'start' && (<>
            {restored && <p className="muted small" style={{ margin: 0 }}>지난번에 만들던 썸네일을 이어서 보여 줘요.</p>}
            {!photos.length && (<>
              <p className="muted small" style={{ margin: 0 }}>아직 사진이 없어요. '휴대폰 사진 고르기'로 앨범이나 카메라에서 바로 골라요.</p>
              {addPhotoButton && <div className="ai-row">{addPhotoButton}</div>}
            </>)}
            <div className="thumb-ai" role="group" aria-label="AI 시안">
              <button type="button" className="btn primary thumb-wide" onClick={() => { void makeAll(); }} disabled={!!busy || !img}>{draftKind === 'reels' ? (canAi && draftId ? 'AI 릴스 시안 8장' : '릴스 시안 8장') : (canAi && draftId ? 'AI 시안 8장' : '시안 8장')}</button>
              <div className="ai-row">
                <label className="small thumb-range">시안 종류
                  <select className="input" aria-label="시안 종류" value={draftKind} onChange={e => { setDraftKind(e.target.value as 'blog' | 'reels'); setDrafts(null); }}>
                    <option value="blog">블로그 썸네일</option>
                    <option value="reels">릴스 커버·글씨 여러 개</option>
                  </select>
                </label>
                <label className="small check"><input type="checkbox" checked={withCut} onChange={e => setWithCut(e.target.checked)} /> 제품만 오려서 넣기</label>
              </div>
              {draftKind === 'reels' && <p className="muted small" style={{ margin: 0 }}>9:16 릴스 커버예요. 위·아래는 메뉴·설명에 가려질 수 있어 비워 두고, 중요한 글씨는 프로필 격자(가운데 3:4) 안에 둬요. '제품만 오려서 넣기'를 켜면 글자가 제품 뒤로 들어간 시안도 나와요.</p>}
              {drafts && <span className="small muted">마음에 드는 시안을 누르면 바로 들어가요.</span>}
              {drafts && (
                <div className="thumb-drafts" role="group" aria-label="시안 고르기">
                  {drafts.list.map((d, i) => <DraftCard key={d.name} draft={d} index={i} base={state} src={drafts.src} onPick={() => pickDraft(d)} />)}
                  <button type="button" className="btn ghost small" onClick={() => setDrafts(null)}>시안 닫기</button>
                </div>
              )}
            </div>
            <button type="button" className="thumb-fold" aria-expanded={tplOpen} onClick={() => setTplOpen(o => !o)}>
              틀에서 직접 시작 <span className="muted">{TEMPLATES.filter(t => !t.hidden).length}가지</span>
            </button>
            {tplOpen && (
              <div className="thumb-tpls" role="group" aria-label="시작 틀">
                {TEMPLATES.map((t, i) => !t.hidden && <button key={t.name} type="button" className="btn small" aria-label={`틀: ${t.name}`} aria-pressed={tpl === i} onClick={() => applyTemplate(i)}>{t.name}</button>)}
                <button type="button" className="btn small" onClick={addText}>+ 글자</button>
                {canAi && draftId && <button type="button" className="btn small" onClick={() => { void aiCompose(); }} disabled={!!busy}>AI로 글자 짜기</button>}
              </div>
            )}
          </>)}
          {tab === 'text' && (layer ? (
            <div className="thumb-layer" role="group" aria-label="고른 글자">
              <textarea id="thumb-text" className="textarea" aria-label="글자 내용" rows={2} value={layer.text} maxLength={60} onChange={e => setLayer({ text: e.target.value }, 'text')} />
              <label className="small thumb-range">크기<input type="range" min={16} max={260} value={layer.size} onChange={e => setLayer({ size: Number(e.target.value) }, 'size')} /></label>
              <div className="thumb-colors" role="group" aria-label="글자 색">
                {COLORS.map(c => <button key={c} type="button" aria-label={`색 ${c}`} aria-pressed={layer.color === c} style={{ background: c }} onClick={() => setLayer({ color: c, auto: undefined })} />)}
              </div>
              <div className="ai-row">
                <FontSelect value={layer.font} choices={fontChoices} onChange={f => setLayer({ font: f })} />
                {/* '말풍선' 바탕은 화면에서 뺌(소유자 결정 2026-11-29). 이미 들어간 글자는 그대로 그린다 */}
                <label className="small thumb-range">글자 바탕
                  <select className="input" aria-label="글자 바탕" value={layer.bg} onChange={e => setLayer({ bg: e.target.value as Layer['bg'] })}>
                    {([['none', layer.bg === 'none' && paper !== 'photo' ? '없음' : '그림자'], ['box', '상자'], ['band', '띠'], ['pill', '테두리']] as const).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    {!['none', 'box', 'band', 'pill'].includes(layer.bg) && <option value={layer.bg}>지금 모양</option>}
                  </select>
                </label>
              </div>
              {paper === 'knock' && (
                <label className="small check"><input type="checkbox" checked={!!layer.knock} onChange={e => setLayer({ knock: e.target.checked || undefined })} /> 글자 속에 사진 <span className="muted">(굵은 한두 단어가 잘 보여요)</span></label>
              )}
              <button type="button" className="thumb-fold" aria-expanded={moreText} onClick={() => setMoreText(o => !o)}>더 꾸미기 <span className="muted">기울기·맞춤·강조·자막 레시피</span></button>
              {moreText && (
                <div className="thumb-more">
                  <div className="ai-row">
                    <TiltRange value={layer.rot ?? 0} onChange={v => setLayer({ rot: v || undefined }, 'rot')} />
                    <label className="small check"><input type="checkbox" checked={layer.bold} onChange={e => setLayer({ bold: e.target.checked })} /> 굵게</label>
                  </div>
                  <div className="ai-row">
                    <div className="style-tabs" role="group" aria-label="줄 맞춤">
                      {([['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']] as [Align, string][]).map(([k, v]) => <button key={k} type="button" aria-pressed={(layer.align ?? 'center') === k} onClick={() => setLayer({ align: k === 'center' ? undefined : k })}>{v}</button>)}
                    </div>
                    <Order onMove={dir => edit(n => ({ ...n, s: reorder(n.s, layer.id, dir) }))} />
                    <button type="button" className="btn ghost small" onClick={duplicate}>복제</button>
                  </div>
                  {paper === 'photo' && layer.bg === 'none' && !layer.deco && (
                    <label className="small check"><input type="checkbox" checked={!!layer.auto} onChange={e => edit(n => ({ ...n, s: { ...n.s, layers: autoColors(n.s.layers.map(l => (l.id === layer.id ? { ...l, auto: e.target.checked || undefined } : l)), gridRef.current, height(n.s.ratio)) } }))} /> 글자색 자동 <span className="muted">(밑 사진이 밝으면 진하게, 어두우면 희게)</span></label>
                  )}
                  <div className="thumb-accent" role="group" aria-label="강조 단어">
                    <label className="small" htmlFor="thumb-accent">강조 단어 <span className="muted">(색·글씨체를 이 부분만 바꿔요)</span></label>
                    <input id="thumb-accent" className="input" maxLength={20} value={layer.accent ?? ''} placeholder="예) 소금빵" onChange={e => setLayer({ accent: e.target.value || undefined }, 'accent')} />
                    {layer.accent && !layer.text.includes(layer.accent) && <span className="error small" role="status">글자 안에 이 단어가 없어요.</span>}
                    {layer.accent && <>
                      <div className="thumb-colors" role="group" aria-label="강조 색">
                        {COLORS.map(c => <button key={c} type="button" aria-label={`강조 색 ${c}`} aria-pressed={(layer.accentColor ?? layer.color) === c} style={{ background: c }} onClick={() => setLayer({ accentColor: c })} />)}
                      </div>
                      <div className="style-tabs thumb-fonts" role="group" aria-label="강조 글꼴">
                        {fontChoices.map(([k, v]) => <button key={k} type="button" aria-pressed={(layer.accentFont ?? layer.font) === k} onClick={() => setLayer({ accentFont: k })}>{v}</button>)}
                      </div>
                    </>}
                  </div>
                  <DecoPicker value={layer.deco} onPick={id => setLayer(decoPatch(id))} font={layer.font} onFont={k => setLayer({ font: k })} myFonts={fonts} />
                  {fonts.length === 0 && <p className="muted small" style={{ margin: 0 }}>내 글씨체는 분석 &gt; 블로그 &gt; 세팅 점검에서 올리면 여기서 골라 쓸 수 있어요.</p>}
                </div>
              )}
              <div className="ai-row thumb-foot">
                <button type="button" className="btn small" onClick={addText}>+ 글자 더하기</button>
                <button type="button" className="btn ghost small thumb-danger" onClick={removeLayer}>이 글자 지우기</button>
              </div>
            </div>
          ) : (<>
            <p className="muted small" style={{ margin: 0 }}>썸네일 위의 글자를 누르면 여기서 고쳐요.</p>
            <div className="ai-row"><button type="button" className="btn small" onClick={addText}>+ 글자 더하기</button></div>
          </>))}
          {tab === 'photo' && (<>
            {photos.length > 1 && (
              <div className="thumb-photos" role="group" aria-label="사진 고르기">
                {photos.slice(0, 20).map((p, i) => (
                  <button key={p.id} type="button" aria-pressed={pid === p.id} aria-label={`사진 ${i + 1}`} onClick={() => { setTool('move'); set({ photoId: p.id }); }}>
                    <img src={`/api/photos/${p.id}`} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
            {addPhotoButton && <div className="ai-row">{addPhotoButton}</div>}
            <div className="ai-row">
              <label className="small thumb-range">바탕
                <select className="input" aria-label="바탕" value={paper} onChange={e => { if (e.target.value !== 'knock') setPaper(e.target.value as 'photo' | 'poster' | 'grid'); }}>
                  {([['photo', '사진 꽉'], ['poster', '단색'], ['grid', '모눈']] as const).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  {paper === 'knock' && <option value="knock">글자 속 사진</option>}
                </select>
              </label>
              <label className="small thumb-range">비율
                <select className="input" aria-label="비율" value={state.ratio} onChange={e => set({ ratio: e.target.value as ThumbState['ratio'] })}>
                  {RATIOS.map(([r, label]) => <option key={r} value={r}>{label}</option>)}
                </select>
              </label>
            </div>
            {paper === 'knock' && (<div className="ai-row">
              <div className="style-tabs" role="group" aria-label="글자 속 사진 바깥">
                {KNOCK_BGS.map(([k, v]) => <button key={k} type="button" aria-pressed={(state.knockBg ?? 'black') === k} onClick={() => setKnockBg(k)}>{v}</button>)}
              </div>
              {knockMain && <div className="style-tabs" role="group" aria-label="글자 위치">
                {([['center', '가운데'], ['bottom', '아래']] as const).map(([k, v]) => <button key={k} type="button" aria-pressed={k === 'center' ? Math.abs(knockMain.y - 0.52) < 0.01 : Math.abs(knockMain.y - knockLow) < 0.01} onClick={() => setKnockPos(k)}>{v}</button>)}
              </div>}
            </div>)}
            {paper === 'poster' && (
              <div className="thumb-colors" role="group" aria-label="바탕색">
                {PAPER_COLORS.map(c => <button key={c} type="button" aria-label={`바탕색 ${c}`} aria-pressed={(state.bgColor ?? '#FFFFFF') === c} style={{ background: c }} onClick={() => set({ bgColor: c })} />)}
              </div>
            )}
            <div className="ai-row">
              <label className="small thumb-range">사진 어둡게<input type="range" min={0} max={0.7} step={0.05} value={state.dim} onChange={e => set({ dim: Number(e.target.value) }, 'dim')} /></label>
              {state.ratio !== '1:1' && <label className="small check"><input type="checkbox" checked={state.guide} onChange={e => set({ guide: e.target.checked })} /> 목록 영역 보기</label>}
            </div>
            <button type="button" className="thumb-fold" aria-expanded={morePhoto} onClick={() => setMorePhoto(o => !o)}>더 보기 <span className="muted">확대·배경 지우기</span></button>
            {morePhoto && (
              <div className="thumb-more">
                <div className="ai-row">
                  <label className="small thumb-range">확대<input type="range" min={1} max={3} step={0.05} value={state.zoom} disabled={hasCut} onChange={e => set({ zoom: Number(e.target.value) }, 'zoom')} /></label>
                  <button type="button" className="btn ghost small" onClick={() => set({ zoom: 1, ox: 0, oy: 0, box: undefined })}>사진 가운데로</button>
                </div>
                <div className="thumb-layer" role="group" aria-label="고른 사진">
                  <strong className="small">배경 지우기</strong>
                  <p className="muted small" style={{ margin: 0 }}>사진은 그대로 두고 배경만 투명하게 해요. 사진은 이 기기 밖으로 나가지 않아요.{!framed(state) && ' 지우면 단색 바탕으로 바뀌어요.'}</p>
                  <div className="ai-row">
                    <button type="button" className="btn small primary" onClick={() => { void runAuto(); }} disabled={!!busy || !img}>자동 오려내기</button>
                    <div className="style-tabs" role="group" aria-label="지우기 도구">
                      {([['wand', '색 눌러 지우기'], ['erase', '지우개'], ['restore', '되살리기']] as const).map(([k, v]) => <button key={k} type="button" aria-pressed={tool === k} disabled={!img} onClick={() => pickTool(tool === k ? 'move' : k)}>{v}</button>)}
                    </div>
                    {tool !== 'move' && <button type="button" className="btn small" onClick={() => setTool('move')}>완료</button>}
                  </div>
                  {tool === 'wand' && <label className="small thumb-range">비슷한 색 범위<input type="range" min={8} max={100} value={tol} onChange={e => setTol(Number(e.target.value))} /></label>}
                  {(tool === 'erase' || tool === 'restore') && <label className="small thumb-range">붓 크기<input type="range" min={8} max={120} value={brush} onChange={e => setBrush(Number(e.target.value))} /></label>}
                  {mask && framed(state) && (
                    <div className="ai-row">
                      <label className="small check"><input type="checkbox" checked={!!state.cut} onChange={e => edit(n => (e.target.checked && mask ? withMask(n, mask) : { ...n, s: { ...n.s, cut: false } }))} /> 오려낸 모양 쓰기</label>
                      {hasCut && <label className="small check"><input type="checkbox" checked={!!state.shadow} onChange={e => set({ shadow: e.target.checked })} /> 그림자</label>}
                      {hasCut && img && <button type="button" className="btn ghost small" onClick={() => pid && edit(n => ({ ...n, masks: { ...n.masks, [pid]: blankMask(img.w, img.h) } }))}>지운 것 모두 되살리기</button>}
                    </div>
                  )}
                  {framed(state) && <Order onMove={dir => edit(n => ({ ...n, s: reorder(n.s, PHOTO, dir) }))} />}
                </div>
              </div>
            )}
          </>)}
        </div>
        {/* 휴대폰: 바로 사진 앱으로(공유 창의 '이미지 저장'), PC: JPG 내려받기 */}
        <button type="button" className="btn primary thumb-wide" onClick={() => { void (toPhotos ? shareJpg() : exportJpg()); }}>{toPhotos ? '사진 앱에 저장' : '썸네일 받기(JPG)'}</button>
      </div>
    </div>
  );
}

/** 기울기: -30~30도, 0으로 버튼 */
function TiltRange({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <span className="thumb-tilt">
      <label className="small thumb-range">기울기 <span className="muted">{value}°</span><input type="range" min={-30} max={30} step={1} value={value} onChange={e => onChange(Number(e.target.value))} /></label>
      {value !== 0 && <button type="button" className="btn ghost small" onClick={() => onChange(0)}>똑바로</button>}
    </span>
  );
}
/** 크게 편집에서 쓰는 글씨체 고르기(꾸미기 글씨체는 '무료 글씨체'로 보임) */
function FontSelect({ value, choices, onChange }: { value: FontKey; choices: [FontKey, string][]; onChange: (f: FontKey) => void }) {
  const known = choices.some(([k]) => k === value) || KIT.some(f => `kit:${f.id}` === value);
  return (
    <label className="small thumb-range">글씨체
      <select className="input" aria-label="글씨체" value={value} onChange={e => onChange(e.target.value as FontKey)}>
        {!known && <option value={value}>무료 글씨체(꾸미기)</option>}
        {choices.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        <optgroup label="무료 글씨체 모음">{KIT.map(f => <option key={f.id} value={`kit:${f.id}`}>{f.name}</option>)}</optgroup>
      </select>
    </label>
  );
}

function Order({ onMove }: { onMove: (dir: 1 | -1) => void }) {
  return (
    <div className="style-tabs" role="group" aria-label="겹치는 순서">
      <button type="button" onClick={() => onMove(1)}>앞으로</button>
      <button type="button" onClick={() => onMove(-1)}>뒤로</button>
    </div>
  );
}

/** 시안 한 장(작은 미리보기). 누르면 편집기에 넣는다 */
