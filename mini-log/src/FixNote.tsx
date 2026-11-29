import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';

// ③ 게시 직후 수정 막기: 게시하고 24시간 안에는 제목·본문을 잠가 두고, 고칠 것만 메모로 모은다.
// 24시간이 지나면 잠금이 풀리고 메모를 보여 준다(아침 브리핑에도 '한 번에 고치기'로 뜸). '지금 고치기'로 바로 풀 수도 있다.
export const FRESH_MS = 24 * 3600000;
export function FixNote({ draftId, publishedAt, locked, onUnlock }: { draftId: string; publishedAt: number; locked: boolean; onUnlock: () => void }) {
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState('');
  const [state, setState] = useState<'load' | 'idle' | 'saving' | 'error'>('load');
  useEffect(() => {
    let alive = true;
    api<{ note: string }>(`/api/drafts/${draftId}/fix-note`).then(r => { if (alive) { setNote(r.note); setSaved(r.note); setState('idle'); } }).catch(() => { if (alive) setState('idle'); });
    return () => { alive = false; };
  }, [draftId]);
  async function save(next = note) {
    setState('saving');
    try { const r = await api<{ note: string }>(`/api/drafts/${draftId}/fix-note`, { method: 'PUT', body: { note: next } }); setNote(r.note); setSaved(r.note); setState('idle'); }
    catch { setState('error'); }
  }
  const hours = Math.max(0, Math.floor((Date.now() - publishedAt) / 3600000));
  const at = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(publishedAt + FRESH_MS);
  if (!locked && !saved) return null;
  return (
    <div className={`fix-note${locked ? ' locked' : ''}`} role="group" aria-label="고칠 것 메모">
      {locked
        ? <p className="small" style={{ margin: 0 }}><b>게시한 지 {hours}시간 됐어요.</b> 발행 직후 여러 번 고치면 어뷰징으로 볼 수 있어서 제목·본문을 잠가 뒀어요. 고칠 것만 적어 두면 {at}부터 한 번에 고치도록 알려 드려요.</p>
        : <p className="small" style={{ margin: 0 }}><b>적어 둔 고칠 것이 있어요.</b> 지금 한 번에 고치고 메모를 지워 주세요.</p>}
      <label className="sr-only" htmlFor={`fix-${draftId}`}>고칠 것 메모</label>
      <textarea id={`fix-${draftId}`} className="textarea" rows={2} maxLength={1000} placeholder="예) 영업시간 9시 → 8시 반" value={note} onChange={e => setNote(e.target.value)} disabled={state === 'load'} />
      <div className="ai-row">
        {locked && <button type="button" className="btn small primary" onClick={() => { void save(); }} disabled={state === 'saving' || note === saved}>{state === 'saving' ? '저장 중…' : '메모로 두기'}</button>}
        {!locked && <button type="button" className="btn small" onClick={() => { void save(''); }} disabled={state === 'saving'}>다 고쳤어요(메모 지우기)</button>}
        {locked && <button type="button" className="btn small ghost" onClick={onUnlock}>지금 고치기</button>}
        {note === saved && saved && state === 'idle' && <span className="muted small" role="status">메모 저장됨</span>}
        {state === 'error' && <span className="error small" role="alert">메모를 저장하지 못했어요. 다시 눌러 주세요.</span>}
      </div>
    </div>
  );
}
