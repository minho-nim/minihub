import type { Rect } from './thumbDraw';

// 배경 지우기(제품만 오려 내기). 사진 픽셀은 바꾸지 않고 '보일 곳(알파) 지도'만 만든다(그림 생성 없음).
// ① 자동 오려내기: 공개 모델 u2netp(Apache-2.0)를 이 브라우저의 워커에서 돌린다. 사진은 서버·외부로 보내지 않는다.
// ② 색 눌러 지우기: 누른 곳과 비슷한 색으로 이어진 곳을 지운다. ③ 지우개·되살리기 붓.
/** 보일 곳 지도: 0(지움)~255(보임), 긴 변 1024px까지 */
export interface Mask { w: number; h: number; a: Uint8ClampedArray }
const MAX = 1024;

export function maskSize(iw: number, ih: number) {
  const k = Math.min(1, MAX / Math.max(iw, ih));
  return { w: Math.max(1, Math.round(iw * k)), h: Math.max(1, Math.round(ih * k)) };
}
export function blankMask(iw: number, ih: number): Mask {
  const { w, h } = maskSize(iw, ih);
  return { w, h, a: new Uint8ClampedArray(w * h).fill(255) };
}
export const copyMask = (m: Mask): Mask => ({ w: m.w, h: m.h, a: m.a.slice() });
/** 지도가 이 사진 것인지(비율이 같은지) */
export const fitsImage = (m: Mask, iw: number, ih: number) => Math.abs(m.w / m.h - iw / ih) < 0.02;

const newCanvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** 보이는 곳의 테두리(원본 px). 다 지웠으면 사진 전체 */
function bboxOf(m: Mask, iw: number, ih: number): Rect {
  let x0 = m.w, y0 = m.h, x1 = -1, y1 = -1;
  for (let y = 0; y < m.h; y++) {
    const row = y * m.w;
    for (let x = 0; x < m.w; x++) if (m.a[row + x] > 32) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  }
  if (x1 < 0) return { x: 0, y: 0, w: iw, h: ih };
  const sx = iw / m.w, sy = ih / m.h;
  return { x: x0 * sx, y: y0 * sy, w: (x1 - x0 + 1) * sx, h: (y1 - y0 + 1) * sy };
}

type Cut = { canvas: HTMLCanvasElement; alpha: HTMLCanvasElement; bbox: Rect; img: CanvasImageSource; iw: number; ih: number };
const cuts = new WeakMap<Mask, Cut>();
function paint(c: Cut, m: Mask, dirty: Rect | null) {
  const d = dirty ?? { x: 0, y: 0, w: m.w, h: m.h };
  if (d.w <= 0 || d.h <= 0) return;
  const actx = c.alpha.getContext('2d')!;
  const id = actx.createImageData(d.w, d.h);
  for (let y = 0; y < d.h; y++) {
    const src = (d.y + y) * m.w + d.x, dst = y * d.w;
    for (let x = 0; x < d.w; x++) id.data[(dst + x) * 4 + 3] = m.a[src + x];
  }
  actx.putImageData(id, d.x, d.y);
  const ctx = c.canvas.getContext('2d')!;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, c.iw, c.ih);
  ctx.drawImage(c.img, 0, 0, c.iw, c.ih);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(c.alpha, 0, 0, c.iw, c.ih);
  ctx.globalCompositeOperation = 'source-over';
}
/** 오려낸 사진(캔버스)과 제품 테두리. 지도마다 한 번 만들고 기억한다 */
export function cutFor(img: CanvasImageSource, iw: number, ih: number, m: Mask): { img: HTMLCanvasElement; bbox: Rect } {
  let c = cuts.get(m);
  if (!c || c.img !== img) {
    c = { canvas: newCanvas(iw, ih), alpha: newCanvas(m.w, m.h), bbox: bboxOf(m, iw, ih), img, iw, ih };
    cuts.set(m, c);
    paint(c, m, null);
  }
  return { img: c.canvas, bbox: c.bbox };
}
/** 붓질 중(지도를 바로 고침): 고친 곳만 다시 칠한다. 테두리는 붓질이 끝날 때 다시 잰다 */
export function refreshCut(img: CanvasImageSource, iw: number, ih: number, m: Mask, dirty: Rect) {
  const c = cuts.get(m);
  if (!c) { cutFor(img, iw, ih, m); return; }
  paint(c, m, dirty);
}
export function remeasure(m: Mask) { const c = cuts.get(m); if (c) c.bbox = bboxOf(m, c.iw, c.ih); }

/* ---------- 색 눌러 지우기 ---------- */

const pixels = new WeakMap<object, { w: number; h: number; d: Uint8ClampedArray }>();
function pixelsAt(img: CanvasImageSource, w: number, h: number) {
  const key = img as object;
  const hit = pixels.get(key);
  if (hit && hit.w === w && hit.h === h) return hit.d;
  const c = newCanvas(w, h), ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  pixels.set(key, { w, h, d });
  return d;
}
/** (mx, my) 지도 칸에서 시작해, 비슷한 색(tol: 0~120)으로 이어진 곳을 지운 새 지도. 지운 칸 수도 */
export function floodErase(img: CanvasImageSource, m: Mask, mx: number, my: number, tol: number): { mask: Mask; count: number } {
  const { w, h } = m;
  const sx = Math.floor(mx), sy = Math.floor(my);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return { mask: m, count: 0 };
  const d = pixelsAt(img, w, h);
  const out = copyMask(m);
  const s = (sy * w + sx) * 4, r0 = d[s], g0 = d[s + 1], b0 = d[s + 2], t2 = tol * tol;
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let top = 0, count = 0;
  stack[top++] = sy * w + sx; seen[sy * w + sx] = 1;
  while (top) {
    const p = stack[--top], i = p * 4;
    const dr = d[i] - r0, dg = d[i + 1] - g0, db = d[i + 2] - b0;
    if (dr * dr + dg * dg + db * db > t2) continue;
    if (out.a[p]) { out.a[p] = 0; count++; }
    const x = p % w;
    if (x > 0 && !seen[p - 1]) { seen[p - 1] = 1; stack[top++] = p - 1; }
    if (x < w - 1 && !seen[p + 1]) { seen[p + 1] = 1; stack[top++] = p + 1; }
    if (p >= w && !seen[p - w]) { seen[p - w] = 1; stack[top++] = p - w; }
    if (p < w * (h - 1) && !seen[p + w]) { seen[p + w] = 1; stack[top++] = p + w; }
  }
  return { mask: count ? out : m, count };
}

/* ---------- 지우개·되살리기 붓 ---------- */

/** 지도 위 (x0,y0)→(x1,y1)을 반지름 r(지도 칸)로 칠한다(on: 되살리기, 아니면 지우기). 고친 곳을 돌려준다 */
export function brushLine(m: Mask, x0: number, y0: number, x1: number, y1: number, r: number, on: boolean): Rect {
  const dist = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(dist / Math.max(1, r / 3)));
  const minX = Math.max(0, Math.floor(Math.min(x0, x1) - r - 1)), maxX = Math.min(m.w - 1, Math.ceil(Math.max(x0, x1) + r + 1));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1) - r - 1)), maxY = Math.min(m.h - 1, Math.ceil(Math.max(y0, y1) + r + 1));
  for (let i = 0; i <= steps; i++) {
    const cx = x0 + ((x1 - x0) * i) / steps, cy = y0 + ((y1 - y0) * i) / steps;
    const ax = Math.max(minX, Math.floor(cx - r - 1)), bx = Math.min(maxX, Math.ceil(cx + r + 1));
    const ay = Math.max(minY, Math.floor(cy - r - 1)), by = Math.min(maxY, Math.ceil(cy + r + 1));
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
      const t = Math.min(1, Math.max(0, r - Math.hypot(x + 0.5 - cx, y + 0.5 - cy)));
      if (!t) continue;
      const p = y * m.w + x, v = Math.round(255 * t);
      m.a[p] = on ? Math.max(m.a[p], v) : Math.min(m.a[p], 255 - v);
    }
  }
  return maxX < minX || maxY < minY ? { x: 0, y: 0, w: 0, h: 0 } : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/* ---------- 자동 오려내기(워커) ---------- */

const S = 320;
let worker: Worker | null = null;
let seq = 0;
const waiting = new Map<number, { resolve: (m: Uint8ClampedArray) => void; reject: (e: Error) => void }>();
function getWorker() {
  if (worker) return worker;
  const wk = new Worker(new URL('./cutout.worker.ts', import.meta.url), { type: 'module' });
  wk.onmessage = (e: MessageEvent<{ id: number; mask?: Uint8ClampedArray; error?: string }>) => {
    const job = waiting.get(e.data.id);
    if (!job) return;
    waiting.delete(e.data.id);
    if (e.data.mask) job.resolve(e.data.mask); else job.reject(new Error(e.data.error || 'cutout'));
  };
  wk.onerror = () => { for (const j of waiting.values()) j.reject(new Error('worker')); waiting.clear(); wk.terminate(); worker = null; };
  worker = wk;
  return wk;
}
/** 모델이 본 '제품일 가능성'(0~255)을 조금 또렷하게: 30 아래는 지우고 220 위는 다 보이게 */
const sharpen = (v: number) => Math.max(0, Math.min(255, Math.round(((v - 30) * 255) / 190)));
/** 자동 오려내기: 이 기기 안에서만 돈다. 처음 한 번 모델(4.6MB)과 실행기(약 15MB)를 이 사이트에서 받는다 */
export async function autoMask(img: CanvasImageSource, iw: number, ih: number): Promise<Mask> {
  const small = newCanvas(S, S), sctx = small.getContext('2d', { willReadFrequently: true })!;
  sctx.drawImage(img, 0, 0, S, S);
  const rgba = sctx.getImageData(0, 0, S, S).data;
  const out = await new Promise<Uint8ClampedArray>((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, { resolve, reject });
    try { getWorker().postMessage({ id, rgba }, [rgba.buffer]); } catch (e) { waiting.delete(id); reject(e instanceof Error ? e : new Error('worker')); }
    setTimeout(() => { if (waiting.delete(id)) reject(new Error('timeout')); }, 120000);
  });
  // 320 → 지도 크기로 부드럽게 늘린다
  const id = sctx.createImageData(S, S);
  for (let i = 0; i < S * S; i++) id.data[i * 4 + 3] = out[i];
  sctx.clearRect(0, 0, S, S); sctx.putImageData(id, 0, 0);
  const { w, h } = maskSize(iw, ih);
  const big = newCanvas(w, h), bctx = big.getContext('2d', { willReadFrequently: true })!;
  bctx.imageSmoothingQuality = 'high';
  bctx.drawImage(small, 0, 0, w, h);
  const d = bctx.getImageData(0, 0, w, h).data;
  const a = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) a[i] = sharpen(d[i * 4 + 3]);
  return { w, h, a };
}

/* ---------- 이 기기에 저장(IndexedDB, 사진마다 한 개) ---------- */
// shortcut: 사진을 지워도 그 사진의 지도(1MB 안쪽)는 이 기기에 남는다. 사진 지우기와 묶을 때 함께 지운다.

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('minilog-thumb', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('masks'); };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export async function saveMask(photoId: string, m: Mask | null) {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('masks', 'readwrite');
      if (m) tx.objectStore('masks').put({ w: m.w, h: m.h, a: m.a }, photoId); else tx.objectStore('masks').delete(photoId);
      tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch { /* 저장 못 하면 이번 화면에서만 쓴다 */ }
}
export async function loadMask(photoId: string): Promise<Mask | null> {
  try {
    const db = await openDb();
    const v = await new Promise<unknown>((resolve, reject) => {
      const r = db.transaction('masks').objectStore('masks').get(photoId);
      r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
    });
    db.close();
    const m = v as Partial<Mask> | undefined;
    if (!m || !Number.isInteger(m.w) || !Number.isInteger(m.h) || m.w! < 1 || m.h! < 1 || m.w! > MAX || m.h! > MAX || !(m.a instanceof Uint8ClampedArray) || m.a.length !== m.w! * m.h!) return null;
    return { w: m.w!, h: m.h!, a: m.a };
  } catch { return null; }
}
