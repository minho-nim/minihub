import { useCallback, useEffect, useState } from 'react';
import { api } from '../../shared/client/api';
import { focusSettings } from './Settings';
import { num, times } from './Keywords';
import { useConnectionsChanged } from './connEvents';

// K-B 오늘의 키워드(2026-12-07 소유자 "KABC ㄱ"): 최근 고른 메인 키워드 주변에서 한 달 검색에 비해 새 글이 적은 말 3개.
// 숫자는 네이버 공개 자료 어림이라 노출·수익을 약속하지 않는다. 누르면 그 키워드를 메인으로 새 원고를 만든다(사람이 누를 때만).
export interface DailyItem { keyword: string; month: number; newMonth: number; perDay: number; ratio: number; rising?: boolean; how?: string }
type Res = { state: 'need_keys'; naver: boolean; searchad: boolean } | { state: 'no_hints' } | { state: 'ready'; daily: { day: string; hints: string[]; items: DailyItem[] } } | { state: 'error'; error: string };

export function DailyKeywords({ onStart, onSettings }: { onStart: (item: DailyItem) => Promise<void>; onSettings: () => void }) {
  const [res, setRes] = useState<Res | null>(null);
  const [busy, setBusy] = useState('');
  const [ver, setVer] = useState(0);
  useConnectionsChanged(useCallback(() => setVer(v => v + 1), []));
  useEffect(() => {
    let alive = true;
    api<Res>('/api/ideas/daily').then(r => { if (alive) setRes(r); }).catch(e => { if (alive) setRes({ state: 'error', error: e instanceof Error ? e.message : '오늘의 키워드를 불러오지 못했어요.' }); });
    return () => { alive = false; };
  }, [ver]);
  const head = <h2 id="t-kw" className="step-title">오늘의 키워드<span className="step-sub">검색에 비해 새 글이 적은 말</span></h2>;
  if (!res) return <section className="card step today-kw" aria-labelledby="t-kw" aria-busy="true">{head}<p className="muted small" style={{ margin: 0 }}>고르는 중…(하루 한 번)</p></section>;
  if (res.state === 'need_keys') {
    return (
      <section className="small muted today-kw-hint" aria-label="오늘의 키워드">
        {res.naver ? '네이버 검색광고 키' : '네이버 API 키와 검색광고 키'}를 넣으면 매일 키워드 3개를 골라 드려요.{' '}
        <button type="button" className="link-btn small" onClick={() => { focusSettings('connect'); onSettings(); }}>설정에서 연결 →</button>
      </section>
    );
  }
  if (res.state === 'no_hints') return <section className="small muted today-kw-hint" aria-label="오늘의 키워드">원고에서 키워드를 한 번 고르면, 그 주변에서 오늘의 키워드 3개를 골라 드려요.</section>;
  if (res.state === 'error') return <section className="small muted today-kw-hint" aria-label="오늘의 키워드" role="status">오늘의 키워드: {res.error}</section>;
  const { items, hints } = res.daily;
  if (!items.length) return <section className="small muted today-kw-hint" aria-label="오늘의 키워드">오늘은 내 주제({hints.join(', ')}) 주변에서 고를 만한 키워드를 찾지 못했어요.</section>;
  return (
    <section className="card step today-kw" aria-labelledby="t-kw">
      {head}
      <ol className="kw-daily">
        {items.map(it => (
          <li key={it.keyword}>
            <div className="kw-daily-top">
              <strong className="kw-word">{it.keyword}</strong>
              <span className="kw-ratio" aria-label={`기회 ${times(it.ratio)}`}>{times(it.ratio)}</span>
            </div>
            <p className="small muted kw-score">한 달 검색 {num(it.month)} · 새 글 하루 {it.perDay >= 10 ? Math.round(it.perDay) : it.perDay}개{it.rising !== undefined ? ` · ${it.rising ? '오르는 중 ↑' : '흐름 그대로'}` : ''}</p>
            {it.how && <p className="small kw-how"><b>쓰는 법</b> {it.how}</p>}
            <button type="button" className="btn small" disabled={!!busy} onClick={() => { setBusy(it.keyword); onStart(it).finally(() => setBusy('')); }}>
              {busy === it.keyword ? '만드는 중…' : '이 키워드로 새 원고'}
            </button>
          </li>
        ))}
      </ol>
      <p className="small muted" style={{ margin: 0 }}>내 주제 {hints.join(', ')} 주변 · 기회 = 한 달 검색 ÷ 한 달 새 글(어림). 노출을 약속하지는 않아요.</p>
    </section>
  );
}
