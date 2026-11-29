import { useEffect, useId, useRef, type ReactNode } from 'react';

// 팝업(가운데 창, 휴대폰은 아래에서 올라오는 판). Esc·바깥 누르기·✕로 닫고, 열려 있는 동안 뒤 화면은 스크롤되지 않는다.
export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // 처음 칸(없으면 창)에 초점
    (box.current?.querySelector<HTMLElement>('textarea, input, select, [role="tab"][aria-selected="true"], button:not(.modal-x)') ?? box.current)?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close.current(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      // 초점이 창 밖으로 나가지 않게
      const f = [...box.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(el => !el.hasAttribute('disabled'));
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    window.addEventListener('keydown', key, true);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', key, true); prev?.focus?.(); };
  }, []);
  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} className={`modal card${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}>
        <div className="modal-head">
          <h2 id={id} className="step-title" style={{ margin: 0 }}>{title}</h2>
          <button type="button" className="btn ghost small modal-x" aria-label={`${title} 닫기`} onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
