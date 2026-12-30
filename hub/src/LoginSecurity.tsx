import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../shared/client/api';
import { deviceName, passkeyRegister, passkeySupported } from './passkey';

// 설정 > 로그인(2026-12-06 소유자 "미니로그 방식 로그인을 미니허브에도"):
// 개인 아이디·비밀번호(미니로그·미니허브·미니어리 같이), 얼굴·지문 로그인(이 기기 등록, 미니허브 주소용). 긴 코드는 예비로 그대로.
type Key = { id: string; name: string; created_at: number; last_used_at: number | null; tag: string };
const day = (ms: number) => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric' }).format(ms);

export function LoginSecurity() {
  const [loginId, setLoginId] = useState<string | null | undefined>(undefined);
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [keys, setKeys] = useState<Key[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const can = passkeySupported();

  useEffect(() => {
    void api<{ loginId: string | null }>('/api/login-id').then(r => { setLoginId(r.loginId); setId(cur => cur || (r.loginId ?? '')); }).catch(() => setLoginId(null));
    void api<{ keys: Key[] }>('/api/passkeys').then(r => setKeys(r.keys)).catch(() => setKeys([]));
  }, []);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setMsg(null);
    try { await fn(); } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '하지 못했어요.' }); } finally { setBusy(false); }
  };
  function saveId(e: FormEvent) {
    e.preventDefault();
    if (pw !== pw2) { setMsg({ kind: 'error', text: '비밀번호 두 칸이 서로 달라요.' }); return; }
    void run(async () => {
      const r = await api<{ loginId: string }>('/api/login-id', { method: 'PUT', body: { id, password: pw } });
      setLoginId(r.loginId); setId(r.loginId); setPw(''); setPw2('');
      setMsg({ kind: 'info', text: `이제 아이디 '${r.loginId}'로 들어올 수 있어요(미니로그·미니어리도 같아요). 긴 코드도 그대로 돼요.` });
    });
  }
  const removeId = () => run(async () => { await api('/api/login-id', { method: 'DELETE' }); setLoginId(null); setId(''); setMsg({ kind: 'info', text: '아이디 로그인을 껐어요. 긴 코드로 들어와요.' }); });
  const addKey = () => run(async () => {
    if (!(await passkeyRegister(deviceName()))) return;
    setKeys((await api<{ keys: Key[] }>('/api/passkeys')).keys);
    setMsg({ kind: 'info', text: '이 기기를 등록했어요. 다음부터 로그인 화면에서 "얼굴·지문으로 들어가기"를 누르세요.' });
  });
  const removeKey = (k: Key) => run(async () => { setKeys((await api<{ keys: Key[] }>(`/api/passkeys?id=${encodeURIComponent(k.id)}`, { method: 'DELETE' })).keys); });

  return (
    <section className="card stack" aria-labelledby="login-sec-title">
      <h4 id="login-sec-title" className="setting-label" style={{ margin: 0 }}>로그인</h4>
      <form className="setting" onSubmit={saveId} aria-label="개인 아이디">
        <span className="muted small">
          {loginId ? <>지금 아이디: <b>{loginId}</b> · 비밀번호를 바꾸려면 새로 적고 저장해요.</> : '긴 코드 대신 쓸 내 아이디와 비밀번호를 정해요. 미니허브·미니로그·미니어리 모두 같아요.'}
        </span>
        <input className="input" aria-label="새 아이디" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} value={id} placeholder="예) minho" onChange={e => setId(e.target.value)} />
        <input className="input" aria-label="새 비밀번호" name="new-password" type="password" autoComplete="new-password" maxLength={64} value={pw} placeholder="비밀번호 6자 이상" onChange={e => setPw(e.target.value)} />
        <input className="input" aria-label="새 비밀번호 한 번 더" type="password" autoComplete="new-password" maxLength={64} value={pw2} placeholder="한 번 더" onChange={e => setPw2(e.target.value)} />
        <div className="code-row" style={{ flexWrap: 'wrap' }}>
          <button className="btn small" type="submit" disabled={busy || !id.trim() || !pw}>{loginId ? '아이디·비밀번호 바꾸기' : '아이디 만들기'}</button>
          {loginId && <button className="btn ghost small" type="button" onClick={() => { void removeId(); }} disabled={busy}>아이디 로그인 끄기</button>}
        </div>
        <span className="muted small">아이디는 영어 소문자·숫자 3~20자, 비밀번호는 6자 이상이에요. 10번 틀리면 그 아이디는 10분 동안 잠겨요.</span>
      </form>
      <div className="setting" role="group" aria-label="얼굴·지문 로그인">
        <span className="setting-label">얼굴·지문 로그인</span>
        <span className="muted small">{can
          ? '이 기기를 등록하면 Face ID·지문·PC 잠금 해제로 바로 들어와요. 기기마다, 앱마다 한 번씩 등록해요(얼굴·지문 정보는 기기 밖으로 나가지 않아요).'
          : '이 브라우저는 얼굴·지문 로그인을 쓸 수 없어요.'}</span>
        {keys && keys.length > 0 && (
          <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0, gap: 6 }} aria-label="등록한 기기">
            {keys.map(k => (
              <li key={k.id} className="code-row" style={{ justifyContent: 'space-between' }}>
                <span className="small">{k.name} <span className="muted">#{k.tag} · {day(k.created_at)} 등록{k.last_used_at ? ` · ${day(k.last_used_at)} 사용` : ''}</span></span>
                <button type="button" className="btn ghost small" onClick={() => { void removeKey(k); }} disabled={busy} aria-label={`${k.name} #${k.tag} 지우기`}>지우기</button>
              </li>
            ))}
          </ul>
        )}
        {can && <button type="button" className="btn small" style={{ justifySelf: 'start' }} onClick={() => { void addKey(); }} disabled={busy}>이 기기 등록하기</button>}
      </div>
      {/* 2026-12-30 소유자: Cloudflare 비밀값(USER_CODE_HASHES)에 넣을 해시를 만드는 쪽 바로 열기. 코드는 브라우저 안에서만 계산 */}
      <div className="setting" role="group" aria-label="로그인 코드 해시">
        <span className="setting-label">로그인 코드 해시</span>
        <span className="muted small">새 사람·새 코드를 Cloudflare 비밀값 USER_CODE_HASHES에 넣을 때 써요. 코드는 이 브라우저 안에서만 계산하고 보내지 않아요.</span>
        <a className="btn ghost small" style={{ justifySelf: 'start' }} href="/code-hash.html" target="_blank" rel="noopener noreferrer">해시 만들기 열기 ↗</a>
      </div>
      {msg && <p className={msg.kind === 'error' ? 'error small' : 'muted small'} role={msg.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{msg.text}</p>}
    </section>
  );
}
