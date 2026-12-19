import { useEffect, useState, type ReactNode } from 'react';
import { api } from '../../shared/client/api';

// 아침 브리핑 카드(첫 화면)와 아침 알림 켜기(설정). 할 일은 서버가 규칙으로 고른다(AI 없음).
type Kind = 'deadline' | 'apply' | 'reply' | 'suggest' | 'post' | 'event' | 'payment' | 'fix' | 'feed' | 'after';
interface BriefItem { kind: Kind; title: string; sub: string; target: 'campaigns' | 'mail' | 'drafts' | 'calendar' }
export interface Brief { today: string; items: BriefItem[]; counts: { posted_week: number; receivable: number; waiting: number; suggest: number; events?: number }; style_new?: number;
  /** 앱이 미리 해 둔 일(오늘 담은 공고·하루 안에 준비한 썸네일·분류한 메일·답장 초안) */
  auto?: { campaigns: number; thumbs: number; mails: number; replies: number } }
const won = (n: number) => (n >= 10000 ? `${Math.round(n / 1000) / 10}만` : n.toLocaleString('ko-KR'));
const dayLabel = (d: string) => new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));

/** 휴대폰 폭(839px 이하)인지. 휴대폰은 첫 화면이 원고 목록이라 브리핑 카드를 목록 위에 둔다 */
export function usePhone() {
  const q = '(max-width: 839px)';
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches);
  useEffect(() => {
    const m = window.matchMedia?.(q);
    if (!m) return;
    const on = () => setPhone(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return phone;
}

/** 급한 일이 없을 때도 '지금 할 일' 하나를 버튼으로: 쓰던 원고 이어 쓰기 → 없으면 새 원고·글감 */
interface DraftLite { id: string; title: string; status: string; updated_at: number; body?: string; experience?: string }
interface CampLite { brand: string; status: string }

/** 2A(2026-12-06 소유자 '1b2a'): 진행 줄은 '지금 할 일'의 단계로 — 원고면 5칸(사진·경험·초안·점검·올리기), 협찬이면 4칸(신청·진행·게시·정산) */
const DRAFT_FLOW = ['사진', '경험', '초안', '점검', '올리기'];
const DEAL_FLOW = ['신청', '진행', '게시', '정산'];
function draftStage(d: DraftLite): number {
  if (d.status === 'approved') return 4;
  if (d.status !== 'draft') return -1;
  return !(d.experience ?? '').trim() ? 1 : !(d.body ?? '').trim() ? 2 : 3; // 사진은 선택이라 건너뛴다
}
function dealStage(status: string): number {
  return ['interested', 'applied', 'proposed'].includes(status) ? 0 : status === 'in_progress' ? 1 : status === 'posted' ? 2 : status === 'paid' ? 3 : -1;
}
function heroFlow(first: BriefItem | undefined, writing: DraftLite | undefined, drafts: DraftLite[], camps: CampLite[]): { name: string; stages: string[]; now: number } | null {
  const short = (t: string) => `‘${(t.trim() || '제목 없는 원고').slice(0, 20)}’`;
  if (first) {
    // 할 일 제목에 들어 있는 협찬 이름(가장 긴 것) → 협찬 4칸
    const camp = [...camps].filter(c => c.brand && first.title.includes(c.brand)).sort((a, b) => b.brand.length - a.brand.length)[0];
    if (camp && dealStage(camp.status) >= 0) return { name: short(camp.brand), stages: DEAL_FLOW, now: dealStage(camp.status) };
    const d = drafts.find(x => x.title.trim() && first.title.includes(x.title.trim()));
    if (d && draftStage(d) >= 0) return { name: short(d.title), stages: DRAFT_FLOW, now: draftStage(d) };
    return null; // 지금 할 일과 맞는 진행이 없으면 줄을 안 보인다(엉뚱한 원고 진행이 뜨지 않게)
  }
  return writing && draftStage(writing) >= 0 ? { name: short(writing.title), stages: DRAFT_FLOW, now: draftStage(writing) } : null;
}

/** ① '나중에': 오늘만 뒤로 미룬 할 일(이 기기 기억, 날이 바뀌면 비움) */
const LATER_KEY = 'minilog.today.later';
const itemKey = (it: { kind: string; title: string }) => `${it.kind}:${it.title}`;
function loadLater(day: string): string[] {
  try { const v = JSON.parse(localStorage.getItem(LATER_KEY) ?? 'null') as { day: string; keys: string[] } | null; return v?.day === day && Array.isArray(v.keys) ? v.keys.filter(k => typeof k === 'string') : []; } catch { return []; }
}
function saveLater(day: string, keys: string[]) { try { localStorage.setItem(LATER_KEY, JSON.stringify({ day, keys: [...new Set(keys)].slice(-30) })); } catch { /* 기억만 못 함 */ } }
/** 숫자가 0에서 올라가며 보인다(0.6초, 동작 줄이기 설정이면 바로) */
function CountUp({ to, format = n => String(n) }: { to: number; format?: (n: number) => string }) {
  const [n, setN] = useState(() => (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? to : 0));
  useEffect(() => {
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(to); return; }
    let raf = 0; const start = performance.now(), from = 0;
    const step = (t: number) => { const k = Math.min(1, (t - start) / 600), e = 1 - (1 - k) ** 3; setN(Math.round(from + (to - from) * e)); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{format(n)}</>;
}

export function BriefCard({ name, onGo, drafts = [], campaigns = [], onOpenDraft, onCreate, onIdeas, data, hero = false, autoCount = 0, lead, children }: { name: string; onGo: (target: BriefItem['target']) => void; drafts?: DraftLite[]; /** 오늘 보드: 진행 줄을 지금 할 일의 협찬 단계로 */ campaigns?: CampLite[]; onOpenDraft?: (id: string) => void; onCreate?: () => void; onIdeas?: () => void; /** 이미 읽어 온 브리핑(오늘 보드가 함께 쓴다). 없으면 직접 읽는다 */ data?: Brief | null; /** 오늘 보드: 가장 급한 일 하나를 크게, 나머지는 '그다음 할 일'로 */ hero?: boolean; /** 오늘 보드: 앱이 미리 해 둔 일 수(접기 줄에 보임) */ autoCount?: number; /** 오늘 보드: 할 일 바로 아래, 접기 위에 둘 것(처음 쓰는 사람의 시작하기) */ lead?: ReactNode; /** 오늘 보드: 접힌 칸 안에 둘 것 */ children?: ReactNode }) {
  const [own, setBrief] = useState<Brief | null>(null);
  const [, bump] = useState(0);
  const [moreOpen, setMoreState] = useState(() => { try { return localStorage.getItem('minilog.today.more') === '1'; } catch { return false; } });
  const setMore = (v: boolean) => { setMoreState(v); try { localStorage.setItem('minilog.today.more', v ? '1' : '0'); } catch { /* 기억만 못 함 */ } };
  useEffect(() => { if (data !== undefined) return; let alive = true; api<Brief>('/api/brief').then(b => { if (alive) setBrief(b); }).catch(() => { /* 카드만 안 보임 */ }); return () => { alive = false; }; }, [data]);
  const brief = data !== undefined ? data : own;
  if (!brief) return null;
  const top = brief.items.slice(0, 3);
  const c = brief.counts;
  const writing = [...drafts].filter(d => d.status !== 'published').sort((a, b) => b.updated_at - a.updated_at)[0];
  // U4: 0이 아닌 숫자만 한 줄로(모두 0이면 숨김)
  const nums: [string, number, ((n: number) => string)?][] = [['이번 주 게시', c.posted_week], ['받을 금액', c.receivable, n => `${won(n)}원`], ['답장 기다림', c.waiting], ['단계 확인', c.suggest]];
  const shown = nums.filter(([, n]) => n > 0);
  const kpis = shown.length ? (
    <div className="brief-kpis" aria-label="숫자 요약">
      {shown.map(([label, n, format]) => <div key={label}><span className="muted small">{label}</span><b><CountUp to={n} format={format} /></b></div>)}
    </div>
  ) : null;
  if (hero) {
    // ①(2026-12-05 소유자 '12345 ㄱ'): 지금 할 일 하나만 크게, 위에 진행 줄, 나머지는 한 겹 접기
    const later = loadLater(brief.today);
    const order = [...brief.items.filter(it => !later.includes(itemKey(it))), ...brief.items.filter(it => later.includes(itemKey(it)))];
    const first = order[0] && !later.includes(itemKey(order[0])) ? order[0] : undefined;
    const rest = first ? order.slice(1) : order;
    // 2026-12-11 시안 D2: 오늘 할 일 3장 — 지금 할 일 아래에 다음 두 장을 겹친 카드로
    const thens = first ? rest.slice(0, 2) : [];
    /** 접힌 칸 목록: 위 겹친 카드에 이미 보인 것은 빼고 */
    const others = rest.slice(thens.length);
    const flow = heroFlow(first, writing, drafts, campaigns);
    const foldParts = [others.length ? `다른 할 일 ${others.length}개` : '', autoCount ? `자동으로 해 둔 일 ${autoCount}개` : '', '일정·메일·이번 주'].filter(Boolean).join(' · ');
    return (
      <section className="brief brief-hero-mode" aria-labelledby="brief-title">
        <div className="brief-head"><h2 id="brief-title">좋은 하루예요{name ? `, ${name}님` : ''}</h2><span className="muted small">{dayLabel(brief.today)}</span></div>
        {flow && (
          <div className="today-flow-wrap">
            <span className="small muted">{flow.name} 진행</span>
            <ol className="today-flow" aria-label={`${flow.name} 진행`}>
              {flow.stages.map((st, i) => <li key={st} className={i < flow.now ? 'done' : i === flow.now ? 'now' : ''} aria-current={i === flow.now ? 'step' : undefined}>{st}{i < flow.now ? ' ✓' : ''}</li>)}
            </ol>
          </div>
        )}
        <div className="brief-hero">
          {first ? (
            <>
              <div className="brief-hero-t"><span className="small">1 · 지금 할 일</span><b>{first.title}</b><span className="small">{first.sub}</span></div>
              <div className="ai-row">
                <button type="button" className="btn brief-hero-go" onClick={() => onGo(first.target)} aria-label={`열기: ${first.title}`}>이어서 하기 →</button>
                <button type="button" className="btn ghost" onClick={() => { saveLater(brief.today, [...later, itemKey(first)]); bump(n => n + 1); }} aria-label={`나중에: ${first.title}`}>나중에</button>
              </div>
            </>
          ) : (
            <>
              <div className="brief-hero-t"><span className="small">{brief.items.length ? '남은 할 일은 모두 나중으로 미뤘어요' : '오늘 급한 일은 없어요'}</span><b>{writing ? <><span className="brief-hero-name">‘{writing.title.trim() || '제목 없는 원고'}’</span> 마무리하기</> : '새 글 시작하기'}</b><span className="small">{writing ? '쓰던 원고를 이어서 마무리해 볼까요?' : '마감·답장·쓰던 원고가 없어요. 새 글을 시작해 볼까요?'}</span></div>
              <div className="ai-row">
                {writing && onOpenDraft && <button type="button" className="btn brief-hero-go" onClick={() => onOpenDraft(writing.id)} aria-label={`‘${writing.title.trim() || '제목 없는 원고'}’ 이어 쓰기`}>이어 쓰기 →</button>}
                {!writing && onCreate && <button type="button" className="btn brief-hero-go" onClick={onCreate}>첫 글 쓰기 →</button>}
                {onIdeas && <button type="button" className="btn ghost" onClick={onIdeas}>글감에서 고르기</button>}
                {later.length > 0 && <button type="button" className="btn ghost" onClick={() => { saveLater(brief.today, []); bump(n => n + 1); }}>미룬 일 다시 보기</button>}
              </div>
            </>
          )}
        </div>
        {thens.length > 0 && (
          <ol className="brief-then" aria-label="그다음 할 일">
            {thens.map((it, i) => (
              <li key={`${it.kind}-${i}`} style={{ ['--depth' as string]: i + 1 }}>
                <span className="brief-then-n">{i + 2} · {i === 0 ? '그다음' : '그 뒤'}</span>
                <span className="brief-t">{it.title}<small>{later.includes(itemKey(it)) ? '나중에로 미룸 · ' : ''}{it.sub}</small></span>
                <button type="button" className="btn small" onClick={() => onGo(it.target)} aria-label={`열기: ${it.title}`}>열기</button>
              </li>
            ))}
          </ol>
        )}
        {lead}
        <details className="today-more" open={moreOpen} onToggle={e => setMore((e.currentTarget as HTMLDetailsElement).open)}>
          <summary>{foldParts} {moreOpen ? '접기' : '펼치기'}</summary>
          <div className="today-more-body">
            {others.length > 0 && (
              <section className="card step" aria-labelledby="brief-next-title">
                <h3 id="brief-next-title" className="step-title">다른 할 일<span className="step-sub">{others.length}개</span></h3>
                <ol className="brief-list">
                  {others.slice(0, 8).map((it, i) => (
                    <li key={`${it.kind}-${i}`}>
                      <span className="brief-n" aria-hidden="true">{i + (first ? thens.length + 2 : 1)}</span>
                      <span className="brief-t">{it.title}<small>{later.includes(itemKey(it)) ? '나중에로 미룸 · ' : ''}{it.sub}</small></span>
                      <button type="button" className="btn small" onClick={() => onGo(it.target)} aria-label={`열기: ${it.title}`}>열기</button>
                    </li>
                  ))}
                </ol>
                {others.length > 8 && <p className="muted small" style={{ margin: 0 }}>그 밖에 {others.length - 8}개 더 있어요</p>}
              </section>
            )}
            {children}
            {kpis}
          </div>
        </details>
      </section>
    );
  }
  return (
    <section className="brief" aria-labelledby="brief-title">
      <div className="brief-head"><h2 id="brief-title">좋은 하루예요{name ? `, ${name}님` : ''}</h2><span className="muted small">{dayLabel(brief.today)}</span></div>
      <div className="brief-grid">
        <div className="brief-today">
          <h3>{top.length ? `오늘 할 일 ${brief.items.length}개` : '오늘 급한 일은 없어요'}</h3>
          {top.length > 0 ? (
            <ol>
              {top.map((it, i) => (
                <li key={`${it.kind}-${i}`}>
                  <span className="brief-n" aria-hidden="true">{i + 1}</span>
                  <span className="brief-t">{it.title}<small>{it.sub}</small></span>
                  <button type="button" className="btn small" onClick={() => onGo(it.target)} aria-label={`열기: ${it.title}`}>열기</button>
                </li>
              ))}
            </ol>
          ) : (() => {
            const writing = [...drafts].filter(d => d.status !== 'published').sort((a, b) => b.updated_at - a.updated_at)[0];
            return (
              <div className="brief-next">
                <p className="small" style={{ margin: 0 }}>{writing ? '마감·답장은 없어요. 쓰던 원고를 이어서 마무리해 볼까요?' : '마감·답장·쓰던 원고가 없어요. 새 글을 시작해 볼까요?'}</p>
                <div className="ai-row">
                  {writing && onOpenDraft && <button type="button" className="btn small brief-go" onClick={() => onOpenDraft(writing.id)} aria-label={`‘${writing.title.trim() || '제목 없는 원고'}’ 이어 쓰기`}>이어 쓰기 →</button>}
                  {!writing && onCreate && <button type="button" className="btn small brief-go" onClick={onCreate}>첫 글 쓰기 →</button>}
                  {onIdeas && <button type="button" className="btn small ghost brief-alt" onClick={onIdeas}>글감에서 고르기</button>}
                </div>
              </div>
            );
          })()}
          {brief.items.length > 3 && <p className="small brief-more">그 밖에 {brief.items.length - 3}개 더 있어요</p>}
        </div>
        {/* 숫자가 모두 0이면 숨긴다(할 일에 눈이 가게) */}
        {(c.posted_week || c.receivable || c.waiting || c.suggest) ? <div className="brief-kpis" aria-label="숫자 요약">
          <div><span className="muted small">이번 주 게시</span><b>{c.posted_week}</b></div>
          <div><span className="muted small">받을 금액</span><b>{c.receivable ? `${won(c.receivable)}원` : '0원'}</b></div>
          <div><span className="muted small">답장 기다림</span><b>{c.waiting}</b></div>
          <div><span className="muted small">단계 확인</span><b>{c.suggest}</b></div>
        </div> : null}
      </div>
    </section>
  );
}

const b64ToBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), ch => ch.charCodeAt(0));
const bytesToB64 = (b: Uint8Array) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

/** 설정: 이 기기에서 아침 알림 켜기/끄기. 키가 아직 없으면 관리자용 키 만들기(이 기기 안에서만 만들고 서버로 보내지 않음) */
const SHOW_VAPID_MAKER = false;
export function PushCard() {
  const [info, setInfo] = useState<{ public_key: string | null; devices: number } | null>(null);
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [made, setMade] = useState<{ pub: string; priv: string } | null>(null);
  const supported = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  useEffect(() => {
    api<{ public_key: string | null; devices: number }>('/api/push').then(setInfo).catch(() => setInfo({ public_key: null, devices: 0 }));
    if (supported) navigator.serviceWorker.getRegistration().then(r => r?.pushManager.getSubscription()).then(s => setOn(!!s)).catch(() => setOn(false));
  }, [supported]);

  async function enable() {
    if (!info?.public_key) return;
    setBusy(true); setMsg(null);
    try {
      if ((await Notification.requestPermission()) !== 'granted') throw new Error('알림 허용을 눌러 주세요. 막았다면 브라우저 설정에서 미니로그 알림을 허용해 주세요.');
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(info.public_key) });
      await api('/api/push', { body: sub.toJSON() });
      setOn(true); setInfo(i => i && { ...i, devices: i.devices + 1 });
      setMsg({ kind: 'info', text: '아침 알림을 켰어요. 할 일이 있는 날 아침에 한 번 알려 드려요.' });
    } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '알림을 켜지 못했어요.' }); }
    finally { setBusy(false); }
  }
  async function disable() {
    setBusy(true); setMsg(null);
    try {
      const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      if (sub) { await api('/api/push', { method: 'DELETE', body: { endpoint: sub.endpoint } }); await sub.unsubscribe(); }
      setOn(false); setInfo(i => i && { ...i, devices: Math.max(0, i.devices - 1) });
      setMsg({ kind: 'info', text: '이 기기의 아침 알림을 껐어요.' });
    } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '알림을 끄지 못했어요.' }); }
    finally { setBusy(false); }
  }
  async function makeKeys() {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
    const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
    setMade({ pub: bytesToB64(pub), priv: jwk.d ?? '' });
  }

  const ready = supported && !!info?.public_key;
  return (
    <section className="card step" aria-labelledby="push-title">
      <div className="row-between">
        <h2 id="push-title" className="step-title">아침 알림</h2>
        {/* 켜기/끄기 스위치 하나. 이 기기 기준 */}
        <button type="button" role="switch" aria-checked={!!on} aria-label="이 기기 아침 알림" className={`switch${on ? ' on' : ''}`} disabled={busy || !ready || on === null}
          onClick={() => { void (on ? disable() : enable()); }}><span className="switch-knob" aria-hidden="true" /><span className="switch-t">{on ? '켜짐' : '꺼짐'}</span></button>
      </div>
      <p className="small" style={{ margin: 0 }}>매일 아침 8시 30분쯤, 할 일(마감·답장·오늘 올릴 원고·오늘 일정)이 있으면 이 기기로 한 번 알려요. 알림에는 할 일 제목만 보이고 메일 내용·금액은 넣지 않아요.{info ? ` 알림 켠 기기 ${info.devices}대.` : ''}</p>
      {!supported && <p className="muted small" style={{ margin: 0 }}>이 브라우저는 알림을 받을 수 없어요. 아이폰은 사파리에서 '홈 화면에 추가'로 미니로그를 설치한 뒤 그 앱에서 켜 주세요.</p>}
      {/* 알림 키는 이제 서버가 CRED_KEY 하나로 스스로 만든다. 예전 '알림 키 만들기(관리자)'는 코드만 남기고 화면에서 뺌(SHOW_VAPID_MAKER) */}
      {supported && info && !info.public_key && <p className="muted small" style={{ margin: 0 }}>아직 켤 수 없어요. 관리자에게 '알림 켜기'를 부탁해 주세요.</p>}
      {SHOW_VAPID_MAKER && supported && info && !info.public_key && (
        <details className="small">
          <summary>아직 켤 수 없어요 · 관리자용</summary>
          <div className="stack" style={{ gap: 6, marginTop: 6 }}>
            <p className="muted small" style={{ margin: 0 }}>알림 준비가 아직 안 됐어요. 관리자가 아래에서 알림 열쇠를 만들어 넣으면 켤 수 있어요.</p>
            {!made ? <button type="button" className="btn small" onClick={() => { void makeKeys(); }} style={{ justifySelf: 'start' }}>알림 키 만들기(관리자)</button> : (
              <div className="push-keys" aria-label="새 알림 키">
                <label className="small" htmlFor="vapid-pub">VAPID_PUBLIC_KEY</label><input id="vapid-pub" className="input" readOnly value={made.pub} onFocus={e => e.currentTarget.select()} />
                <label className="small" htmlFor="vapid-priv">VAPID_PRIVATE_KEY(비밀, 채팅에 붙이지 마세요)</label><input id="vapid-priv" className="input" readOnly value={made.priv} onFocus={e => e.currentTarget.select()} />
                <p className="muted small" style={{ margin: 0 }}>이 키는 이 기기에서만 만들었고 서버에 보내지 않았어요. 두 값을 넣은 뒤 이 창을 닫으면 다시 볼 수 없어요.</p>
              </div>
            )}
          </div>
        </details>
      )}
      {msg && <p className={msg.kind === 'error' ? 'error small' : 'muted small'} role={msg.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{msg.text}</p>}
    </section>
  );
}
