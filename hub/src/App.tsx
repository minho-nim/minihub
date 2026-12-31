import { Haruchi, HaruchiLogin } from './Haruchi';
import clawIcon from '../../minoclaw/assets/minoclaw.svg';
import { useCallback, useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react';
import { CommandPalette, openPalette, type Command } from './CommandPalette';
import { Skeleton } from './Skeleton';
import { BarList, Columns, Donut } from './Charts';
import { AI_ERROR_LABEL, AI_TASK_LABEL } from '../../shared/client/aiLabels';
import { api, ApiError, beginLogout, APP_LABELS, APP_LINKS, formatNumber, type UsageRow } from '../../shared/client/api';
import { Tomong, Signature } from './Tomong';
import { NavIcon } from './NavIcon';
import { Monthly } from './Monthly';
import { HistoryCompare } from './History';
import { SettingsBoard } from './SettingsBoard';
import { ErrorBoundary } from './ErrorBoundary';
import { NamesContext, useNameOf } from './names';
import { Helpers, type HelperMonth } from './Helpers';
import { applyTheme, type Theme } from '../../shared/client/theme';
import { passkeyLogin, passkeySupported } from './passkey';

interface Me {
  minoclaw?: { play: number; win: number; scan: number };
  mimoticon?: { made: number; exports: number };
  user: 'C' | 'D';
  name: string;
  theme: Theme;
  names: Record<string, string>;
  gemini: { connected: boolean };
  usage: { since: string; apps: UsageRow[] };
}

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

  if (state.kind === 'loading') return <main className="page"><Skeleton rows={2} /></main>;
  const logRequest = location.origin === APP_LINKS.hub && /^#minilog(-login)?\/([a-f0-9]{64})$/.exec(location.hash);
  if (logRequest && (state.kind === 'ready' || (state.kind === 'login' && !logRequest[1]))) {
    return <LogReturn challenge={logRequest[2]} active={state.kind === 'ready'} />;
  }
  if (state.kind === 'login' && location.origin === APP_LINKS.hub && /^#haruchi-resume\/[a-f0-9]{64}$/.test(location.hash)) {
    return <WalletReturn />;
  }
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
  const me = state.me;
  const request = /^#haruchi(-login|-resume)?\/([a-f0-9]{64})$/.exec(location.hash);
  if (request) return <HaruchiLogin user={me.user} name={me.name} resume={!!request[1]} challenge={request[2]} />;
  return (
    <NamesContext.Provider value={me.names}>
      <Home me={me} onLogout={() => setState({ kind: 'login' })} onMe={next => setState({ kind: 'ready', me: { ...me, ...next, names: { ...me.names, [me.user]: next.name ?? me.name } } })} />
    </NamesContext.Provider>
  );
}

const LOGIN_METHOD = 'hub.login.method';
function Login({ onDone }: { onDone: () => void }) {
  // 마지막에 들어온 방법을 기억한다(처음은 긴 코드). 아이디·얼굴·지문은 설정 > 로그인에서 정한다(아이디는 세 앱이 같다)
  const [method, setMethod] = useState<'id' | 'code'>(() => { try { return localStorage.getItem(LOGIN_METHOD) === 'id' ? 'id' : 'code'; } catch { return 'code'; } });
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
    setBusy(true);
    setError('');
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
          <Tomong kind="hub" size={88} pose="wave" bounce />
          <h1 className="sr-only">미니허브 로그인</h1>
          <Signature kind="hub" word="hub" size={22} tomong={0} />
          <p className="hand login-line">{method === 'id' ? '아이디로 들어가요' : '코드를 입력해 주세요'}</p>
        </div>
        {method === 'id' ? <>
          <div className="field">
            <label htmlFor="login-id">아이디</label>
            <input id="login-id" name="username" className="input" value={loginId} onChange={e => setLoginId(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} />
          </div>
          <div className="field">
            <label htmlFor="login-pw">비밀번호</label>
            <input id="login-pw" name="password" className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" maxLength={64} aria-invalid={!!error} aria-describedby={error ? 'code-error' : 'id-help'} />
            <p id="id-help" className="muted small" style={{ margin: 0 }}>아이디는 설정 &gt; 로그인에서 정해요(미니로그·미니어리와 같은 아이디).</p>
          </div>
        </> : <>
          {/* 브라우저 비밀번호 저장(이 기기에 코드 기억)을 쓰도록: 숨은 사용자 칸 + 비밀번호 칸 */}
          <input type="text" name="username" autoComplete="username" value="minihub" readOnly hidden />
          <div className="field">
            <label htmlFor="code">로그인 코드</label>
            <div className="code-row">
              <input id="code" name="password" className="input" type={showCode ? 'text' : 'password'} value={code} onChange={e => setCode(e.target.value)} autoComplete="current-password" autoCapitalize="characters" spellCheck={false} aria-invalid={!!error} aria-describedby={error ? 'code-error' : 'code-help'} />
              <button type="button" className="btn ghost small" onClick={() => setShowCode(v => !v)} aria-pressed={showCode}>{showCode ? '숨기기' : '보기'}</button>
            </div>
            <p id="code-help" className="muted small" style={{ margin: 0 }}>브라우저가 "비밀번호 저장"을 물으면 저장하세요. 다음부터 이 기기에서 자동으로 채워져요.</p>
          </div>
        </>}
        <p className="muted small" style={{ margin: 0 }}>로그아웃할 때까지 이 기기에서 로그인 상태를 유지해요.</p>
        {error && <p id="code-error" className="error" role="alert">{error}</p>}
        <button className="btn primary" type="submit" disabled={busy}>{busy ? '확인하는 중…' : '로그인'}</button>
        {passkeySupported() && <button type="button" className="btn" onClick={() => { void withPasskey(); }} disabled={busy}>Face ID · 지문으로 로그인</button>}
        {/* 2026-12-31 소유자 구조: 로그인 → Face ID → 아래에 다른 방법. 회원가입은 아직 없어 보류(버튼 자리 비움) */}
        <div className="login-switch" role="group" aria-label="들어가는 방법">
          <button type="button" className="btn ghost" onClick={() => { setMethod(method === 'id' ? 'code' : 'id'); setError(''); }}>{method === 'id' ? '코드 로그인' : '아이디 로그인'}</button>
        </div>
      </form>
    </main>
  );
}

interface Overview {
  since: string;
  users: { user: string; gemini_connected: boolean }[];
  usage: (UsageRow & { user: string; model: string; task: string })[];
  errors: { app: string; error_code: string; count: number }[];
  minilog_published: { user: string; count: number }[];
  /** 이번 주(월~일, 한국 시간) 게시 글 수 */
  minilog_week?: { user: string; count: number }[];
  /** 이번 달 다른 곳(인스타·스레드·X)에 올렸다고 체크한 수 */
  minilog_shares?: { user: string; count: number }[];
  /** 미니로그 글 종류별 원고 수(계정 기반, 많은 순) */
  minilog_types?: { user: string; type: string; label: string; count: number }[];
  /** 도우미 사용(이번 달·지난달, 사람별 숫자) */
  helpers?: HelperMonth[];
  /** 오늘(한국 시간) 사람·모델별 Gemini 호출 수와 한도 오류 수 */
  today?: { user: string; model: string; calls: number; limited: number }[];
  /** 다른 앱 이번 달 사람별 횟수(미노클로·미모티콘) */
  apps?: { user: string; claw_play: number; claw_win: number; claw_scan: number; moticon_made: number; moticon_exports: number }[];
  revenue: {
    month: string;
    months: { month: string; total: number }[];
    users: { user: string; this_month: number; open_count: number; open_total: number }[];
    upcoming: { user: string; brand: string; title: string; deadline: string; status: string; amount: number }[];
  };
}
const won = (n: number) => `${formatNumber(n)}원`;
const CAMPAIGN_STATUS: Record<string, string> = { proposed: '제안 받음', in_progress: '진행 중', posted: '게시 완료' };
function dDay(deadline: string) {
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const diff = Math.round((Date.parse(`${deadline}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  return diff === 0 ? 'D-day' : `D-${diff}`;
}
type Scope = 'all' | 'me';
const SCOPE_KEY = 'minihub.scope';
function savedScope(): Scope {
  try { return localStorage.getItem(SCOPE_KEY) === 'me' ? 'me' : 'all'; } catch { return 'all'; }
}

function sum<T>(rows: T[], pick: (row: T) => number) { return rows.reduce((n, row) => n + pick(row), 0); }

/** 통합 대시보드 숫자: 한 번 불러와 한눈에·비교 두 보기가 같이 쓴다 */
function useOverview(on: boolean) {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!on || data) return;
    api<Overview>('/api/overview').then(setData).catch(e => setError(e instanceof Error ? e.message : '불러오지 못했어요.'));
  }, [on, data]);
  return { data, error };
}

function summarize(data: Overview, nameOf: (u: string) => string) {
  const tokens = (r: UsageRow) => r.input_tokens + r.output_tokens;
  const users = data.users.map(u => {
    const rows = data.usage.filter(r => r.user === u.user);
    const rev = data.revenue.users.find(r => r.user === u.user);
    return { ...u, calls: sum(rows, r => r.calls), tokens: sum(rows, tokens), errors: sum(rows, r => r.errors), published: data.minilog_published.find(p => p.user === u.user)?.count ?? 0, week: data.minilog_week?.find(p => p.user === u.user)?.count ?? 0, shares: data.minilog_shares?.find(p => p.user === u.user)?.count ?? 0, types: (data.minilog_types ?? []).filter(t => t.user === u.user).slice(0, 3), revenue: rev?.this_month ?? 0, openCount: rev?.open_count ?? 0, openTotal: rev?.open_total ?? 0 };
  });
  const apps = [...new Set(data.usage.map(r => r.app))].map(app => {
    const rows = data.usage.filter(r => r.app === app);
    return { app, calls: sum(rows, r => r.calls), errors: sum(rows, r => r.errors), input_tokens: sum(rows, r => r.input_tokens), output_tokens: sum(rows, r => r.output_tokens) };
  });
  const byModelTask = new Map<string, { model: string; task: string; calls: number; tokens: number }>();
  for (const r of data.usage) {
    const key = `${r.model}·${r.task}`;
    const cur = byModelTask.get(key) ?? { model: r.model, task: r.task, calls: 0, tokens: 0 };
    cur.calls += r.calls; cur.tokens += tokens(r);
    byModelTask.set(key, cur);
  }
  const errorCodes = new Map<string, number>();
  for (const e of data.errors) errorCodes.set(e.error_code, (errorCodes.get(e.error_code) ?? 0) + e.count);
  const total = { calls: sum(users, u => u.calls), tokens: sum(users, u => u.tokens), errors: sum(users, u => u.errors) };
  const connected = users.filter(u => u.gemini_connected).length;
  const fixes = [
    ...users.filter(u => !u.gemini_connected).map(u => ({ text: `${nameOf(u.user)} Gemini 연결 안 됨`, href: '#settings', link: '연결 방법' })),
    ...users.filter(u => u.errors > 0).map(u => ({ text: `${nameOf(u.user)} 이번 달 AI 오류 ${formatNumber(u.errors)}번`, href: '', link: '' })),
  ];
  return { users, apps, byModelTask, errorCodes, total, connected, fixes, tokens };
}

// '비교'의 다른 앱 표(줄 = 항목, 칸 = 사람: 휴대폰에서도 머리글이 꺾이지 않게)
type OtherAppKey = 'claw_play' | 'claw_win' | 'claw_scan' | 'moticon_made' | 'moticon_exports';
const OTHER_APP_ROWS: { key: OtherAppKey; label: string; unit: string }[] = [
  { key: 'claw_play', label: '미노클로 플레이', unit: '번' },
  { key: 'claw_win', label: '미노클로 획득', unit: '개' },
  { key: 'claw_scan', label: '미노클로 스캔', unit: '번' },
  { key: 'moticon_made', label: '미모티콘 캐릭터', unit: '개' },
  { key: 'moticon_exports', label: '미모티콘 내보내기', unit: '번' },
];

type OverviewProps = { data: Overview | null; error: string; month: number };
function OverviewWait({ data, error }: { data: Overview | null; error: string }) {
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!data) return <p className="muted small" role="status">전체 숫자를 불러오는 중…</p>;
  return null;
}

/** 한눈에: 눈에 띄는 것 3가지 + 숫자 4칸 + 손볼 것 */
function OverviewTop({ data, error, month, onUsage, onCompare }: OverviewProps & { onUsage: () => void; onCompare: () => void }) {
  const nameOf = useNameOf();
  if (!data) return <OverviewWait data={data} error={error} />;
  const { users, total, connected, fixes } = summarize(data, nameOf);
  return (
    <>
      <Highlights data={data} month={month} onCompare={onCompare} onUsage={onUsage} />
      <div className="kpis">
        {/* 앞에는 글·돈(하는 일), AI 숫자는 한 칸으로(토큰·오류는 작은 글씨) */}
        <div className="card kpi"><span className="label">{month}월 게시 글</span><span className="value">{formatNumber(sum(users, u => u.published))}개</span><span className="hint">이번 주 {formatNumber(sum(users, u => u.week))}편</span></div>
        <div className="card kpi"><span className="label">{month}월 받은 금액</span><span className="value">{won(sum(users, u => u.revenue))}</span><span className="hint">받을 금액 {won(sum(users, u => u.openTotal))}</span></div>
        <div className="card kpi"><span className="label">{month}월 전체 AI 호출<button type="button" className="kpi-more" onClick={onUsage}>자세히 ›</button></span><span className="value">{formatNumber(total.calls)}</span><span className={`hint${total.errors ? ' off' : ''}`}>토큰 {formatNumber(total.tokens)} · 오류 {formatNumber(total.errors)}</span></div>
        <div className={`card kpi${connected === users.length ? ' sig' : ''}`}><span className="label">Gemini 연결</span><span className="value">{connected}/{users.length}</span><span className="hint">{users.filter(u => !u.gemini_connected).map(u => `${nameOf(u.user)} 연결 안 됨`).join(', ') || '모두 연결됨'}</span></div>
      </div>

      {/* 손볼 것: 연결 안 된 키·이번 달 오류를 맨 위에(없으면 한 줄로 괜찮다고) */}
      <div className={`card fixit${fixes.length ? '' : ' fine'}`} role="status" aria-label="손볼 것">
        <b>{fixes.length ? `손볼 것 ${fixes.length}개` : '손볼 것 없음'}</b>
        {fixes.length ? <ul>{fixes.map(f => <li key={f.text}>{f.text}{f.href && <> · <a href={f.href}>{f.link}</a></>}</li>)}</ul> : <span className="muted small">연결·오류 모두 괜찮아요.</span>}
      </div>

    </>
  );
}

/** 비교: C·D 나란히 + 사람별 표·도우미·오늘 Gemini·수익·앱별·모델별 */
function OverviewCompare({ data, error, month }: OverviewProps) {
  const nameOf = useNameOf();
  // 미니로그 'AI 한도' 안내에서 #today-usage로 오면 숫자가 온 뒤 '오늘 Gemini 사용' 칸으로 내려간다
  useEffect(() => { if (data && window.location.hash === '#today-usage') window.setTimeout(() => document.getElementById('today-usage')?.scrollIntoView({ block: 'start' }), 50); }, [data]);
  if (!data) return <OverviewWait data={data} error={error} />;
  const { users, apps, byModelTask, errorCodes, total, tokens } = summarize(data, nameOf);
  return (
    <>
      <PairCards users={users} month={month} />
      <section className="card" aria-labelledby="users-title">
        <h2 id="users-title" className="section-title">{month}월 {users.length === 2 ? 'AI·자주 쓰는 글' : '사용자별'}</h2>
        {total.tokens > 0 && <Donut label="사용자별 토큰" sub="토큰" size={96} slices={users.map((u, i) => ({ label: nameOf(u.user), value: u.tokens, color: USER_COLORS[i % USER_COLORS.length] }))} />}
        {/* 한 줄 비교 표: 숫자가 줄바꿈되지 않게 사람마다 한 줄, 휴대폰에서는 사람마다 카드 */}
        <div className="table-wrap">
          <table className={`people${users.length === 2 ? ' has-pair' : ''}`} aria-label={`${month}월 사람별 숫자`}>
            <thead><tr><th scope="col">사람</th><th scope="col">게시 글</th><th scope="col">이번 주</th><th scope="col">다른 곳 공유</th><th scope="col">받은 금액</th><th scope="col">AI 호출</th><th scope="col">토큰</th><th scope="col">오류</th><th scope="col">자주 쓰는 글</th></tr></thead>
            <tbody>
              {users.map(u => (
                <tr className="user-row" key={u.user}>
                  <th scope="row"><span className="who-cell"><span className="avatar" aria-hidden="true">{u.user}</span><b>{nameOf(u.user)}</b><span className={`badge ${u.gemini_connected ? 'ok' : 'off'}`}>{u.gemini_connected ? 'Gemini 연결됨' : '연결 안 됨'}</span></span></th>
                  <td data-col="published" data-label="게시 글">{formatNumber(u.published)}</td>
                  <td data-col="week" data-label="이번 주" title="이번 주 게시 글(권장 3~5편)">{formatNumber(u.week)}편</td>
                  <td data-col="shares" data-label="다른 곳 공유" title="이번 달 인스타·스레드·X에 올렸다고 체크한 수">{formatNumber(u.shares)}</td>
                  <td data-col="revenue" data-label="받은 금액">{won(u.revenue)}</td>
                  <td data-col="calls" data-label="AI 호출">{formatNumber(u.calls)}</td>
                  <td data-col="tokens" data-label="토큰">{formatNumber(u.tokens)}</td>
                  <td data-col="errors" data-label="오류" className={u.errors ? 'off' : undefined}>{formatNumber(u.errors)}</td>
                  <td data-col="types" data-label="자주 쓰는 글"><span className="user-types small" aria-label={`${nameOf(u.user)} 자주 쓰는 글 종류`}>{u.types.length ? u.types.map(t => <span key={t.type} className="type-chip">{t.label} {formatNumber(t.count)}</span>) : <span className="muted">아직 없음</span>}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {data.apps && (
        <section className="card" aria-labelledby="other-apps-title">
          <h2 id="other-apps-title" className="section-title">{month}월 다른 앱</h2>
          <div className="table-wrap">
            <table className="usage" aria-label={`${month}월 사람별 미노클로·미모티콘 횟수`}>
              <thead><tr><th scope="col">항목</th>{data.apps.map(a => <th key={a.user} scope="col">{nameOf(a.user)}</th>)}</tr></thead>
              <tbody>
                {OTHER_APP_ROWS.map(row => (
                  <tr key={row.key}>
                    <th scope="row">{row.label}</th>
                    {data.apps!.map(a => <td key={a.user}>{formatNumber(a[row.key])}{row.unit}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {data.helpers && <Helpers months={data.helpers} users={data.users.map(u => u.user)} />}

      <section id="today-usage" className="card" aria-labelledby="today-title">
        <h2 id="today-title" className="section-title">오늘 Gemini 사용<span className="muted small"> · 0시부터</span></h2>
        <p className="muted small" style={{ marginTop: 0 }}>무료 등급은 모델마다 하루 한도가 있어요. 두 앱이 한 사람의 키를 같이 써요.</p>
        {(data.today ?? []).length === 0 ? <p className="muted small" style={{ margin: 0 }}>오늘은 아직 AI를 쓰지 않았어요.</p> : (
          <div className="table-wrap">
            <table className="usage" aria-label="오늘 사람·모델별 Gemini 사용">
              <thead><tr><th scope="col">사람</th><th scope="col">모델</th><th scope="col">호출</th><th scope="col">한도 오류</th></tr></thead>
              <tbody>
                {(data.today ?? []).map(r => (
                  <tr key={`${r.user}-${r.model}`}>
                    <td>{nameOf(r.user)}</td>
                    <td>{r.model}</td>
                    <td>{formatNumber(r.calls)}</td>
                    <td className={r.limited ? 'off' : ''}>{r.limited ? `${formatNumber(r.limited)}번 (한도에 걸림)` : '0'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="revenue-title">
        <h2 id="revenue-title" className="section-title">협찬·광고 수익</h2>
        <div className="rev-grid">
          <div>
            <div className="totals">
              <div><span className="muted small">{month}월 받은 금액(합계)</span><strong>{won(sum(users, u => u.revenue))}</strong></div>
              <div><span className="muted small">받을 금액</span><strong>{won(sum(users, u => u.openTotal))}</strong></div>
              <div><span className="muted small">진행 중</span><strong>{formatNumber(sum(users, u => u.openCount))}건</strong></div>
            </div>
            <Donut label="사용자별 이번 달 받은 금액" format={shortWon} slices={users.map((u, i) => ({ label: nameOf(u.user), value: u.revenue, color: USER_COLORS[i % USER_COLORS.length] }))} />
          </div>
          <div>
            {data.revenue.months.some(m => m.total > 0) ? (
            <Columns label="최근 6개월 받은 금액" items={data.revenue.months.map(m => ({ label: `${Number(m.month.slice(5))}월`, value: m.total }))} format={shortWon} />
            ) : <p className="muted small" style={{ margin: 0 }}>최근 6개월 받은 금액이 아직 없어요.</p>}
          </div>
        </div>
        {data.revenue.upcoming.length > 0 ? (
          <ul className="upcoming">
            {data.revenue.upcoming.map((c, i) => (
              <li key={`${c.user}${c.deadline}${i}`}>
                <span className="avatar small-avatar" aria-label={nameOf(c.user)}>{c.user}</span>
                <span className="up-main"><b>{c.brand}</b>{c.title && <span className="muted"> · {c.title}</span>}</span>
                <span className="muted small">{CAMPAIGN_STATUS[c.status] ?? c.status} · {c.deadline.slice(5).replace('-', '/')} ({dDay(c.deadline)})</span>
                <span className="up-amount">{c.amount ? won(c.amount) : ''}</span>
              </li>
            ))}
          </ul>
        ) : <p className="muted small" style={{ margin: '12px 0 0' }}>다가오는 협찬 마감이 없어요.</p>}
      </section>

      <div className="settings">
        <section className="card" aria-labelledby="apps-usage-title">
          <h2 id="apps-usage-title" className="section-title">앱별</h2>
          {apps.length === 0 ? <p className="muted small" style={{ margin: 0 }}>이번 달 AI 사용이 없어요.</p> : (
            <div className="bars">
              {apps.map(row => (
                <div className={`bar-row ${row.app}`} key={row.app}>
                  <span>{APP_LABELS[row.app] ?? row.app}</span>
                  <div className="bar-track" role="img" aria-label={`호출 ${row.calls}, 토큰 ${formatNumber(tokens(row))}`}>
                    <span className="bar-in" style={{ width: `${(tokens(row) / Math.max(1, ...apps.map(tokens))) * 100}%` }} />
                  </div>
                  <span className="bar-num">{formatNumber(tokens(row))}</span>
                </div>
              ))}
            </div>
          )}
          {errorCodes.size > 0 && <p className="chips" aria-label="오류 종류">{[...errorCodes].map(([code, n]) => <span key={code} className="chip warn">{AI_ERROR_LABEL[code] ?? code} {n}</span>)}</p>}
        </section>
        <section className="card" aria-labelledby="model-title">
          <h2 id="model-title" className="section-title">모델·작업별</h2>
          {byModelTask.size === 0 ? <p className="muted small" style={{ margin: 0 }}>기록이 없어요.</p> : (<>
            <BarList label="작업별 토큰" items={byTask(byModelTask)} />
            <details className="more-table">
              <summary>모델별 표로 보기</summary>
              <div className="table-wrap">
                <table className="usage">
                  <thead><tr><th scope="col">모델</th><th scope="col">작업</th><th scope="col">호출</th><th scope="col">토큰</th></tr></thead>
                  <tbody>{[...byModelTask.values()].map(r => <tr key={`${r.model}${r.task}`}><td>{r.model}</td><td>{AI_TASK_LABEL[r.task] ?? r.task}</td><td>{formatNumber(r.calls)}</td><td>{formatNumber(r.tokens)}</td></tr>)}</tbody>
                </table>
              </div>
            </details>
          </>)}
        </section>
      </div>
    </>
  );
}

type UserSum = ReturnType<typeof summarize>['users'][number];

/** 한눈에 맨 위: 이번 달 눈에 띄는 것 3가지(숫자로 고른 순서). 뒤 카드를 누르면 앞으로 온다 */
function Highlights({ data, month, onCompare, onUsage }: { data: Overview; month: number; onCompare: () => void; onUsage: () => void }) {
  const nameOf = useNameOf();
  const [front, setFront] = useState(0);
  const { users, byModelTask } = summarize(data, nameOf);
  const cards: { tag: string; title: string; body: ReactNode; action?: ReactNode }[] = [];
  if (users.length) {
    const max = (pick: (u: UserSum) => number) => Math.max(1, ...users.map(pick));
    const bar = (label: string, pick: (u: UserSum) => number, show: (n: number) => string) => (
      <div className="hl-bars" role="img" aria-label={`${label}: ${users.map(u => `${nameOf(u.user)} ${show(pick(u))}`).join(', ')}`}>
        <span className="hl-bar-label">{label}</span>
        {users.map((u, i) => (
          <span className="hl-bar-row" key={u.user}>
            <span className="hl-who">{u.user}</span>
            <span className="hl-track"><span style={{ width: `${(pick(u) / max(pick)) * 100}%`, background: USER_COLORS[i % USER_COLORS.length] }} /></span>
            <span className="hl-num">{show(pick(u))}</span>
          </span>
        ))}
      </div>
    );
    cards.push({
      tag: '미니로그 게시',
      title: users.map(u => `${nameOf(u.user)} ${formatNumber(u.published)}편`).join(', ') + ' 올렸어요',
      body: <>{bar('게시 글', u => u.published, n => `${formatNumber(n)}편`)}{bar('받은 돈', u => u.revenue, shortWon)}</>,
      action: <button type="button" className="btn small primary" onClick={onCompare}>비교 자세히</button>,
    });
  }
  const next = data.revenue.upcoming[0];
  cards.push(next ? {
    tag: '다가오는 마감',
    title: `${nameOf(next.user)} · ${next.brand} ${dDay(next.deadline)}`,
    body: <p className="muted small hl-text">{CAMPAIGN_STATUS[next.status] ?? next.status} · {next.deadline.slice(5).replace('-', '/')}{next.amount ? ` · ${won(next.amount)}` : ''}{data.revenue.upcoming.length > 1 ? ` · 그 밖에 ${data.revenue.upcoming.length - 1}건` : ''}</p>,
  } : { tag: '다가오는 마감', title: '다가오는 협찬 마감이 없어요', body: <p className="muted small hl-text">미니로그 협찬 칸에 마감일을 넣으면 여기에 먼저 떠요.</p> });
  const topTask = byTask(byModelTask)[0];
  cards.push({
    tag: `${month}월 AI`,
    title: topTask ? `'${topTask.label}'에 AI를 가장 많이 썼어요` : '이번 달은 아직 AI를 쓰지 않았어요',
    body: <p className="muted small hl-text">{topTask ? `토큰 ${formatNumber(topTask.value)} · ${topTask.hint}` : '원고를 만들면 여기에 쌓여요.'}</p>,
    action: <button type="button" className="btn small" onClick={onUsage}>AI 사용량 보기</button>,
  });
  const at = Math.min(front, cards.length - 1);
  const order = [...cards.keys()].slice(at).concat([...cards.keys()].slice(0, at));
  return (
    <section className="highlights" aria-labelledby="hl-title">
      <h2 id="hl-title" className="hl-head">{month}월에 눈에 띄는 것 {cards.length}가지</h2>
      <p className="muted small hl-sub">뒤 카드를 누르면 앞으로 와요</p>
      <ol className="hl-stack">
        {order.map((i, pos) => {
          const c = cards[i];
          return pos === 0 ? (
            <li key={i} className="card hl-card">
              <span className="hl-tag">{i + 1} · {c.tag}</span>
              <h3 className="hl-title">{c.title}</h3>
              {c.body}
              {c.action && <div className="hl-actions">{c.action}</div>}
            </li>
          ) : (
            <li key={i} className={`hl-peek hl-peek-${pos}`}>
              <button type="button" onClick={() => setFront(i)}><span className="hl-tag">{i + 1} · {c.tag}</span> {c.title}</button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** 비교 맨 위: 두 사람 카드 나란히, 가운데에 차이 */
function PairCards({ users, month }: { users: UserSum[]; month: number }) {
  const nameOf = useNameOf();
  if (users.length !== 2) return null;
  const [a, b] = users;
  const rows: { label: string; pick: (u: UserSum) => number; show: (n: number) => string; short: (n: number) => string }[] = [
    { label: '미니로그 게시', pick: u => u.published, show: n => `${formatNumber(n)}편`, short: n => formatNumber(n) },
    { label: '이번 주 게시', pick: u => u.week, show: n => `${formatNumber(n)}편`, short: n => formatNumber(n) },
    { label: '받은 돈', pick: u => u.revenue, show: won, short: shortWon },
    { label: '다른 곳 공유', pick: u => u.shares, show: n => `${formatNumber(n)}번`, short: n => formatNumber(n) },
    { label: 'AI 호출', pick: u => u.calls, show: n => `${formatNumber(n)}회`, short: n => formatNumber(n) },
  ];
  const side = (u: UserSum, dark: boolean) => (
    <div className={`card pair-card${dark ? ' dark' : ''}`}>
      <div className="pair-who"><span className="avatar" aria-hidden="true">{u.user}</span><b>{nameOf(u.user)}</b>{!u.gemini_connected && <span className="badge off">Gemini 연결 안 됨</span>}</div>
      <dl>{rows.map(r => <div key={r.label}><dt>{r.label}</dt><dd>{r.show(r.pick(u))}</dd></div>)}</dl>
    </div>
  );
  return (
    <section className="pair" aria-labelledby="pair-title">
      <h2 id="pair-title" className="pair-head">{month}월 {nameOf(a.user)}와 {nameOf(b.user)}</h2>
      <div className="pair-grid">
        {side(a, true)}
        <ul className="pair-diff" aria-label="차이">
          {rows.map(r => {
            const d = r.pick(a) - r.pick(b);
            return <li key={r.label}><span className={`pair-chip${d === 0 ? ' same' : ''}`}>{d === 0 ? '같음' : `${d > 0 ? a.user : b.user} +${r.short(Math.abs(d))}`}</span><span className="sr-only"> {r.label}</span></li>;
          })}
        </ul>
        {side(b, false)}
      </div>
    </section>
  );
}

/** 사용자 색(C·D…): 서명 색과 보조 색 */
const USER_COLORS = ['var(--sig)', '#7C8CE0', '#3FAE8B'];
/** 그래프 위 짧은 금액: 12,000 → 1.2만원 */
const shortWon = (n: number) => (n >= 10000 ? `${Math.round(n / 1000) / 10}만원` : `${formatNumber(n)}원`);
/** 모델·작업 표 → 작업별 합계(토큰 많은 순) */
function byTask(rows: Map<string, { task: string; calls: number; tokens: number }>) {
  const map = new Map<string, { calls: number; tokens: number }>();
  for (const r of rows.values()) { const cur = map.get(r.task) ?? { calls: 0, tokens: 0 }; cur.calls += r.calls; cur.tokens += r.tokens; map.set(r.task, cur); }
  return [...map].sort((a, b) => b[1].tokens - a[1].tokens).map(([task, v]) => ({ label: AI_TASK_LABEL[task] ?? task, value: v.tokens, hint: `${formatNumber(v.calls)}회` }));
}

const APPS = [
  { id: 'minially', kind: 'minially', word: 'ally', name: '미니어리', desc: '일정·할 일·메모', href: APP_LINKS.minially },
  { id: 'minilog', kind: 'minilog', word: 'log', name: '미니로그', desc: '사진으로 블로그 원고 만들기', href: APP_LINKS.minilog },
  // 2026-12-13 소유자 "고칠 거 고치고": 운영 중인 미모티콘도 앱 연결에
  { id: 'mimoticon', kind: 'mimoticon', word: 'moticon', lead: 'mi', name: '미모티콘', desc: '부품 골라 이모티콘 만들기', href: APP_LINKS.mimoticon },
  { id: 'minoclaw', kind: 'minoclaw', word: 'claw', lead: 'mino', name: '미노클로', desc: '40초 인형뽑기', href: APP_LINKS.minoclaw },
] as const;

// 보기(2026-12-11 시안): 아래 알약 메뉴 3개(한눈에·비교·월간 보고) + 앱·AI 사용량은 숫자 칸·빠른 찾기로, 설정은 오른쪽 서랍
type View = 'overview' | 'compare' | 'monthly' | 'apps';
// 2026-12-12 소유자 "아래 메뉴에 '앱 연결' 넣기": 찾기·설정 버튼으로만 가던 앱 연결을 4번째 칸으로
const DOCK: { id: View; label: string }[] = [{ id: 'overview', label: '한눈에' }, { id: 'compare', label: '비교' }, { id: 'monthly', label: '월간 보고' }, { id: 'apps', label: '앱 연결' }];
// 주소의 #칸 → 보기(옛 주소 #usage·#accounts 등도 그대로 열린다)
const VIEW_OF: Record<string, View> = { overview: 'overview', compare: 'compare', monthly: 'monthly', apps: 'apps', usage: 'apps', 'today-usage': 'compare' };
const DRAWER_IDS = ['settings', 'ai-link', 'accounts', 'fonts'];

function Home({ me, onLogout, onMe }: { me: Me; onLogout: () => void; onMe: (next: Partial<Pick<Me, 'name' | 'theme'>>) => void }) {
  const [busy, setBusy] = useState(false);
  const first = window.location.hash.slice(1);
  // #today-usage(미니로그 한도 안내)는 '두 사람 같이'에만 있는 표라 잠깐 그 보기로 연다(기본 보기 설정은 그대로)
  const [scope, setScopeState] = useState<Scope>(() => (first === 'today-usage' ? 'all' : savedScope()));
  const [view, setView] = useState<View>(() => VIEW_OF[first] ?? 'overview');
  const [drawer, setDrawer] = useState(() => DRAWER_IDS.includes(first));
  const overview = useOverview(scope === 'all');
  const closeBtn = useRef<HTMLButtonElement>(null);
  const setScope = (next: Scope) => { setScopeState(next); try { localStorage.setItem(SCOPE_KEY, next); } catch { /* 저장 못 해도 화면은 바뀜 */ } };
  const byApp = new Map(me.usage.apps.map(row => [row.app, row]));
  const totals = me.usage.apps.reduce(
    (sum, row) => ({ calls: sum.calls + row.calls, errors: sum.errors + row.errors, input: sum.input + row.input_tokens, output: sum.output + row.output_tokens }),
    { calls: 0, errors: 0, input: 0, output: 0 },
  );
  const month = new Date(me.usage.since).getUTCMonth() + 1;
  const today = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' }).format(new Date());
  const maxTokens = Math.max(1, ...me.usage.apps.map(row => row.input_tokens + row.output_tokens));
  const line = !me.gemini.connected
    ? 'Gemini를 연결하면 같이 일할 수 있어요'
    : totals.calls > 0 ? `이번 달 AI랑 ${formatNumber(totals.calls)}번 같이 일했어요` : '이번 달은 아직 AI를 안 썼어요';

  // 서랍: 열면 닫기 단추에 초점, Esc로 닫는다
  useEffect(() => {
    if (!drawer) return;
    closeBtn.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.palette-backdrop')) closeDrawer(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [drawer]); // eslint-disable-line react-hooks/exhaustive-deps

  // 메뉴 이동: 'AI 사용량'은 내 숫자 칸(통합 화면이면 잠깐 나만 보기로 바꿔 보여 줌, 기본 보기 설정은 그대로)
  const goNav = (event: MouseEvent<HTMLAnchorElement>, id: string) => { event.preventDefault(); goTo(id); };
  const goTo = (id: string) => {
    if (id === 'usage') setScopeState('me');
    window.history.replaceState(null, '', `#${id}`);
    if (DRAWER_IDS.includes(id)) {
      setDrawer(true);
      if (id !== 'settings') window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 80);
      return;
    }
    setDrawer(false);
    setView(VIEW_OF[id] ?? 'overview');
    window.setTimeout(() => (id === 'usage' ? document.getElementById(id)?.scrollIntoView({ block: 'start' }) : window.scrollTo({ top: 0 })), 50);
  };
  // 주소의 #칸을 바꾸거나 뒤로 가기를 누르면 그 보기로(옛 주소 #usage·#settings 등도)
  useEffect(() => {
    const onHash = () => {
      const id = window.location.hash.slice(1);
      if (DRAWER_IDS.includes(id)) { setDrawer(true); return; }
      setDrawer(false);
      if (id === 'usage') setScopeState('me');
      if (id === 'today-usage') setScopeState('all');
      if (VIEW_OF[id]) setView(VIEW_OF[id]);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  function closeDrawer() {
    setDrawer(false);
    window.history.replaceState(null, '', `#${view}`);
  }

  // 빠른 찾기 목록: 화면 → 보는 범위 → 앱 열기
  const commands: Command[] = [
    ...DOCK.map(n => ({ id: `n-${n.id}`, label: n.label, group: '화면', run: () => goTo(n.id) })),
    { id: 'n-apps', label: '앱 연결', group: '화면', run: () => goTo('apps') },
    { id: 'n-usage', label: 'AI 사용량', hint: '내 앱별 토큰', group: '화면', run: () => goTo('usage') },
    { id: 'n-ai-link', label: 'AI 연결', hint: 'Claude 연결 주소', group: '화면', run: () => goTo('ai-link') },
    { id: 'n-settings', label: '설정', hint: '이름·테마·Gemini 키', group: '화면', run: () => goTo('settings') },
    { id: 'n-code-hash', label: '로그인 코드 해시 만들기', hint: 'Cloudflare 비밀값용', group: '화면', run: () => { window.open('/code-hash.html', '_blank', 'noopener'); } },
    { id: 's-all', label: '두 사람 같이 보기', group: '보는 범위', run: () => { setScope('all'); goTo('overview'); } },
    { id: 's-me', label: '나만 보기', group: '보는 범위', run: () => { setScope('me'); goTo('overview'); } },
    ...APPS.map(app => ({ id: `a-${app.id}`, label: `${app.name} 열기`, group: '앱 열기', run: () => { window.location.assign(app.href); } })),
  ];

  async function logout() {
    setBusy(true);
    beginLogout(); // 2026-12-12: 설정 서랍이 막 연 요청(6개)이 로그아웃 뒤 401로 돌아와 오류로 남던 것 → 멈추고 새 요청도 막는다
    try { await api('/api/logout', { method: 'POST', body: {} }); } catch { /* 서버가 안 받아도 화면은 로그아웃 */ }
    onLogout();
  }

  return (
    <div className="hub">
      <CommandPalette commands={commands} />
      <header className="topbar no-print">
        <a className="brand" href="#overview" aria-label="미니허브 처음으로" onClick={event => goNav(event, 'overview')}><Signature kind="hub" word="hub" size={17} tomong={28} /></a>
        <div className="scope" role="group" aria-label="대시보드 보기">
          <button aria-pressed={scope === 'all'} onClick={() => setScope('all')}>두 사람 같이</button>
          <button aria-pressed={scope === 'me'} onClick={() => setScope('me')}>나만</button>
        </div>
        <div className="top-right">
          {APPS.map(app => <a key={app.id} className={`app-chip ${app.id}`} href={app.href} aria-label={`${app.name} 바로 가기`} title={`${app.name} 열기`}>{app.id === 'minoclaw' ? <img src={clawIcon} width={24} height={24} alt="" /> : <Tomong kind={app.kind} size={24} />}</a>)}
          <button type="button" className="user-chip" aria-label="설정 열기" aria-expanded={drawer} onClick={() => goTo('settings')}>
            <span className="avatar" aria-hidden="true">{me.user}</span><span className="who-text">{me.name}</span>
            {/* 2026-12-13: 동그라미만으로는 설정인 줄 몰라서 톱니를 붙인다 */}
            <span className="chip-gear" aria-hidden="true"><NavIcon name="settings" size={16} /></span>
          </button>
        </div>
      </header>

      <main className="main" data-view={view}>
        <ErrorBoundary where={`#${view}`} version={`${__APP_COMMIT__} ${__APP_BUILT__}`}>
        <section id="overview" className="stack" aria-labelledby="hello-title">
          <div className="hello">
            <Tomong kind="hub" size={44} pose="wave" />
            <div>
              <h1 id="hello-title">{me.name === `사용자 ${me.user}` ? me.user : me.name}님, 오늘도 반가워요</h1>
              <p className="hello-line">{line} · {today}</p>
            </div>
          </div>

          {scope === "me" && <Haruchi key={me.user} user={me.user} />}
          {scope === 'all' ? <OverviewTop {...overview} month={month} onUsage={() => goTo('usage')} onCompare={() => goTo('compare')} /> : (
          <div className="kpis">
            <div className="card kpi">
              <span className="label">{month}월 AI 호출</span>
              <span className="value">{formatNumber(totals.calls)}</span>
              <span className="hint">모든 앱 합계</span>
            </div>
            <div className="card kpi">
              <span className="label">{month}월 토큰</span>
              <span className="value">{formatNumber(totals.input + totals.output)}</span>
              <span className="hint">입력 {formatNumber(totals.input)} · 출력 {formatNumber(totals.output)}</span>
            </div>
            <div className="card kpi">
              <span className="label">{month}월 오류</span>
              <span className={`value${totals.errors > 0 ? ' off' : ''}`}>{formatNumber(totals.errors)}</span>
              <span className="hint">호출 제한·키 오류 포함</span>
            </div>
            <div className={`card kpi${me.gemini.connected ? ' sig' : ''}`}>
              <span className="label">Gemini</span>
              <span className={`value ${me.gemini.connected ? 'ok' : 'off'}`}>{me.gemini.connected ? '연결됨' : '연결 안 됨'}</span>
              <span className="hint">{me.gemini.connected ? `${me.name}의 키` : <a href="#settings">연결 방법 보기</a>}</span>
            </div>
          </div>
          )}
        </section>

        <section id="compare" className="stack" aria-label="두 사람 비교">
          {scope === 'all' ? <>
            <OverviewCompare {...overview} month={month} />
            <HistoryCompare />
          </> : (
            <div className="card empty-usage">
              <Tomong kind="hub" size={48} />
              <p className="muted small" style={{ margin: 0 }}>'나만' 보기예요. 위에서 '두 사람 같이'를 누르면 나란히 보여요.</p>
            </div>
          )}
        </section>

        <Monthly />

        <section id="apps" aria-labelledby="apps-title">
          <h2 id="apps-title" className="section-title">앱 연결</h2>
          <div className="apps">
            {APPS.map(app => {
              const row = byApp.get(app.id);
              return (
                <article key={app.id} className={`card app-card ${app.id}`}>
                  {app.id === 'minoclaw' ? <img src={clawIcon} width={44} height={44} alt="" /> : <Tomong kind={app.kind} size={44} />}
                  <div className="app-info">
                    <h3><Signature kind={app.kind} word={app.word} lead={'lead' in app ? app.lead : undefined} size={17} tomong={0} /><span className="sr-only">{app.name}</span></h3>
                    <p>{app.desc}</p>
                    {app.id === 'minoclaw' ? (
                      <div className="app-stats">
                        <span>이번 달 플레이 <strong>{me.minoclaw?.play ?? 0}</strong></span>
                        <span>획득 <strong>{me.minoclaw?.win ?? 0}</strong></span>
                        <span>스캔 <strong>{me.minoclaw?.scan ?? 0}</strong></span>
                      </div>
                    ) : app.id === 'mimoticon' ? (
                      <div className="app-stats">
                        <span>이번 달 만든 캐릭터 <strong>{formatNumber(me.mimoticon?.made ?? 0)}</strong></span>
                        <span>내보내기 <strong>{formatNumber(me.mimoticon?.exports ?? 0)}</strong></span>
                      </div>
                    ) : <div className="app-stats">
                      <span>내 AI 호출 <strong>{formatNumber(row?.calls ?? 0)}</strong></span>
                      <span>내 토큰 <strong>{formatNumber((row?.input_tokens ?? 0) + (row?.output_tokens ?? 0))}</strong></span>
                    </div>}
                  </div>
                  <a className="btn primary" href={app.href} aria-label={`${app.name} 열기`}>열기</a>
                </article>
              );
            })}
          </div>
          {/* 2026-12-13: '두 사람 같이' 보기에서도 내 AI 사용량으로 가는 길 */}
          {scope === 'all' && <button type="button" className="btn ghost small apps-usage" onClick={() => goTo('usage')}>내 앱별 AI 사용량 자세히 →</button>}
        </section>

        {scope === 'me' && <section id="usage" className="card" aria-labelledby="usage-title">
          <h2 id="usage-title" className="section-title">{month}월 내 앱별 AI 사용량</h2>
          {me.usage.apps.length === 0 ? (
            <div className="empty-usage">
              <Tomong kind="hub" size={48} />
              <p className="muted small" style={{ margin: 0 }}>이번 달 AI 사용이 없어요. 원고를 만들면 여기에 쌓여요.</p>
            </div>
          ) : (
            <>
              <div className="legend" aria-hidden="true"><span className="in">입력 토큰</span><span className="out">출력 토큰</span></div>
              <div className="bars">
                {me.usage.apps.map(row => (
                  <div className={`bar-row ${row.app}`} key={row.app}>
                    <span>{APP_LABELS[row.app] ?? row.app}</span>
                    <div className="bar-track" role="img" aria-label={`입력 ${formatNumber(row.input_tokens)}, 출력 ${formatNumber(row.output_tokens)} 토큰`}>
                      <span className="bar-in" style={{ width: `${(row.input_tokens / maxTokens) * 100}%` }} />
                      <span className="bar-out" style={{ width: `${(row.output_tokens / maxTokens) * 100}%` }} />
                    </div>
                    <span className="bar-num">{formatNumber(row.input_tokens + row.output_tokens)}</span>
                  </div>
                ))}
              </div>
              <details className="more-table"><summary>표로 보기</summary>
              <div className="table-wrap">
                <table className="usage">
                  <thead><tr><th scope="col">앱</th><th scope="col">호출</th><th scope="col">입력 토큰</th><th scope="col">출력 토큰</th><th scope="col">오류</th></tr></thead>
                  <tbody>
                    {me.usage.apps.map(row => (
                      <tr key={row.app}>
                        <td>{APP_LABELS[row.app] ?? row.app}</td>
                        <td>{formatNumber(row.calls)}</td>
                        <td>{formatNumber(row.input_tokens)}</td>
                        <td>{formatNumber(row.output_tokens)}</td>
                        <td>{formatNumber(row.errors)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </details>
            </>
          )}
        </section>}

        </ErrorBoundary>
      </main>

      {drawer && <div className="drawer-backdrop no-print" onClick={closeDrawer} aria-hidden="true" />}
      <section id="settings" className="drawer no-print" role="dialog" aria-modal="true" aria-labelledby="settings-title" hidden={!drawer}>
        <div className="drawer-head">
          <span className="avatar" aria-hidden="true">{me.user}</span>
          <div>
            <h2 id="settings-title" className="section-title" style={{ margin: 0 }}>설정</h2>
            <p className="muted small" style={{ margin: 0 }}>{me.name} · 미니로그·미니어리와 같은 아이디</p>
          </div>
          <button ref={closeBtn} type="button" className="drawer-close" aria-label="설정 닫기" onClick={closeDrawer}>✕</button>
        </div>
        <div className="drawer-links">
          <button type="button" className="btn small" onClick={() => goTo('apps')}>앱 연결·AI 사용량 보기</button>
          <button type="button" className="btn small ghost" onClick={logout} disabled={busy}>로그아웃</button>
        </div>
        {drawer && <ErrorBoundary where="#settings" version={`${__APP_COMMIT__} ${__APP_BUILT__}`}><SettingsBoard me={me} scope={scope} setScope={setScope} onMe={onMe} /></ErrorBoundary>}
      </section>

      <nav className="dock no-print" aria-label="미니허브 메뉴">
        <div className="dock-pill">
          {DOCK.map(item => <a key={item.id} href={`#${item.id}`} aria-current={!drawer && view === item.id ? 'page' : undefined} onClick={event => goNav(event, item.id)}>{item.label}</a>)}
        </div>
        <button type="button" className="dock-search" aria-label="빠른 찾기" title="빠른 찾기 (Ctrl K)" onClick={openPalette}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </button>
      </nav>
    </div>
  );
}

// 설정: 이름 바꾸기(두 앱에 보임), 화면 테마(두 앱, 서버에 저장), 처음 볼 대시보드(이 기기)

function LogReturn({ challenge, active }: { challenge: string; active: boolean }) {
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const back = (code: string | null) => location.replace(APP_LINKS.minilog + '/#hub-log/' + (code || 'none'));
    if (!active) return back(null);
    api<{code: string | null}>('/api/minilog', {body: {challenge}})
      .then(data => back(data.code)).catch(() => back(null));
  }, [challenge, active]);
  return <main className="page" role="status">미니로그로 돌아가는 중…</main>;
}

function WalletReturn() {
  useEffect(() => { location.replace('https://haruchi.pages.dev/#hub-signed-out'); }, []);
  return <main className="page" role="status">하루치로 돌아가는 중…</main>;
}
