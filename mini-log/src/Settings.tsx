import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { askConfirm } from './confirm';
import { api } from '../../shared/client/api';
import { announceConnections, useConnectionsChanged } from './connEvents';
import { TrendKey } from './Trend';
import { KeyGuide, KEY_GUIDES } from './KeyGuide';
import { ExcludeEditor } from './CampaignTools';
import { emptyExcludes, readExcludes, type Excludes } from './campaignRules';
import { loadPrefs } from './campaignFinder';

// 설정 B(시안 U1, 소유자 결정 2026-12-01): 한 페이지에 묶음 7개를 접어 둔다. 제목 줄에 지금 상태 한 줄.
// 흐름을 해치지 않게: 기능 화면(글감·제휴 링크·체험단 찾기)의 연결·키 넣기는 그대로 두고, 여기서도 모아 보고 바꿀 수 있게 한다.
// 연 묶음은 이 기기에 기억하고, 다른 화면에서 '이름 정하기'·'알림 켜기'로 오면 그 묶음을 열어 둔다.
export type GroupKey = 'me' | 'connect' | 'direction' | 'writing' | 'campaign' | 'alerts' | 'backup' | 'help' | 'account';
const OPEN_KEY = 'minilog.settings.open';
const FOCUS_KEY = 'minilog.settings.focus';

function readOpen(): GroupKey[] {
  try { const v = JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
/** 다른 화면에서 설정으로 보내기 전에 부른다: 그 묶음을 열고 그 자리로 */
export function focusSettings(key: GroupKey) { try { sessionStorage.setItem(FOCUS_KEY, key); } catch { /* 열린 묶음 기억만 */ } }
function takeFocus(): GroupKey | null { try { const v = sessionStorage.getItem(FOCUS_KEY) as GroupKey | null; sessionStorage.removeItem(FOCUS_KEY); return v; } catch { return null; } }

export function useSettingsOpen() {
  const [focus] = useState(takeFocus);
  const [open, setOpen] = useState<GroupKey[]>(() => { const o = readOpen(); return focus && !o.includes(focus) ? [...o, focus] : o; });
  useEffect(() => { try { localStorage.setItem(OPEN_KEY, JSON.stringify(open)); } catch { /* 이번 화면만 */ } }, [open]);
  useEffect(() => { if (focus) document.getElementById(`set-${focus}`)?.scrollIntoView({ block: 'start' }); }, [focus]);
  const toggle = (k: GroupKey, on: boolean) => setOpen(l => (on ? [...new Set([...l, k])] : l.filter(x => x !== k)));
  return { open, toggle };
}

export function SettingsGroup({ id, title, status, warn = false, open, onToggle, children }: { id: GroupKey; title: string; status: ReactNode; warn?: boolean; open: boolean; onToggle: (k: GroupKey, on: boolean) => void; children: ReactNode }) {
  return (
    <details id={`set-${id}`} className="set-group card" open={open} onToggle={e => { const on = (e.currentTarget as HTMLDetailsElement).open; if (on !== open) onToggle(id, on); }}>
      <summary><b>{title}</b><span className={`set-status small${warn ? ' warn' : ''}`}>{status}</span></summary>
      <div className="set-body">{children}</div>
    </details>
  );
}

interface Status { mail: number; mailTotal: number; naver: boolean; coupang: boolean; direction: string; excludes: number; push: boolean | null }
/** 묶음 제목 줄에 보일 상태(읽기만). 하나가 실패해도 나머지는 보인다 */
export function useSettingsStatus(ver: number) {
  const [s, setS] = useState<Partial<Status>>({});
  // 시안 2A: 다른 화면(글감·원고·메일)에서 연결이 바뀌면 다시 읽는다
  const [ext, setExt] = useState(0);
  useConnectionsChanged(useCallback(() => setExt(n => n + 1), []));
  useEffect(() => {
    let alive = true;
    const put = (p: Partial<Status>) => { if (alive) setS(v => ({ ...v, ...p })); };
    api<{ accounts: { connected: boolean }[] }>('/api/connections').then(r => put({ mail: r.accounts.filter(a => a.connected).length, mailTotal: r.accounts.length })).catch(() => {});
    api<{ connected: boolean }>('/api/ideas/trend?topics=').then(r => put({ naver: r.connected })).catch(() => {});
    api<{ connected: boolean }>('/api/coupang/key').then(r => put({ coupang: r.connected })).catch(() => {});
    api<{ direction: { line: string } }>('/api/direction').then(r => put({ direction: r.direction.line })).catch(() => {});
    api<{ excludes: unknown }>('/api/campaigns/plan').then(r => { const e = readExcludes(r.excludes); put({ excludes: e.groups.length + e.words.length }); }).catch(() => {});
    return () => { alive = false; };
  }, [ver, ext]);
  return s;
}

/** 연결 묶음의 네이버 API 키(검색량·상위 글·이미지 검색): 글감 화면과 같은 칸 */
export function NaverKeyBox({ onChanged }: { onChanged: () => void }) {
  const [res, setRes] = useState<{ connected: boolean; from?: 'saved' | 'secret'; can_save?: boolean; trends: [] } | null>(null);
  const load = () => { api<{ connected: boolean; from?: 'saved' | 'secret'; can_save?: boolean }>('/api/ideas/trend?topics=').then(r => setRes({ ...r, trends: [] })).catch(() => setRes({ connected: false, trends: [] })); };
  useEffect(load, []);
  return (
    <section className="set-sub" aria-labelledby="set-naver-title">
      <h3 id="set-naver-title" className="small">네이버 API <span className="muted">· 검색량 그래프·상위 글 참고·사진 찾기</span></h3>
      {res ? <TrendKey inSettings res={res} onChanged={() => { load(); onChanged(); }} /> : <p className="muted small" style={{ margin: 0 }}>확인하는 중…</p>}
    </section>
  );
}

/** 연결 묶음의 쿠팡 파트너스 키: 원고 › 제휴 링크 넣기와 같은 저장소(이 계정만, 암호화) */
export function CoupangKeyBox({ onChanged }: { onChanged: () => void }) {
  const [key, setKey] = useState<{ connected: boolean; from: string | null } | null>(null);
  const [open, setOpen] = useState(false);
  const [access, setAccess] = useState('');
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  useEffect(() => { api<{ connected: boolean; from: string | null }>('/api/coupang/key').then(setKey).catch(() => setKey({ connected: false, from: null })); }, []);
  async function save() {
    setBusy(true); setMsg(null);
    try { setKey(await api('/api/coupang/key', { method: 'PUT', body: { access_key: access, secret_key: secret } })); setAccess(''); setSecret(''); setOpen(false); setMsg({ kind: 'info', text: '쿠팡 파트너스 키를 연결했어요.' }); onChanged(); announceConnections(); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '연결하지 못했어요.' }); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!await askConfirm('화면에서 넣은 쿠팡 파트너스 키를 지울까요?')) return;
    try { setKey(await api('/api/coupang/key', { method: 'DELETE' })); setMsg({ kind: 'info', text: '키를 지웠어요.' }); onChanged(); announceConnections(); } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '지우지 못했어요.' }); }
  }
  return (
    <section className="set-sub" aria-labelledby="set-coupang-title">
      <h3 id="set-coupang-title" className="small">쿠팡 파트너스 <span className="muted">· 상품 찾기·파트너스 링크</span></h3>
      {!key ? <p className="muted small" style={{ margin: 0 }}>확인하는 중…</p> : (
        <div className="ai-row">
          <span className={`tag${key.connected ? ' on' : ''}`}>{key.connected ? '연결됨' : '연결 안 함'}</span>
          {!open && <button type="button" className="btn small" onClick={() => setOpen(true)}>{key.connected ? '키 바꾸기' : '연결'}</button>}
          {key.connected && key.from === 'saved' && <button type="button" className="btn small ghost" onClick={() => { void remove(); }}>지우기</button>}
        </div>
      )}
      {open && (
        <form className="set-key-form" onSubmit={e => { e.preventDefault(); void save(); }}>
          <KeyGuide guide={KEY_GUIDES.coupang} title="쿠팡 파트너스" />
          <label className="small">Access Key<input className="input" name="coupang-access" autoComplete="off" spellCheck={false} value={access} onChange={e => setAccess(e.target.value)} /></label>
          <label className="small">Secret Key<input className="input" name="coupang-secret" type="password" autoComplete="new-password" value={secret} onChange={e => setSecret(e.target.value)} /></label>
          <div className="ai-row"><button type="submit" className="btn small primary" disabled={busy || !access.trim() || !secret.trim()}>{busy ? '확인하는 중…' : '저장'}</button><button type="button" className="btn small ghost" onClick={() => setOpen(false)}>취소</button></div>
        </form>
      )}
      {msg && <p role={msg.kind === 'error' ? 'alert' : 'status'} className={msg.kind === 'error' ? 'error small' : 'muted small'} style={{ margin: 0 }}>{msg.text}</p>}
    </section>
  );
}

/** 네이버 검색광고 API 키(K-A): 키워드 도구의 한 달 검색 수 → 기회 배수·오늘의 키워드. 광고를 안 해도 무료로 받는다 */
export function SearchAdKeyBox({ onChanged }: { onChanged: () => void }) {
  const [key, setKey] = useState<{ connected: boolean; from: string | null; can_save?: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const [customer, setCustomer] = useState('');
  const [access, setAccess] = useState('');
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  useEffect(() => { api<{ connected: boolean; from: string | null; can_save?: boolean }>('/api/ideas/searchad').then(setKey).catch(() => setKey({ connected: false, from: null })); }, []);
  async function save() {
    setBusy(true); setMsg(null);
    try { setKey(await api('/api/ideas/searchad', { method: 'PUT', body: { customer_id: customer, access_license: access, secret_key: secret } })); setCustomer(''); setAccess(''); setSecret(''); setOpen(false); setMsg({ kind: 'info', text: '네이버 검색광고 키를 연결했어요.' }); onChanged(); announceConnections(); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '연결하지 못했어요.' }); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!await askConfirm('화면에서 넣은 네이버 검색광고 키를 지울까요?')) return;
    try { setKey(await api('/api/ideas/searchad', { method: 'DELETE' })); setMsg({ kind: 'info', text: '키를 지웠어요.' }); onChanged(); announceConnections(); } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '지우지 못했어요.' }); }
  }
  return (
    <section className="set-sub" aria-labelledby="set-searchad-title">
      <h3 id="set-searchad-title" className="small">네이버 검색광고 <span className="muted">· 한 달 검색 수·오늘의 키워드</span></h3>
      {!key ? <p className="muted small" style={{ margin: 0 }}>확인하는 중…</p> : (
        <div className="ai-row">
          <span className={`tag${key.connected ? ' on' : ''}`}>{key.connected ? '연결됨' : '연결 안 함'}</span>
          {!open && <button type="button" className="btn small" onClick={() => setOpen(true)}>{key.connected ? '키 바꾸기' : '연결'}</button>}
          {key.connected && key.from === 'saved' && <button type="button" className="btn small ghost" onClick={() => { void remove(); }}>지우기</button>}
        </div>
      )}
      {open && (
        <form className="set-key-form" onSubmit={e => { e.preventDefault(); void save(); }}>
          <KeyGuide guide={KEY_GUIDES.searchad} title="네이버 검색광고" />
          <label className="small">고객 ID(CUSTOMER_ID)<input className="input" name="searchad-customer" inputMode="numeric" autoComplete="off" spellCheck={false} value={customer} onChange={e => setCustomer(e.target.value)} /></label>
          <label className="small">액세스라이선스<input className="input" name="searchad-access" autoComplete="off" spellCheck={false} value={access} onChange={e => setAccess(e.target.value)} /></label>
          <label className="small">비밀키<input className="input" name="searchad-secret" type="password" autoComplete="new-password" value={secret} onChange={e => setSecret(e.target.value)} /></label>
          <span className="muted small">무료예요. 비밀키는 암호화해 이 계정에만 저장해요.</span>
          <div className="ai-row"><button type="submit" className="btn small primary" disabled={busy || !customer.trim() || !access.trim() || !secret.trim() || key?.can_save === false}>{busy ? '저장 중…' : '저장'}</button><button type="button" className="btn small ghost" onClick={() => setOpen(false)}>취소</button></div>
          {key?.can_save === false && <span className="muted small">아직 화면에서는 저장할 수 없어요(서버 암호화 키 없음).</span>}
        </form>
      )}
      {msg && <p role={msg.kind === 'error' ? 'alert' : 'status'} className={msg.kind === 'error' ? 'error small' : 'muted small'} style={{ margin: 0 }}>{msg.text}</p>}
    </section>
  );
}

/** 체험단 묶음: 제외 품목(체험단 찾기와 같은 값)과 지역·분야 요약 */
export function CampaignPrefsBox({ onGoFinder, onChanged }: { onGoFinder: () => void; onChanged: () => void }) {
  const [ex, setEx] = useState<Excludes | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { api<{ excludes: unknown }>('/api/campaigns/plan').then(r => setEx(readExcludes(r.excludes))).catch(() => setEx(emptyExcludes())); }, []);
  async function save(next: Excludes) {
    setEx(next); setErr('');
    try { await api('/api/campaigns/plan', { method: 'PUT', body: { excludes: next } }); onChanged(); } catch (e) { setErr(e instanceof Error ? e.message : '저장하지 못했어요.'); }
  }
  const p = loadPrefs();
  return (
    <div className="set-sub">
      <p className="small" style={{ margin: 0 }}><b>지역·분야</b> {p.region || p.topic ? `${[p.region, p.topic].filter(Boolean).join(' · ')}` : <span className="muted">아직 안 정함</span>} <button type="button" className="link-btn small" onClick={onGoFinder}>체험단 찾기에서 바꾸기 →</button></p>
      {ex ? <ExcludeEditor value={ex} onChange={next => { void save(next); }} /> : <p className="muted small" style={{ margin: 0 }}>불러오는 중…</p>}
      {err && <p role="alert" className="error small" style={{ margin: 0 }}>{err}</p>}
    </div>
  );
}
