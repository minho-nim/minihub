import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';

// K1 키워드 고르기 · K4 발행 전 점검(2026-12-05 소유자 승인, 시안 K1~K4)
// AI 글은 모두 React 글자로만 그린다(HTML로 넣지 않음). AI가 낸 것은 사람이 눌러야 원고에 들어간다.

export interface KeywordChoice { main: string; subs: string[] }
interface Candidate { keyword: string; why: string; source: 'checked' | 'ai'; total?: number; rising?: boolean; top?: string[] }

const num = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, '')}만` : n.toLocaleString('ko-KR'));

/** 키워드 고르기: AI 후보 5개(네이버 키가 있으면 '확인됨' 숫자) → 메인 1개·서브 2개까지 → 개요·초안·점검이 같이 쓴다 */
export function KeywordPick({ draftId, title, experience, disabled, onChoice, onError }: {
  draftId: string; title: string; experience: string; disabled: boolean;
  onChoice: (c: KeywordChoice | null) => void; onError: (text: string) => void;
}) {
  const [choice, setChoice] = useState<KeywordChoice | null>(null);
  const [list, setList] = useState<{ candidates: Candidate[]; connected: boolean; note: string } | null>(null);
  const [pick, setPick] = useState<KeywordChoice>({ main: '', subs: [] });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    api<{ choice: KeywordChoice | null }>(`/api/drafts/${draftId}/keywords`)
      .then(r => { if (alive) { setChoice(r.choice); onChoice(r.choice); } })
      .catch(() => { /* 고른 키워드 없이도 쓸 수 있다 */ });
    return () => { alive = false; };
  }, [draftId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function load() {
    if (experience.trim().length < 10 && title.trim().length < 2) { onError('제목이나 경험(10자 이상)을 먼저 적어 주세요.'); return; }
    setBusy(true);
    try {
      const r = await api<{ candidates: Candidate[]; connected: boolean; note: string }>(`/api/drafts/${draftId}/keywords`, { body: { experience } });
      setList(r);
      setPick(choice ?? { main: '', subs: [] });
    } catch (e) { onError(e instanceof Error ? e.message : '키워드를 고르지 못했어요.'); }
    finally { setBusy(false); }
  }
  async function save(next: KeywordChoice | null) {
    setBusy(true);
    try {
      const r = next ? await api<{ choice: KeywordChoice }>(`/api/drafts/${draftId}/keywords`, { method: 'PUT', body: next }) : await api<{ choice: null }>(`/api/drafts/${draftId}/keywords`, { method: 'DELETE' });
      setChoice(r.choice); onChoice(r.choice); setList(null);
    } catch (e) { onError(e instanceof Error ? e.message : '키워드를 저장하지 못했어요.'); }
    finally { setBusy(false); }
  }
  const setMain = (k: string) => setPick(p => ({ main: k, subs: p.subs.filter(s => s !== k) }));
  const toggleSub = (k: string) => setPick(p => (p.subs.includes(k) ? { ...p, subs: p.subs.filter(s => s !== k) } : p.subs.length >= 2 ? p : { main: p.main === k ? '' : p.main, subs: [...p.subs, k] }));

  if (!list) {
    return (
      <div className="kw-pick kw-closed">
        {choice ? (
          <span className="kw-now">
            <span className="small muted">키워드</span>
            <span className="kw-tag main">메인 {choice.main}</span>
            {choice.subs.map(s => <span key={s} className="kw-tag">서브 {s}</span>)}
          </span>
        ) : <span className="small muted">키워드를 고르면 개요·초안·점검이 그 키워드를 써요</span>}
        <span className="kw-actions">
          <button type="button" className="btn small" onClick={() => { void load(); }} disabled={disabled || busy}>{busy ? '고르는 중…' : choice ? '다시 고르기' : '키워드 5개 고르기'}</button>
          {choice && <button type="button" className="btn small ghost" onClick={() => { void save(null); }} disabled={busy}>지우기</button>}
        </span>
      </div>
    );
  }
  return (
    <section className="kw-pick kw-open" aria-label="키워드 고르기">
      <div className="kw-head">
        <b>키워드 고르기</b>
        <span className="muted small">메인 1개, 서브 2개까지 눌러 정해요</span>
      </div>
      <ul className="kw-list">
        {list.candidates.map(c => {
          const role = pick.main === c.keyword ? 'main' : pick.subs.includes(c.keyword) ? 'sub' : '';
          return (
            <li key={c.keyword} className={`kw-item${role ? ` on-${role}` : ''}`}>
              <div className="kw-row">
                <strong className="kw-word">{c.keyword}</strong>
                <span className={`kw-badge ${c.source}`}>{c.source === 'checked' ? '확인됨' : 'AI 제안'}</span>
                <span className="kw-roles" role="group" aria-label={`${c.keyword} 역할`}>
                  <button type="button" className="chip-btn small" aria-pressed={role === 'main'} onClick={() => setMain(c.keyword)}>메인</button>
                  <button type="button" className="chip-btn small" aria-pressed={role === 'sub'} onClick={() => toggleSub(c.keyword)} disabled={role !== 'sub' && pick.subs.length >= 2}>서브</button>
                </span>
              </div>
              {c.source === 'checked' && c.total !== undefined && (
                <p className="small kw-stats">블로그 글 {num(c.total)}{c.rising !== undefined ? ` · 최근 흐름 ${c.rising ? '오르는 중 ↑' : '그대로 →'}` : ''}</p>
              )}
              {c.why && <p className="small muted kw-why">{c.why}</p>}
              {c.top && c.top.length > 0 && (
                <details className="kw-top">
                  <summary className="small">위 글 제목 {c.top.length}개</summary>
                  <ol className="small">{c.top.map((t, i) => <li key={i}>{t}</li>)}</ol>
                </details>
              )}
            </li>
          );
        })}
      </ul>
      {!list.connected && <p className="small muted kw-note">네이버 키가 없어 모두 'AI 제안'이에요. 숫자를 보려면 설정 › 연결 › 네이버 검색 키를 넣어 주세요.</p>}
      {list.note && <p className="small warn-text kw-note">{list.note}</p>}
      <div className="kw-foot">
        <button type="button" className="btn small ghost" onClick={() => setList(null)}>닫기</button>
        <button type="button" className="btn small primary" onClick={() => { void save(pick); }} disabled={busy || !pick.main}>
          {pick.main ? `이 키워드로 정하기${pick.subs.length ? ` (서브 ${pick.subs.length})` : ''}` : '메인을 하나 골라 주세요'}
        </button>
      </div>
    </section>
  );
}

interface PrepubItem { kind: string; from: string; to: string; why: string }
type Mark = 'apply' | 'skip';

/** 발행 전 점검: AI가 고칠 곳 최대 5개(원문 → 수정안 → 이유). '반영'을 누른 것만 원고가 바뀐다 */
export function PrePublish({ draftId, body, disabled, onBody, onError }: {
  draftId: string; body: string; disabled: boolean; onBody: (body: string) => void; onError: (text: string) => void;
}) {
  const [items, setItems] = useState<PrepubItem[] | null>(null);
  const [marks, setMarks] = useState<Record<number, Mark>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const short = body.replace(/\s/g, '').length < 100;

  async function load() {
    setBusy(true); setNote('');
    try {
      const r = await api<{ items: PrepubItem[] }>(`/api/drafts/${draftId}/prepub`, { body: { body } });
      setItems(r.items); setMarks({});
      if (!r.items.length) setNote('고칠 곳을 찾지 못했어요. 이대로 올려도 돼요.');
    } catch (e) { onError(e instanceof Error ? e.message : '점검하지 못했어요.'); }
    finally { setBusy(false); }
  }
  function apply(i: number, it: PrepubItem) {
    if (!body.includes(it.from)) { setNote('그 사이 원문이 바뀌어서 반영할 수 없어요. 다시 점검해 주세요.'); return; }
    onBody(body.replace(it.from, () => it.to));
    setMarks(m => ({ ...m, [i]: 'apply' })); setNote('');
  }
  function undo(i: number, it: PrepubItem) {
    if (marks[i] === 'apply') {
      if (!body.includes(it.to)) { setNote('반영한 뒤 글을 고쳐서 되돌릴 수 없어요. 판 기록에서 되돌려 주세요.'); return; }
      onBody(body.replace(it.to, () => it.from));
    }
    setMarks(m => { const n = { ...m }; delete n[i]; return n; }); setNote('');
  }
  const seen = Object.keys(marks).length;

  return (
    <section className="card step prepub" aria-labelledby="prepub-title">
      <div className="prepub-head">
        <h2 id="prepub-title" className="step-title" style={{ margin: 0 }}>발행 전 점검(AI)</h2>
        <button type="button" className="btn small" onClick={() => { void load(); }} disabled={disabled || busy || short}>
          {busy ? '점검하는 중…' : items ? '다시 점검' : '고칠 곳 5개 보기'}
        </button>
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        {short ? '본문을 100자 이상 쓰면 점검할 수 있어요.' : "원고는 저절로 바뀌지 않아요. '반영'을 누른 것만 바뀌어요."}
      </p>
      {items && items.length > 0 && (
        <>
          <div className="prepub-progress" aria-label={`${items.length}개 중 ${seen}개 봄`}>
            <div className="prepub-bar"><div style={{ width: `${Math.round((seen / items.length) * 100)}%` }} /></div>
            <span className="small">{seen} / {items.length} 봄</span>
          </div>
          <ol className="prepub-list">
            {items.map((it, i) => (
              <li key={i} className={`prepub-item${marks[i] ? ` is-${marks[i]}` : ''}`}>
                <div className="prepub-row">
                  <span className="kw-badge">{it.kind}</span>
                  <span className="small muted">{marks[i] === 'apply' ? '반영함' : marks[i] === 'skip' ? '그대로 둠' : `${i + 1} / ${items.length}`}</span>
                </div>
                <p className="prepub-text"><b>원문</b> <span className="prepub-from">{it.from}</span></p>
                <p className="prepub-text"><b>수정안</b> {it.to}</p>
                {it.why && <p className="prepub-text small"><b>이유</b> {it.why}</p>}
                <div className="prepub-actions">
                  {marks[i] ? (
                    <button type="button" className="btn small ghost" onClick={() => undo(i, it)}>되돌리기</button>
                  ) : (
                    <>
                      <button type="button" className="btn small primary" onClick={() => apply(i, it)}>반영</button>
                      <button type="button" className="btn small ghost" onClick={() => setMarks(m => ({ ...m, [i]: 'skip' }))}>그대로 두기</button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      {note && <p className="small muted" role="status" style={{ margin: 0 }}>{note}</p>}
    </section>
  );
}
