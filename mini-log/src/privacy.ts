// 사진 개인정보 확인(소유자 결정 2026-11-30, 시안 1A): 이 기기 안에서 얼굴을 찾아 알려 주고, 사람이 골라 흐리게 한다.
// 번호판·전화번호·주소 같은 글자는 찾지 못해서, 사람이 칸을 그려 흐리게 한다. 사진은 이 기기 밖으로 나가지 않는다.
export interface Box { x1: number; y1: number; x2: number; y2: number; score?: number; manual?: boolean }
const W = 320, H = 240;
let worker: Worker | null = null, seq = 0;
const waiting = new Map<number, { resolve: (b: Box[]) => void; reject: (e: Error) => void }>();
function getWorker() {
  if (worker) return worker;
  const wk = new Worker(new URL('./privacy.worker.ts', import.meta.url), { type: 'module' });
  wk.onmessage = (e: MessageEvent<{ id: number; boxes?: Box[]; error?: string }>) => {
    const job = waiting.get(e.data.id); if (!job) return;
    waiting.delete(e.data.id);
    if (e.data.boxes) job.resolve(e.data.boxes); else job.reject(new Error(e.data.error || '얼굴을 찾지 못했어요.'));
  };
  wk.onerror = () => { for (const j of waiting.values()) j.reject(new Error('얼굴 찾기를 시작하지 못했어요.')); waiting.clear(); wk.terminate(); worker = null; };
  worker = wk; return wk;
}

async function loadBitmap(url: string) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('사진을 불러오지 못했어요.');
  return createImageBitmap(await res.blob());
}

/** 사진 속 얼굴 위치(0~1 비율). 처음 한 번 모델(1.3MB)과 실행기를 이 사이트에서 받는다 */
export async function findFaces(url: string): Promise<Box[]> {
  const bmp = await loadBitmap(url);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, W, H);
  const rgba = ctx.getImageData(0, 0, W, H).data;
  return new Promise<Box[]>((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, { resolve, reject });
    try { getWorker().postMessage({ id, rgba }, [rgba.buffer]); } catch (e) { waiting.delete(id); reject(e instanceof Error ? e : new Error('worker')); }
    setTimeout(() => { if (waiting.delete(id)) reject(new Error('얼굴 찾기가 너무 오래 걸려요.')); }, 120000);
  });
}

/** 칸마다 모자이크(칸을 조금 넓혀서). 원본 크기 그대로 JPEG로 */
export async function blurBoxes(url: string, boxes: Box[]): Promise<Blob> {
  const bmp = await loadBitmap(url);
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0);
  for (const b of boxes) {
    const padX = (b.x2 - b.x1) * 0.15, padY = (b.y2 - b.y1) * 0.15;
    const x = Math.max(0, Math.floor((b.x1 - padX) * c.width)), y = Math.max(0, Math.floor((b.y1 - padY) * c.height));
    const w = Math.min(c.width - x, Math.ceil((b.x2 - b.x1 + padX * 2) * c.width)), h = Math.min(c.height - y, Math.ceil((b.y2 - b.y1 + padY * 2) * c.height));
    if (w < 2 || h < 2) continue;
    const cell = Math.max(6, Math.round(Math.max(w, h) / 10));
    const img = ctx.getImageData(x, y, w, h), d = img.data;
    for (let by = 0; by < h; by += cell) for (let bx = 0; bx < w; bx += cell) {
      let r = 0, g = 0, bl = 0, n = 0;
      for (let yy = by; yy < Math.min(h, by + cell); yy++) for (let xx = bx; xx < Math.min(w, bx + cell); xx++) { const i = (yy * w + xx) * 4; r += d[i]; g += d[i + 1]; bl += d[i + 2]; n++; }
      for (let yy = by; yy < Math.min(h, by + cell); yy++) for (let xx = bx; xx < Math.min(w, bx + cell); xx++) { const i = (yy * w + xx) * 4; d[i] = r / n; d[i + 1] = g / n; d[i + 2] = bl / n; }
    }
    ctx.putImageData(img, x, y);
  }
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('사진을 만들지 못했어요.'))), 'image/jpeg', 0.92));
}
