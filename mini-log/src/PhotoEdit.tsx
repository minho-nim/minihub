import { useEffect, useRef, useState } from 'react';
import { Modal } from './Modal';

// 원고 사진 바로 고치기(소유자 요청 2026-11-29): 돌리기·뒤집기·비율 자르기(끌어서 위치, 확대)·밝기·대비·채도.
// 같은 사진 id에 덮어써서 순서·메모·본문 [사진 n]이 그대로 남는다. 밝기 등은 픽셀로 계산(아이폰 사파리는 canvas filter가 없음).

export type Ratio = 'free' | '1:1' | '4:5' | '3:4' | '4:3' | '16:9';
const RATIOS: [Ratio, string][] = [['free', '원본'], ['1:1', '1:1'], ['4:5', '4:5'], ['3:4', '3:4'], ['4:3', '4:3'], ['16:9', '16:9']];
export interface EditState { rot: 0 | 90 | 180 | 270; flip: boolean; ratio: Ratio; zoom: number; cx: number; cy: number; bright: number; contrast: number; sat: number }
export const START: EditState = { rot: 0, flip: false, ratio: 'free', zoom: 1, cx: 0.5, cy: 0.5, bright: 0, contrast: 0, sat: 0 };

/** 돌린 뒤 크기 안에서 자를 칸(돌린 그림 기준 좌표) */
export function cropRect(w: number, h: number, s: EditState) {
  const [W, H] = s.rot % 180 ? [h, w] : [w, h];
  let cw = W, ch = H;
  if (s.ratio !== 'free') {
    const [a, b] = s.ratio.split(':').map(Number);
    if (W / H > a / b) cw = H * a / b; else ch = W * b / a;
  }
  cw /= s.zoom; ch /= s.zoom;
  const x = Math.min(W - cw, Math.max(0, s.cx * W - cw / 2));
  const y = Math.min(H - ch, Math.max(0, s.cy * H - ch / 2));
  return { W, H, x, y, w: cw, h: ch };
}

/** 밝기·대비·채도(-100~100)를 픽셀에 */
export function applyTone(d: Uint8ClampedArray, bright: number, contrast: number, sat: number) {
  if (!bright && !contrast && !sat) return;
  const b = bright * 1.28, c = (100 + contrast) / 100, s = (100 + sat) / 100;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], bl = d[i + 2];
    r = (r - 128) * c + 128 + b; g = (g - 128) * c + 128 + b; bl = (bl - 128) * c + 128 + b;
    const l = 0.299 * r + 0.587 * g + 0.114 * bl;
    d[i] = l + (r - l) * s; d[i + 1] = l + (g - l) * s; d[i + 2] = l + (bl - l) * s;
  }
}

/** 고친 그림을 그린다(가장 긴 변 max). 돌아온 값: 캔버스와 원본→캔버스 배율 */
export function renderEdit(img: CanvasImageSource & { width: number; height: number }, s: EditState, max: number, canvas = document.createElement('canvas')) {
  const r = cropRect(img.width, img.height, s);
  const k = Math.min(1, max / Math.max(r.w, r.h));
  canvas.width = Math.max(1, Math.round(r.w * k)); canvas.height = Math.max(1, Math.round(r.h * k));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(k, k); ctx.translate(-r.x, -r.y);
  ctx.translate(r.W / 2, r.H / 2); ctx.rotate((s.rot * Math.PI) / 180); if (s.flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (s.bright || s.contrast || s.sat) {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    applyTone(data.data, s.bright, s.contrast, s.sat);
    ctx.putImageData(data, 0, 0);
  }
  return { canvas, k };
}

export function PhotoEdit({ photoId, label, onClose, onSave }: { photoId: string; label: string; onClose: () => void; onSave: (blob: Blob) => Promise<void> }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [s, setS] = useState<EditState>(START);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const view = useRef<HTMLCanvasElement>(null);
  const scale = useRef(1);
  const set = (p: Partial<EditState>) => setS(cur => ({ ...cur, ...p }));

  useEffect(() => {
    const el = new Image();
    el.onload = () => setImg(el);
    el.onerror = () => setFailed(true);
    el.src = `/api/photos/${photoId}`;
  }, [photoId]);
  // 미리보기(작게 그려 빠르게)
  useEffect(() => {
    if (!img || !view.current) return;
    const id = requestAnimationFrame(() => { if (view.current) scale.current = renderEdit(img, s, 640, view.current).k; });
    return () => cancelAnimationFrame(id);
  }, [img, s]);

  // 자른 칸 옮기기: 끌면 그림이 손가락을 따라 움직인다
  function drag(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!img || (s.ratio === 'free' && s.zoom === 1)) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const shown = el.getBoundingClientRect().width / el.width;
    let last = { x: e.clientX, y: e.clientY };
    const move = (ev: PointerEvent) => {
      const r = cropRect(img.width, img.height, s);
      const dx = (ev.clientX - last.x) / shown / scale.current, dy = (ev.clientY - last.y) / shown / scale.current;
      last = { x: ev.clientX, y: ev.clientY };
      setS(cur => {
        const now = cropRect(img.width, img.height, cur);
        const cx = Math.min(1 - now.w / now.W / 2, Math.max(now.w / now.W / 2, (now.x + now.w / 2 - dx) / r.W));
        const cy = Math.min(1 - now.h / now.H / 2, Math.max(now.h / now.H / 2, (now.y + now.h / 2 - dy) / r.H));
        return { ...cur, cx, cy };
      });
    };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }

  async function save() {
    if (!img) return;
    setBusy(true); setError('');
    try {
      const { canvas } = renderEdit(img, s, 1600);
      const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', 0.9));
      if (!blob) throw new Error('사진을 만들지 못했어요.');
      await onSave(blob);
    } catch (e) { setError(e instanceof Error ? e.message : '저장하지 못했어요.'); setBusy(false); }
  }

  const changed = JSON.stringify(s) !== JSON.stringify(START);
  const movable = s.ratio !== 'free' || s.zoom > 1;
  const slider = (key: 'bright' | 'contrast' | 'sat', name: string) => (
    <label className="pe-slider">
      <span>{name} <b>{s[key] > 0 ? `+${s[key]}` : s[key]}</b></span>
      <input type="range" min={-60} max={60} step={1} value={s[key]} aria-label={name} onChange={e => set({ [key]: Number(e.target.value) })} onDoubleClick={() => set({ [key]: 0 })} />
    </label>
  );

  return (
    <Modal title={`${label} 고치기`} onClose={onClose} wide className="photo-edit">
      <div className="pe-grid">
        <div className="pe-stage">
          {failed ? <p className="muted">사진을 불러오지 못했어요.</p>
            : img ? <canvas ref={view} className={movable ? 'movable' : ''} onPointerDown={drag} aria-label="고친 사진 미리보기" role="img" />
            : <p className="muted small" role="status">사진을 불러오는 중…</p>}
          {movable && <p className="muted small" style={{ margin: 0 }}>사진을 끌어서 자를 자리를 옮겨요.</p>}
        </div>
        <div className="pe-tools">
          <div className="pe-row" role="group" aria-label="돌리기">
            <button type="button" className="btn small" onClick={() => set({ rot: ((s.rot + 270) % 360) as EditState['rot'] })}>⟲ 왼쪽으로</button>
            <button type="button" className="btn small" onClick={() => set({ rot: ((s.rot + 90) % 360) as EditState['rot'] })}>⟳ 오른쪽으로</button>
            <button type="button" className="btn small" aria-pressed={s.flip} onClick={() => set({ flip: !s.flip })}>좌우 뒤집기</button>
          </div>
          <div className="pe-row" role="group" aria-label="자르기 비율">
            {RATIOS.map(([r, name]) => <button key={r} type="button" className="chip-btn small" aria-pressed={s.ratio === r} onClick={() => set({ ratio: r, cx: 0.5, cy: 0.5 })}>{name}</button>)}
          </div>
          <label className="pe-slider">
            <span>확대 <b>{s.zoom.toFixed(1)}배</b></span>
            <input type="range" min={1} max={3} step={0.1} value={s.zoom} aria-label="확대" onChange={e => set({ zoom: Number(e.target.value) })} />
          </label>
          {slider('bright', '밝기')}
          {slider('contrast', '대비')}
          {slider('sat', '채도')}
          {error && <p className="error small" role="alert">{error}</p>}
          <div className="pe-row pe-foot">
            <button type="button" className="btn ghost small" onClick={() => setS(START)} disabled={!changed || busy}>처음대로</button>
            <button type="button" className="btn primary" onClick={() => { void save(); }} disabled={!img || !changed || busy}>{busy ? '저장하는 중…' : '이 사진으로 바꾸기'}</button>
          </div>
          <p className="muted small" style={{ margin: 0 }}>같은 자리에 바꿔 넣어서 순서·사진 메모·본문 [사진 n]은 그대로예요.</p>
        </div>
      </div>
    </Modal>
  );
}
