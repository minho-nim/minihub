import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, APP_LINKS } from '../../shared/client/api';
import { applyTheme, type Theme } from '../../shared/client/theme';
import { passkeyLogin, passkeySupported } from './passkey';
import { LoginSecurity } from './LoginSecurity';
import { Tomong } from './Tomong';

// 미모티콘 기본 틀(2026-12-06 소유자 "미니어리·미니로그처럼 똑같은 세팅, 로그인도 똑같이").
// 로그인은 미니허브와 같다(아이디·비밀번호는 모든 앱 공용, 긴 코드, 얼굴·지문은 이 주소에서 따로 등록).
// shortcut: 이모티콘 만들기 화면은 아직 없음, 시안 승인 뒤 만든다(docs/EMOTICON_APP_PLAN.md).
interface Me { user: 'C' | 'D'; name: string; theme: Theme }
type State = { kind: 'loading' } | { kind: 'login' } | { kind: 'error'; message: string } | { kind: 'ready'; me: Me };

export default function App() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const load = useCallback(async () => {
    try {
      const me = await api<Me | { user: null }>('/api/me');
      if (me.user) applyTheme((me as Me).theme);
      setState(me.user ? { kind: 'ready', me: me as Me } : { kind: 'login' });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setState({ kind: 'login' });
      else setState({ kind: 'error', message: error instanceof Error ? error.message : '불러오지 못했어요.' });
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (state.kind === 'loading') return <main className="page"><p className="muted" role="status">불러오는 중…</p></main>;
  if (state.kind === 'login') return <Login onDone={load} />;
  if (state.kind === 'error') {
    return (
      <main className="page">
        <div className="card login stack" role="alert">
          <p className="error">{state.message}</p>
          <button className="btn" onClick={() => { setState({ kind: 'loading' }); void load(); }}>다시 시도</button>
        </div>
      </main>
    );
  }
  return <Home me={state.me} onLogout={() => setState({ kind: 'login' })} />;
}

function Home({ me, onLogout }: { me: Me; onLogout: () => void }) {
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    try { await api('/api/logout', { method: 'POST' }); onLogout(); } catch { setBusy(false); }
  }
  return (
    <main className="mimo-main">
      <header className="mimo-top">
        <div className="hello"><Tomong size={48} pose="wave" /><h1>{me.name}님, 반가워요</h1></div>
        <div className="code-row">
          <a className="btn ghost small" href={APP_LINKS.hub}>hub</a>
          <button className="btn ghost small" type="button" onClick={() => { void logout(); }} disabled={busy}>로그아웃</button>
        </div>
      </header>
      <section className="card stack" aria-labelledby="soon-title">
        <h2 id="soon-title" style={{ margin: 0, fontSize: '1.05rem' }}>이모티콘 만들기는 준비 중이에요</h2>
        <p className="muted small" style={{ margin: 0 }}>얼굴·귀·눈·입·동작·글자를 골라 이모티콘을 만드는 화면을 곧 붙여요. 지금은 로그인과 설정만 있어요.</p>
      </section>
      <LoginSecurity />
    </main>
  );
}

const LOGIN_METHOD = 'mimoticon.login.method';
function Login({ onDone }: { onDone: () => void }) {
  // 마지막에 들어온 방법을 기억한다(처음은 아이디). 아이디는 미니허브·미니로그·미니어리와 같다
  const [method, setMethod] = useState<'id' | 'code'>(() => { try { return localStorage.getItem(LOGIN_METHOD) === 'code' ? 'code' : 'id'; } catch { return 'id'; } });
  const [code, setCode] = useState('');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (method === 'code' && !code.trim()) { setError('코드를 입력해 주세요.'); return; }
    if (method === 'id' && (!loginId.trim() || !password)) { setError('아이디와 비밀번호를 입력해 주세요.'); return; }
    setBusy(true); setError('');
    try {
      await api('/api/login', { body: method === 'code' ? { code } : { id: loginId, password } });
      try { localStorage.setItem(LOGIN_METHOD, method); } catch { /* 기억 못 해도 로그인은 된다 */ }
      setCode(''); setPassword('');
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : '로그인하지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  async function withPasskey() {
    setBusy(true); setError('');
    try { if (await passkeyLogin()) onDone(); }
    catch (err) { setError(err instanceof Error ? err.message : '로그인하지 못했어요.'); }
    finally { setBusy(false); }
  }

  return (
    <main className="page">
      <form className="card login stack" onSubmit={submit} noValidate>
        <div className="login-hero">
          <Tomong size={72} pose="wave" bounce />
          <h1 style={{ margin: 0, fontSize: '1.3rem' }}>미모티콘 로그인</h1>
          <p className="muted small" style={{ margin: 0 }}>{method === 'id' ? '미니허브와 같은 아이디로 들어가요' : '긴 코드를 입력해 주세요'}</p>
        </div>
        {passkeySupported() && <button type="button" className="btn" onClick={() => { void withPasskey(); }} disabled={busy}>얼굴·지문으로 들어가기</button>}
        <div className="seg" role="group" aria-label="들어가는 방법">
          <button type="button" aria-pressed={method === 'id'} onClick={() => { setMethod('id'); setError(''); }}>아이디</button>
          <button type="button" aria-pressed={method === 'code'} onClick={() => { setMethod('code'); setError(''); }}>긴 코드</button>
        </div>
        {method === 'id' ? <>
          <div className="field">
            <label htmlFor="login-id">아이디</label>
            <input id="login-id" name="username" className="input" value={loginId} onChange={e => setLoginId(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} />
          </div>
          <div className="field">
            <label htmlFor="login-pw">비밀번호</label>
            <input id="login-pw" name="password" className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" maxLength={64} aria-invalid={!!error} aria-describedby={error ? 'code-error' : 'id-help'} />
            <p id="id-help" className="muted small" style={{ margin: 0 }}>아이디가 없으면 긴 코드로 들어온 뒤 아래 '로그인' 칸에서 만들어요(미니허브·미니로그·미니어리와 같은 아이디).</p>
          </div>
        </> : <>
          <input type="text" name="username" autoComplete="username" value="minihub" readOnly hidden />
          <div className="field">
            <label htmlFor="code">로그인 코드</label>
            <div className="code-row">
              <input id="code" name="password" className="input" type={showCode ? 'text' : 'password'} value={code} onChange={e => setCode(e.target.value)} autoComplete="current-password" autoCapitalize="characters" spellCheck={false} aria-invalid={!!error} aria-describedby={error ? 'code-error' : undefined} />
              <button type="button" className="btn ghost small" onClick={() => setShowCode(v => !v)} aria-pressed={showCode}>{showCode ? '숨기기' : '보기'}</button>
            </div>
          </div>
        </>}
        {error && <p id="code-error" className="error" role="alert">{error}</p>}
        <button className="btn primary" type="submit" disabled={busy}>{busy ? '확인하는 중…' : '로그인'}</button>
      </form>
    </main>
  );
}
