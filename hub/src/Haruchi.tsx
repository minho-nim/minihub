import { useEffect, useRef, useState } from 'react';
import { api, formatNumber } from '../../shared/client/api';

const wallet = 'https://haruchi.pages.dev/';
type Summary = {linked:false} | {linked:true; week:boolean; remaining:number; pending:number};

export function HaruchiLogin({user,name,challenge,resume}:{resume:boolean;user:string;name:string;challenge:string}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const key = 'haruchi.approved.' + user;
  const started = useRef(false);
  const [approved] = useState(() => {
    try { return resume && localStorage.getItem(key) === '1'; } catch { return false; }
  });
  useEffect(() => {
    if (approved && !started.current) {
      started.current = true;
      void accept();
    }
  }, [approved]);
  async function accept() {
    setBusy(true);
    try {
      const {code} = await api<{code:string}>('/api/haruchi',{method:'POST',body:{action:'login',challenge,user}});
      try { localStorage.setItem(key,'1'); } catch { /* 다음에 다시 확인 */ }
      location.replace(wallet+'#hub-return/'+code);
    } catch { setBusy(false); setError('하루치에서 다시 연결해 주세요.'); }
  }
  if (approved && !error) return <main className="page" role="status">하루치를 여는 중…</main>;
  return <main className="page"><section className="card login stack">
    <h1>하루치에 연결</h1>
    <p>{name}님 계정으로 하루치를 열고 내 대시보드에서 잔액과 등록 대기 건수를 확인할 수 있어요.</p>
    <p className="muted small">기존 하루치 장부가 있다면 먼저 그 장부에 로그인한 뒤 설정에서 연결하세요. 처음 로그인하면 새 장부가 생겨요.</p>
    {error && <p role="alert">{error}</p>}
    <button className="btn primary" disabled={busy} onClick={accept}>하루치로 계속</button>
    <a className="btn" href="/">취소</a>
  </section></main>;
}

export function Haruchi({user}:{user:string}) {
  const [value,set] = useState<Summary|'busy'|'error'|null>(null);
  async function read() {
    set('busy');
    try { set(await api<Summary>('/api/haruchi',{method:'POST',body:{action:'summary',user}})); }
    catch { set('error'); }
  }
  return <section className="card haruchi" aria-label="내 하루치">
    <div><strong>하루치</strong>
      <div className="muted small" aria-live="polite">
        {!value?'생활비와 등록 대기':value==='busy'?'불러오는 중…':value==='error'?'연결을 확인해 주세요.':
          !value.linked?'하루치에서 미니허브로 로그인해 주세요.':
          <>{value.week?'이번 주':'오늘'} <b>{formatNumber(Math.abs(value.remaining))}원 {value.remaining<0?'초과':'남음'}</b> · 등록 대기 {value.pending}건</>}
      </div>
    </div>
    <div><button className="btn" disabled={value==='busy'} onClick={()=>value && value!=='error'?set(null):read()}>{value==='error'?'다시 시도':value?'숨기기':'요약 보기'}</button>
    <a className="btn" href={wallet+'#minihub'} rel="noopener noreferrer">하루치 열기</a></div>
  </section>;
}
