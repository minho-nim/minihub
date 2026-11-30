import { useState } from 'react';
import { api } from '../../shared/client/api';
import { EXCLUDE_GROUPS, EXCLUDE_LIMITS, MALLS, mallSearch, type Excludes, type PreCheck, type WeekLoad } from './campaignRules';

// 체험단 도구(시안 1AB·3AB·4B·5AB, 소유자 결정 2026-11-30). 신청·후기·구매확정은 사람이 그 사이트에서 한다.

/** 1A 쇼핑몰 체험단 바로가기: 로그인이 필요한 곳은 긁지 않고 열어 준다 */
export function MallLinks() {
  return (
    <details className="mall-links" role="group" aria-label="쇼핑몰 체험단 바로가기">
      <summary className="small"><b>쇼핑몰 체험단 {MALLS.length}곳</b> <span className="muted">· 로그인이 필요한 곳이라 열어서 봐요. 후기 조건은 공고마다 달라요.</span></summary>
      <ul>
        {MALLS.map(m => (
          <li key={m.name}>
            <span className="mall-name">{m.name}</span>
            <a className="btn small ghost" href={m.url} target="_blank" rel="noopener noreferrer" aria-label={`${m.name} 열기`}>열기</a>
            <a className="btn small ghost" href={mallSearch(m.name)} target="_blank" rel="noopener noreferrer" aria-label={`${m.name} 체험단 검색`}>체험단 검색</a>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** 1B 공고 주소 붙여 넣어 '관심'으로 담기: 공개 페이지면 제목·마감을 읽어 오고, 못 읽으면 직접 적게 한다 */
export function UrlImport({ onAdded, onManual }: { onAdded: (c: unknown) => void; onManual: (url: string) => void }) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'info' | 'error'; text: string; manual?: boolean } | null>(null);
  async function add() {
    if (!url.trim() || busy) return;
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ campaign: { brand: string; title: string; apply_by: string | null } }>('/api/campaigns/from-url', { body: { url: url.trim() } });
      onAdded(r.campaign);
      setMsg({ kind: 'info', text: `'${r.campaign.title || r.campaign.brand}'을(를) 관심에 담았어요.${r.campaign.apply_by ? ` 신청 마감 ${r.campaign.apply_by.slice(5).replace('-', '/')}` : ' 마감은 못 읽어서 직접 적어 주세요.'}` });
      setUrl('');
    } catch (e) {
      setMsg({ kind: 'error', text: e instanceof Error ? e.message : '읽지 못했어요.', manual: true });
    } finally { setBusy(false); }
  }
  return (
    <form className="url-import" aria-label="공고 주소로 담기" onSubmit={e => { e.preventDefault(); void add(); }}>
      <label htmlFor="ci-url" className="small"><b>본 공고 담기</b> <span className="muted">· 주소를 붙여 넣으면 제목·마감을 읽어 와요(공개 페이지만)</span></label>
      <div className="url-import-row">
        <input id="ci-url" autoComplete="off" spellCheck={false} className="input" type="url" inputMode="url" maxLength={500} placeholder="https://… 공고 주소" value={url} onChange={e => setUrl(e.target.value)} />
        <button type="submit" className="btn small primary" disabled={busy || !url.trim()}>{busy ? '읽는 중…' : '관심에 담기'}</button>
      </div>
      {msg && <p role={msg.kind === 'error' ? 'alert' : 'status'} className={msg.kind === 'error' ? 'error small' : 'muted small'} style={{ margin: 0 }}>
        {msg.text}{msg.manual && <> <button type="button" className="link-btn small" style={{ padding: 0 }} onClick={() => onManual(url.trim())}>제목·마감 직접 적기</button></>}
      </p>}
    </form>
  );
}

/** 3A 제외 품목: 종류 칩 + 직접 쓰는 말 */
export function ExcludeEditor({ value, onChange }: { value: Excludes; onChange: (next: Excludes) => void }) {
  const [word, setWord] = useState('');
  const addWord = () => {
    const w = word.replace(/[<>]/g, '').trim().slice(0, EXCLUDE_LIMITS.word);
    if (!w || value.words.includes(w) || value.words.length >= EXCLUDE_LIMITS.words) return;
    onChange({ ...value, words: [...value.words, w] }); setWord('');
  };
  return (
    <div className="excludes" role="group" aria-label="제외 품목">
      <p className="small" style={{ margin: 0 }}><b>제외 품목</b> <span className="muted">· 공고 제목·내용에 이 말이 있으면 흐리게 하고 이유를 보여 줘요</span></p>
      <div className="chip-row">
        {EXCLUDE_GROUPS.map(g => {
          const on = value.groups.includes(g.key);
          return <button key={g.key} type="button" className="chip-btn" aria-pressed={on} title={g.words.join(', ')} onClick={() => onChange({ ...value, groups: on ? value.groups.filter(x => x !== g.key) : [...value.groups, g.key] })}>{g.label}</button>;
        })}
        {value.words.map(w => <span key={w} className="chip">{w}<button type="button" className="link-btn small" aria-label={`제외 품목 '${w}' 빼기`} onClick={() => onChange({ ...value, words: value.words.filter(x => x !== w) })}>×</button></span>)}
      </div>
      <div className="url-import-row">
        <label htmlFor="ex-word" className="sr-only">제외할 말 직접 쓰기</label>
        <input id="ex-word" autoComplete="off" className="input" maxLength={EXCLUDE_LIMITS.word} placeholder="직접 쓰기(예: 렌즈, 탈모)" value={word} onChange={e => setWord(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addWord(); } }} />
        <button type="button" className="btn small" disabled={!word.trim() || value.words.length >= EXCLUDE_LIMITS.words} onClick={addWord}>+ 더하기</button>
      </div>
    </div>
  );
}

/** 5B 이번 주 후기 여유 신호등 */
const SIGNAL_LABEL = { ok: '여유 있어요', tight: '빠듯해요', over: '많아요', unknown: '판단하기 일러요' } as const;
export function WeekLight({ load }: { load: WeekLoad }) {
  return (
    <div className={`week-light s-${load.signal}`} role="group" aria-label="이번 주 후기 여유">
      <span className="wl-dot" aria-hidden="true" />
      <span className="wl-main">
        <b>이번 주 후기 여유 · {SIGNAL_LABEL[load.signal]}</b>
        <span className="muted small">마감 {load.due}건 · 쓰는 중 {load.writing}건{load.pace !== null ? ` · 평소 한 주 ${load.pace}편` : ''}</span>
        <span className="small">{load.text}</span>
      </span>
    </div>
  );
}

/** 5A 신청 전 확인 한 장 */
export function PreApply({ items, applyUrl, onApplied }: { items: PreCheck[]; applyUrl: string; onApplied: () => void }) {
  return (
    <div className="pre-apply" role="group" aria-label="신청 전 확인">
      <ul>
        {items.map(i => <li key={i.label} className={i.ok === false ? 'bad' : i.ok ? 'ok' : ''}><span aria-hidden="true">{i.ok === false ? '!' : i.ok ? '✓' : '·'}</span> <b>{i.label}</b>{i.hint && <span className="muted"> · {i.hint}</span>}</li>)}
      </ul>
      <div className="pre-apply-act">
        {/^https:\/\//.test(applyUrl) && <a className="btn small" href={applyUrl} target="_blank" rel="noopener noreferrer">사이트에서 신청</a>}
        <button type="button" className="btn small primary" onClick={onApplied}>신청했어요</button>
      </div>
    </div>
  );
}

/** 4B 협찬 카드 진행 막대: 연결한 원고가 가이드 조건을 얼마나 채웠는지 */
export interface Progress { photos: number; chars: number; tags_ok: number; tags_total: number; min_photos: number | null; min_chars: number | null }
export function ProgressBars({ p }: { p: Progress }) {
  const rows: [string, number, number][] = [];
  if (p.min_photos) rows.push(['사진', p.photos, p.min_photos]);
  if (p.min_chars) rows.push(['글자', p.chars, p.min_chars]);
  if (p.tags_total) rows.push(['해시태그', p.tags_ok, p.tags_total]);
  if (!rows.length) return null;
  return (
    <div className="progress-bars" role="group" aria-label="후기 조건 진행">
      {rows.map(([label, n, goal]) => {
        const pct = Math.min(100, Math.round((n / goal) * 100));
        return <span key={label} className={`pb${n >= goal ? ' done' : ''}`}><span className="pb-label small">{label} {n.toLocaleString('ko-KR')}/{goal.toLocaleString('ko-KR')}</span><span className="pb-track" aria-hidden="true"><i style={{ width: `${pct}%` }} /></span></span>;
      })}
    </div>
  );
}

/** 2B 제휴 수익 기록: 파트너스 화면에서 본 숫자를 사람이 적는다(자동 수집 없음). 수익판·월간 보고에 같이 보인다 */
const PROGRAMS = ['쿠팡 파트너스', '네이버 쇼핑 커넥트', '그 밖의 제휴'];
interface AffItem { kind: string; brand: string; amount: number; paid_on: string | null; memo: string }
export function AffiliateIncome({ items, open, onOpen, onAdded }: { items: AffItem[]; open: boolean; onOpen: (v: boolean) => void; onAdded: (c: unknown) => void }) {
  const month = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 7);
  const [form, setForm] = useState({ program: PROGRAMS[0], month, amount: '', links: '', clicks: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mine = items.filter(c => c.kind === 'affiliate' && (c.paid_on ?? '').startsWith(month));
  const total = mine.reduce((n, c) => n + c.amount, 0);
  async function save() {
    const amount = Number(form.amount.replace(/[^\d]/g, ''));
    if (!Number.isSafeInteger(amount) || amount <= 0) { setError('금액을 원 단위 숫자로 적어 주세요.'); return; }
    if (!/^\d{4}-\d{2}$/.test(form.month)) { setError('달을 골라 주세요.'); return; }
    const [y, m] = form.month.split('-').map(Number);
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    const n = (v: string) => { const x = Number(v.replace(/[^\d]/g, '')); return Number.isSafeInteger(x) && x > 0 ? x : 0; };
    const memo = [n(form.links) ? `링크 ${n(form.links)}개` : '', n(form.clicks) ? `클릭 ${n(form.clicks)}` : ''].filter(Boolean).join(' · ');
    setBusy(true); setError('');
    try {
      const { campaign } = await api<{ campaign: unknown }>('/api/campaigns', { body: { kind: 'affiliate', brand: form.program, title: `${m}월 제휴 수익`, amount, status: 'paid', paid_on: last < today ? last : today, memo } });
      onAdded(campaign); onOpen(false); setForm(f => ({ ...f, amount: '', links: '', clicks: '' }));
    } catch (e) { setError(e instanceof Error ? e.message : '저장하지 못했어요.'); }
    finally { setBusy(false); }
  }
  if (!open && !mine.length) return null;
  return (
    <section className="card affiliate-income" aria-labelledby="aff-inc-title">
      <div className="row-between">
        <h2 id="aff-inc-title" className="small" style={{ margin: 0 }}>이번 달 제휴 수익 <b>{total.toLocaleString('ko-KR')}원</b></h2>
        {!open && <button type="button" className="btn small" onClick={() => onOpen(true)}>숫자 넣기</button>}
      </div>
      {mine.length > 0 && <ul className="aff-list small">{mine.map((c, i) => <li key={i}>{c.brand} · {c.amount.toLocaleString('ko-KR')}원{c.memo ? <span className="muted"> · {c.memo}</span> : null}</li>)}</ul>}
      {open && (
        <form className="aff-form" aria-label="제휴 수익 적기" onSubmit={e => { e.preventDefault(); void save(); }}>
          <label className="field small">어디<select className="input" value={form.program} onChange={e => setForm({ ...form, program: e.target.value })}>{PROGRAMS.map(p => <option key={p}>{p}</option>)}</select></label>
          <label className="field small">달<input className="input" type="month" value={form.month} max={month} onChange={e => setForm({ ...form, month: e.target.value })} /></label>
          <label className="field small">수익(원)<input className="input" inputMode="numeric" maxLength={12} placeholder="12300" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} /></label>
          <label className="field small">링크 수(선택)<input className="input" inputMode="numeric" maxLength={5} value={form.links} onChange={e => setForm({ ...form, links: e.target.value })} /></label>
          <label className="field small">클릭(선택)<input className="input" inputMode="numeric" maxLength={7} value={form.clicks} onChange={e => setForm({ ...form, clicks: e.target.value })} /></label>
          <div className="aff-form-act"><button type="button" className="btn small ghost" onClick={() => onOpen(false)}>닫기</button><button type="submit" className="btn small primary" disabled={busy}>{busy ? '저장 중…' : '저장'}</button></div>
          {error && <p role="alert" className="error small" style={{ margin: 0 }}>{error}</p>}
          <p className="muted small" style={{ margin: 0, gridColumn: '1 / -1' }}>파트너스 화면에서 본 숫자를 적어요. 정산 완료로 저장돼 수익판·월간 보고에 같이 보여요.</p>
        </form>
      )}
    </section>
  );
}

/** AI로 공고 찾기(소유자 결정 2026-11-30): Gemini + 구글 검색으로 지금 모집 중인 공고 후보. 이 계정 Gemini 무료 한도 안에서만.
 *  결과는 후보 — 열어 보고 '관심에 담기'를 누른 것만 저장한다(자동 신청 없음). */
interface Found { title: string; site: string; url: string; deadline: string | null; why: string }
export function AiCampaignSearch({ region, topic, savedUrls, onAdded }: { region: string; topic: string; savedUrls: string[]; onAdded: (c: unknown) => void }) {
  const [items, setItems] = useState<Found[] | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  async function find() {
    setBusy('find'); setMsg(null);
    try {
      const r = await api<{ items: Found[] }>('/api/campaigns/ai-search', { body: { region, topic } });
      setItems(r.items);
      if (!r.items.length) setMsg({ kind: 'info', text: 'AI가 지금 조건에 맞는 공고를 찾지 못했어요. 조건을 넓혀 다시 해 보세요.' });
    } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '찾지 못했어요.' }); }
    finally { setBusy(''); }
  }
  async function add(f: Found) {
    setBusy(f.url);
    try {
      const { campaign } = await api<{ campaign: unknown }>('/api/campaigns', { body: { brand: f.site.slice(0, 60), title: f.title.slice(0, 100), status: 'interested', source_url: f.url, apply_by: f.deadline, memo: `AI 검색으로 찾음${f.why ? ` · ${f.why}` : ''}` } });
      onAdded(campaign);
    } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '담지 못했어요.' }); }
    finally { setBusy(''); }
  }
  return (
    <div className="ai-find" role="group" aria-label="AI로 공고 찾기">
      <div className="url-import-row ai-find-head">
        <span className="small" style={{ flex: '1 1 220px' }}><b>AI로 공고 찾기</b> <span className="muted">· 구글 검색으로 '{[region, topic].filter(Boolean).join(' · ') || '지역·분야'}' 모집 공고를 찾아요(이 계정 Gemini 무료 한도 안에서)</span></span>
        <button type="button" className="btn small primary" disabled={!!busy || (!region && !topic)} onClick={() => { void find(); }}>{busy === 'find' ? '찾는 중…' : 'AI로 찾기'}</button>
      </div>
      {items && items.length > 0 && (
        <ul className="feed-list">
          {items.map(f => {
            const saved = savedUrls.includes(f.url);
            return (
              <li key={f.url}>
                <div className="feed-main"><b>{f.title}</b><span className="muted small">AI 후보 · {f.site}{f.deadline ? ` · 마감 ${f.deadline.slice(5).replace('-', '/')}` : ''}</span>{f.why && <span className="small">{f.why}</span>}</div>
                <div className="feed-act">
                  <a className="btn small ghost" href={f.url} target="_blank" rel="noopener noreferrer">열어서 확인</a>
                  {saved ? <span className="chip">담김</span> : <button type="button" className="btn small" disabled={!!busy} onClick={() => { void add(f); }}>{busy === f.url ? '담는 중…' : '관심에 담기'}</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {msg && <p role={msg.kind === 'error' ? 'alert' : 'status'} className={msg.kind === 'error' ? 'error small' : 'muted small'} style={{ margin: 0 }}>{msg.text}</p>}
      {items && items.length > 0 && <p className="muted small" style={{ margin: 0 }}>AI가 찾은 후보예요. 주소·마감이 틀릴 수 있어 꼭 열어서 확인한 뒤 담아 주세요.</p>}
    </div>
  );
}
