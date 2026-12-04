import { W, framed, height, imageRect, isDarkColor, layerRect, type Layer, type PhotoSrc, type Rect, type ThumbState } from './thumbDraw';
import type { Draft } from './thumbDrafts';

// 글자 자리 찾기(시안 A·B·C, 2026-12-04 소유자 "다 해"): 사진을 작은 칸으로 나눠 칸마다 복잡도(밝기 변화)와 밝기를 재고,
// 글자가 가장 덜 복잡한 곳(빈 곳)에 앉게 한다. 오려낸 제품 테두리는 피한다. 모두 이 기기 안에서 계산한다(AI·서버 없음).
// 사진 꽉 바탕에서만 쓴다(단색·모눈 바탕은 사진이 상자 안에 있어 빈 곳이 이미 정해져 있다).

const COLS = 24;
/** 칸마다 복잡도(0~1, 가장 복잡한 칸이 1)와 밝기(0~1) */
export interface Grid { cols: number; rows: number; e: Float32Array; l: Float32Array }
/** 자리 하나: 글자 덩이 가운데 y(비율)와 지금 자리에서 옮길 만큼(dy), 점수(낮을수록 빈 곳) */
export interface Spot { y: number; dy: number; score: number; where: '맨 위' | '위' | '가운데' | '아래' | '맨 아래' }

/** 사진 꽉 바탕에서 캔버스에 보이는 사진을 칸으로 읽는다(확대·옮김·어둡게 반영). 못 읽으면 null */
export function readGrid(p: PhotoSrc | null, s: ThumbState): Grid | null {
  if (!p || framed(s) || s.paper === 'note') return null;
  const H = height(s.ratio), r = imageRect(s, p);
  return gridOf(H / W, (ctx, w, h) => { ctx.scale(w / W, h / H); ctx.drawImage(p.img, r.x, r.y, r.w, r.h); }, s.dim ?? 0);
}
/** 그림 한 장(사진 고치기에서 글자 없이 그린 사진) 전체를 칸으로 읽는다 */
export function gridFromImage(img: CanvasImageSource, w: number, h: number): Grid | null {
  return gridOf(h / w, (ctx, cw, ch) => ctx.drawImage(img, 0, 0, cw, ch), 0);
}
function gridOf(aspect: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, dimBy: number): Grid | null {
  if (typeof document === 'undefined') return null;
  const rows = Math.max(8, Math.round(COLS * aspect)), px = 5;
  const c = document.createElement('canvas');
  c.width = COLS * px; c.height = rows * px;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  try {
    draw(ctx, c.width, c.height);
    const d = ctx.getImageData(0, 0, c.width, c.height).data, cw = c.width;
    const L = new Float32Array(cw * c.height);
    const dim = 1 - dimBy;
    for (let i = 0; i < L.length; i++) L[i] = ((d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255) * dim;
    const e = new Float32Array(COLS * rows), l = new Float32Array(COLS * rows);
    for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < COLS; gx++) {
      let ev = 0, lv = 0, n = 0;
      for (let y = gy * px; y < (gy + 1) * px; y++) for (let x = gx * px; x < (gx + 1) * px; x++) {
        const i = y * cw + x;
        lv += L[i];
        if (x + 1 < cw && y + 1 < c.height) { ev += Math.abs(L[i] - L[i + 1]) + Math.abs(L[i] - L[i + cw]); n++; }
      }
      e[gy * COLS + gx] = n ? ev / n : 0; l[gy * COLS + gx] = lv / (px * px);
    }
    // 아주 밋밋한 사진에서 작은 잡티가 커 보이지 않게 바닥값을 둔다
    const mx = Math.max(0.05, ...e);
    for (let i = 0; i < e.length; i++) e[i] = Math.min(1, e[i] / mx);
    return { cols: COLS, rows, e, l };
  } catch { return null; }
}

/** 오려낸 제품이 캔버스에서 차지한 곳(비율). 사진 꽉 바탕이고 오려낸 모양이 있을 때만 */
export function cutArea(p: PhotoSrc | null, s: ThumbState): Rect | null {
  if (!p?.cut || framed(s)) return null;
  const H = height(s.ratio), r = imageRect(s, p), b = p.cut.bbox;
  return { x: (r.x + (b.x / p.w) * r.w) / W, y: (r.y + (b.y / p.h) * r.h) / H, w: ((b.w / p.w) * r.w) / W, h: ((b.h / p.h) * r.h) / H };
}

/** 글자들이 차지한 곳을 합친 것(비율) */
export function groupRect(layers: Layer[], H: number): Rect | null {
  let out: Rect | null = null;
  for (const l of layers) {
    const r = layerRect(l, H);
    if (!r) continue;
    const n: Rect = { x: r.x / W, y: r.y / H, w: r.w / W, h: r.h / H };
    if (!out) { out = n; continue; }
    const x: number = Math.min(out.x, n.x), y: number = Math.min(out.y, n.y);
    out = { x, y, w: Math.max(out.x + out.w, n.x + n.w) - x, h: Math.max(out.y + out.h, n.y + n.h) - y };
  }
  return out;
}

const cells = (g: Grid, r: Rect) => {
  const x0 = Math.max(0, Math.floor(r.x * g.cols)), x1 = Math.min(g.cols - 1, Math.floor((r.x + r.w) * g.cols));
  const y0 = Math.max(0, Math.floor(r.y * g.rows)), y1 = Math.min(g.rows - 1, Math.floor((r.y + r.h) * g.rows));
  return { x0, x1, y0, y1 };
};
/** 그 곳의 평균 밝기(0~1) */
export function brightness(g: Grid, r: Rect): number {
  const { x0, x1, y0, y1 } = cells(g, r);
  let v = 0, n = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { v += g.l[y * g.cols + x]; n++; }
  return n ? v / n : 0.5;
}
const overlap = (a: Rect, b: Rect) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? (w * h) / Math.max(1e-6, a.w * a.h) : 0;
};
/** 그 곳에 글자를 두면 얼마나 나쁜지: 복잡도 평균 + 제품과 겹친 만큼(크게) */
function badness(g: Grid, r: Rect, avoid: Rect | null): number {
  const { x0, x1, y0, y1 } = cells(g, r);
  let v = 0, n = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { v += g.e[y * g.cols + x]; n++; }
  return (n ? v / n : 1) + (avoid ? overlap(r, avoid) * 2 : 0);
}
const whereOf = (y: number): Spot['where'] => (y < 0.22 ? '맨 위' : y < 0.4 ? '위' : y <= 0.6 ? '가운데' : y <= 0.78 ? '아래' : '맨 아래');

/** 글자 덩이(r, 비율)를 위아래로만 옮겨 볼 때 가장 빈 자리 3곳(서로 떨어진 곳). 9:16은 메뉴·설명에 가리는 위·아래를 뺀다 */
export function findSpots(g: Grid, r: Rect, avoid: Rect | null, ratio: ThumbState['ratio']): Spot[] {
  const top = ratio === '9:16' ? 0.12 : 0.03, bottom = ratio === '9:16' ? 0.78 : 0.97;
  const lo = top + r.h / 2, hi = bottom - r.h / 2, now = r.y + r.h / 2;
  if (hi < lo) return [];
  const all: Spot[] = [];
  for (let cy = lo; cy <= hi + 1e-6; cy += 0.02) {
    const at = { ...r, y: cy - r.h / 2 };
    // 같은 점수면 가운데에서 조금 먼 쪽(위·아래 띠)이 썸네일에서 덜 답답하다
    all.push({ y: cy, dy: cy - now, score: badness(g, at, avoid) - Math.abs(cy - 0.5) * 0.02, where: whereOf(cy) });
  }
  all.sort((a, b) => a.score - b.score);
  const gap = Math.max(0.18, r.h * 0.8), out: Spot[] = [];
  for (const s of all) if (out.every(o => Math.abs(o.y - s.y) > gap)) { out.push(s); if (out.length === 3) break; }
  return out;
}
/** 지금 자리의 점수(같은 기준) */
export function spotScore(g: Grid, r: Rect, avoid: Rect | null): number {
  return badness(g, r, avoid) - Math.abs(r.y + r.h / 2 - 0.5) * 0.02;
}

/** 글자들을 dy(비율)만큼 위아래로 */
export const shiftLayers = (layers: Layer[], dy: number, only?: string | null): Layer[] =>
  layers.map(l => (!only || l.id === only ? { ...l, y: Math.min(0.98, Math.max(0.02, l.y + dy)) } : l));

/** 글자색 자동인 글자는 밑 사진 밝기에 맞춘다(밝으면 진한 글자, 어두우면 흰 글자). 바탕·꾸미기가 있는 글자는 그대로 */
export function autoColors(layers: Layer[], g: Grid | null, H: number): Layer[] {
  if (!g) return layers;
  return layers.map(l => {
    if (!l.auto || l.bg !== 'none' || l.deco) return l;
    const r = layerRect(l, H);
    if (!r) return l;
    const light = brightness(g, { x: r.x / W, y: r.y / H, w: r.w / W, h: r.h / H }) > 0.58;
    const color = light ? '#2B2233' : '#FFFFFF';
    // 강조 색이 새 글자색과 같은 쪽(둘 다 진하거나 둘 다 밝음)이면 강조가 안 보이니 강조 색은 주황으로
    const accentColor = l.accentColor && l.accentColor !== l.color && isDarkColor(l.accentColor) === light ? '#E37D12' : l.accentColor;
    return color === l.color ? l : { ...l, color, accentColor: accentColor === l.color ? color : accentColor };
  });
}

/** 시안을 사진에 맞추기(B·C): 사진 꽉 바탕 시안의 글자 덩이가 복잡한 곳(음식·얼굴)이나 오려낸 제품 위에 있으면 빈 곳으로 옮긴다.
 *  글자가 일부러 제품 뒤로 들어가는 시안(cut)과 화면 대부분을 덮는 시안(높이 60% 넘음)은 그대로 둔다 */
export function fitDrafts(list: Draft[], base: ThumbState, p: PhotoSrc | null): Draft[] {
  if (!p) return list;
  const cache = new Map<string, Grid | null>();
  return list.map(d => {
    const s: ThumbState = { ...base, ...d.s, layers: d.s.layers ?? base.layers };
    if (framed(s) || s.paper === 'note' || s.cut || !d.s.layers?.length) return d;
    const H = height(s.ratio);
    const r = groupRect(s.layers, H);
    if (!r || r.h > 0.6) return d;
    const k = `${s.ratio}|${s.zoom}|${s.ox}|${s.oy}|${s.dim}`;
    if (!cache.has(k)) cache.set(k, readGrid(p, s));
    const g = cache.get(k);
    if (!g) return d;
    const avoid = cutArea(p, s);
    const best = findSpots(g, r, avoid, s.ratio)[0];
    // 지금 자리가 충분히 괜찮으면 디자인 공식 자리를 지킨다
    if (!best || spotScore(g, r, avoid) - best.score < 0.12) return d;
    return { ...d, s: { ...d.s, layers: shiftLayers(d.s.layers, best.dy) } };
  });
}
