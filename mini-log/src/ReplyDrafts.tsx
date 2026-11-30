import { useState } from 'react';
import { api } from '../../shared/client/api';

// 댓글 답글 초안(소유자 결정 2026-11-30, 시안 4A): 블로그 댓글을 붙여 넣으면 원고 내용으로 답글 초안을 만든다.
// 앱이 대신 달지 않는다. 골라 복사해서 블로그에 직접 단다. 원고에 없는 내용은 '확인 필요'로 보여 준다.
const TONES = [['friendly', '친근하게'], ['short', '짧게'], ['polite', '정중하게']] as const;
type Tone = typeof TONES[number][0];
interface Reply { comment: string; reply: string; check: boolean; basis: string }

export function ReplyDrafts({ draftId, canAi, hasBody, beforeAsk }: { draftId: string; canAi: boolean; hasBody: boolean; /** 서버가 저장된 본문을 읽으므로, 고치던 내용을 먼저 저장한다 */ beforeAsk?: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [tone, setTone] = useState<Tone>('friendly');
  const [busy, setBusy] = useState(false);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [copied, setCopied] = useState(-1);
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  async function make() {
    setBusy(true); setMsg(null); setCopied(-1);
    try { await beforeAsk?.(); const r = await api<{ replies: Reply[] }>(`/api/drafts/${draftId}/replies`, { body: { comments: text, tone } }); setReplies(r.replies); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '답글 초안을 만들지 못했어요.' }); }
    finally { setBusy(false); }
  }
  async function copy(i: number, reply: string) {
    try { await navigator.clipboard.writeText(reply); setCopied(i); setMsg({ kind: 'info', text: '답글을 복사했어요. 블로그 댓글 칸에 붙여 넣어 주세요.' }); }
    catch { setMsg({ kind: 'error', text: '복사하지 못했어요. 글을 직접 선택해 복사해 주세요.' }); }
  }
  const count = text.split(/\n+/).filter(s => s.trim()).length;
  return (
    <>
      <div className="kit-buttons">
        <button type="button" className="btn small" aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? '답글 초안 닫기' : '댓글 답글 초안'}</button>
        <span className="muted small">댓글을 붙여 넣으면 이 원고 내용으로 답글 초안을 써요. 답글은 직접 달아요.</span>
      </div>
      {open && (
        <div className="reply-box" role="group" aria-label="댓글 답글 초안">
          <label htmlFor={`rp-${draftId}`} className="small"><b>댓글 붙여 넣기</b> <span className="muted">여러 개면 줄을 바꿔서, 5개까지</span></label>
          <textarea id={`rp-${draftId}`} className="textarea" rows={3} maxLength={1600} value={text} onChange={e => setText(e.target.value)} placeholder="혹시 웨이팅 얼마나 했어요? 평일 저녁에 가도 될까요" />
          <div className="kit-buttons">
            <div className="seg" role="radiogroup" aria-label="답글 말투">
              {TONES.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={tone === k} className={tone === k ? 'on' : ''} onClick={() => setTone(k)}>{l}</button>)}
            </div>
            <button type="button" className="btn small primary" onClick={() => { void make(); }} disabled={busy || !canAi || !hasBody || !count}>{busy ? '쓰는 중…' : '답글 초안'}</button>
            {!hasBody && <span className="muted small">원고 본문이 있어야 해요.</span>}
            {count > 5 && <span className="muted small">앞의 5개만 써요.</span>}
          </div>
          {replies.length > 0 && (
            <ol className="reply-list" aria-label="답글 초안">
              {replies.map((r, i) => (
                <li key={i} className="reply-item">
                  <p className="reply-c muted small">{r.comment}</p>
                  <p className="reply-r">{r.reply}</p>
                  <div className="kit-buttons">
                    {r.check ? <span className="reply-warn small">원고에 없는 내용이라 확인이 필요해요</span> : r.basis ? <span className="muted small">원고의 '{r.basis}'을 보고 썼어요</span> : null}
                    <button type="button" className="btn small" style={{ marginLeft: 'auto' }} onClick={() => { void copy(i, r.reply); }} aria-label={`답글 ${i + 1} 복사`}>{copied === i ? '복사됨' : '복사'}</button>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {msg && <p className={msg.kind === 'error' ? 'error' : 'muted small'} role={msg.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{msg.text}</p>}
        </div>
      )}
    </>
  );
}
