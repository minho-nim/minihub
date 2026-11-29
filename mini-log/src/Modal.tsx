import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// 팝업(가운데 창, 휴대폰은 아래에서 올라오는 판). Esc·바깥 누르기·✕로 닫고, 열려 있는 동안 뒤 화면은 스크롤되지 않는다.
/** 열린 팝업 쌓임(팝업 안에서 또 팝업): Esc·초점은 맨 위 팝업만 */
const stack: symbol[] = [];
/** 나중에 그린 팝업이 위로(팝업 안 팝업이 바깥 팝업 아래에 깔리지 않게) */
let zSeq = 0;
export function Modal({ title, onClose, children, wide = false, head, className = '' }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; /** 제목 줄 아래 고정(단계 칸 등) */ head?: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useRef(onClose); close.current = onClose;
  const [z] = useState(() => 70 + (++zSeq % 500) * 2);
  useEffect(() => {
    const me = Symbol('modal');
    stack.push(me);
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // 처음 칸(없으면 창)에 초점
    (box.current?.querySelector<HTMLElement>('textarea, input, select, [role="tab"][aria-selected="true"], button:not(.modal-x)') ?? box.current)?.focus();
    const key = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== me) return;
      if (e.key === 'Escape') { e.stopPropagation(); close.current(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      // 초점이 창 밖으로 나가지 않게
      const f = [...box.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(el => !el.hasAttribute('disabled'));
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    window.addEventListener('keydown', key, true);
    return () => { stack.splice(stack.indexOf(me), 1); if (!stack.length) document.body.style.overflow = overflow; window.removeEventListener('keydown', key, true); prev?.focus?.(); };
  }, []);
  // 문서 맨 위층에 그린다(옆 칸처럼 자체 쌓임층이 있는 곳에서 열어도 다른 칸 아래로 깔리지 않게)
  return createPortal(
    <div className="modal-backdrop" style={{ zIndex: z }} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} className={`modal card${wide ? ' wide' : ''}${className ? ` ${className}` : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}>
        <div className="modal-head">
          <h2 id={id} className="step-title" style={{ margin: 0 }}>{title}</h2>
          <button type="button" className="btn ghost small modal-x" aria-label={`${title} 닫기`} onClick={onClose}>✕</button>
        </div>
        {head}
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** 단계 칸으로 이동(같은 팝업 안의 묶음 id) */
export function goStep(id: string) { window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 30); }

/** 단계형 팝업: 위 단계 칸을 누르면 그 묶음으로 이동, 스크롤하면 지금 단계 표시(칸은 숨기지 않고 한 판에 둔다) */
export function StepSheet({ title, onClose, steps, children }: { title: string; onClose: () => void; steps: [string, string][]; children: ReactNode }) {
  const [now, setNow] = useState(steps[0][0]);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const body = host.current?.closest('.modal')?.querySelector('.modal-body');
    if (!body) return;
    const onScroll = () => {
      const top = body.getBoundingClientRect().top + 40;
      let cur = steps[0][0];
      for (const [id] of steps) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= top) cur = id; }
      if (body.scrollTop + body.clientHeight >= body.scrollHeight - 2) cur = steps[steps.length - 1][0];
      setNow(cur);
    };
    body.addEventListener('scroll', onScroll, { passive: true });
    return () => body.removeEventListener('scroll', onScroll);
  }, [steps]);
  const head = (
    <ol className="cs-steps" ref={host as unknown as React.Ref<HTMLOListElement>} aria-label="단계" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map(([id, label], i) => (
        <li key={id}><button type="button" aria-current={now === id ? 'step' : undefined} onClick={() => { setNow(id); goStep(id); }}><span className="n">{i + 1}</span>{label}</button></li>
      ))}
    </ol>
  );
  return <Modal title={title} onClose={onClose} wide head={head} className="step-sheet"><div className="campaign-form">{children}</div></Modal>;
}

/** 작은 판(팝오버): 누른 버튼 바로 아래에 뜬다. 내용이 넓으면 화면 안에서 최대한 넓게(넘치면 왼쪽으로 당김), 휴대폰은 아래에서 올라오는 판.
 *  바깥을 누르거나 Esc로 닫는다. 부모는 position: relative(.pop-anchor) */
export function Popover({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose); close.current = onClose;
  const [shift, setShift] = useState(0);
  useEffect(() => {
    if (!open) return;
    const el = box.current;
    if (el && window.innerWidth > 600) { const r = el.getBoundingClientRect(); const over = r.right - (window.innerWidth - 16); setShift(over > 0 ? Math.min(over, r.left - 16) : 0); }
    const down = (e: MouseEvent) => { if (el && !el.contains(e.target as Node) && !(e.target as HTMLElement).closest('.pop-anchor > .pop-trigger')) close.current(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    const t = window.setTimeout(() => document.addEventListener('mousedown', down), 0);
    window.addEventListener('keydown', key);
    return () => { window.clearTimeout(t); document.removeEventListener('mousedown', down); window.removeEventListener('keydown', key); };
  }, [open]);
  if (!open) return null;
  return (
    <>
      <div className="pop-backdrop" onMouseDown={onClose} />
      <div ref={box} className="popover card" role="dialog" aria-label={label} style={shift ? { transform: `translateX(${-shift}px)` } : undefined}>
        <div className="pop-head"><b className="small">{label}</b><button type="button" className="btn ghost small" aria-label={`${label} 닫기`} onClick={onClose}>✕</button></div>
        <div className="pop-body">{children}</div>
      </div>
    </>
  );
}
