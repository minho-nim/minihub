import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { api } from '../../shared/client/api';
import { fontFamily, listFonts, loadFont, type MyFont } from './myFonts';

// 썸네일 만들기: 원고 사진 위에 글자를 얹어 블로그 대표 이미지(1:1·4:5·4:3)를 브라우저에서 만든다(그림 생성·서버 저장 없음).
// 글자는 끌어서 옮기고, 여러 개 넣을 수 있다. 시작 틀 5개(아래 띠 / 가운데 큰 글씨 / T1 강조 3단 / T2 모눈 노트 / T4 포스터). T3 토몽이 말풍선은 화면에서 뺌(코드는 남김).
// 강조 규칙: 제목은 크고 굵게, 설명은 작게, 가게 이름은 가장 작게. 색·글씨체는 핵심 단어 하나(강조 단어)에만.
/** 글씨체: 기본·손글씨, 또는 내가 올린 글씨체('my:글씨체 id') */
export type FontKey = 'sans' | 'hand' | 'serif' | `my:${string}`;
export interface Layer {
  id: string; text: string; x: number; y: number; size: number; color: string; bg: 'none' | 'band' | 'box' | 'bubble' | 'pill'; font: FontKey; bold: boolean;
  /** 강조 단어(글자 안의 한 부분): 색·글씨체를 따로. 모눈 노트에서는 형광펜 밑줄 */
  accent?: string; accentColor?: string; accentFont?: FontKey;
}
export type Ratio = '1:1' | '4:5' | '4:3';
/** 바탕: photo(사진 꽉 채움) · grid(모눈 노트, 사진은 가운데 액자) · note(손글씨 종이 + 토몽이) */
export type Paper = 'photo' | 'grid' | 'note' | 'poster';
/** zoom 1~3, ox·oy -1~1: 사진을 꽉 채운 뒤 남는 만큼 어디를 보여 줄지(0이 가운데) */
export interface ThumbState { photoId: string | null; ratio: Ratio; dim: number; zoom: number; ox: number; oy: number; guide: boolean; layers: Layer[]; paper?: Paper }
export const RATIOS: [Ratio, string][] = [['1:1', '1:1 블로그·인스타'], ['4:5', '4:5 인스타 세로'], ['4:3', '4:3 가로']];

const COLORS = ['#FFFFFF', '#2B2233', '#E37D12', '#F2493E', '#FFE07A', '#7C8CE0', '#2F7FC4'];
const W = 1080;
const height = (ratio: Ratio) => (ratio === '1:1' ? 1080 : ratio === '4:5' ? 1350 : 810);
const uid = () => Math.random().toString(36).slice(2, 9);
const FONT = { sans: '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif', hand: '"Nanum Pen Script", "Gaegu", cursive',
  serif: 'Georgia, "Noto Serif KR", "Nanum Myeongjo", AppleMyungjo, Batang, serif' };
export const fontCss = (f: FontKey) => (f === 'sans' || f === 'hand' || f === 'serif' ? FONT[f] : `"${fontFamily(f.slice(3))}", ${FONT.sans}`);
/** AI·사람이 정한 썸네일 글자(틀에 넣는 재료) */
export interface ThumbText { title: string; accent: string; sub: string; brand: string; tip: string; bubble: string }
/** 강조 단어가 없으면 제목에서 가장 긴 낱말을 고른다 */
const guessAccent = (title: string) => (title.match(/[가-힣A-Za-z0-9]{2,}/g) ?? []).sort((a, b) => b.length - a.length)[0] ?? '';
const fill = (title: string, t?: Partial<ThumbText>): ThumbText => {
  const head = (t?.title || title).trim();
  return { title: head, accent: t?.accent ?? guessAccent(head), sub: t?.sub ?? '솔직 후기', brand: t?.brand ?? '', tip: t?.tip ?? '', bubble: t?.bubble ?? '또 가고 싶어요!' };
};

/** hidden: 화면에서 뺀 틀(코드는 남김, 소유자 결정 2026-11-29: 토몽이 말풍선 빼기) */
export const TEMPLATES: { name: string; hidden?: boolean; make: (title: string, t?: Partial<ThumbText>) => Pick<ThumbState, 'dim' | 'layers' | 'paper'> }[] = [
  { name: '아래 띠', make: title => ({ dim: 0, paper: 'photo', layers: [{ id: uid(), text: title, x: 0.5, y: 0.86, size: 64, color: '#FFFFFF', bg: 'band', font: 'sans', bold: true }] }) },
  { name: '가운데 큰 글씨', make: title => ({ dim: 0.35, paper: 'photo', layers: [
    { id: uid(), text: title, x: 0.5, y: 0.5, size: 92, color: '#FFFFFF', bg: 'none', font: 'sans', bold: true },
    { id: uid(), text: '솔직 후기', x: 0.5, y: 0.66, size: 56, color: '#FFE07A', bg: 'none', font: 'hand', bold: false },
  ] }) },
  { name: 'T1 강조 3단', make: (title, t) => { const v = fill(title, t); return { dim: 0.45, paper: 'photo', layers: [
    ...(v.brand ? [{ id: uid(), text: v.brand, x: 0.5, y: 0.09, size: 30, color: '#FFFFFF', bg: 'none' as const, font: 'sans' as const, bold: false }] : []),
    { id: uid(), text: v.title, x: 0.5, y: 0.47, size: 108, color: '#FFFFFF', bg: 'none', font: 'sans', bold: true, accent: v.accent, accentColor: '#FFE07A', accentFont: 'hand' },
    { id: uid(), text: v.sub, x: 0.5, y: 0.72, size: 44, color: '#FFFFFF', bg: 'none', font: 'sans', bold: false },
  ] }; } },
  { name: 'T2 모눈 노트', make: (title, t) => { const v = fill(title, t); return { dim: 0, paper: 'grid', layers: [
    { id: uid(), text: '01', x: 0.13, y: 0.1, size: 72, color: '#8A93A0', bg: 'none', font: 'sans', bold: false },
    { id: uid(), text: v.title.replace(/\n/g, ' '), x: 0.5, y: 0.23, size: 92, color: '#1C1C22', bg: 'none', font: 'sans', bold: true, accent: v.accent, accentColor: '#1C1C22', accentFont: 'sans' },
    { id: uid(), text: v.tip || v.sub, x: 0.5, y: 0.85, size: 64, color: '#2F7FC4', bg: 'none', font: 'hand', bold: false },
    ...(v.brand ? [{ id: uid(), text: v.brand, x: 0.18, y: 0.95, size: 28, color: '#9AA2AE', bg: 'none' as const, font: 'sans' as const, bold: true }] : []),
  ] }; } },
  // T4 포스터(참고: 흰 바탕 디자인 공식): 위 작은 라벨 → 크고 굵은 명조 제목이 사진에 살짝 겹침 → 큰 사진 → 작은 설명 → 가장 작은 가게 이름
  { name: 'T4 포스터', make: (title, t) => { const v = fill(title, t); return { dim: 0, paper: 'poster', layers: [
    { id: uid(), text: '솔직 후기', x: 0.5, y: 0.07, size: 26, color: '#1C1C22', bg: 'pill', font: 'serif', bold: false },
    { id: uid(), text: v.title, x: 0.5, y: 0.25, size: 112, color: '#1C1C22', bg: 'none', font: 'serif', bold: true },
    { id: uid(), text: v.sub, x: 0.5, y: 0.86, size: 30, color: '#3A3A40', bg: 'none', font: 'serif', bold: false },
    ...(v.brand ? [{ id: uid(), text: v.brand, x: 0.5, y: 0.93, size: 24, color: '#1C1C22', bg: 'none' as const, font: 'serif' as const, bold: true }] : []),
  ] }; } },
  { name: 'T3 토몽이 말풍선', hidden: true, make: (title, t) => { const v = fill(title, t); return { dim: 0, paper: 'note', layers: [
    { id: uid(), text: v.title, x: 0.5, y: 0.16, size: 104, color: '#1C1C22', bg: 'none', font: 'hand', bold: false, accent: v.accent, accentColor: '#E37D12', accentFont: 'hand' },
    { id: uid(), text: v.tip || v.sub, x: 0.5, y: 0.36, size: 58, color: '#1C1C22', bg: 'none', font: 'hand', bold: false },
    { id: uid(), text: v.bubble, x: 0.32, y: 0.68, size: 56, color: '#1C1C22', bg: 'bubble', font: 'hand', bold: false },
  ] }; } },
];

type Box = { id: string; x: number; y: number; w: number; h: number };

/** 토몽이(손그림 캐릭터): 노트 바탕 오른쪽 아래 */
function drawTomong(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.lineWidth = r * 0.06; ctx.strokeStyle = '#1C1C22'; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.95, r * 0.65, r * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFD9A8';
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + side * r * 0.42, cy - r * 0.55); ctx.lineTo(cx + side * r * 0.55, cy - r * 0.98); ctx.lineTo(cx + side * r * 0.12, cy - r * 0.72); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.05, r * 0.66, r * 0.78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1C1C22';
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + side * r * 0.22, cy - r * 0.05, r * 0.08, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#F2A08A';
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + side * r * 0.36, cy + r * 0.15, r * 0.1, r * 0.06, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(cx - r * 0.12, cy + r * 0.2); ctx.quadraticCurveTo(cx, cy + r * 0.34, cx + r * 0.12, cy + r * 0.2); ctx.stroke();
  ctx.restore();
}

/** 그리기(미리보기·내보내기 공용). 글자마다 차지한 자리를 돌려준다(끌기용). */
export function drawThumb(ctx: CanvasRenderingContext2D, img: CanvasImageSource | null, imgW: number, imgH: number, s: ThumbState, selected?: string | null): Box[] {
  const H = height(s.ratio);
  const paper = s.paper ?? 'photo';
  ctx.clearRect(0, 0, W, H);
  // 사진을 상자(x,y,w,h) 안에 꽉 채운다(확대·옮김 반영)
  const photoIn = (x: number, y: number, w: number, h: number) => {
    if (!img || !imgW || !imgH) return;
    const scale = Math.max(w / imgW, h / imgH) * s.zoom;
    const dw = imgW * scale, dh = imgH * scale;
    ctx.drawImage(img, x + (w - dw) / 2 - (s.ox * (dw - w)) / 2, y + (h - dh) / 2 - (s.oy * (dh - h)) / 2, dw, dh);
  };
  if (paper === 'grid') {
    ctx.fillStyle = '#F7FBFF'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#DDE8F2'; ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 54) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 54) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const fx = W * 0.08, fy = H * 0.34, fw = W * 0.84, fh = H * 0.4;
    ctx.save(); ctx.beginPath(); ctx.roundRect(fx, fy, fw, fh, 28); ctx.clip(); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(fx, fy, fw, fh); photoIn(fx, fy, fw, fh); ctx.restore();
    ctx.lineWidth = 6; ctx.strokeStyle = '#1C1C22'; ctx.beginPath(); ctx.roundRect(fx, fy, fw, fh, 28); ctx.stroke();
  } else if (paper === 'poster') {
    // 흰 종이 + 가운데 큰 사진(테두리 없이), 제목이 사진 윗부분에 겹친다
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    const px = W * 0.1, py = H * 0.3, pw = W * 0.8, ph = H * 0.48;
    ctx.save(); ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 18); ctx.clip(); photoIn(px, py, pw, ph); ctx.restore();
  } else if (paper === 'note') {
    ctx.fillStyle = '#FFFDF8'; ctx.fillRect(0, 0, W, H);
    drawTomong(ctx, W * 0.78, H * 0.74, W * 0.17);
  } else {
    ctx.fillStyle = '#E8E2DD'; ctx.fillRect(0, 0, W, H);
    photoIn(0, 0, W, H);
  }
  if (s.dim > 0) { ctx.fillStyle = `rgba(0,0,0,${s.dim})`; ctx.fillRect(0, 0, W, H); }
  const boxes: Box[] = [];
  for (const l of s.layers) {
    const lines = (l.text || ' ').split('\n');
    const base = `${l.bold ? 800 : 500} ${l.size}px ${fontCss(l.font)}`;
    const accFont = l.accent ? `${l.bold ? 800 : 500} ${Math.round(l.size * ((l.accentFont ?? l.font) === 'hand' && l.font !== 'hand' ? 1.18 : 1))}px ${fontCss(l.accentFont ?? l.font)}` : base;
    // 한 줄을 [앞, 강조, 뒤]로 나눠 너비를 잰다(강조 단어가 없으면 통째로)
    const parts = (t: string) => {
      const i = l.accent ? t.indexOf(l.accent) : -1;
      const segs = i < 0 ? [{ t, acc: false }] : [{ t: t.slice(0, i), acc: false }, { t: l.accent!, acc: true }, { t: t.slice(i + l.accent!.length), acc: false }];
      return segs.filter(g => g.t).map(g => { ctx.font = g.acc ? accFont : base; return { ...g, w: ctx.measureText(g.t).width }; });
    };
    const split = lines.map(parts);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const lineH = l.size * 1.25;
    const w = Math.max(...split.map(g => g.reduce((n, x) => n + x.w, 0)), 1);
    const h = lineH * lines.length;
    const cx = l.x * W, cy = l.y * H, pad = l.size * 0.35;
    if (l.bg === 'band') { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, cy - h / 2 - pad, W, h + pad * 2); }
    if (l.bg === 'box') {
      ctx.fillStyle = l.color === '#FFFFFF' || l.color === '#FFE07A' ? 'rgba(43,34,51,0.85)' : 'rgba(255,255,255,0.9)';
      const r = Math.min(24, pad);
      ctx.beginPath(); ctx.roundRect(cx - w / 2 - pad, cy - h / 2 - pad * 0.7, w + pad * 2, h + pad * 1.4, r); ctx.fill();
    }
    if (l.bg === 'pill') {
      ctx.save(); ctx.lineWidth = Math.max(2, l.size * 0.08); ctx.strokeStyle = l.color;
      ctx.beginPath(); ctx.roundRect(cx - w / 2 - pad * 1.4, cy - h / 2 - pad * 0.6, w + pad * 2.8, h + pad * 1.2, (h + pad * 1.2) / 2); ctx.stroke(); ctx.restore();
    }
    if (l.bg === 'bubble') {
      const rx = w / 2 + pad * 1.6, ry = h / 2 + pad * 1.3;
      ctx.save(); ctx.lineWidth = Math.max(5, l.size * 0.1); ctx.strokeStyle = '#1C1C22'; ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.moveTo(cx + rx * 0.82, cy - ry * 0.15); ctx.lineTo(cx + rx + l.size * 0.7, cy); ctx.lineTo(cx + rx * 0.8, cy + ry * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    if (l.bg === 'none' && paper === 'photo') { ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = l.size * 0.25; }
    split.forEach((segs, i) => {
      const total = segs.reduce((n, x) => n + x.w, 0);
      let x = cx - total / 2;
      const y = cy - h / 2 + lineH * (i + 0.5);
      for (const g of segs) {
        if (g.acc && paper === 'grid') { ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#8FD6F0'; ctx.fillRect(x - 4, y + l.size * 0.02, g.w + 8, l.size * 0.42); ctx.restore(); }
        ctx.font = g.acc ? accFont : base;
        ctx.fillStyle = g.acc ? (l.accentColor ?? l.color) : l.color;
        ctx.fillText(g.t, x, y);
        x += g.w;
      }
    });
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
    const box = { id: l.id, x: cx - w / 2 - pad, y: cy - h / 2 - pad, w: w + pad * 2, h: h + pad * 2 };
    boxes.push(box);
    if (selected === l.id) { ctx.setLineDash([12, 8]); ctx.strokeStyle = paper === 'photo' ? '#FFFFFF' : '#E37D12'; ctx.lineWidth = 4; ctx.strokeRect(box.x, box.y, box.w, box.h); ctx.setLineDash([]); }
  }
  // 목록 미리보기 영역: 블로그 목록·인스타 격자는 가운데 정사각형만 보여 준다(미리보기에서만, selected가 null이면 내보내기)
  if (selected !== null && selected !== undefined && s.guide && s.ratio !== '1:1') {
    const side = Math.min(W, H), gx = (W - side) / 2, gy = (H - side) / 2;
    ctx.save(); ctx.setLineDash([16, 10]); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4; ctx.strokeRect(gx + 2, gy + 2, side - 4, side - 4);
    ctx.font = `700 28px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const label = '목록·격자에 보이는 곳'; const tw = ctx.measureText(label).width;
    ctx.fillRect(gx + 12, gy + 12, tw + 20, 40); ctx.fillStyle = '#fff'; ctx.fillText(label, gx + 22, gy + 18); ctx.restore();
  }
  return boxes;
}

export function ThumbnailMaker({ photos, title, onMessage, initialPhotoId = null, draftId, canAi = false }: { photos: { id: string; name: string }[]; title: string; onMessage: (m: { kind: 'error' | 'info'; text: string }) => void; initialPhotoId?: string | null; draftId?: string; canAi?: boolean }) {
  const [state, setState] = useState<ThumbState>(() => ({ photoId: (initialPhotoId && photos.some(p => p.id === initialPhotoId) ? initialPhotoId : photos[0]?.id) ?? null, ratio: '1:1', zoom: 1, ox: 0, oy: 0, guide: true, ...TEMPLATES[0].make(title.trim() || '제목을 적어 주세요') }));
  const [selected, setSelected] = useState<string | null>(state.layers[0]?.id ?? null);
  const [img, setImg] = useState<{ el: HTMLImageElement; w: number; h: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const boxes = useRef<Box[]>([]);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const pan = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const H = height(state.ratio);
  const [tpl, setTpl] = useState(0);
  const [fonts, setFonts] = useState<MyFont[]>([]);
  const [aiText, setAiText] = useState<Partial<ThumbText> | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [fontTick, setFontTick] = useState(0);
  useEffect(() => { void listFonts().then(setFonts); }, []);
  // 내 글씨체를 쓰는 글자가 있으면 먼저 불러온 뒤 다시 그린다(못 읽으면 기본 글씨)
  const usedFonts = [...new Set(state.layers.flatMap(l => [l.font, l.accentFont ?? l.font]).filter(f => f.startsWith('my:')).map(f => f.slice(3)))].join(',');
  useEffect(() => {
    if (!usedFonts) return;
    let alive = true;
    void Promise.all(usedFonts.split(',').map(loadFont)).then(r => { if (alive) { setFontTick(t => t + 1); if (r.includes(false)) onMessage({ kind: 'error', text: '내 글씨체를 불러오지 못해 기본 글씨로 보여요.' }); } });
    return () => { alive = false; };
  }, [usedFonts, onMessage]);

  useEffect(() => {
    if (!state.photoId) { setImg(null); return; }
    const el = new Image();
    el.onload = () => setImg({ el, w: el.naturalWidth, h: el.naturalHeight });
    el.onerror = () => onMessage({ kind: 'error', text: '사진을 불러오지 못했어요.' });
    el.src = `/api/photos/${state.photoId}`;
  }, [state.photoId, onMessage]);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const redraw = () => { boxes.current = drawThumb(ctx, img?.el ?? null, img?.w ?? 0, img?.h ?? 0, state, selected ?? ''); };
    redraw();
    void document.fonts?.ready.then(redraw); // 손글씨 글꼴이 늦게 오면 다시
  }, [state, img, selected, H, fontTick]);

  const set = (patch: Partial<ThumbState>) => setState(s => ({ ...s, ...patch }));
  const layer = state.layers.find(l => l.id === selected) ?? null;
  const setLayer = (patch: Partial<Layer>) => setState(s => ({ ...s, layers: s.layers.map(l => (l.id === selected ? { ...l, ...patch } : l)) }));

  const point = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  function down(e: PointerEvent<HTMLCanvasElement>) {
    const p = point(e);
    const hit = [...boxes.current].reverse().find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    setSelected(hit?.id ?? null);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (!hit) { pan.current = { x: p.x, y: p.y, ox: state.ox, oy: state.oy }; return; } // 글자 밖을 끌면 사진을 옮긴다
    const l = state.layers.find(x => x.id === hit.id)!;
    drag.current = { id: hit.id, dx: p.x - l.x * W, dy: p.y - l.y * H };
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (pan.current && img) {
      const p = point(e), st = pan.current;
      const scale = Math.max(W / img.w, H / img.h) * state.zoom;
      const slackX = Math.max(1, img.w * scale - W), slackY = Math.max(1, img.h * scale - H);
      const c = (v: number) => Math.min(1, Math.max(-1, v));
      set({ ox: c(st.ox - ((p.x - st.x) * 2) / slackX), oy: c(st.oy - ((p.y - st.y) * 2) / slackY) });
      return;
    }
    if (!drag.current) return;
    const p = point(e), d = drag.current;
    const clamp = (v: number) => Math.min(0.98, Math.max(0.02, v));
    setState(s => ({ ...s, layers: s.layers.map(l => (l.id === d.id ? { ...l, x: clamp((p.x - d.dx) / W), y: clamp((p.y - d.dy) / H) } : l)) }));
  }
  const up = () => { drag.current = null; pan.current = null; };

  function addText() {
    const l: Layer = { id: uid(), text: '글자', x: 0.5, y: 0.2, size: 60, color: '#FFFFFF', bg: 'box', font: 'sans', bold: true };
    setState(s => ({ ...s, layers: [...s.layers, l] }));
    setSelected(l.id);
  }
  function applyTemplate(i: number, text: Partial<ThumbText> | null = aiText) {
    const t = TEMPLATES[i].make(title.trim() || '제목을 적어 주세요', text ?? undefined);
    set({ ...t, zoom: 1, ox: 0, oy: 0 });
    setTpl(i);
    setSelected(t.layers.find(l => l.accent)?.id ?? t.layers[0]?.id ?? null);
  }
  // AI로 글자 짜기: 원고에서 제목(2줄)·강조 단어·설명·가게 이름·손글씨 한 줄·말풍선을 받아 지금 틀(아래 띠·가운데면 T1)에 넣는다
  async function aiCompose() {
    if (!draftId) return;
    setAiBusy(true);
    try {
      const r = await api<ThumbText>(`/api/drafts/${draftId}/thumb-text`, { body: {} });
      setAiText(r);
      applyTemplate(tpl >= 2 ? tpl : 2, r);
      onMessage({ kind: 'info', text: '글자를 짰어요. 누르면 고치고 끌어서 옮길 수 있어요.' });
    } catch (e) { onMessage({ kind: 'error', text: e instanceof Error ? e.message : '글자를 짜지 못했어요.' }); }
    finally { setAiBusy(false); }
  }
  const fontChoices: [FontKey, string][] = [['sans', '기본'], ['hand', '손글씨'], ['serif', '명조'], ...fonts.map(f => [`my:${f.id}` as FontKey, f.name] as [FontKey, string])];
  async function exportJpg() {
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    drawThumb(out.getContext('2d')!, img?.el ?? null, img?.w ?? 0, img?.h ?? 0, state, null);
    const blob = await new Promise<Blob | null>(r => out.toBlob(r, 'image/jpeg', 0.92));
    if (!blob) { onMessage({ kind: 'error', text: '그림을 만들지 못했어요.' }); return; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `minilog_thumbnail_${new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10).replace(/-/g, '')}.jpg`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onMessage({ kind: 'info', text: '썸네일을 받았어요. 블로그 글의 첫 사진(대표 이미지)으로 올리세요.' });
  }

  return (
    <div className="thumb-maker">
      <div className="thumb-stage">
        <canvas ref={canvas} width={W} height={H} role="img" aria-label={`썸네일 미리보기: ${state.layers.map(l => l.text).join(' / ')}`}
          data-view={`${state.zoom.toFixed(2)},${state.ox.toFixed(2)},${state.oy.toFixed(2)}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ aspectRatio: `${W} / ${H}`, touchAction: 'none' }} />
      </div>
      <div className="thumb-tools">
        <div className="ai-row" role="group" aria-label="시작 틀">
          {TEMPLATES.map((t, i) => !t.hidden && <button key={t.name} type="button" className="btn small" aria-pressed={tpl === i} onClick={() => applyTemplate(i)}>틀: {t.name}</button>)}
          <button type="button" className="btn small" onClick={addText}>+ 글자</button>
          {canAi && draftId && <button type="button" className="btn small primary" onClick={() => { void aiCompose(); }} disabled={aiBusy}>{aiBusy ? '글자 짜는 중…' : 'AI로 글자 짜기'}</button>}
        </div>
        {photos.length > 1 && (
          <div className="thumb-photos" role="group" aria-label="사진 고르기">
            {photos.slice(0, 20).map((p, i) => (
              <button key={p.id} type="button" aria-pressed={state.photoId === p.id} aria-label={`사진 ${i + 1}`} onClick={() => set({ photoId: p.id })}>
                <img src={`/api/photos/${p.id}`} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}
        <div className="ai-row">
          <div className="style-tabs" role="group" aria-label="비율">
            {RATIOS.map(([r, label]) => <button key={r} type="button" aria-pressed={state.ratio === r} title={label} onClick={() => set({ ratio: r })}>{r}</button>)}
          </div>
          <label className="small thumb-range">확대<input type="range" min={1} max={3} step={0.05} value={state.zoom} onChange={e => set({ zoom: Number(e.target.value) })} /></label>
          {state.ratio !== '1:1' && <label className="small check"><input type="checkbox" checked={state.guide} onChange={e => set({ guide: e.target.checked })} /> 목록 영역 보기</label>}
          <button type="button" className="btn ghost small" onClick={() => set({ zoom: 1, ox: 0, oy: 0 })}>사진 가운데로</button>
          <label className="small thumb-range">사진 어둡게<input type="range" min={0} max={0.7} step={0.05} value={state.dim} onChange={e => set({ dim: Number(e.target.value) })} /></label>
        </div>
        {layer ? (
          <div className="thumb-layer" role="group" aria-label="고른 글자">
            <textarea className="textarea" aria-label="글자 내용" rows={2} value={layer.text} maxLength={60} onChange={e => setLayer({ text: e.target.value })} />
            <label className="small thumb-range">크기<input type="range" min={28} max={160} value={layer.size} onChange={e => setLayer({ size: Number(e.target.value) })} /></label>
            <div className="thumb-colors" role="group" aria-label="글자 색">
              {COLORS.map(c => <button key={c} type="button" aria-label={`색 ${c}`} aria-pressed={layer.color === c} style={{ background: c }} onClick={() => setLayer({ color: c })} />)}
            </div>
            <div className="thumb-accent" role="group" aria-label="강조 단어">
              <label className="small" htmlFor="thumb-accent">강조 단어 <span className="muted">(색·글씨체를 이 부분만 바꿔요)</span></label>
              <input id="thumb-accent" className="input" maxLength={20} value={layer.accent ?? ''} placeholder="예) 소금빵" onChange={e => setLayer({ accent: e.target.value || undefined })} />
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
            {fonts.length === 0 && <p className="muted small" style={{ margin: 0 }}>내 글씨체는 분석 &gt; 블로그 &gt; 세팅 점검에서 올리면 여기서 골라 쓸 수 있어요.</p>}
            <div className="ai-row">
              <div className="style-tabs" role="group" aria-label="글자 바탕">
                {([['none', '그림자'], ['box', '상자'], ['band', '띠'], ['pill', '테두리'], ['bubble', '말풍선']] as const).map(([k, v]) => <button key={k} type="button" aria-pressed={layer.bg === k} onClick={() => setLayer({ bg: k })}>{v}</button>)}
              </div>
              <div className="style-tabs thumb-fonts" role="group" aria-label="글꼴">
                {fontChoices.map(([k, v]) => <button key={k} type="button" aria-pressed={layer.font === k} onClick={() => setLayer({ font: k })}>{v}</button>)}
                <button type="button" aria-pressed={layer.bold} onClick={() => setLayer({ bold: !layer.bold })}>굵게</button>
              </div>
              <button type="button" className="btn ghost small" onClick={() => { setState(s => ({ ...s, layers: s.layers.filter(l => l.id !== selected) })); setSelected(null); }}>글자 지우기</button>
            </div>
          </div>
        ) : <p className="muted small" style={{ margin: 0 }}>글자를 누르면 고치고 끌어서 옮겨요. 글자 밖을 끌면 사진 위치가 바뀌어요.</p>}
        <button type="button" className="btn primary" onClick={() => { void exportJpg(); }}>썸네일 받기(JPG)</button>
      </div>
    </div>
  );
}
