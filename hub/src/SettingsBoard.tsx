import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';
import { applyTheme, type Theme } from '../../shared/client/theme';
import { useNameOf } from './names';
import { AiLinkPanel } from './AiLink';
import { FontsPanel } from './Fonts';
import { LoginSecurity } from './LoginSecurity';
import { ErrorLogBox, FeedbackBox, buildLabel } from './Reports';

// 허브 설정(소유자 결정 2026-12-01): 윗줄 '통합'은 다 보이게, 아래는 C / D를 좌우로 비교, 그 아래 '내 것 바꾸기'.
// 다른 사람 칸은 상태만(키·주소·토큰은 안 보임). 바꾸기는 내 계정만.
type Scope = 'all' | 'me';
interface MeLite { user: 'C' | 'D'; name: string; theme: Theme; gemini: { connected: boolean } }
interface Person { user: string; gemini: boolean; ai_link: { connected: boolean; write: boolean } }
interface Account { user: string; blogs: { blog_id: string; platform: string; name: string; url: string; post_count: number }[]; handles: { platform: string; label: string; handle: string; url: string }[]; contact_email: string }
interface Font { id: string; name: string; owner: string; mine: boolean; shared: boolean }
const ORDER = ['C', 'D'];
const HANDLES = [['instagram', '인스타그램'], ['threads', '스레드'], ['x', 'X'], ['youtube', '유튜브']] as const;
const httpsOnly = (u: string) => (u.startsWith('https://') ? u : undefined);

export function SettingsBoard({ me, scope, setScope, onMe }: { me: MeLite; scope: Scope; setScope: (s: Scope) => void; onMe: (next: Partial<Pick<MeLite, 'name' | 'theme'>>) => void }) {
  const nameOf = useNameOf();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [fonts, setFonts] = useState<Font[] | null>(null);
  const [err, setErr] = useState('');
  const [name, setName] = useState(me.name);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  useEffect(() => {
    const fail = (e: unknown) => setErr(e instanceof Error ? e.message : '불러오지 못했어요.');
    api<{ people: Person[] }>('/api/people').then(d => setPeople(d.people)).catch(fail);
    api<{ users: Account[] }>('/api/accounts').then(d => setAccounts(d.users)).catch(fail);
    api<{ fonts: Font[] }>('/api/fonts').then(d => setFonts(d.fonts)).catch(fail);
  }, []);

  async function save(patch: { name?: string; theme?: Theme }) {
    setBusy(true); setMessage(null);
    try {
      const { profile } = await api<{ profile: { name: string; theme: Theme } }>('/api/settings', { method: 'PUT', body: patch });
      if (patch.theme) applyTheme(profile.theme);
      onMe(profile);
      setName(profile.name);
      setMessage({ kind: 'info', text: patch.name ? '이름을 바꿨어요. mini-log에도 이 이름으로 보여요.' : '화면 테마를 바꿨어요. mini-log에도 적용돼요.' });
    } catch (e) { setMessage({ kind: 'error', text: e instanceof Error ? e.message : '저장하지 못했어요.' }); }
    finally { setBusy(false); }
  }

  const sharedFonts = (fonts ?? []).filter(f => f.shared);
  const person = (u: string) => people?.find(p => p.user === u);
  const account = (u: string) => accounts?.find(a => a.user === u);
  const fontsOf = (u: string) => (fonts ?? []).filter(f => f.owner === u);
  const pill = (on: boolean | undefined, yes: string, no: string) => on === undefined ? <span className="muted small">…</span> : <span className={`tag${on ? ' on' : ''}`}>{on ? yes : no}</span>;
  const cell = (u: string, render: (u: string) => React.ReactNode) => <td key={u} className={u === me.user ? 'mine' : ''}>{render(u)}</td>;

  return (
    <div className="set-board">
      {/* 윗줄: 통합(두 사람 공통·이 기기) */}
      <div className="card settings-card set-common" role="group" aria-labelledby="set-common-title">
        <h3 id="set-common-title" className="section-title" style={{ fontSize: '0.95rem' }}>통합</h3>
        <div className="set-common-row">
          <div className="setting" role="group" aria-labelledby="scope-label">
            <span id="scope-label" className="setting-label">처음 볼 대시보드<span className="muted small"> · 이 기기</span></span>
            <div className="seg">
              <button type="button" aria-pressed={scope === 'all'} onClick={() => setScope('all')}>통합</button>
              <button type="button" aria-pressed={scope === 'me'} onClick={() => setScope('me')}>내 것만</button>
            </div>
          </div>
          <div className="setting" role="group" aria-labelledby="theme-label">
            <span id="theme-label" className="setting-label">화면 테마<span className="muted small"> · 내 계정</span></span>
            <div className="seg">
              {([['auto', '기기 설정 따라'], ['light', '밝게'], ['dark', '어둡게']] as [Theme, string][]).map(([t, label]) => (
                <button key={t} type="button" aria-pressed={me.theme === t} disabled={busy} onClick={() => { void save({ theme: t }); }}>{label}</button>
              ))}
            </div>
          </div>
          <div className="setting">
            <span className="setting-label">같이 쓰는 글씨체<span className="muted small"> · {fonts ? `${sharedFonts.length}개` : '…'}</span></span>
            <span className="small">{fonts ? (sharedFonts.length ? sharedFonts.map(f => `${f.name}(${nameOf(f.owner)})`).join(' · ') : <span className="muted">아직 없어요</span>) : '…'}</span>
          </div>
          <div className="setting">
            <span className="setting-label">로그인</span>
            <span className="small muted">사용자 {me.user} · 쓰는 동안 계속(30일 동안 안 쓰면 다시 로그인)</span>
          </div>
        </div>
      </div>

      {/* C / D 좌우 비교(상태만) */}
      <div className="card set-compare" id="accounts" aria-labelledby="set-compare-title">
        <h3 id="set-compare-title" className="section-title" style={{ fontSize: '0.95rem' }}>계정 비교</h3>
        {err && <p className="error small" role="alert" style={{ margin: 0 }}>{err}</p>}
        <div className="scroll">
          <table className="set-table">
            <thead><tr><th scope="col"><span className="sr-only">항목</span></th>{ORDER.map(u => <th key={u} scope="col" className={u === me.user ? 'mine' : ''}>{nameOf(u)}{u === me.user ? <span className="tag on">나</span> : <span className="muted small"> 보기만</span>}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">Gemini 키</th>{ORDER.map(u => cell(u, x => pill(person(x)?.gemini, '연결됨', '연결 안 됨')))}</tr>
              <tr><th scope="row">AI 연결(Claude)</th>{ORDER.map(u => cell(u, x => { const p = person(x); return p ? <>{pill(p.ai_link.connected, '연결됨', '안 함')}{p.ai_link.connected && <span className="muted small"> 쓰기 {p.ai_link.write ? '켜짐' : '꺼짐'}</span>}</> : pill(undefined, '', ''); }))}</tr>
              <tr><th scope="row">글씨체</th>{ORDER.map(u => cell(u, x => fonts ? <span className="small">{fontsOf(x).length}개{fontsOf(x).length ? ` · 같이 쓰기 ${fontsOf(x).filter(f => f.shared).length}` : ''}</span> : '…'))}</tr>
              <tr><th scope="row">블로그</th>{ORDER.map(u => cell(u, x => { const a = account(x); return !a ? '…' : a.blogs.length ? a.blogs.map(b => <a key={b.blog_id} className="small" href={httpsOnly(b.url)} target="_blank" rel="noopener noreferrer">{b.platform} {b.name}<span className="muted"> · 글 {b.post_count.toLocaleString('ko-KR')}</span></a>) : <span className="muted small">없음</span>; }))}</tr>
              {HANDLES.map(([platform, label]) => (
                <tr key={platform}><th scope="row">{label}</th>{ORDER.map(u => cell(u, x => { const a = account(x); if (!a) return '…'; const h = a.handles.find(y => y.platform === platform); return h ? <a className="small" href={httpsOnly(h.url)} target="_blank" rel="noopener noreferrer">@{h.handle}</a> : <span className="muted small">안 적음</span>; }))}</tr>
              ))}
              <tr><th scope="row">연락 이메일</th>{ORDER.map(u => cell(u, x => { const a = account(x); return !a ? '…' : a.contact_email ? <span className="small set-break">{a.contact_email}</span> : <span className="muted small">안 적음</span>; }))}</tr>
            </tbody>
          </table>
        </div>
        <p className="muted small" style={{ margin: 0 }}>블로그·SNS·연락 이메일은 각자 미니로그 '내 계정'에서 적어요. 비밀번호·키는 보이지 않아요.</p>
      </div>

      {/* 내 것 바꾸기 */}
      <div className="set-mine" aria-labelledby="set-mine-title">
        <h3 id="set-mine-title" className="section-title" style={{ fontSize: '0.95rem' }}>내 것 바꾸기 <span className="muted small">· {me.name}</span></h3>
        <div className="set-mine-grid">
          <div className="card">
            <form className="setting" onSubmit={e => { e.preventDefault(); void save({ name }); }}>
              <label htmlFor="my-name">이름</label>
              <div className="code-row">
                <input id="my-name" className="input" value={name} maxLength={20} autoComplete="nickname" onChange={e => setName(e.target.value)} />
                <button className="btn small" type="submit" disabled={busy || !name.trim() || name.trim() === me.name}>이름 바꾸기</button>
              </div>
              <span className="muted small">대시보드·월간 보고·mini-log에 보이는 이름이에요.</span>
            </form>
            {message && <p className={message.kind === 'error' ? 'error' : 'muted small'} role={message.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{message.text}</p>}
            <div className="setting">
              <span className="setting-label">Gemini 키</span>
              {me.gemini.connected
                ? <span className="muted small">서버 비밀값으로 등록돼 있어요. 바꾸려면 Cloudflare에서 <code>GEMINI_KEY_{me.user}</code>를 바꿔요.</span>
                : <ol className="help small muted"><li>Cloudflare → minihub·mini-log 프로젝트 → Settings → Variables and Secrets</li><li>비밀값 이름 <code>GEMINI_KEY_{me.user}</code>, 값에 Gemini API 키</li><li>저장한 뒤 다시 배포하면 연결돼요</li></ol>}
            </div>
          </div>
          <LoginSecurity />
          <AiLinkPanel />
          <FontsPanel />
          {/* O1·O2: 문의·의견과 화면 오류 기록(내 것만) */}
          <div className="card report-card"><FeedbackBox /><ErrorLogBox /></div>
        </div>
      </div>
      {/* Q6: 어느 판인지 */}
      <p className="muted small app-version" style={{ margin: 0 }}>미니허브 빌드 {buildLabel()}</p>
    </div>
  );
}
