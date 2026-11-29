import { useState, type ClipboardEvent } from 'react';
import { api } from '../../shared/client/api';
import { shrinkPhoto } from './shrinkPhoto';
import { Modal } from './Modal';

// 가게 정보: 네이버 지도 같은 앱 화면 캡처를 올리거나(붙여넣기 가능) 가게 글을 대충 붙여 넣으면 AI가 칸으로 정리한다.
// 캡처·글은 저장하지 않고, 정리된 글은 사람이 고친 뒤 '경험 칸에 넣기'를 눌러야 들어간다.
export function PlaceInfo({ draftId, canAi, onInsert }: { draftId: string; canAi: boolean; onInsert: (lines: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [shot, setShot] = useState<{ url: string; name: string } | null>(null);
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  async function pick(file: File | undefined) {
    if (!file) return;
    setMsg(null);
    try {
      const blob = await shrinkPhoto(file);
      const url = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(new Error('사진을 읽지 못했어요.')); r.readAsDataURL(blob); });
      setShot({ url, name: file.name || '붙여 넣은 캡처' });
    } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '사진을 읽지 못했어요.' }); }
  }
  function onPaste(e: ClipboardEvent) {
    const f = [...e.clipboardData.files].find(x => x.type.startsWith('image/'));
    if (f) { e.preventDefault(); void pick(f); }
  }
  async function read() {
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ lines: string }>(`/api/drafts/${draftId}/place`, { body: { text, ...(shot ? { image: shot.url } : {}) } });
      setResult(r.lines);
      setMsg({ kind: 'info', text: '정리했어요. 틀린 곳은 고친 뒤 넣어 주세요.' });
    } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '가게 정보를 읽지 못했어요.' }); }
    finally { setBusy(false); }
  }
  const opener = <button type="button" className="btn small place-open" onClick={() => setOpen(true)}>가게 정보 불러오기(지도 캡처·글)</button>;
  // 소유자 결정(2026-11-29, 1-A): 가운데 팝업. 넣고 나면 닫히고, 안내는 버튼 옆에 남는다
  if (!open) return <div className="ai-row">{opener}{msg?.kind === 'info' && <span className="muted small" role="status">{msg.text}</span>}</div>;
  return (<>
    {opener}
    <Modal title="가게 정보 불러오기" onClose={() => setOpen(false)}>
    <div className="place-box" role="group" aria-label="가게 정보 불러오기">
      <p className="muted small" style={{ margin: 0 }}>네이버 지도 가게 화면을 캡처해 올리거나, 가게 이름·주소·영업시간 글을 대충 붙여 넣어요. 캡처와 글은 저장하지 않아요.</p>
      <div className="place-in">
        <label className="btn small">캡처 올리기<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
        {shot && <span className="place-shot"><img src={shot.url} alt="올린 지도 캡처 미리보기" /><button type="button" className="link-btn small" onClick={() => setShot(null)}>빼기</button></span>}
      </div>
      <textarea className="textarea" rows={5} aria-label="가게 글 붙여넣기" placeholder="여기에 글이나 캡처를 붙여 넣기(Ctrl+V)" value={text} maxLength={4000} onChange={e => setText(e.target.value)} onPaste={onPaste} />
      <div className="ai-row">
        <button type="button" className="btn primary small" disabled={busy || !canAi || (!text.trim() && !shot)} onClick={() => { void read(); }}>{busy ? '읽는 중…' : '가게 정보 정리하기'}</button>
        {!canAi && <span className="muted small">Gemini 키를 연결하면 쓸 수 있어요.</span>}
      </div>
      {result && (
        <>
          <textarea className="textarea" rows={Math.min(8, result.split('\n').length + 1)} aria-label="정리된 가게 정보" value={result} onChange={e => setResult(e.target.value)} />
          <div className="ai-row modal-actions"><button type="button" className="btn ghost small" onClick={() => setOpen(false)}>닫기</button><button type="button" className="btn primary" onClick={() => { onInsert(result); setResult(''); setText(''); setShot(null); setMsg({ kind: 'info', text: '경험 칸 맨 위에 넣었어요.' }); setOpen(false); }}>경험 칸에 넣기</button></div>
        </>
      )}
      {msg && <p className={msg.kind === 'error' ? 'error small' : 'muted small'} role={msg.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{msg.text}</p>}
    </div>
    </Modal>
  </>);
}
