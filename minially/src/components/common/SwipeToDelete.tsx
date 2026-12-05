import React, { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

/** 밀어서 지우기(2026-12-05 소유자 '달력 날짜 팝업에서 밀어서 삭제'): 왼쪽으로 밀면 뒤의 빨간 '삭제'가 드러나고,
 *  끝까지(줄 너비 절반 넘게) 밀면 바로 지운다. 세로 스크롤은 그대로 두고 가로로 확실히 밀 때만 움직인다.
 *  한 번에 한 줄만 열린다. 손잡이(data-no-swipe) 위에서 시작한 손가락은 무시한다(순서 끌기와 겹치지 않게). */
const ACTION = 76;
const OPEN_EVENT = 'minially-swipe-open';

export function SwipeToDelete({ id, label, enabled = true, onDelete, children }: { id: string; label: string; enabled?: boolean; onDelete: () => void; children: React.ReactNode }) {
  const [x, setX] = useState(0), [dragging, setDragging] = useState(false), [leaving, setLeaving] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number; base: number; pointer: number; mode: 'wait' | 'swipe' | 'scroll' } | null>(null);
  const swiped = useRef(false);
  const open = x <= -ACTION + 1 && !dragging;
  const width = () => row.current?.offsetWidth || 320;
  const reduce = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 다른 줄이 열리면 이 줄은 닫는다
  useEffect(() => {
    const close = (e: Event) => { if ((e as CustomEvent<string>).detail !== id) setX(0); };
    window.addEventListener(OPEN_EVENT, close);
    return () => window.removeEventListener(OPEN_EVENT, close);
  }, [id]);
  // 열린 상태에서 바깥을 누르면 닫는다
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!row.current?.contains(e.target as Node)) setX(0); };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [open]);

  const remove = () => {
    if (leaving) return;
    setLeaving(true); setX(-width());
    window.setTimeout(onDelete, reduce() ? 0 : 180);
  };

  const down = (e: React.PointerEvent) => {
    if (!enabled || leaving || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if ((e.target as HTMLElement).closest('[data-no-swipe]')) return;
    start.current = { x: e.clientX, y: e.clientY, base: x, pointer: e.pointerId, mode: 'wait' };
    swiped.current = false;
  };
  const move = (e: React.PointerEvent) => {
    const s = start.current; if (!s || s.pointer !== e.pointerId) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (s.mode === 'wait') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      // 가로로 확실히(세로의 1.5배 넘게) 밀 때만 잡는다. 아니면 스크롤에 맡긴다
      if (Math.abs(dx) > Math.abs(dy) * 1.5 && (dx < 0 || s.base < 0)) {
        s.mode = 'swipe'; swiped.current = true; setDragging(true);
        window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id }));
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      } else { s.mode = 'scroll'; return; }
    }
    if (s.mode !== 'swipe') return;
    e.preventDefault();
    const raw = s.base + dx;
    // 오른쪽으로는 안 열리고, 끝까지 밀면 살짝 무겁게
    setX(Math.min(0, raw < -width() * 0.8 ? -width() * 0.8 + (raw + width() * 0.8) * 0.3 : raw));
  };
  const up = (e: React.PointerEvent) => {
    const s = start.current; start.current = null;
    if (!s || s.mode !== 'swipe') return;
    setDragging(false);
    if ((e.currentTarget as HTMLElement).hasPointerCapture?.(e.pointerId)) (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    if (x < -width() * 0.5) remove();
    else setX(x < -ACTION / 2 ? -ACTION : 0);
  };
  const cancel = () => { if (start.current?.mode === 'swipe') { setDragging(false); setX(start.current.base); } start.current = null; };

  const full = x < -width() * 0.5;
  return <div ref={row} data-swipe-row={id} data-swipe-open={open ? 'true' : undefined} className="relative overflow-hidden">
    {/* 뒤쪽 삭제 칸: 밀린 만큼만 보인다 */}
    <div aria-hidden={!open} className={`absolute inset-y-0 right-0 flex justify-end bg-[#C4476B] ${x === 0 ? 'invisible' : ''}`} style={{ width: Math.max(ACTION, -x) }}>
      <button type="button" tabIndex={open ? 0 : -1} aria-label={label + ' 삭제'} onClick={remove}
        className={`h-full flex flex-col items-center justify-center gap-0.5 text-white text-xs font-semibold transition-[width] duration-150 ${full ? 'w-full' : ''}`} style={full ? undefined : { width: ACTION }}>
        <Trash2 aria-hidden="true" className="w-4 h-4" />삭제
      </button>
    </div>
    <div className={`relative bg-white ${dragging || reduce() ? '' : 'transition-transform duration-200 ease-out'}`} style={{ transform: `translateX(${x}px)`, touchAction: 'pan-y' }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
      // 밀었으면 뒤따르는 누름(수정 열기)은 막고, 열려 있으면 누르면 닫는다
      onClickCapture={e => {
        if (swiped.current) { e.preventDefault(); e.stopPropagation(); swiped.current = false; return; }
        if (open) { e.preventDefault(); e.stopPropagation(); setX(0); }
      }}>
      {children}
    </div>
  </div>;
}
