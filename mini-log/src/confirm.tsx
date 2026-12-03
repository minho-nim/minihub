import { useEffect, useRef, useState } from 'react';

// 출시 준비 Q4: 브라우저 기본 확인 창(confirm) 대신 앱 확인 창. 앱 모양과 같고, 카톡 안 브라우저처럼 기본 창이 막히는 곳에서도 된다.
// 쓰기: if (!(await askConfirm('지울까요?'))) return;
type Ask = { text: string; ok: string; danger: boolean; done: (v: boolean) => void };
let push: ((a: Ask) => void) | null = null;

export function askConfirm(text: string, opts: { ok?: string; danger?: boolean } = {}): Promise<boolean> {
  return new Promise(resolve => {
    const a = { text, ok: opts.ok ?? (/지울|끌까|풀까|사라|지워/.test(text) ? '네, 할게요' : '확인'), danger: opts.danger ?? /지울|지워|사라/.test(text), done: resolve };
    // 화면 시험 전용: 'no'면 예전 기본 창처럼 자동 '취소', 'yes-once'면 이번 한 번만 '확인'(물은 말은 last에 남김)
    try {
      const auto = localStorage.getItem('minilog.confirm.auto');
      if (auto === 'no' || auto === 'yes-once') {
        localStorage.setItem('minilog.confirm.last', text);
        if (auto === 'yes-once') localStorage.setItem('minilog.confirm.auto', 'no');
        resolve(auto === 'yes-once'); return;
      }
    } catch { /* 그대로 묻는다 */ }
    if (push) push(a); else resolve(window.confirm(text)); // 확인 창 자리가 아직 없으면(첫 화면 전) 기본 창
  });
}

export function ConfirmHost() {
  const [q, setQ] = useState<Ask[]>([]);
  const okBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => { push = a => setQ(l => [...l, a]); return () => { push = null; }; }, []);
  const cur = q[0];
  useEffect(() => {
    if (!cur) return;
    okBtn.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); answer(false); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  function answer(v: boolean) { if (!cur) return; cur.done(v); setQ(l => l.slice(1)); }
  if (!cur) return null;
  return (
    <div className="confirm-layer" onClick={e => { if (e.target === e.currentTarget) answer(false); }}>
      <div className="confirm-box" role="alertdialog" aria-modal="true" aria-label="확인" aria-describedby="confirm-text">
        <p id="confirm-text" style={{ margin: 0 }}>{cur.text}</p>
        <div className="confirm-acts">
          <button type="button" className="btn" onClick={() => answer(false)}>취소</button>
          <button ref={okBtn} type="button" className={`btn ${cur.danger ? 'danger' : 'primary'}`} onClick={() => answer(true)}>{cur.ok}</button>
        </div>
      </div>
    </div>
  );
}
