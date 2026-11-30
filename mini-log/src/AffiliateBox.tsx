import { useState } from 'react';
import { AFFILIATE_KINDS, appendAffiliate, readAffiliateUrl, type AffiliateKind } from './affiliate';
import { CoupangSearch } from './CoupangSearch';

// 제휴 링크(시안 2A): 파트너스 화면에서 직접 만든 링크를 붙여 넣으면 대가성 문구와 함께 본문 끝에 넣는다(계정 연결 없음).
const OPEN_KEY = 'minilog.affiliate.open';
export function AffiliateBox({ body, onBody, draftId, canAi = false }: { body: string; onBody: (next: string) => void; draftId: string; canAi?: boolean }) {
  // U2: 쓰던 도구는 열린 채로 기억(이 기기)
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(OPEN_KEY) === '1'; } catch { return false; } });
  const [kind, setKind] = useState<AffiliateKind>('coupang');
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [msg, setMsg] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  function add() {
    const r = readAffiliateUrl(url, kind);
    if ('error' in r) { setMsg({ kind: 'error', text: r.error }); return; }
    if (body.includes(r.url)) { setMsg({ kind: 'info', text: '이미 본문에 있는 링크예요.' }); return; }
    onBody(appendAffiliate(body, kind, r.url, label));
    setUrl(''); setLabel('');
    setMsg({ kind: 'info', text: '본문 끝에 대가성 문구와 함께 넣었어요. 링크 위치는 본문에서 옮겨도 돼요(문구는 링크 가까이에).' });
  }
  return (
    <details className="card affiliate-box" open={open} onToggle={e => { const on = (e.currentTarget as HTMLDetailsElement).open; if (on !== open) { setOpen(on); try { localStorage.setItem(OPEN_KEY, on ? '1' : ''); } catch { /* 이번 화면만 */ } } }}>
      <summary><b>제휴 링크 넣기</b> <span className="muted small">쿠팡 파트너스·네이버 쇼핑 커넥트 · 대가성 문구 같이</span></summary>
      <div className="stack" style={{ gap: 8, marginTop: 8 }}>
        <div className="chip-row" role="radiogroup" aria-label="제휴 종류">
          {(Object.keys(AFFILIATE_KINDS) as AffiliateKind[]).map(k => <button key={k} type="button" role="radio" aria-checked={kind === k} className="chip-btn" aria-pressed={kind === k} onClick={() => setKind(k)}>{AFFILIATE_KINDS[k].label}</button>)}
        </div>
        <div className="url-import-row">
          <label htmlFor="aff-url" className="sr-only">제휴 링크 주소</label>
          <input id="aff-url" autoComplete="off" spellCheck={false} className="input" type="url" inputMode="url" maxLength={500} placeholder="https://link.coupang.com/a/…" value={url} onChange={e => setUrl(e.target.value)} />
        </div>
        <div className="url-import-row">
          <label htmlFor="aff-label" className="sr-only">링크 앞에 붙일 상품 이름(선택)</label>
          <input id="aff-label" autoComplete="off" className="input" maxLength={40} placeholder="상품 이름(선택) 예: 소금빵 틀" value={label} onChange={e => setLabel(e.target.value)} />
          <button type="button" className="btn small primary" disabled={!url.trim()} onClick={add}>원고에 넣기</button>
        </div>
        <p className="muted small" style={{ margin: 0 }}>넣는 문구: “{AFFILIATE_KINDS[kind].text}”</p>
        {msg && <p role={msg.kind === 'error' ? 'alert' : 'status'} className={msg.kind === 'error' ? 'error small' : 'muted small'} style={{ margin: 0 }}>{msg.text}</p>}
        <CoupangSearch draftId={draftId} body={body} onBody={onBody} canAi={canAi} />
      </div>
    </details>
  );
}
