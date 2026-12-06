import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../../shared/client/api';

export type Account = 'C' | 'D';
type State = Account | 'guest' | 'loading' | 'error';

export function AccountGate({ children }: { children: (user: Account, logout: () => void) => ReactNode }) {
  const [state, setState] = useState<State>('loading');
  const [mode, setMode] = useState<'code' | 'id'>('code');
  const [message, setMessage] = useState('');
  const [fields, setFields] = useState({ code: '', id: '', password: '' });
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const { user } = await api<{ user: Account | null }>('/api/me');
      if (user !== null && user !== 'C' && user !== 'D') throw new Error('로그인 서버 연결을 확인해 주세요.');
      setState(user ?? 'guest');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '로그인 상태를 확인하지 못했어요.');
      setState('error');
    }
  }

  useEffect(() => { void load(); }, []);

  async function login(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await api('/api/login', { body: mode === 'code' ? { code: fields.code } : { id: fields.id, password: fields.password } });
      setFields({ code: '', id: '', password: '' });
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '로그인하지 못했어요.');
    } finally { setBusy(false); }
  }

  async function logout() {
    setMessage('');
    try {
      await api('/api/logout', { method: 'POST' });
      setState('guest');
    } catch {
      setMessage('로그아웃하지 못했어요. 다시 시도해 주세요.');
    }
  }

  if (state === 'C' || state === 'D') return <>{message && <p role="alert">{message}</p>}{children(state, () => void logout())}</>;
  return (
    <main className="page">
      <div className="card login stack">
        <h1>미모티콘</h1>
        {state === 'loading' && <p role="status">로그인 상태를 확인하고 있어요.</p>}
        {message && <p role="alert" className="error">{message}</p>}
        {state === 'error' && <button className="btn" onClick={() => { setState('loading'); void load(); }}>다시 확인</button>}
        {state === 'guest' && <>
          <p>미니허브에서 쓰는 계정으로 들어와요.</p>
          <div className="actions" aria-label="로그인 방법">
            <button className="btn" aria-pressed={mode === 'code'} onClick={() => setMode('code')}>긴 코드</button>
            <button className="btn" aria-pressed={mode === 'id'} onClick={() => setMode('id')}>아이디와 비밀번호</button>
          </div>
          <form className="stack" onSubmit={login}>
            {mode === 'code' ? <label className="field">로그인 코드<input className="input" value={fields.code} required maxLength={100}
              onChange={event => setFields({ ...fields, code: event.target.value })} /></label> : <>
              <label className="field">아이디<input className="input" autoComplete="username" required maxLength={40}
                value={fields.id} onChange={event => setFields({ ...fields, id: event.target.value })} /></label>
              <label className="field">비밀번호<input className="input" type="password" autoComplete="current-password" required maxLength={64}
                value={fields.password} onChange={event => setFields({ ...fields, password: event.target.value })} /></label>
            </>}
            <button className="btn primary" disabled={busy}>로그인</button>
          </form>
        </>}
      </div>
    </main>
  );
}
