import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';

// 출시 준비 O1·O2: 문의·의견 보내기와 내가 보낸 것·화면 오류 기록(본인 것만). 앱이 대신 메일을 보내지 않고 우리 서버에만 남긴다.
interface Report { id: string; app: string; kind: 'error' | 'feedback'; at: number; text: string; where: string; version: string }
const APP_NAME: Record<string, string> = { minilog: '미니로그', hub: '미니허브', minially: '미니어리' };
const KST = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const buildLabel = () => `v${__APP_RELEASE__} · 빌드 ${__APP_COMMIT__} · ${__APP_BUILT__}`;

export function FeedbackBox() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const [sent, setSent] = useState<Report[] | null>(null);
  const load = () => { api<{ reports: Report[] }>('/api/reports?kind=feedback').then(d => setSent(d.reports)).catch(() => setSent([])); };
  useEffect(load, []);
  async function send() {
    setBusy(true); setMsg(null);
    try {
      await api('/api/reports', { method: 'POST', body: { kind: 'feedback', text, where: location.hash || '/', version: buildLabel() } });
      setText(''); setMsg({ kind: 'info', text: '보냈어요. 고맙습니다! 읽고 반영할게요.' }); load();
    } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '보내지 못했어요.' }); }
    finally { setBusy(false); }
  }
  return (
    <section className="report-box" aria-labelledby="fb-title">
      <h3 id="fb-title" className="small" style={{ margin: 0 }}>문의·의견 보내기</h3>
      <p className="muted small" style={{ margin: 0 }}>불편한 점, 바라는 기능, 고장 난 곳을 적어 주세요. 비밀번호·키는 적지 마세요.</p>
      <form onSubmit={e => { e.preventDefault(); void send(); }} className="report-form">
        <label htmlFor="fb-text" className="sr-only">문의·의견</label>
        <textarea id="fb-text" className="textarea" rows={3} maxLength={500} value={text} placeholder="예: 휴대폰에서 사진 순서 바꾸기가 어려워요" onChange={e => setText(e.target.value)} />
        <div className="ai-row"><button type="submit" className="btn primary" disabled={busy || !text.trim()}>{busy ? '보내는 중…' : '보내기'}</button><span className="muted small">{text.length}/500</span></div>
      </form>
      {msg && <p role={msg.kind === 'error' ? 'alert' : 'status'} className={msg.kind === 'error' ? 'error small' : 'muted small'} style={{ margin: 0 }}>{msg.text}</p>}
      {sent && sent.length > 0 && (
        <details className="report-list"><summary className="small">내가 보낸 것 {sent.length}개</summary>
          <ul>{sent.map(r => <li key={r.id}><span className="muted small">{KST.format(r.at)} · {APP_NAME[r.app] ?? r.app}</span><span className="small">{r.text}</span></li>)}</ul>
        </details>
      )}
    </section>
  );
}

/** 화면 오류 기록(내 것만): 앱이 자동으로 남긴 것 */
export function ErrorLogBox() {
  const [list, setList] = useState<Report[] | null>(null);
  useEffect(() => { api<{ reports: Report[] }>('/api/reports?kind=error').then(d => setList(d.reports)).catch(() => setList([])); }, []);
  return (
    <section className="report-box" aria-labelledby="el-title">
      <h3 id="el-title" className="small" style={{ margin: 0 }}>화면 오류 기록 <span className="muted">· 앱이 자동으로 남긴 것(내 것만)</span></h3>
      {list === null ? <p className="muted small" style={{ margin: 0 }}>불러오는 중…</p> : list.length === 0 ? <p className="muted small" style={{ margin: 0 }}>기록된 오류가 없어요.</p> : (
        <ul className="report-list-plain">{list.slice(0, 20).map(r => <li key={r.id}><span className="muted small">{KST.format(r.at)} · {APP_NAME[r.app] ?? r.app} · {r.where} · {r.version}</span><span className="small report-err">{r.text}</span></li>)}</ul>
      )}
    </section>
  );
}
