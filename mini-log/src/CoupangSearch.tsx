import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';
import { announceConnections, SYNCED_NOTE } from './connEvents';
import { appendAffiliate } from './affiliate';
import { ConnectGate } from './ConnectGate';

// 쿠팡 파트너스 공식 API 검색(소유자 결정 2026-11-30): 내 파트너스 키로 상품을 찾아 제휴 링크+대가성 문구를 원고 끝에 넣는다.
// AI 추천: 원고를 읽고 상품 검색어 3개 → 눌러서 검색. 쿠팡 사이트는 긁지 않는다. 사진은 보안 설정상 보여 주지 않는다.
interface Item { name: string; price: number; url: string; rocket: boolean; category: string }
export const AFFILIATE_PROGRAMS: { name: string; url: string; note: string }[] = [
  { name: '쿠팡 파트너스', url: 'https://partners.coupang.com/', note: '링크·Open API 키 발급' },
  { name: '링크프라이스', url: 'https://www.linkprice.com/', note: '여러 쇼핑몰 제휴' },
  { name: '텐핑', url: 'https://tenping.kr/', note: '공유형 제휴 광고' },
  { name: '애드픽', url: 'https://www.adpick.co.kr/', note: '앱·서비스 제휴 광고' },
  { name: '네이버 쇼핑 커넥트', url: 'https://search.naver.com/search.naver?query=%EB%84%A4%EC%9D%B4%EB%B2%84+%EC%87%BC%ED%95%91+%EC%BB%A4%EB%84%A5%ED%8A%B8', note: '네이버 검색으로 열기' },
];

export function CoupangSearch({ draftId, body, onBody, canAi }: { draftId: string; body: string; onBody: (next: string) => void; canAi: boolean }) {
  const [key, setKey] = useState<{ connected: boolean; from: string | null } | null>(null);
  const [access, setAccess] = useState(''), [secret, setSecret] = useState('');
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Item[] | null>(null);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  useEffect(() => { api<{ connected: boolean; from: string | null }>('/api/coupang/key').then(setKey).catch(() => setKey({ connected: false, from: null })); }, []);
  const fail = (e: unknown, fallback: string) => setMsg({ kind: 'error', text: e instanceof Error ? e.message : fallback });
  async function saveKey() {
    setBusy('key'); setMsg(null);
    try { setKey(await api('/api/coupang/key', { method: 'PUT', body: { access_key: access, secret_key: secret } })); setAccess(''); setSecret(''); setMsg({ kind: 'info', text: `쿠팡 파트너스 키를 연결했어요(이 계정만, 암호화해 저장).${SYNCED_NOTE}` }); announceConnections(); }
    catch (e) { fail(e, '키를 저장하지 못했어요.'); } finally { setBusy(''); }
  }
  async function search(word = q) {
    const w = word.trim();
    if (!w) return;
    setQ(w); setBusy('search'); setMsg(null);
    try { setItems((await api<{ items: Item[] }>(`/api/coupang/search?q=${encodeURIComponent(w)}`)).items); }
    catch (e) { fail(e, '찾지 못했어요.'); setItems(null); } finally { setBusy(''); }
  }
  async function suggest() {
    setBusy('ai'); setMsg(null);
    try { const r = await api<{ keywords: string[] }>(`/api/drafts/${draftId}/products`, { method: 'POST', body: {} }); setKeywords(r.keywords); if (!r.keywords.length) setMsg({ kind: 'info', text: '이 원고에 맞는 상품을 찾지 못했어요.' }); }
    catch (e) { fail(e, '추천받지 못했어요.'); } finally { setBusy(''); }
  }
  function insert(it: Item) {
    if (body.includes(it.url)) { setMsg({ kind: 'info', text: '이미 본문에 있는 상품이에요.' }); return; }
    onBody(appendAffiliate(body, 'coupang', it.url, it.name.slice(0, 40)));
    setMsg({ kind: 'info', text: `'${it.name.slice(0, 30)}' 링크를 대가성 문구와 함께 본문 끝에 넣었어요.` });
  }
  return (
    <div className="coupang" role="group" aria-label="쿠팡 파트너스 상품 찾기">
      <p className="small" style={{ margin: 0 }}><b>쿠팡에서 상품 찾기</b> <span className="muted">· 쿠팡 파트너스 공식 API(내 키)로 찾아 내 제휴 링크로 넣어요</span></p>
      {key && !key.connected && (
        <ConnectGate id="coupang" title="쿠팡 파트너스" what="원고에 맞는 상품을 찾아 내 제휴 링크로 넣어요." connected={false}
          steps={['쿠팡 파트너스 → 추가 기능 → Open API를 열어요', 'Access Key와 Secret Key를 받아요', '여기 넣고 키 연결을 눌러요(이 계정만, 암호화해 저장)']}>
        <form className="coupang-key" aria-label="쿠팡 파트너스 키 연결" onSubmit={e => { e.preventDefault(); void saveKey(); }}>
          <span className="muted small">쿠팡 파트너스 → 추가 기능 → Open API에서 받은 키를 넣어요(이 계정만, 암호화해 저장).</span>
          <label className="sr-only" htmlFor="cp-access">Access Key</label>
          <input id="cp-access" className="input" autoComplete="off" spellCheck={false} placeholder="Access Key" value={access} onChange={e => setAccess(e.target.value)} />
          <label className="sr-only" htmlFor="cp-secret">Secret Key</label>
          <input id="cp-secret" className="input" type="password" autoComplete="off" spellCheck={false} placeholder="Secret Key" value={secret} onChange={e => setSecret(e.target.value)} />
          <button type="submit" className="btn small primary" disabled={!access.trim() || !secret.trim() || busy === 'key'}>{busy === 'key' ? '저장 중…' : '키 연결'}</button>
        </form>
        </ConnectGate>
      )}
      {key?.connected && (
        <>
          <form className="url-import-row" aria-label="쿠팡 상품 검색" onSubmit={e => { e.preventDefault(); void search(); }}>
            <label className="sr-only" htmlFor="cp-q">찾을 상품</label>
            <input id="cp-q" autoComplete="off" className="input" maxLength={40} placeholder="예: 소금빵 틀" value={q} onChange={e => setQ(e.target.value)} />
            <button type="submit" className="btn small primary" disabled={!q.trim() || busy === 'search'}>{busy === 'search' ? '찾는 중…' : '찾기'}</button>
            {canAi && <button type="button" className="btn small" disabled={busy === 'ai'} onClick={() => { void suggest(); }}>{busy === 'ai' ? '읽는 중…' : 'AI 추천'}</button>}
          </form>
          {keywords.length > 0 && <div className="chip-row" role="group" aria-label="AI 추천 검색어">{keywords.map(k => <button key={k} type="button" className="chip-btn" onClick={() => { void search(k); }}>{k}</button>)}</div>}
          {items && (items.length === 0 ? <p className="muted small" style={{ margin: 0 }}>찾은 상품이 없어요.</p> : (
            <ul className="coupang-list">
              {items.map(it => (
                <li key={it.url}>
                  <span className="cp-name small"><b>{it.name}</b><span className="muted"> · {it.price.toLocaleString('ko-KR')}원{it.rocket ? ' · 로켓' : ''}{it.category ? ` · ${it.category}` : ''}</span></span>
                  <a className="btn small ghost" href={it.url} target="_blank" rel="noopener noreferrer sponsored">보기</a>
                  <button type="button" className="btn small" onClick={() => insert(it)}>넣기</button>
                </li>
              ))}
            </ul>
          ))}
          <p className="muted small" style={{ margin: 0 }}>{key.from === 'secret' ? '관리자가 넣은 이 계정 키를 써요.' : '이 계정 키로 연결돼 있어요.'} 같은 검색어는 1시간 동안 저장한 결과를 보여 줘요(쿠팡 검색 횟수 제한).</p>
        </>
      )}
      {msg && <p role={msg.kind === 'error' ? 'alert' : 'status'} className={msg.kind === 'error' ? 'error small' : 'muted small'} style={{ margin: 0 }}>{msg.text}</p>}
      <details className="affiliate-programs">
        <summary className="small">다른 제휴 프로그램</summary>
        <ul className="small">{AFFILIATE_PROGRAMS.map(p => <li key={p.name}><a href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</a> <span className="muted">· {p.note}</span></li>)}</ul>
      </details>
    </div>
  );
}
