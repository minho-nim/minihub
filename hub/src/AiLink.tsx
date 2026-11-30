import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';

// Claude 연결(시안 4A) + 'AI가 한 일'(시안 4B). 읽기 먼저, 쓰기는 켜야, 지우기는 언제나 안 됨.
interface Scopes { minially: boolean; minilog: boolean; write: boolean }
interface Link { scopes: Scopes; created_at: number; last_used_at: number | null }
interface Action { id: string; at: number; app: 'minially' | 'minilog'; kind: string; summary: string; undone_at: number | null; undoable: boolean }
interface View { link: Link | null; tools: { name: string; title: string; write: boolean }[]; actions: Action[]; url?: string }

const APP_NAME = { minially: '미니어리', minilog: '미니로그' } as const;
const kst = (ms: number) => {
  const d = new Date(ms + 9 * 3600000);
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
};

export function AiLinkPanel() {
  const [v, setV] = useState<View | null>(null);
  const [url, setUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);
  useEffect(() => { api<View>('/api/ai-link').then(setV).catch(e => setMsg({ kind: 'error', text: e instanceof Error ? e.message : '불러오지 못했어요.' })); }, []);

  async function run(path: string, method: string, body?: unknown, done?: string) {
    setBusy(true); setMsg(null);
    try {
      const r = await api<View & { url?: string }>(path, { method, body });
      setV(prev => ({ ...(prev ?? { link: null, tools: [], actions: [] }), ...r }));
      if (r.url) { setUrl(r.url); setCopied(false); }
      if (done) setMsg({ kind: 'info', text: done });
    } catch (e) {
      setMsg({ kind: 'error', text: e instanceof Error ? e.message : '처리하지 못했어요.' });
      api<View>('/api/ai-link').then(setV).catch(() => {});
    } finally { setBusy(false); }
  }
  const scopes = v?.link?.scopes;
  const setScope = (patch: Partial<Scopes>) => {
    if (!scopes || !v?.link) return;
    const next = { ...scopes, ...patch };
    setV({ ...v, link: { ...v.link, scopes: next } }); // 바로 보이게(실패하면 run이 서버 값으로 되돌린다)
    void run('/api/ai-link', 'PUT', { scopes: next }, patch.write === true ? '쓰기를 켰어요. Claude가 넣거나 바꾼 것은 아래에 남아요.' : patch.write === false ? '쓰기를 껐어요.' : undefined);
  };
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setMsg({ kind: 'error', text: '복사하지 못했어요. 주소를 길게 눌러 직접 복사해 주세요.' }); }
  }

  return (
    <section id="ai-link" className="card ai-link" aria-labelledby="ai-link-title">
      <h2 id="ai-link-title" className="section-title">AI 연결(Claude)</h2>
      <p className="muted small" style={{ margin: 0 }}>Claude에게 "이번 주 협찬 마감 정리해 줘", "내일 일정 넣어 줘"를 바로 시킬 수 있어요. 고른 것만 보여 주고, 지우기는 언제나 안 돼요. 메일·계약 금액은 연결하지 않아요.</p>
      {!v && !msg && <p className="muted small">불러오는 중…</p>}
      {v && !v.link && (
        <div className="ai-link-empty">
          <p className="small">아직 연결하지 않았어요. 연결 주소를 만들면 Claude 설정 &gt; 커넥터 &gt; '사용자 지정 커넥터 추가'에 붙여 넣어요.</p>
          <button type="button" className="btn primary" disabled={busy} onClick={() => void run('/api/ai-link', 'POST', { scopes: { minially: true, minilog: true, write: false } }, '연결 주소를 만들었어요. 지금 한 번만 보여요.')}>연결 주소 만들기</button>
        </div>
      )}
      {url && (
        <div className="ai-link-url" role="group" aria-label="새 연결 주소">
          <p className="small"><b>새 연결 주소</b> · 이 화면을 닫으면 다시 볼 수 없어요. 남에게 보여 주지 마세요(주소만 있으면 연결돼요).</p>
          <div className="ai-link-url-row">
            <input className="input" readOnly value={url} aria-label="연결 주소" onFocus={e => e.currentTarget.select()} />
            <button type="button" className="btn" onClick={() => void copy()}>{copied ? '복사했어요' : '주소 복사'}</button>
          </div>
        </div>
      )}
      {v?.link && scopes && (
        <>
          <div className="ai-link-scopes" role="group" aria-label="Claude가 볼 수 있는 것">
            <label className="switch-row"><input type="checkbox" checked={scopes.minially} disabled={busy} onChange={e => setScope({ minially: e.target.checked })} /> <span><b>미니어리</b> 일정·할 일</span></label>
            <label className="switch-row"><input type="checkbox" checked={scopes.minilog} disabled={busy} onChange={e => setScope({ minilog: e.target.checked })} /> <span><b>미니로그</b> 원고·협찬 마감(금액 빼고)</span></label>
            <label className="switch-row write"><input type="checkbox" checked={scopes.write} disabled={busy} onChange={e => setScope({ write: e.target.checked })} /> <span><b>쓰기 허용</b> · 일정·할 일 넣기, 원고 제목 바꾸기 {scopes.write ? <span className="tag on">켜짐</span> : <span className="tag">꺼짐</span>}</span></label>
            <p className="muted small" style={{ margin: 0 }}>지우기는 언제나 안 돼요 · 연결 {kst(v.link.created_at)} · 마지막 사용 {v.link.last_used_at ? kst(v.link.last_used_at) : '아직 없음'}</p>
          </div>
          <details className="ai-link-tools"><summary className="small">Claude가 쓸 수 있는 도구 {v.tools.length}개</summary>
            <ul className="small">{v.tools.map(t => <li key={t.name}>{t.title}{t.write && <span className="tag">쓰기</span>}</li>)}</ul>
          </details>
          <div className="ai-link-actions-row">
            <button type="button" className="btn" disabled={busy} onClick={() => void run('/api/ai-link', 'POST', undefined, '새 주소를 만들었어요. 예전 주소는 이제 쓸 수 없어요.')}>새 주소 만들기</button>
            {confirmOff
              ? <span role="group" aria-label="연결 끊기 확인" className="ai-link-confirm"><span className="small">Claude 연결을 끊을까요?</span><button type="button" className="btn" onClick={() => setConfirmOff(false)}>유지</button><button type="button" className="btn danger" disabled={busy} onClick={() => { setConfirmOff(false); setUrl(''); void run('/api/ai-link', 'DELETE', undefined, '연결을 끊었어요.'); }}>끊기</button></span>
              : <button type="button" className="btn" disabled={busy} onClick={() => setConfirmOff(true)}>연결 끊기</button>}
          </div>
        </>
      )}
      {msg && <p role={msg.kind === 'error' ? 'alert' : 'status'} className={msg.kind === 'error' ? 'error' : 'muted small'}>{msg.text}</p>}
      {v && (
        <div className="ai-done" aria-labelledby="ai-done-title">
          <h3 id="ai-done-title" className="small" style={{ margin: '8px 0 4px' }}>AI가 한 일</h3>
          {v.actions.length === 0
            ? <p className="muted small" style={{ margin: 0 }}>아직 없어요. Claude가 넣거나 바꾼 것은 여기에 남고, 한 번에 되돌릴 수 있어요.</p>
            : <ul className="ai-done-list">
                {v.actions.map(a => (
                  <li key={a.id} className={a.undone_at ? 'undone' : ''}>
                    <span className="ai-done-when muted small">{kst(a.at)}</span>
                    <span className="ai-done-what"><span className="tag">{APP_NAME[a.app]}</span> {a.summary}</span>
                    {a.undone_at
                      ? <span className="muted small">되돌림</span>
                      : <button type="button" className="btn small" disabled={busy} aria-label={`되돌리기: ${a.summary}`} onClick={() => void run(`/api/ai-actions/${a.id}/undo`, 'POST', undefined, '되돌렸어요. 미니어리는 다음 동기화 때 반영돼요.')}>되돌리기</button>}
                  </li>
                ))}
              </ul>}
        </div>
      )}
    </section>
  );
}
