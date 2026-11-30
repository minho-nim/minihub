import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';

// 내 블로그 방향(묶음 ④ A): 방향 한 줄 + 시리즈. AI 대본·후킹·제휴 상품 추천이 이 방향을 따르고, 글감에 '시리즈로 쓰기' 칩이 생긴다.
export interface Direction { line: string; series: string[] }
const LIMITS = { line: 60, series: 8, name: 20 };

export function useDirection() {
  const [d, setD] = useState<Direction | null>(null);
  useEffect(() => { api<{ direction: Direction }>('/api/direction').then(r => setD(r.direction)).catch(() => setD({ line: '', series: [] })); }, []);
  return [d, setD] as const;
}

export function DirectionCard() {
  const [d, setD] = useDirection();
  const [line, setLine] = useState('');
  const [word, setWord] = useState('');
  const [msg, setMsg] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (d) setLine(d.line); }, [d?.line]); // eslint-disable-line react-hooks/exhaustive-deps
  async function save(next: Direction, done: string) {
    setBusy(true); setMsg(null);
    try { const r = await api<{ direction: Direction }>('/api/direction', { method: 'PUT', body: next }); setD(r.direction); setMsg({ kind: 'info', text: done }); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '저장하지 못했어요.' }); }
    finally { setBusy(false); }
  }
  if (!d) return null;
  const addSeries = () => {
    const w = word.replace(/[<>]/g, '').trim().slice(0, LIMITS.name);
    if (!w || d.series.includes(w) || d.series.length >= LIMITS.series) return;
    setWord(''); void save({ ...d, series: [...d.series, w] }, `'${w}' 시리즈를 더했어요. 글감에서 바로 쓸 수 있어요.`);
  };
  return (
    <section className="card step" aria-labelledby="direction-title">
      <h2 id="direction-title" className="step-title">내 블로그 방향</h2>
      <p className="muted small" style={{ margin: 0 }}>누구에게 어떤 걸 추천하는 블로그인지 한 줄로 정해 두면, AI가 쓰는 대본·첫 문장·상품 추천이 이 방향을 따라요.</p>
      <form className="url-import-row" onSubmit={e => { e.preventDefault(); void save({ ...d, line: line.trim() }, '방향을 저장했어요.'); }}>
        <label className="sr-only" htmlFor="dir-line">블로그 방향 한 줄</label>
        <input id="dir-line" className="input" autoComplete="off" maxLength={LIMITS.line} placeholder="예: 40대 자기관리템을 솔직하게" value={line} onChange={e => setLine(e.target.value)} />
        <button type="submit" className="btn small primary" disabled={busy || line.trim() === d.line}>저장</button>
      </form>
      <div className="chip-row" role="group" aria-label="시리즈">
        <span className="small"><b>시리즈</b></span>
        {d.series.map(s => <span key={s} className="chip">{s}<button type="button" className="link-btn small" style={{ padding: '0 2px', textDecoration: 'none' }} aria-label={`시리즈 '${s}' 빼기`} onClick={() => { void save({ ...d, series: d.series.filter(x => x !== s) }, `'${s}' 시리즈를 뺐어요.`); }}>×</button></span>)}
      </div>
      <div className="url-import-row">
        <label className="sr-only" htmlFor="dir-series">시리즈 이름</label>
        <input id="dir-series" className="input" autoComplete="off" maxLength={LIMITS.name} placeholder="예: 출근 가방 털기" value={word} onChange={e => setWord(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addSeries(); } }} />
        <button type="button" className="btn small" disabled={busy || !word.trim() || d.series.length >= LIMITS.series} onClick={addSeries}>+ 더하기</button>
      </div>
      {msg && <p role={msg.kind === 'error' ? 'alert' : 'status'} className={msg.kind === 'error' ? 'error small' : 'muted small'} style={{ margin: 0 }}>{msg.text}</p>}
    </section>
  );
}

/** 글감 화면: 시리즈로 쓰기 칩(누르면 '[시리즈] ' 제목으로 새 원고) */
export function SeriesChips({ onUse }: { onUse: (series: string) => void }) {
  const [d] = useDirection();
  if (!d || !d.series.length) return null;
  return (
    <div className="chip-row series-row" role="group" aria-label="시리즈로 쓰기">
      <span className="small"><b>시리즈로 쓰기</b></span>
      {d.series.map(s => <button key={s} type="button" className="chip-btn" onClick={() => onUse(s)}>{s}</button>)}
    </div>
  );
}
