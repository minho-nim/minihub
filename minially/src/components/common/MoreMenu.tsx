import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useScheduleDialog } from '../../hooks/useScheduleDialog';
import { createPortal } from 'react-dom';
import { MoreHorizontal, type LucideIcon } from 'lucide-react';

/** icon·hint를 주면 아이콘 동그라미 + 굵은 이름 + 한 줄 설명 모양으로, accent면 강조색 동그라미로 그린다 */
export interface MoreItem { label: string; onClick: () => void; danger?: boolean; icon?: LucideIcon; hint?: string; accent?: boolean; sheetOnly?: boolean }
/** sheetOnly: 휴대폰 아래 시트에서만 보이는 항목(데스크톱 작은 메뉴에서는 뺀다) */

/** ⋯ 버튼을 누르면 펼쳐지는 작은 메뉴(시안 2·3: 자주 안 쓰는 버튼을 한곳에). 바깥을 누르거나 Esc·스크롤이면 닫힌다.
 *  목록 상자(overflow-hidden)·밀어 넘기는 칸(transform)에 잘리지 않게 메뉴는 body에 화면 기준(fixed)으로 띄우고, 아래 공간이 모자라면 위로 연다 */
/** sheet(제목)를 주면 휴대폰 폭(839px 이하)에서는 작은 메뉴 대신 아래 시트로 연다(시안 A: 제목 + 큰 버튼 + 맨 아래 따로 떨어진 삭제) */
export function MoreMenu({ label, title, items, className = '', compact = false, sheet }: { label: string; title?: string; items: MoreItem[]; className?: string; compact?: boolean; sheet?: string }) {
  const [open, setOpen] = useState(false);
  const [asSheet, setAsSheet] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const anchor = useRef<{top:number;left:number}|null>(null);
  useScheduleDialog(open && asSheet, false, overlay, () => setOpen(false), () => setOpen(false));
  useLayoutEffect(() => {
    if (!open) { setPos(null); anchor.current=null; return; }
    if (asSheet) return;
    const toggle = root.current?.querySelector<HTMLElement>('[data-more-toggle]');
    if (!toggle) return;
    const r = toggle.getBoundingClientRect();
    anchor.current={top:r.top,left:r.left};
    const h = menu.current?.offsetHeight ?? items.length * 40 + 8;
    // 휴대폰 아래 탭 막대만큼은 비워 둔다
    const nav = document.querySelector<HTMLElement>('.mobile-bottom-nav');
    const bottomLimit = window.innerHeight - (nav && nav.offsetParent ? nav.getBoundingClientRect().height + 8 : 8);
    const top = r.bottom + 4 + h > bottomLimit && r.top - 4 - h > 8 ? r.top - 4 - h : r.bottom + 4;
    setPos({ top, right: Math.max(8, window.innerWidth - r.right) });
  }, [open, asSheet, items.length]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { const t = e.target as Node; if (!root.current?.contains(t) && !menu.current?.contains(t)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); root.current?.querySelector<HTMLButtonElement>('[data-more-toggle]')?.focus(); } };
    // 시트는 화면 전체를 덮으므로 스크롤·크기 바뀜(휴대폰 주소창)으로 닫지 않는다
    const close = (e: Event) => {
      if (asSheet || e.target instanceof Node && menu.current?.contains(e.target)) return;
      // 메뉴를 열기 전 스크롤의 늦은 이벤트로 방금 연 메뉴를 닫지 않는다.
      const current=root.current?.querySelector('[data-more-toggle]')?.getBoundingClientRect(), opened=anchor.current;
      if (e.type==='scroll' && current && opened && Math.abs(current.top-opened.top)<1 && Math.abs(current.left-opened.left)<1) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc);
    window.addEventListener('scroll', close, true); window.addEventListener('resize', close);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [open, asSheet]);
  useEffect(() => { if (open && asSheet) menu.current?.querySelector<HTMLButtonElement>('button')?.focus(); }, [open, asSheet]);
  if (!items.length) return null;
  const pick = (item: MoreItem) => { setOpen(false); item.onClick(); };
  const toggle = () => { if (!open) setAsSheet(!!sheet && typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 839px)').matches); setOpen(v => !v); };
  const small = items.filter(i => !i.sheetOnly);
  const main = items.filter(i => !i.danger), danger = items.filter(i => i.danger);
  const sheetButton = (item: MoreItem) => { const Icon = item.icon; return <button key={item.label} type="button" aria-label={item.label} onClick={() => pick(item)} className={'w-full min-h-14 px-3 py-2 rounded-2xl flex items-center gap-3 text-left active:bg-app-soft hover:bg-app-soft focus-visible:bg-app-soft ' + (item.danger ? 'text-red-600' : 'text-app-ink')}>
    {Icon && <span aria-hidden="true" className={'w-10 h-10 shrink-0 rounded-full flex items-center justify-center ' + (item.danger ? 'bg-red-50 text-red-500' : item.accent ? 'bg-app-accent-ink text-white shadow-sm' : 'bg-app-soft text-app-accent-ink')}><Icon className="w-5 h-5" /></span>}
    <span className="flex flex-col min-w-0"><span className="text-base font-semibold">{item.label}</span>{item.hint && <span aria-hidden="true" className="text-xs text-app-muted">{item.hint}</span>}</span>
  </button>; };
  return <div ref={root} className={'relative shrink-0 ' + className}>
    <button type="button" data-more-toggle aria-label={label} title={title || label} aria-haspopup="true" aria-expanded={open} onClick={toggle} className={(compact ? 'h-8 w-8' : 'min-h-9 min-w-9') + ' flex items-center justify-center rounded-lg text-app-muted hover:text-app-ink hover:bg-app-soft'}><MoreHorizontal className="w-4 h-4" aria-hidden="true" /></button>
    {open && asSheet && createPortal(<div ref={overlay} className="fixed inset-0 z-50 flex items-end bg-black/30" onPointerDown={e => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div ref={menu} role="dialog" aria-modal="true" aria-label={label + ' 메뉴'} className="w-full max-h-[calc(var(--modal-height,100dvh)-16px)] overflow-y-auto overscroll-contain rounded-t-3xl bg-white px-3 pt-2 shadow-2xl" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))' }}>
        <div aria-hidden="true" className="mx-auto mb-2 h-1 w-10 rounded-full bg-app-line" />
        <p className="px-3 pb-2 text-sm font-semibold text-app-muted break-words line-clamp-2">{sheet}</p>
        <div className="space-y-1">{main.map(sheetButton)}</div>
        {danger.length > 0 && <div className="mt-2 border-t border-app-line pt-2 space-y-1">{danger.map(sheetButton)}</div>}
        <button type="button" onClick={() => setOpen(false)} className="mt-2 w-full min-h-12 rounded-2xl bg-app-soft text-sm font-semibold text-app-ink">닫기</button>
      </div>
    </div>, document.body)}
    {open && !asSheet && createPortal(<div ref={menu} aria-label={label + ' 메뉴'} style={pos ? { top: pos.top, right: pos.right } : { visibility: 'hidden', top: 0, right: 0 }} className="fixed z-50 min-w-48 rounded-2xl border border-app-line bg-white p-1.5 shadow-xl">
      {small.map(item => { const Icon = item.icon; return <button key={item.label} type="button" aria-label={item.label} onClick={() => pick(item)} className={'w-full min-h-10 px-2.5 py-1.5 rounded-lg flex items-center gap-2.5 text-left whitespace-nowrap hover:bg-app-soft focus-visible:bg-app-soft ' + (item.danger ? 'text-red-600' : 'text-app-ink')}>
        {Icon && <span aria-hidden="true" className={'w-8 h-8 shrink-0 rounded-full flex items-center justify-center ' + (item.danger ? 'bg-red-50 text-red-500' : item.accent ? 'bg-app-accent-ink text-white shadow-sm' : 'bg-app-soft text-app-accent-ink')}><Icon className="w-4 h-4" /></span>}
        <span className="flex flex-col min-w-0"><span className={'text-sm ' + (Icon ? 'font-semibold' : '')}>{item.label}</span>{item.hint && <span aria-hidden="true" className="text-xs text-app-muted">{item.hint}</span>}</span>
      </button>; })}
    </div>, document.body)}
  </div>;
}
