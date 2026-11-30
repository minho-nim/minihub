import { useState } from 'react';
import { useNameOf } from './names';

// 도우미 사용(소유자 결정 2026-11-30, 시안 3A+3B): 사람별 표 + 기능별 막대·한 줄 평. 숫자만(글·일정 내용 없음).
export interface HelperMonth { month: string; rows: { key: string; label: string; app: string; counts: Record<string, number> }[] }

export function Helpers({ months, users }: { months: HelperMonth[]; users: string[] }) {
  const nameOf = useNameOf();
  const [i, setI] = useState(0);
  const m = months[i];
  if (!m) return null;
  const totals = m.rows.map(r => ({ r, n: users.reduce((s, u) => s + (r.counts[u] ?? 0), 0) }));
  const max = Math.max(1, ...totals.map(t => t.n));
  const top = [...totals].sort((a, b) => b.n - a.n)[0];
  let comment = '아직 쓴 도우미가 없어요.';
  if (top && top.n > 0) {
    const [a, b] = users.map(u => ({ u, n: top.r.counts[u] ?? 0 })).sort((x, y) => y.n - x.n);
    const more = !b ? '' : b.n === 0 ? ` ${nameOf(a.u)}만 썼어요.` : a.n === b.n ? ' 두 사람이 비슷하게 썼어요.' : ` ${nameOf(a.u)}이(가) ${nameOf(b.u)}보다 ${Math.round((a.n / b.n) * 10) / 10}배 많이 썼어요.`;
    comment = `${top.r.label}을(를) 가장 많이 썼어요(${top.n}번).${more}`;
  }
  const label = (mm: string) => `${Number(mm.slice(5))}월`;
  return (
    <section className="card helpers" aria-labelledby="helpers-title">
      <div className="helpers-head">
        <h2 id="helpers-title" className="section-title" style={{ margin: 0 }}>도우미 사용</h2>
        <div className="seg" role="radiogroup" aria-label="도우미 사용 달">
          {months.map((x, k) => <button key={x.month} type="button" role="radio" aria-checked={k === i} onClick={() => setI(k)}>{k === 0 ? '이번 달' : '지난달'} <span className="muted small">{label(x.month)}</span></button>)}
        </div>
      </div>
      <div className="table-wrap">
        <table className="helpers-table" aria-label={`${label(m.month)} 도우미 사람별 사용`}>
          <thead><tr><th scope="col">도우미</th>{users.map(u => <th key={u} scope="col">{nameOf(u)}</th>)}</tr></thead>
          <tbody>{m.rows.map(r => <tr key={r.key}><th scope="row">{r.label} <span className="muted small">{r.app}</span></th>{users.map(u => <td key={u} className="num">{(r.counts[u] ?? 0).toLocaleString('ko-KR')}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <ul className="helpers-bars" aria-label={`${label(m.month)} 도우미 합계`}>
        {totals.map(t => <li key={t.r.key}><span className="hb-l small">{t.r.label}</span><span className="hb-bar" aria-hidden="true"><i style={{ width: `${(t.n / max) * 100}%` }} /></span><span className="hb-n small">{t.n}</span></li>)}
      </ul>
      <p className="small" role="note" style={{ margin: 0 }}>{comment}</p>
    </section>
  );
}
