import { useState } from 'react';
import { api } from '../../shared/client/api';

// U7-A(2026-12-06 소유자): 약관·개인정보처리방침 링크 자리 + 미니로그 기록 모두 지우기(두 번 확인)
// shortcut: 약관·개인정보처리방침 글은 소유자가 정한 뒤 주소를 넣는다(지금은 '준비 중' 표시), 문안 확정 때 고친다
const TERMS_URL = '';
const PRIVACY_URL = '';
const CONFIRM = '모두 지우기';

export function PolicyLinks() {
  const link = (url: string, label: string) => (url
    ? <a href={url} target="_blank" rel="noopener noreferrer">{label}</a>
    : <span className="muted">{label}(준비 중)</span>);
  return <p className="small policy-links" style={{ margin: 0 }}>{link(TERMS_URL, '이용약관')} · {link(PRIVACY_URL, '개인정보처리방침')}</p>;
}

export function DeleteAccountCard() {
  const [step, setStep] = useState<0 | 1>(0);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run() {
    setBusy(true); setError('');
    try {
      await api('/api/account/delete', { body: { confirm: typed.trim() } });
      try { Object.keys(localStorage).filter(k => k.startsWith('minilog.')).forEach(k => localStorage.removeItem(k)); } catch { /* 없음 */ }
      window.location.assign('/');
    } catch (e) { setError(e instanceof Error ? e.message : '지우지 못했어요. 잠시 뒤 다시 해 주세요.'); setBusy(false); }
  }
  return (
    <div className="danger-box">
      <b className="small">미니로그 기록 모두 지우기</b>
      <p className="muted small" style={{ margin: 0 }}>원고·사진·협찬·메일 연결·설정 등 이 계정의 미니로그 기록을 모두 지워요. 되돌릴 수 없어요. 로그인 코드와 미니허브·미니어리 기록은 그대로예요. 먼저 '백업'에서 받아 두세요.</p>
      {step === 0 ? <button type="button" className="btn ghost small danger" onClick={() => setStep(1)}>기록 지우기…</button> : (
        <div className="danger-confirm">
          <label className="small" htmlFor="del-confirm">정말 지우려면 <b>{CONFIRM}</b>라고 적어 주세요</label>
          <input id="del-confirm" className="input" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" maxLength={20} />
          <div className="rev-actions">
            <button type="button" className="btn small danger" disabled={busy || typed.trim() !== CONFIRM} onClick={() => { void run(); }}>{busy ? '지우는 중…' : '영구히 지우기'}</button>
            <button type="button" className="btn ghost small" onClick={() => { setStep(0); setTyped(''); setError(''); }}>그만두기</button>
          </div>
        </div>
      )}
      {error && <p className="error small" role="alert" style={{ margin: 0 }}>{error}</p>}
    </div>
  );
}
