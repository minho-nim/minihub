import { KeyGuide, KEY_GUIDES } from './KeyGuide';
import { useEffect, useState } from 'react';
import { askConfirm } from './confirm';
import { api } from '../../shared/client/api';
import { announceConnections, SYNCED_NOTE } from './connEvents';

// 네이버 검색량(소유자 결정 2026-11-30, 시안 5B 기반 + 5A): 계정마다 자기 네이버 API 키.
// 키가 있으면 주제마다 최근 12주 검색량(상대값) 막대 + '오르는 중', 없으면 데이터랩 바로가기(검색어 복사 후 열기).
export interface TrendPoint { period: string; ratio: number }
export interface Trend { topic: string; points: TrendPoint[]; rising: boolean }
interface TrendRes { connected: boolean; from?: 'saved' | 'secret'; can_save?: boolean; trends: Trend[]; error?: string }
const DATALAB = 'https://datalab.naver.com/keyword/trendSearch.naver';

export function useTrends(topics: string[]) {
  const [res, setRes] = useState<TrendRes | null>(null);
  const [error, setError] = useState('');
  const key = topics.slice(0, 5).join(',');
  const load = () => {
    setError('');
    api<TrendRes>(`/api/ideas/trend?topics=${encodeURIComponent(key)}`).then(setRes).catch(e => { setError(e instanceof Error ? e.message : '검색량을 불러오지 못했어요.'); setRes(r => r ?? { connected: true, trends: [] }); });
  };
  useEffect(() => { if (key) load(); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return { res, error, reload: load };
}

export function TrendBars({ trend }: { trend: Trend }) {
  if (!trend.points.length) return <span className="muted small">검색량 자료가 없어요</span>;
  const max = Math.max(1, ...trend.points.map(p => p.ratio));
  return (
    <span className="trend" role="img" aria-label={`${trend.topic} 최근 ${trend.points.length}주 검색량${trend.rising ? ', 오르는 중' : ''}`}>
      <span className="trend-bars" aria-hidden="true">{trend.points.map(p => <i key={p.period} style={{ height: `${Math.max(6, (p.ratio / max) * 100)}%` }} />)}</span>
      {trend.rising && <span className="trend-up small">오르는 중</span>}
    </span>
  );
}

/** 키가 없을 때: 검색어를 복사하고 데이터랩을 연다(데이터랩은 주소로 검색어를 넘길 수 없어 붙여 넣기) */
export function DatalabLink({ topic }: { topic: string }) {
  const [done, setDone] = useState(false);
  return (
    <a className="datalab-link small" href={DATALAB} target="_blank" rel="noopener noreferrer" aria-label={`${topic} 데이터랩에서 보기(검색어 복사)`}
      onClick={() => { navigator.clipboard?.writeText(topic).then(() => setDone(true)).catch(() => {}); }}>
      {done ? '복사됨 · 데이터랩' : '데이터랩에서 보기'}
    </a>
  );
}

export function TrendKey({ res, onChanged, inSettings = false }: { res: TrendRes | null; onChanged: () => void; inSettings?: boolean }) {
  const [open, setOpen] = useState(false);
  const [id, setId] = useState('');
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  if (!res) return null;
  async function save() {
    setBusy(true); setMsg(null);
    try { await api('/api/ideas/trend', { method: 'PUT', body: { client_id: id, client_secret: secret } }); setId(''); setSecret(''); setOpen(false); setMsg({ kind: 'info', text: `이 계정의 네이버 API 키를 저장했어요.${inSettings ? '' : SYNCED_NOTE}` }); onChanged(); announceConnections(); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '저장하지 못했어요.' }); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!await askConfirm('화면에서 넣은 네이버 API 키를 지울까요? 관리자가 넣어 둔 키가 있으면 그 키를 써요.')) return;
    try { await api('/api/ideas/trend', { method: 'DELETE' }); setMsg({ kind: 'info', text: '키를 지웠어요.' }); onChanged(); announceConnections(); } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '지우지 못했어요.' }); }
  }
  return (
    <div className="trend-key" role="group" aria-label="네이버 검색량 키">
      {res.connected
        ? <p className="muted small" style={{ margin: 0 }}>네이버 검색량: 이 계정 키로 보는 중({res.from === 'saved' ? '화면에서 넣은 키' : '관리자가 넣은 키'}) · 숫자는 가장 많은 주 = 100인 상대값{res.from === 'saved' && <> · <button type="button" className="link-btn small" onClick={() => { void remove(); }}>키 지우기</button></>}</p>
        : <div className="kit-buttons"><span className="muted small">네이버 API 키를 넣으면 주제마다 검색량 그래프를 보여 줘요(계정마다 자기 키).</span><button type="button" className="btn small" aria-expanded={open} onClick={() => setOpen(v => !v)}>{open ? '닫기' : '키 넣기'}</button></div>}
      {open && !res.connected && (
        <div className="trend-form">
          <KeyGuide guide={KEY_GUIDES.trend} title="네이버 API" />
          {/* 브라우저가 미니로그 로그인 아이디·비밀번호를 여기 채우지 않게(2026-12-18 실제로 채워짐): 이름을 따로 두고 비밀은 new-password */}
          <label className="small" htmlFor="tk-id">Client ID</label>
          <input id="tk-id" name="naver-client-id" className="input" autoComplete="off" spellCheck={false} value={id} onChange={e => setId(e.target.value)} />
          <label className="small" htmlFor="tk-secret">Client Secret</label>
          <input id="tk-secret" name="naver-client-secret" className="input" type="password" autoComplete="new-password" value={secret} onChange={e => setSecret(e.target.value)} />
          <span className="muted small">비밀은 암호화해 이 계정에만 저장해요.</span>
          <div className="kit-buttons"><button type="button" className="btn small primary" disabled={busy || !id.trim() || !secret.trim() || res.can_save === false} onClick={() => { void save(); }}>{busy ? '저장 중…' : '저장'}</button>{res.can_save === false && <span className="muted small">아직 화면에서는 저장할 수 없어요. 관리자에게 네이버 키를 넣어 달라고 부탁해 주세요.</span>}</div>
        </div>
      )}
      {msg && <p className={msg.kind === 'error' ? 'error' : 'muted small'} role={msg.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{msg.text}</p>}
    </div>
  );
}
