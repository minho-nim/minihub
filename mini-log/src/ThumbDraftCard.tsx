import { useEffect, useRef } from 'react';
import { drawThumb, height, W, type PhotoSrc, type ThumbState } from './thumbDraw';
import { loadFontKey } from './fontKit';
import type { Draft } from './thumbDrafts';

/** 시안 한 장(썸네일 편집기·준비된 썸네일 공용) */
export function DraftCard({ draft, index, base, src, onPick, recommended = false }: { draft: Draft; index: number; base: ThumbState; src: PhotoSrc | null; onPick: () => void; recommended?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const s: ThumbState = { ...base, ...draft.s, layers: draft.s.layers ?? base.layers, guide: false };
  const H = height(s.ratio), w = 240, h = Math.round((w * H) / W);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const draw = () => { ctx.setTransform(w / W, 0, 0, w / W, 0, 0); drawThumb(ctx, src, s, { export: true }); ctx.setTransform(1, 0, 0, 1, 0, 0); };
    draw();
    void document.fonts?.ready.then(draw);
    // 자막 레시피·내 글씨체 시안은 글씨체를 불러온 뒤 다시 그린다
    const kits = [...new Set(s.layers.map(l => l.font).filter(f => f.startsWith('kit:') || f.startsWith('my:')))];
    if (kits.length) void Promise.all(kits.map(loadFontKey)).then(draw);
  });
  return (
    <button type="button" className={`thumb-draft${recommended ? ' best' : ''}`} aria-label={`시안 ${index + 1}: ${draft.name}${recommended ? ' (추천)' : ''}`} onClick={onPick}>
      <canvas ref={ref} width={w} height={h} aria-hidden="true" />
      <span className="small">{recommended && <b>추천 · </b>}{draft.name}</span>
    </button>
  );
}
