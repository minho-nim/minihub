import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';
import { AD_FRONT, AD_WORDS } from './DraftCheck';

// K1 키워드 고르기 · K4 발행 전 점검(2026-12-05 소유자 승인, 시안 K1~K4)
// AI 글은 모두 React 글자로만 그린다(HTML로 넣지 않음). AI가 낸 것은 사람이 눌러야 원고에 들어간다.

export interface KeywordCheck { keyword: string; source: 'checked' | 'ai'; total?: number; at?: string; month?: number; ratio?: number }
export interface KeywordChoice { main: string; subs: string[]; checks?: KeywordCheck[]; how?: string }
interface Candidate {
  keyword: string; why: string; source: 'checked' | 'ai'; total?: number; rising?: boolean; top?: string[]; at?: string;
  /** K-A: 한 달 검색·한 달 새 글 어림·하루 새 글·기회 배수(검색광고 키가 있을 때) */
  month?: number; newMonth?: number; perDay?: number; ratio?: number;
  /** K-C: 쓰는 법 한 줄(AI 제안) */
  how?: string;
}
const MAX_SUBS = 3;

/** '2026-12-06' → '12/6' */
const md = (at?: string) => (at && /^\d{4}-\d{2}-\d{2}$/.test(at) ? `${Number(at.slice(5, 7))}/${Number(at.slice(8, 10))}` : '');
/** 출처·확인 날짜 표시(A 2026-12-06 소유자: 숫자 옆에 어디서 언제 확인했나) */
const checkLabel = (c?: { source: 'checked' | 'ai'; at?: string }) => (c?.source === 'checked' ? `네이버 ${md(c.at)}`.trim() : 'AI 제안');

export const num = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, '')}만` : n.toLocaleString('ko-KR'));
/** 기회 배수 표시: 10배 넘으면 정수, 아래는 소수 한 자리 */
export const times = (r: number) => `${r >= 10 ? Math.round(r).toLocaleString('ko-KR') : r.toFixed(1).replace(/\.0$/, '')}배`;
/** K-A 숫자 한 줄: 한 달 검색 · 새 글 하루 · 기회 */
export function scoreLine(c: { month?: number; perDay?: number; ratio?: number }) {
  if (c.month === undefined || c.ratio === undefined) return '';
  return `한 달 검색 ${num(c.month)} · 새 글 하루 ${c.perDay !== undefined ? (c.perDay >= 10 ? Math.round(c.perDay) : c.perDay) : '—'}개 · 기회 ${times(c.ratio)}`;
}

/** 키워드 고르기: AI 후보 5개(네이버 키가 있으면 확인한 날짜와 숫자) → 메인 1개·보조 3개까지 → 개요·초안·점검이 같이 쓴다 */
export function KeywordPick({ draftId, title, experience, disabled, onChoice, onError }: {
  draftId: string; title: string; experience: string; disabled: boolean;
  onChoice: (c: KeywordChoice | null) => void; onError: (text: string) => void;
}) {
  const [choice, setChoice] = useState<KeywordChoice | null>(null);
  const [list, setList] = useState<{ candidates: Candidate[]; connected: boolean; searchad?: boolean; note: string } | null>(null);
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
      const r = await api<{ candidates: Candidate[]; connected: boolean; searchad?: boolean; note: string }>(`/api/drafts/${draftId}/keywords`, { body: { experience } });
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
  // 고른 키워드마다 후보에서 본 출처·숫자·확인 날짜를 같이 저장한다
  // K-C: 메인 키워드의 쓰는 법 한 줄도 같이 저장해 개요·초안이 참고한다
  const withChecks = (p: KeywordChoice): KeywordChoice => {
    const how = list?.candidates.find(x => x.keyword === p.main)?.how ?? (choice?.main === p.main ? choice.how : undefined);
    return { main: p.main, subs: p.subs, ...(how ? { how } : {}), checks: [p.main, ...p.subs].map(k => {
      const c = list?.candidates.find(x => x.keyword === k) ?? choice?.checks?.find(x => x.keyword === k);
      return c && c.source === 'checked' ? { keyword: k, source: 'checked' as const, total: c.total, at: c.at, ...(c.month !== undefined ? { month: c.month } : {}), ...(c.ratio !== undefined ? { ratio: c.ratio } : {}) } : { keyword: k, source: 'ai' as const };
    }) };
  };
  const setMain = (k: string) => setPick(p => ({ main: k, subs: p.subs.filter(s => s !== k) }));
  const toggleSub = (k: string) => setPick(p => (p.subs.includes(k) ? { ...p, subs: p.subs.filter(s => s !== k) } : p.subs.length >= MAX_SUBS ? p : { main: p.main === k ? '' : p.main, subs: [...p.subs, k] }));

  const hasScore = !!choice?.checks?.some(c => c.month !== undefined);
  if (!list) {
    return (
      <div className="kw-pick kw-closed">
        {choice ? (
          <table className="kw-table" aria-label="고른 키워드">
            <thead><tr><th scope="col"><span className="visually-hidden">역할</span></th><th scope="col">키워드</th><th scope="col">블로그 글</th>{hasScore && <><th scope="col">한 달 검색</th><th scope="col">기회</th></>}<th scope="col">확인</th></tr></thead>
            <tbody>
              {[choice.main, ...choice.subs].map((k, i) => {
                const c = choice.checks?.find(x => x.keyword === k);
                return (
                  <tr key={k}>
                    <td className="kw-role">{i === 0 ? '메인' : '보조'}</td>
                    <td className="kw-word">{k}</td>
                    <td>{c?.source === 'checked' && c.total !== undefined ? num(c.total) : '—'}</td>
                    {hasScore && <><td>{c?.month !== undefined ? num(c.month) : '—'}</td><td>{c?.ratio !== undefined ? times(c.ratio) : '—'}</td></>}
                    <td className={c?.source === 'checked' ? 'kw-ok' : 'muted'}>{checkLabel(c)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}
        {choice?.how && <p className="small kw-how"><b>쓰는 법</b> {choice.how}</p>}
        <span className="kw-actions">
          <button type="button" className="btn small" onClick={() => { void load(); }} disabled={disabled || busy}>{busy ? '고르는 중…' : choice ? '다시 고르기' : '키워드 5개 고르기'}</button>
          {/* 사용성 훑기 2: 설명은 버튼 옆에(버튼 앞에 따로 떨어져 있었다) */}
          {!choice && <span className="small muted">고르면 개요·초안·점검이 그 키워드를 써요</span>}
          {choice && <button type="button" className="btn small ghost" onClick={() => { void save(null); }} disabled={busy}>지우기</button>}
        </span>
      </div>
    );
  }
  return (
    <section className="kw-pick kw-open" aria-label="키워드 고르기">
      <div className="kw-head">
        <b>키워드 고르기</b>
        <span className="muted small">메인 1개, 보조 3개까지 눌러 정해요</span>
      </div>
      <ul className="kw-list">
        {list.candidates.map(c => {
          const role = pick.main === c.keyword ? 'main' : pick.subs.includes(c.keyword) ? 'sub' : '';
          return (
            <li key={c.keyword} className={`kw-item${role ? ` on-${role}` : ''}`}>
              <div className="kw-row">
                <strong className="kw-word">{c.keyword}</strong>
                <span className={`kw-badge ${c.source}`}>{checkLabel(c)}</span>
                <span className="kw-roles" role="group" aria-label={`${c.keyword} 역할`}>
                  <button type="button" className="chip-btn small" aria-pressed={role === 'main'} onClick={() => setMain(c.keyword)}>메인</button>
                  <button type="button" className="chip-btn small" aria-pressed={role === 'sub'} onClick={() => toggleSub(c.keyword)} disabled={role !== 'sub' && pick.subs.length >= MAX_SUBS}>보조</button>
                </span>
              </div>
              {c.source === 'checked' && c.total !== undefined && (
                <p className="small kw-stats">블로그 글 {num(c.total)}{c.rising !== undefined ? ` · 최근 흐름 ${c.rising ? '오르는 중 ↑' : '그대로 →'}` : ''}</p>
              )}
              {scoreLine(c) && <p className="small kw-stats kw-score">{scoreLine(c)}</p>}
              {c.why && <p className="small muted kw-why">{c.why}</p>}
              {c.how && <p className="small kw-how"><b>쓰는 법</b> {c.how}</p>}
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
      {list.connected && list.searchad === false && <p className="small muted kw-note">한 달 검색 수와 기회 배수(검색 ÷ 새 글)를 보려면 설정 › 연결 › 네이버 검색광고 키를 넣어 주세요.</p>}
      {list.candidates.some(c => c.ratio !== undefined) && <p className="small muted kw-note">기회 = 한 달 검색 ÷ 한 달 새 글(어림). 클수록 찾는 사람에 비해 글이 적어요. 노출을 약속하지는 않아요.</p>}
      {list.note && <p className="small warn-text kw-note">{list.note}</p>}
      <div className="kw-foot">
        <button type="button" className="btn small ghost" onClick={() => setList(null)}>닫기</button>
        <button type="button" className="btn small primary" onClick={() => { void save(withChecks(pick)); }} disabled={busy || !pick.main}>
          {pick.main ? `이 키워드로 정하기${pick.subs.length ? ` (보조 ${pick.subs.length})` : ''}` : '메인을 하나 골라 주세요'}
        </button>
      </div>
    </section>
  );
}

interface PrepubItem { kind: string; from: string; to: string; why: string }
type Mark = 'apply' | 'skip';

/** 발행 전 점검 요약 묶음(B 2026-12-06 소유자: 한 줄 신호 + 항목별 통과/수정 필요 표를 섞어서) */
const GROUPS: { key: string; label: string; kinds: string[] }[] = [
  { key: 'keyword', label: '검색 의도·키워드', kinds: ['키워드'] },
  { key: 'info', label: '경험·정보', kinds: ['경험 빠짐', '독자 질문'] },
  { key: 'read', label: '읽기 쉬움', kinds: ['줄바꿈', '감탄 줄이기', '문장 다듬기'] },
];
export interface PrepubRow { key: string; label: string; fixes: number; note?: string }

/** 요약 줄: 제목 길이(25자 안팎)·AI 항목 묶음·협찬 표기 */
export function prepubSummary(title: string, body: string, items: { kind: string }[], sponsored: boolean): PrepubRow[] {
  const len = title.trim().length;
  const rows: PrepubRow[] = [{ key: 'title', label: `제목 ${len}자`, fixes: len >= 15 && len <= 30 ? 0 : 1, note: len > 30 ? '25자 안팎으로' : len < 15 ? '조금 더 길게' : undefined }];
  for (const g of GROUPS) rows.push({ key: g.key, label: g.label, fixes: items.filter(i => g.kinds.includes(i.kind)).length });
  if (sponsored) rows.push({ key: 'ad', label: '협찬 표기', fixes: AD_WORDS.test(title) || AD_WORDS.test(body.slice(0, AD_FRONT)) ? 0 : 1, note: '제목이나 첫 부분에' });
  return rows;
}
const groupOf = (kind: string) => GROUPS.find(g => g.kinds.includes(kind))?.key ?? 'read';

/** 발행 전 점검: AI가 고칠 곳 최대 5개(원문 → 수정안 → 이유). '반영'을 누른 것만 원고가 바뀐다 */
export function PrePublish({ draftId, title = '', body, sponsored = false, disabled, onBody, onError }: {
  draftId: string; title?: string; body: string; sponsored?: boolean; disabled: boolean; onBody: (body: string) => void; onError: (text: string) => void;
}) {
  const [only, setOnly] = useState('');
  const [items, setItems] = useState<PrepubItem[] | null>(null);
  const [marks, setMarks] = useState<Record<number, Mark>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const short = body.replace(/\s/g, '').length < 100;

  async function load() {
    setBusy(true); setNote('');
    try {
      const r = await api<{ items: PrepubItem[] }>(`/api/drafts/${draftId}/prepub`, { body: { body } });
      setItems(r.items); setMarks({}); setOnly('');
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
      {items && (() => {
        const rows = prepubSummary(title, body, items, sponsored);
        const pass = rows.filter(r => !r.fixes).length;
        const fix = rows.reduce((n, r) => n + r.fixes, 0);
        return (
          <div className="prepub-sum">
            <p className="prepub-sig" aria-label="점검 요약">
              <span className="sig-pass">통과 {pass}</span>
              {fix > 0 && <span className="sig-fix">수정 필요 {fix}</span>}
            </p>
            <ul className="prepub-rows">
              {rows.map(r => {
                const canFilter = r.fixes > 0 && GROUPS.some(g => g.key === r.key);
                const state = <span className={r.fixes ? 'sig-fix-t' : 'sig-pass-t'}>{r.fixes ? `수정 필요${r.key === 'title' || r.key === 'ad' ? '' : ` ${r.fixes}`}` : '통과'}</span>;
                return (
                  <li key={r.key}>
                    {canFilter ? (
                      <button type="button" className="prepub-rowbtn" aria-pressed={only === r.key} onClick={() => setOnly(o => (o === r.key ? '' : r.key))}>
                        <span>{r.label}</span>{state}
                      </button>
                    ) : (
                      <div className="prepub-rowbtn is-static"><span>{r.label}{r.fixes && r.note ? <span className="small muted"> · {r.note}</span> : null}</span>{state}</div>
                    )}
                  </li>
                );
              })}
            </ul>
            {only && <button type="button" className="btn small ghost" onClick={() => setOnly('')}>수정안 모두 보기</button>}
          </div>
        );
      })()}
      {items && items.length > 0 && (
        <>
          <div className="prepub-progress" aria-label={`${items.length}개 중 ${seen}개 봄`}>
            <div className="prepub-bar"><div style={{ width: `${Math.round((seen / items.length) * 100)}%` }} /></div>
            <span className="small">{seen} / {items.length} 봄</span>
          </div>
          <ol className="prepub-list">
            {items.map((it, i) => (only && groupOf(it.kind) !== only ? null :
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
