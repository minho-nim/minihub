import React, { useEffect, useState } from 'react';
import { askConfirm } from '../../utils/confirm';
import { Copy, Eye, EyeOff, Fingerprint, Link2, RefreshCw, Unlink } from 'lucide-react';
import { syncEngine, confirmAndLogout, type SyncStatus } from '../../sync/syncEngine';
import { isDemo, endDemo } from '../../sync/demoMode';
import { deviceName, listPasskeys, loginWithId, passkeyLogin, passkeyRegister, passkeySupported, removePasskey, type PasskeyItem } from '../../sync/accountLogin';

const METHOD_KEY = 'minially.login.method';

function timeLabel(at?: number) {
  if (!at) return '';
  const diff = Math.round((Date.now() - at) / 1000);
  if (diff < 60) return '방금';
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  return new Date(at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function statusText(status: SyncStatus) {
  switch (status.kind) {
    case 'syncing': return '맞추는 중…';
    case 'idle': return `연결됨 · ${status.lastSyncedAt ? `${timeLabel(status.lastSyncedAt)} 맞춤` : '대기 중'}`;
    case 'offline': return '인터넷이 끊겼어요. 다시 연결되면 자동으로 맞춰요.';
    case 'error': return `맞추지 못했어요: ${status.message}`;
    default: return '';
  }
}

export const SyncPanel: React.FC<{ variant?: 'settings' | 'login' }> = ({ variant = 'settings' }) => {
  const login = variant === 'login';
  const [status, setStatus] = useState<SyncStatus>(syncEngine.getStatus());
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [choice, setChoice] = useState<{ code: string; via?: 'token' } | null>(null);
  // 들어가는 방법: 마지막에 쓴 것을 기억(처음은 코드)
  const [method, setMethod] = useState<'id' | 'code'>(() => { try { return localStorage.getItem(METHOD_KEY) === 'id' ? 'id' : 'code'; } catch { return 'code'; } });
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => syncEngine.subscribe(setStatus), []);

  const connect = async (mode: 'merge' | 'server', value = code, via?: 'token') => {
    setBusy(true); setMessage('');
    try {
      await syncEngine.connect(value, mode, via);
      setCode(''); setPassword(''); setChoice(null);
      setMessage(mode === 'server' ? '서버 데이터를 불러왔어요.' : '로그인했어요. 이 기기 데이터를 서버에 올렸어요.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '연결하지 못했어요.');
    } finally { setBusy(false); }
  };

  const start = async (value = code, via?: 'token') => {
    setBusy(true); setMessage(''); setChoice(null);
    try {
      const info = await syncEngine.inspect(value);
      if (info.serverHasData && info.localHasData) { setChoice({ code: info.code, via }); setBusy(false); return; }
      await connect(info.serverHasData ? 'server' : 'merge', info.code, via);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '연결하지 못했어요.');
      setBusy(false);
    }
  };
  /** 아이디·얼굴·지문: 서버가 준 이 기기 토큰으로 코드와 같은 흐름 */
  const withToken = async (get: () => Promise<string | null>, remember?: 'id') => {
    setBusy(true); setMessage('');
    let token: string | null;
    try { token = await get(); }
    catch (error) { setMessage(error instanceof Error ? error.message : '로그인하지 못했어요.'); setBusy(false); return; }
    if (!token) { setBusy(false); return; }
    if (remember) { try { localStorage.setItem(METHOD_KEY, remember); } catch { /* 기억 못 해도 된다 */ } }
    await start(token, 'token');
  };
  const pickMethod = (m: 'id' | 'code') => { setMethod(m); setMessage(''); try { localStorage.setItem(METHOD_KEY, m); } catch { /* 없음 */ } };
  const tab = (on: boolean) => `flex-1 py-1.5 text-xs font-bold rounded-md cursor-pointer ${on ? 'bg-white text-app-ink shadow-sm' : 'text-app-muted'}`;
  const field = 'w-full min-w-0 px-3 py-2 text-sm rounded-lg border border-app-line bg-white';

  const connected = status.kind !== 'off';

  return (
    <div className="p-3.5 border border-app-line bg-app-canvas rounded-xl space-y-2.5" aria-label="기기 연결">
      <div className="flex items-center gap-1.5">
        <Link2 className="w-4 h-4 text-app-accent-ink" />
        <h4 className="text-sm font-bold text-app-ink">{login ? '로그인' : '로그인·기기 연결'}</h4>
      </div>

      {!connected && isDemo() ? (
        <>
          <p className="text-xs text-app-muted">지금은 체험 모드예요. 체험 기록은 이 기기에만 있고 다른 기기와 맞추지 않아요. 코드로 로그인하려면 체험을 끝내 주세요(체험 데이터는 지워져요).</p>
          <button type="button" onClick={() => void endDemo()} className="w-full py-2 text-xs font-bold rounded-lg bg-app-accent-ink text-white cursor-pointer">체험 끝내고 로그인하기</button>
        </>
      ) : connected ? (
        <>
          <p role="status" className={`text-xs ${status.kind === 'error' ? 'text-red-600' : 'text-app-muted'}`}>{statusText(status)}</p>
          <p className="text-xs text-app-muted">로그인되어 있어요. 같은 코드로 로그인한 기기끼리 일정·할 일·문구·카테고리·설정이 자동으로 맞춰져요.</p>
          {syncEngine.via === 'token'
            ? <p className="text-xs text-app-muted">아이디·얼굴·지문으로 로그인했어요. 다른 기기도 같은 아이디(미니허브·미니로그와 같음)나 받은 코드로 들어오면 같이 맞춰져요.</p>
            : <MyCode />}
          <div className="flex gap-2">
            <button type="button" disabled={status.kind === 'syncing'} onClick={() => void syncEngine.syncNow()}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-bold rounded-lg bg-app-accent-ink text-white disabled:opacity-60 cursor-pointer">
              <RefreshCw className={`w-3.5 h-3.5 ${status.kind === 'syncing' ? 'animate-spin' : ''}`} /> 지금 맞추기
            </button>
            <button type="button" disabled={busy} onClick={async () => {
              setBusy(true); setMessage('');
              if (!(await confirmAndLogout())) setBusy(false);
            }} className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border border-app-line text-app-muted hover:text-app-ink disabled:opacity-60 cursor-pointer">
              <Unlink className="w-3.5 h-3.5" /> 로그아웃
            </button>
          </div>
        </>
      ) : choice ? (
        <div className="space-y-2">
          <p className="text-xs text-app-ink">서버와 이 기기에 모두 데이터가 있어요. 어떻게 할까요?</p>
          <button type="button" disabled={busy} onClick={() => void connect('merge', choice.code, choice.via)}
            className="w-full text-left p-2.5 rounded-lg border border-app-line bg-white hover:bg-app-soft disabled:opacity-60 cursor-pointer">
            <p className="text-xs font-bold text-app-ink">합치기 (추천)</p>
            <p className="text-xs text-app-muted">이 기기 데이터와 서버 데이터를 모두 남겨요.</p>
          </button>
          <button type="button" disabled={busy} onClick={async () => { if (await askConfirm('이 기기 데이터를 지우고 서버 데이터로 바꿀까요?')) void connect('server', choice.code, choice.via); }}
            className="w-full text-left p-2.5 rounded-lg border border-app-line bg-white hover:bg-app-soft disabled:opacity-60 cursor-pointer">
            <p className="text-xs font-bold text-app-ink">서버 데이터로 바꾸기</p>
            <p className="text-xs text-app-muted">이 기기 데이터는 지우고 서버 데이터만 써요.</p>
          </button>
          <button type="button" disabled={busy} onClick={() => setChoice(null)} className="text-xs text-app-muted underline cursor-pointer">취소</button>
        </div>
      ) : (
        <>
          {passkeySupported() && (
            <button type="button" disabled={busy} onClick={() => void withToken(passkeyLogin)}
              className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-bold rounded-lg border border-app-line bg-white text-app-ink hover:bg-app-soft disabled:opacity-60 cursor-pointer">
              <Fingerprint className="w-4 h-4" /> 얼굴·지문으로 들어가기
            </button>
          )}
          <div className="flex gap-1 p-1 rounded-lg bg-app-soft" role="group" aria-label="들어가는 방법">
            <button type="button" aria-pressed={method === 'id'} onClick={() => pickMethod('id')} className={tab(method === 'id')}>아이디</button>
            <button type="button" aria-pressed={method === 'code'} onClick={() => pickMethod('code')} className={tab(method === 'code')}>코드</button>
          </div>
          {method === 'id' ? (
            <form className="space-y-2" onSubmit={e => { e.preventDefault(); if (!busy && loginId.trim() && password) void withToken(() => loginWithId(loginId, password), 'id'); }}>
              <input value={loginId} onChange={e => setLoginId(e.target.value)} aria-label="아이디" placeholder="아이디" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} className={field} />
              <input value={password} onChange={e => setPassword(e.target.value)} aria-label="비밀번호" placeholder="비밀번호" name="password" type="password" autoComplete="current-password" maxLength={64} className={field} />
              <button type="submit" disabled={busy || !loginId.trim() || !password}
                className="w-full py-2 text-xs font-bold rounded-lg bg-app-accent-ink text-white disabled:opacity-60 cursor-pointer">{busy ? '확인 중…' : '로그인'}</button>
              <p className="text-xs text-app-muted">미니허브·미니로그와 같은 아이디예요. 아이디는 미니허브 설정 &gt; 로그인에서 정해요.</p>
            </form>
          ) : <>
          <p className="text-xs text-app-muted">받은 코드를 입력하세요. 한 번 로그인하면 이 기기에 저장되어 다음부터 자동으로 로그인돼요. 같은 코드를 쓰는 PC와 폰은 데이터가 자동으로 맞춰져요.</p>
          <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (!busy && code.trim()) void start(); }}>
            <input value={code} onChange={e => setCode(e.target.value)} placeholder="코드" aria-label="연결 코드"
              autoComplete="off" autoCapitalize="characters" spellCheck={false}
              className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-app-line bg-white tracking-wider uppercase" />
            <button type="submit" disabled={busy || !code.trim()}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-app-accent-ink text-white disabled:opacity-60 cursor-pointer">
              {busy ? '확인 중…' : login ? '로그인' : '연결'}
            </button>
          </form>
          </>}
        </>
      )}
      {message && <p role="status" className="text-xs text-app-muted">{message}</p>}
      {!login && connected && passkeySupported() && <PasskeyBox />}
    </div>
  );
};

/** 내 연결 코드(소유자 결정 2026-11-30, 시안 3A): 평소엔 가려 두고 눈 버튼을 누르면 10초만 보인다. 복사는 가린 채로도 된다.
 *  이 기기에 저장된 코드만 보여 주고 서버로 다시 보내지 않는다 */
function MyCode() {
  const code = syncEngine.code ?? '';
  const [shown, setShown] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { if (!shown) return; const t = window.setTimeout(() => setShown(false), 10000); return () => window.clearTimeout(t); }, [shown]);
  if (!code) return null;
  const groups = (s: string) => s.replace(/[^0-9A-Za-z]/g, '').replace(/(.{4})(?=.)/g, '$1 ');
  const masked = groups(code).replace(/[0-9A-Za-z]/g, '•');
  const copy = async () => { try { await navigator.clipboard.writeText(code); setNote('코드를 복사했어요. 다른 기기의 코드 칸에 붙여 넣으세요.'); } catch { setNote('복사하지 못했어요. 눈 버튼으로 보고 직접 적어 주세요.'); } };
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="shrink-0 text-xs text-app-muted">내 코드</span>
        <code aria-label="내 연결 코드" className="flex-1 min-w-0 truncate px-2 py-1 rounded-md border border-app-line bg-white text-xs font-bold tracking-[0.14em] text-app-ink">{shown ? groups(code) : masked}</code>
        <button type="button" aria-label={shown ? '내 연결 코드 가리기' : '내 연결 코드 보기'} title={shown ? '가리기' : '10초 동안 보기'} aria-pressed={shown} onClick={() => setShown(v => !v)} className="shrink-0 w-7 h-7 flex items-center justify-center rounded-md border border-app-line bg-white text-app-muted hover:text-app-ink cursor-pointer">{shown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}</button>
        <button type="button" aria-label="내 연결 코드 복사" title="복사" onClick={() => void copy()} className="shrink-0 w-7 h-7 flex items-center justify-center rounded-md border border-app-line bg-white text-app-muted hover:text-app-ink cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
      </div>
      <p role="status" className="text-xs text-app-muted">{note || '다른 기기에서 이 코드로 로그인하면 같이 맞춰져요. 다른 사람에게 보여 주지 마세요.'}</p>
    </div>
  );
}

/** 설정 > 얼굴·지문 로그인: 이 기기 등록·등록한 기기 지우기(웹에서만). 본인 확인은 로그인한 코드·토큰 */
function PasskeyBox() {
  const code = syncEngine.code ?? '';
  const [keys, setKeys] = useState<PasskeyItem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { if (code) void listPasskeys(code).then(setKeys).catch(e => { setKeys([]); setNote(e instanceof Error ? e.message : ''); }); }, [code]);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setNote(''); try { await fn(); } catch (e) { setNote(e instanceof Error ? e.message : '하지 못했어요.'); } finally { setBusy(false); } };
  const day = (ms: number) => new Date(ms).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' });
  return (
    <div className="pt-2.5 border-t border-app-line space-y-2" role="group" aria-label="얼굴·지문 로그인">
      <p className="text-xs font-bold text-app-ink">얼굴·지문 로그인</p>
      <p className="text-xs text-app-muted">이 기기를 등록하면 다음부터 로그인 화면에서 Face ID·지문·PC 잠금 해제로 바로 들어와요(얼굴·지문 정보는 기기 밖으로 나가지 않아요). PC 앱에서는 아이디나 코드를 써요.</p>
      {keys && keys.length > 0 && (
        <ul className="space-y-1" aria-label="등록한 기기">
          {keys.map(k => (
            <li key={k.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="min-w-0 truncate text-app-ink">{k.name} <span className="text-app-muted">#{k.tag} · {day(k.created_at)} 등록</span></span>
              <button type="button" disabled={busy} onClick={() => void run(async () => setKeys(await removePasskey(code, k.id)))} aria-label={`${k.name} #${k.tag} 지우기`}
                className="shrink-0 px-2 py-1 rounded-md border border-app-line text-app-muted hover:text-app-ink disabled:opacity-60 cursor-pointer">지우기</button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" disabled={busy} onClick={() => void run(async () => { if (await passkeyRegister(code, deviceName())) { setKeys(await listPasskeys(code)); setNote('이 기기를 등록했어요. 다음부터 "얼굴·지문으로 들어가기"를 누르세요.'); } })}
        className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg border border-app-line bg-white text-app-ink hover:bg-app-soft disabled:opacity-60 cursor-pointer">
        <Fingerprint className="w-3.5 h-3.5" /> 이 기기 등록하기
      </button>
      {note && <p role="status" className="text-xs text-app-muted">{note}</p>}
    </div>
  );
}
