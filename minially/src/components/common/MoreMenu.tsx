import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal, type LucideIcon } from 'lucide-react';

/** icon·hint를 주면 아이콘 동그라미 + 굵은 이름 + 한 줄 설명 모양으로, accent면 강조색 동그라미로 그린다 */
export interface MoreItem { label: string; onClick: () => void; danger?: boolean; icon?: LucideIcon; hint?: string; accent?: boolean }

/** ⋯ 버튼을 누르면 펼쳐지는 작은 메뉴(시안 2·3: 자주 안 쓰는 버튼을 한곳에). 바깥을 누르거나 Esc·스크롤이면 닫힌다.
 *  목록 상자(overflow-hidden)·밀어 넘기는 칸(transform)에 잘리지 않게 메뉴는 body에 화면 기준(fixed)으로 띄우고, 아래 공간이 모자라면 위로 연다 */
export function MoreMenu({ label, title, items, className = '', compact = false }: { label: string; title?: string; items: MoreItem[]; className?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const toggle = root.current?.querySelector<HTMLElement>('[data-more-toggle]');
    if (!toggle) return;
    const r = toggle.getBoundingClientRect();
    const h = menu.current?.offsetHeight ?? items.length * 40 + 8;
    // 휴대폰 아래 탭 막대만큼은 비워 둔다
    const nav = document.querySelector<HTMLElement>('.mobile-bottom-nav');
    const bottomLimit = window.innerHeight - (nav && nav.offsetParent ? nav.getBoundingClientRect().height + 8 : 8);
    const top = r.bottom + 4 + h > bottomLimit && r.top - 4 - h > 8 ? r.top - 4 - h : r.bottom + 4;
    setPos({ top, right: Math.max(8, window.innerWidth - r.right) });
  }, [open, items.length]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { const t = e.target as Node; if (!root.current?.contains(t) && !menu.current?.contains(t)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); root.current?.querySelector<HTMLButtonElement>('[data-more-toggle]')?.focus(); } };
    const close = (e: Event) => { if (!menu.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc);
    window.addEventListener('scroll', close, true); window.addEventListener('resize', close);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [open]);
  if (!items.length) return null;
  return <div ref={root} className={'relative shrink-0 ' + className}>
    <button type="button" data-more-toggle aria-label={label} title={title || label} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(v => !v)} className={(compact ? 'h-8 w-8' : 'min-h-9 min-w-9') + ' flex items-center justify-center rounded-lg text-app-muted hover:text-app-ink hover:bg-app-soft'}><MoreHorizontal className="w-4 h-4" aria-hidden="true" /></button>
    {open && createPortal(<div ref={menu} aria-label={label + ' 메뉴'} style={pos ? { top: pos.top, right: pos.right } : { visibility: 'hidden', top: 0, right: 0 }} className="fixed z-50 min-w-48 rounded-2xl border border-app-line bg-white p-1.5 shadow-xl">
      {items.map(item => { const Icon = item.icon; return <button key={item.label} type="button" aria-label={item.label} onClick={() => { setOpen(false); item.onClick(); }} className={'w-full min-h-10 px-2.5 py-1.5 rounded-lg flex items-center gap-2.5 text-left whitespace-nowrap hover:bg-app-soft focus-visible:bg-app-soft ' + (item.danger ? 'text-red-600' : 'text-app-ink')}>
        {Icon && <span aria-hidden="true" className={'w-8 h-8 shrink-0 rounded-full flex items-center justify-center ' + (item.danger ? 'bg-red-50 text-red-500' : item.accent ? 'bg-app-accent-ink text-white shadow-sm' : 'bg-app-soft text-app-accent-ink')}><Icon className="w-4 h-4" /></span>}
        <span className="flex flex-col min-w-0"><span className={'text-sm ' + (Icon ? 'font-semibold' : '')}>{item.label}</span>{item.hint && <span aria-hidden="true" className="text-xs text-app-muted">{item.hint}</span>}</span>
      </button>; })}
    </div>, document.body)}
  </div>;
}
