// 다른 곳에도 올리기: 원고 하나로 스레드·X 짧은 글을 만들고, 복사하거나 글이 채워진 작성 화면을 연다.
// 앱이 대신 게시하지 않는다(게시 버튼은 사람이 그 앱에서 누른다). X 공식 API는 유료라 쓰지 않는다.
import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';
import { composeUrl, THREADS_LIMIT, threadsText, X_LIMIT, xLength, xText } from './publishKit';
import { Modal } from './Modal';
import { ThreadMock } from './PostMock';

export function SocialPosts({ name = '나', draftId, title, body, hashtags, url, instagram, beforeAi, onMessage, onShared }: {
  name?: string; draftId: string; title: string; body: string; hashtags: string[]; url: string;
  /** 인스타 칸의 지금 글('인스타에 올렸어요'를 누를 때 함께 저장) */
  instagram: string;
  /** AI 요청 전에 원고를 먼저 저장 */
  beforeAi: () => Promise<void>;
  onMessage: (m: { kind: 'info' | 'error'; text: string }) => void;
  /** '올렸어요'를 바꾼 뒤(숫자 칸 새로 그리기) */
  onShared?: () => void;
}) {
  const link = /^https:\/\//.test(url.trim()) ? url.trim() : '';
  const [threads, setThreads] = useState<string | null>(null);
  const [x, setX] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const open = threads !== null;
  // 올린 곳 기록: 사람이 직접 올린 뒤 체크(미니허브 '다른 곳 공유' 숫자에 들어감)
  const [shared, setShared] = useState<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    api<{ channels: Record<string, number> }>(`/api/drafts/${draftId}/shares`).then(r => { if (alive) setShared(r.channels); }).catch(() => { /* 기록 칸만 비어 보임 */ });
    return () => { alive = false; };
  }, [draftId]);
  async function mark(channel: 'instagram' | 'threads' | 'x', on: boolean) {
    const before = shared;
    setShared(cur => { const next = { ...cur }; if (on) next[channel] = Date.now(); else delete next[channel]; return next; }); // 누르면 바로 바뀌고, 못 저장하면 되돌린다
    // 올린 글도 함께 저장해 '내 글'에서 다시 본다(열어 둔 칸이 있으면 그 글, 없으면 기본 글)
    const text = channel === 'threads' ? (threads ?? threadsText(title, body, hashtags, link)) : channel === 'x' ? (x ?? xText(title, body, hashtags, link)) : instagram;
    try { const r = await api<{ channels: Record<string, number> }>(`/api/drafts/${draftId}/shares`, { method: 'PUT', body: { channel, shared: on, ...(on ? { text } : {}) } }); setShared(r.channels); onShared?.(); }
    catch (e) { setShared(before); onMessage({ kind: 'error', text: e instanceof Error ? e.message : '기록하지 못했어요.' }); }
  }

  async function ai() {
    await beforeAi();
    setBusy(true);
    try {
      const r = await api<{ threads: string; x: string }>(`/api/drafts/${draftId}/social`, { body: {} });
      setThreads(threadsText(title, body, hashtags, link, r.threads || undefined));
      setX(xText(title, body, hashtags, link, r.x || undefined));
      onMessage({ kind: 'info', text: 'AI가 스레드·X 글을 짧게 다듬었어요. 고친 뒤 복사하거나 앱에서 열어 올리세요.' });
    } catch (e) { onMessage({ kind: 'error', text: e instanceof Error ? e.message : '짧은 글을 만들지 못했어요.' }); }
    finally { setBusy(false); }
  }
  async function copy(text: string, where: string) {
    try { await navigator.clipboard.writeText(text); onMessage({ kind: 'info', text: `${where} 글을 복사했어요.` }); }
    catch { onMessage({ kind: 'error', text: '복사하지 못했어요. 글을 직접 선택해 복사해 주세요.' }); }
  }

  const row = (where: 'threads' | 'x', label: string, value: string, set: (v: string) => void, over: boolean, count: string) => (
    <div className="post-edit" key={where}>
      <ThreadMock where={where} name={name} text={value} />
      <div className="post-edit-side">
      <label htmlFor={`social-${where}`}>{label}</label>
      <textarea id={`social-${where}`} className="textarea" rows={where === 'x' ? 3 : 6} value={value} onChange={e => set(e.target.value)} />
      <div className="kit-buttons">
        <button className="btn small" onClick={() => { void copy(value, label); }} disabled={!value.trim()}>{label} 글 복사</button>
        <a className={`btn small${over || !value.trim() ? ' disabled' : ''}`} aria-disabled={over || !value.trim()} href={over || !value.trim() ? undefined : composeUrl(where, value)} target="_blank" rel="noopener noreferrer">{label}에서 열기 ↗</a>
        <span className={`small ${over ? 'error' : 'muted'}`}>{count}</span>
      </div>
      </div>
    </div>
  );

  return <>
    <div className="kit-buttons">
      <button className="btn small" aria-expanded={open} onClick={() => { setThreads(threadsText(title, body, hashtags, link)); setX(xText(title, body, hashtags, link)); }}>스레드·X 글 만들기</button>
      <span className="muted small">앱이 대신 올리지 않아요. '…에서 열기'는 글이 채워진 작성 화면을 열고, 올리기는 직접 눌러요.{link ? '' : ' 게시한 글 주소를 넣으면 끝에 붙여요.'}</span>
    </div>
    <fieldset className="share-marks">
      <legend className="small muted">직접 올린 곳 체크(미니허브에 기록)</legend>
      {([['instagram', '인스타'], ['threads', '스레드'], ['x', 'X']] as const).map(([ch, label]) => (
        <label key={ch} className="check"><input type="checkbox" checked={Boolean(shared[ch])} onChange={e => { void mark(ch, e.target.checked); }} />{label}에 올렸어요</label>
      ))}
    </fieldset>
    {/* 소유자 결정(2026-11-29, 5-B): 실제 게시물 모양을 보며 고치는 팝업 */}
    {open && (
      <Modal title="스레드·X 글" wide onClose={() => { setThreads(null); setX(null); }}>
        <div className="kit-buttons"><button className="btn small" onClick={() => { void ai(); }} disabled={busy || body.trim().length < 20}>{busy ? '쓰는 중…' : 'AI로 짧게 다듬기'}</button></div>
        {threads !== null && row('threads', '스레드', threads, setThreads, threads.length > THREADS_LIMIT, `${threads.length.toLocaleString('ko-KR')} / ${THREADS_LIMIT}자`)}
        {x !== null && row('x', 'X', x, setX, xLength(x) > X_LIMIT, `${xLength(x)} / ${X_LIMIT}(한글은 2로 셈)`)}
      </Modal>
    )}
  </>;
}
