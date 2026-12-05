import { lazy, Suspense, useEffect, useState } from 'react';
import { firstTimeHelp } from './StuckHelp';
import { api } from '../../shared/client/api';
import { Modal } from './Modal';
import { InstaMock, ThreadMock } from './PostMock';
import { Skeleton } from './Skeleton';
import { composeUrl, instaCheck, instagramText, reelsDefault, reelsText, THREADS_LIMIT, threadsText, X_LIMIT, xLength, xText, type ReelsPack } from './publishKit';

const CardNews = lazy(() => import('./CardNews').then(m => ({ default: m.CardNews })));

// 원고 하나로 한 번에 만들기(소유자 결정 2026-11-30: 미르 참고, 단 "어디에 올릴지 내가 고르고 → 버튼 → 한 번에 → 내가 검토 → 올리기").
// ① 올릴 곳 고르기 → '한 번에 만들기' ② 곳마다 고치고 '검토 완료' ③ 검토한 곳만 복사·앱 열기·'올렸어요' 기록. 앱이 대신 올리지 않는다.
export type Channel = 'instagram' | 'cards' | 'script' | 'threads' | 'x';
const CHANNELS: { key: Channel; label: string; hint: string }[] = [
  { key: 'instagram', label: '인스타 게시물', hint: '캡션 + 해시태그' },
  { key: 'cards', label: '카드뉴스', hint: '4:5 카드 7장(블로그형·여행형)' },
  { key: 'script', label: '릴스·클립 대본', hint: '검색형 제목 + 첫 장 후킹 + 20초 대본' },
  { key: 'threads', label: '스레드', hint: '500자 안쪽 짧은 글' },
  { key: 'x', label: 'X', hint: '280(한글 2로 셈) 안쪽' },
];
const PICK_KEY = 'minilog.onego.channels';
const readPicks = (): Channel[] => {
  try { const v = JSON.parse(localStorage.getItem(PICK_KEY) ?? 'null'); if (Array.isArray(v)) return v.filter((c): c is Channel => CHANNELS.some(x => x.key === c)); } catch { /* 기본값 */ }
  return ['instagram', 'threads'];
};
type Step = 'pick' | 'review';

export function OneGo({ draftId, name, title, body, hashtags, url, photoIds, canAi, beforeAi, onClose, onMessage }: {
  draftId: string; name: string; title: string; body: string; hashtags: string[]; url: string; photoIds: string[]; canAi: boolean;
  beforeAi: () => Promise<void>; onClose: () => void; onMessage: (m: { kind: 'info' | 'error'; text: string }) => void;
}) {
  const link = /^https:\/\//.test(url.trim()) ? url.trim() : '';
  const [picks, setPicks] = useState<Channel[]>(readPicks);
  const [useAi, setUseAi] = useState(canAi);
  const [step, setStep] = useState<Step>('pick');
  const [busy, setBusy] = useState(false);
  const [texts, setTexts] = useState<Partial<Record<Channel, string>>>({});
  const [reviewed, setReviewed] = useState<Partial<Record<Channel, boolean>>>({});
  const [shared, setShared] = useState<Record<string, number>>({});
  const made = picks.filter(c => c === 'cards' || texts[c] !== undefined);
  useEffect(() => { firstTimeHelp('onego'); }, []);

  useEffect(() => {
    let alive = true;
    api<{ channels: Record<string, number> }>(`/api/drafts/${draftId}/shares`).then(r => { if (alive) setShared(r.channels); }).catch(() => { /* 기록 칸만 비어 보임 */ });
    return () => { alive = false; };
  }, [draftId]);

  const toggle = (c: Channel) => setPicks(cur => { const next = cur.includes(c) ? cur.filter(x => x !== c) : CHANNELS.map(x => x.key).filter(k => k === c || cur.includes(k)); try { localStorage.setItem(PICK_KEY, JSON.stringify(next)); } catch { /* 기억 못 해도 됨 */ } return next; });

  /** 고른 곳의 글을 한 번에 만든다(AI를 켜면 인스타·스레드/X를 같이 부르고, 실패한 곳은 기본 글로) */
  async function makeAll() {
    setBusy(true);
    const next: Partial<Record<Channel, string>> = {};
    if (picks.includes('instagram')) next.instagram = instagramText(title, body, hashtags);
    if (picks.includes('threads')) next.threads = threadsText(title, body, hashtags, link);
    if (picks.includes('x')) next.x = xText(title, body, hashtags, link);
    if (picks.includes('script')) next.script = reelsText(reelsDefault(title, body));
    const failed: string[] = [];
    if (useAi && canAi && body.trim().length >= 20) {
      await beforeAi();
      await Promise.all([
        picks.includes('instagram') && api<{ caption: string; hashtags: string[] }>(`/api/drafts/${draftId}/instagram`, { body: {} })
          .then(r => { next.instagram = instagramText(title, body, r.hashtags.length ? r.hashtags : hashtags, r.caption); }).catch(() => failed.push('인스타')),
        (picks.includes('threads') || picks.includes('x')) && api<{ threads: string; x: string }>(`/api/drafts/${draftId}/social`, { body: {} })
          .then(r => { if (picks.includes('threads')) next.threads = threadsText(title, body, hashtags, link, r.threads || undefined); if (picks.includes('x')) next.x = xText(title, body, hashtags, link, r.x || undefined); })
          .catch(() => failed.push('스레드·X')),
        picks.includes('script') && api<ReelsPack>(`/api/drafts/${draftId}/reels`, { body: {} })
          .then(r => { next.script = reelsText({ search_title: r.search_title || title, hook: r.hook, script: r.script }); }).catch(() => failed.push('대본')),
      ]);
    }
    setTexts(next); setReviewed({}); setStep('review'); setBusy(false);
    onMessage(failed.length ? { kind: 'error', text: `${failed.join('·')}는 AI가 답하지 못해 기본 글로 만들었어요. 검토할 때 고쳐 주세요.` } : { kind: 'info', text: `${picks.length}곳의 글을 만들었어요. 곳마다 확인하고 '검토 완료'를 눌러 주세요.` });
  }

  async function copy(text: string, where: string) {
    try { await navigator.clipboard.writeText(text); onMessage({ kind: 'info', text: `${where} 글을 복사했어요.` }); }
    catch { onMessage({ kind: 'error', text: '복사하지 못했어요. 글을 직접 선택해 복사해 주세요.' }); }
  }
  async function mark(channel: 'instagram' | 'threads' | 'x', on: boolean) {
    const before = shared;
    setShared(cur => { const n = { ...cur }; if (on) n[channel] = Date.now(); else delete n[channel]; return n; });
    try { const r = await api<{ channels: Record<string, number> }>(`/api/drafts/${draftId}/shares`, { method: 'PUT', body: { channel, shared: on, ...(on ? { text: texts[channel] ?? '' } : {}) } }); setShared(r.channels); }
    catch (e) { setShared(before); onMessage({ kind: 'error', text: e instanceof Error ? e.message : '기록하지 못했어요.' }); }
  }

  const doneReview = made.filter(c => reviewed[c]).length;
  const doneShare = made.filter(c => c !== 'cards' && c !== 'script' && shared[c]).length;
  const shareable = made.filter(c => c !== 'cards' && c !== 'script').length;

  const editor = (c: Channel) => {
    const label = CHANNELS.find(x => x.key === c)!.label;
    const ok = !!reviewed[c];
    const setText = (v: string) => { setTexts(t => ({ ...t, [c]: v })); if (ok) setReviewed(r => ({ ...r, [c]: false })); }; // 고치면 다시 검토
    const text = texts[c] ?? '';
    const over = c === 'threads' ? text.length > THREADS_LIMIT : c === 'x' ? xLength(text) > X_LIMIT : c === 'instagram' ? text.length > 2200 : false;
    const count = c === 'threads' ? `${text.length} / ${THREADS_LIMIT}자` : c === 'x' ? `${xLength(text)} / ${X_LIMIT}` : c === 'instagram' ? `${text.length.toLocaleString('ko-KR')} / 2,200자 · 해시태그 ${(text.match(/#[^\s#]+/g) ?? []).length}개` : '';
    return (
      <section key={c} className={`og-card${ok ? ' ok' : ''}`} aria-label={`${label} 검토`}>
        <header className="row-between">
          <b>{label}</b>
          <label className="check og-review"><input type="checkbox" checked={ok} disabled={over || (c !== 'cards' && !text.trim())} onChange={e => setReviewed(r => ({ ...r, [c]: e.target.checked }))} /> 검토 완료</label>
        </header>
        {c === 'cards' ? (
          <Suspense fallback={<Skeleton rows={2} />}><CardNews title={title} body={body} photoIds={photoIds} tags={hashtags} onMessage={onMessage} /></Suspense>
        ) : c === 'script' ? (
          <div className="post-edit-side">
            <label className="sr-only" htmlFor="og-script">릴스·클립 대본</label>
            <textarea id="og-script" className="textarea" rows={12} value={text} onChange={e => setText(e.target.value)} />
            <span className="small muted">블로그 제목은 원고 제목 칸에, 첫 장 문구는 썸네일·카드뉴스 첫 장에, 대본은 캡컷·네이버 클립 자막에 써요.</span>
            <div className="kit-buttons og-post"><button type="button" className="btn small primary" disabled={!ok} onClick={() => { void copy(text, label); }}>대본 복사</button></div>
          </div>
        ) : (
          <div className="post-edit">
            {c === 'instagram' ? <InstaMock name={name} text={text} photoId={photoIds[0] ?? null} /> : <ThreadMock where={c} name={name} text={text} />}
            <div className="post-edit-side">
              <label className="sr-only" htmlFor={`og-${c}`}>{label} 글</label>
              <textarea id={`og-${c}`} className="textarea" rows={c === 'x' ? 4 : 8} value={text} onChange={e => setText(e.target.value)} />
              <span className={`small ${over ? 'error' : 'muted'}`}>{count}{over ? ' · 너무 길어요(검토 완료를 누르려면 줄여 주세요)' : ''}</span>
              {c === 'instagram' && (() => { const k = instaCheck(text); const bad = k.items.filter(i => !i.ok); return bad.length ? <p className="small muted" style={{ margin: 0 }}>점검: {bad.map(i => i.label).join(' · ')}</p> : null; })()}
              {/* ③ 올리기: 검토 완료한 곳만 */}
              <div className="kit-buttons og-post" aria-label={`${label} 올리기`}>
                <button type="button" className="btn small primary" disabled={!ok} onClick={() => { void copy(text, label); }}>{label} 글 복사</button>
                {c !== 'instagram'
                  ? <a className={`btn small${ok ? '' : ' disabled'}`} aria-disabled={!ok} href={ok ? composeUrl(c, text) : undefined} target="_blank" rel="noopener noreferrer">{label}에서 열기 ↗</a>
                  : <span className="muted small">인스타 앱 → 새 게시물 → 사진 고르기 → 문구에 붙여 넣기</span>}
                <label className="check"><input type="checkbox" disabled={!ok && !shared[c]} checked={Boolean(shared[c])} onChange={e => { void mark(c, e.target.checked); }} /> 올렸어요</label>
              </div>
              {!ok && <p className="small muted" style={{ margin: 0 }}>'검토 완료'를 눌러야 복사·열기를 할 수 있어요.</p>}
            </div>
          </div>
        )}
      </section>
    );
  };

  return (
    <Modal title="한 번에 만들기" wide onClose={onClose} className="one-go">
      <ol className="og-steps" aria-label="단계">
        <li aria-current={step === 'pick' ? 'step' : undefined}><span className="n">1</span>올릴 곳 고르기</li>
        <li aria-current={step === 'review' && doneReview < made.length ? 'step' : undefined}><span className="n">2</span>검토 {step === 'review' ? `${doneReview}/${made.length}` : ''}</li>
        <li aria-current={step === 'review' && doneReview === made.length && made.length > 0 ? 'step' : undefined}><span className="n">3</span>올리기 {step === 'review' && shareable ? `${doneShare}/${shareable}` : ''}</li>
      </ol>
      {step === 'pick' ? (
        <div className="stack" style={{ gap: 12 }}>
          <fieldset className="og-picks">
            <legend className="small">어디에 올릴까요? <span className="muted">(고른 곳만 만들어요, 이 기기가 기억해요)</span></legend>
            {CHANNELS.map(c => (
              <label key={c.key} className={`og-pick${picks.includes(c.key) ? ' on' : ''}`}>
                <input type="checkbox" checked={picks.includes(c.key)} onChange={() => toggle(c.key)} />
                <b>{c.label}</b><span className="muted small">{c.hint}</span>
              </label>
            ))}
          </fieldset>
          {canAi && <label className="check small"><input type="checkbox" checked={useAi} onChange={e => setUseAi(e.target.checked)} /> AI로 곳마다 말투·길이를 맞춰 쓰기(인스타·스레드·X)</label>}
          <div className="kit-buttons">
            <button type="button" className="btn primary" disabled={!picks.length || busy || body.trim().length < 20} onClick={() => { void makeAll(); }}>{busy ? '만드는 중…' : `고른 ${picks.length}곳 한 번에 만들기`}</button>
            {body.trim().length < 20 && <span className="small muted">본문을 먼저 써 주세요(20자 이상).</span>}
          </div>
          <p className="small muted" style={{ margin: 0 }}>앱이 대신 올리지 않아요. 만든 글을 곳마다 확인하고 '검토 완료'를 누른 뒤, 복사하거나 그 앱을 열어 직접 올려요.</p>
        </div>
      ) : (
        <div className="stack" style={{ gap: 14 }}>
          <div className="kit-buttons">
            <button type="button" className="btn ghost small" onClick={() => setStep('pick')}>‹ 올릴 곳 다시 고르기</button>
            <span className="small muted">고치면 그 곳은 다시 검토해요.</span>
          </div>
          {made.map(editor)}
        </div>
      )}
    </Modal>
  );
}
