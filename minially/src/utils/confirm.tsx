import { useEffect, useRef, useState } from 'react';

// 출시 준비 Q4: 브라우저 기본 확인 창 대신 앱 확인 창(카톡 안 브라우저처럼 기본 창이 막히는 곳에서도 된다).
type Ask = { text: string; danger: boolean; done: (v: boolean) => void };
let push: ((a: Ask) => void) | null = null;

export function askConfirm(text: string): Promise<boolean> {
  return new Promise(resolve => {
    const a = { text, danger: /삭제|지우|끌까|그만/.test(text), done: resolve };
    if (push) push(a); else resolve(window.confirm(text));
  });
}

export function ConfirmHost() {
  const [q, setQ] = useState<Ask[]>([]);
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => { push = a => setQ(l => [...l, a]); return () => { push = null; }; }, []);
  const cur = q[0];
  const answer = (v: boolean) => { if (!cur) return; cur.done(v); setQ(l => l.slice(1)); };
  useEffect(() => {
    if (!cur) return;
    ok.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); answer(false); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  if (!cur) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[rgba(52,40,35,0.30)]" onClick={e => { if (e.target === e.currentTarget) answer(false); }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="mn-confirm-text" className="w-full max-w-sm rounded-2xl border border-app-line bg-white p-4 shadow-xl grid gap-3">
        <p id="mn-confirm-text" className="text-sm text-app-ink break-words m-0">{cur.text}</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="min-h-9 rounded-lg border border-app-line px-3 text-sm" onClick={() => answer(false)}>취소</button>
          <button ref={ok} type="button" className={'min-h-9 rounded-lg px-3 text-sm font-semibold text-white ' + (cur.danger ? 'bg-red-600' : 'bg-app-accent-ink')} onClick={() => answer(true)}>{cur.danger ? '네, 할게요' : '확인'}</button>
        </div>
      </div>
    </div>
  );
}
