import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../shared/client/api';
import { BriefCard, type Brief } from './Brief';
import { todayKst, won, type Campaign } from './Campaigns';
import { SourceSwitch, mailInSource, useSource } from './source';
import { Skeleton } from './Skeleton';
import { FirstCheck } from './FirstCheck';
import { StyleNudge } from './StyleNudge';
import { matchFeed, type FeedItem } from '../functions/_campaignFeed';
import { loadPrefs, openFinderNext } from './campaignFinder';
import { focusSettings } from './Settings';
import { useConnectionsChanged } from './connEvents';
import { DailyKeywords, type DailyItem } from './DailyKeywords';

// 오늘 보드(첫 화면): 지금 할 일 · 다가오는 7일 · 답장할 메일 · 진행 흐름(협찬·내 글 한 줄씩) · 블로그/받을 돈/연결 계정.
// 기능을 이어서 보여 주고, 누르면 그 화면으로 간다. 보는 계정(전체·네이버·구글)으로 일정·메일을 거른다.
export interface TodayDraft { id: string; title: string; status: string; body: string; experience: string; planned_on: string | null; updated_at: number; photo_count?: number }
type Target = 'campaigns' | 'mail' | 'calendar' | 'blog' | 'settings' | 'drafts' | 'style';
interface ExtEvent { day: string; title: string; start: string | null }
interface MailRow { id: string; from_name: string; from_addr: string; subject: string; brand: string; kind: string; needs_reply: number; status: string; account?: string; campaign_id: string | null }

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;

// 같은 창 안에서만 기억(로그아웃·새로고침하면 비워짐). 계정이 바뀌면 비운다
const memo: { user: string; brief: Brief | null; camps: Campaign[]; mail: { mails: MailRow[]; accounts?: { provider: string }[] } | null; gcal: { connected: boolean; events: ExtEvent[] } | null; ncal: { available: boolean; connected: boolean; events: ExtEvent[] } | null } =
  { user: '', brief: null, camps: [], mail: null, gcal: null, ncal: null };

export function TodayBoard({ user, name, drafts, onOpenDraft, onCreate, onCreateKeyword, onGo }: {
  user: string; name: string; drafts: TodayDraft[]; onOpenDraft: (id: string) => void; onCreate: () => void; onCreateKeyword: (item: DailyItem) => Promise<void>; onGo: (t: Target | 'ideas') => void;
}) {
  const chosen = useSource();
  if (memo.user !== user) Object.assign(memo, { user, brief: null, camps: [], mail: null, gcal: null, ncal: null });
  // 마지막으로 읽은 값을 먼저 보여 주고(다시 열 때 깜빡임 없이) 뒤에서 새로 읽는다
  const [brief, setBriefS] = useState<Brief | null>(memo.brief);
  const [camps, setCampsS] = useState<Campaign[]>(memo.camps);
  const [mail, setMailS] = useState<{ mails: MailRow[]; accounts?: { provider: string }[] } | null>(memo.mail);
  const [gcal, setGcalS] = useState<{ connected: boolean; events: ExtEvent[] } | null>(memo.gcal);
  const [ncal, setNcalS] = useState<{ available: boolean; connected: boolean; events: ExtEvent[] } | null>(memo.ncal);
  const setBrief = (v: Brief) => { memo.brief = v; setBriefS(v); };
  const setCamps = (v: Campaign[]) => { memo.camps = v; setCampsS(v); };
  const setMail = (v: { mails: MailRow[]; accounts?: { provider: string }[] }) => { memo.mail = v; setMailS(v); };
  const setGcal = (v: { connected: boolean; events: ExtEvent[] }) => { memo.gcal = v; setGcalS(v); };
  const setNcal = (v: { available: boolean; connected: boolean; events: ExtEvent[] }) => { memo.ncal = v; setNcalS(v); };
  // U2-A(2026-12-06): 네이버·구글이 둘 다 연결됐을 때만 보는 계정 칩을 보이고, 하나뿐이면 늘 전체로 본다(숨은 설정으로 일정이 빠지지 않게)
  const mailProviders = new Set((mail?.accounts ?? []).map(a => a.provider));
  const twoSources = (mailProviders.has('naver') || !!ncal?.connected) && (mailProviders.has('gmail') || !!gcal?.connected);
  const source = twoSources ? chosen : 'all';
  useEffect(() => {
    let alive = true;
    const keep = <T,>(set: (v: T) => void) => (v: T) => { if (alive) set(v); };
    // 하나가 실패해도 나머지 칸은 보인다
    api<Brief>('/api/brief').then(keep(setBrief)).catch(() => keep(setBrief)({ today: todayKst(), items: [], counts: { posted_week: 0, receivable: 0, waiting: 0, suggest: 0 } }));
    api<{ campaigns: Campaign[] }>('/api/campaigns').then(d => { if (alive) setCamps(d.campaigns); }).catch(() => {});
    api<{ mails: MailRow[]; accounts?: { provider: string }[] }>('/api/mail').then(keep(setMail)).catch(() => keep(setMail)({ mails: [], accounts: [] }));
    api<{ connected: boolean; events: ExtEvent[] }>('/api/calendar/google').then(keep(setGcal)).catch(() => keep(setGcal)({ connected: false, events: [] }));
    api<{ available: boolean; connected: boolean; events: ExtEvent[] }>('/api/calendar/naver').then(keep(setNcal)).catch(() => {});
    return () => { alive = false; };
  }, []);
  // 시안 2A: 키(네이버 API·쿠팡)도 연결 계정 칸에, 어디서 연결이 바뀌면 메일·키를 다시 읽는다
  const [keys, setKeys] = useState<{ naver: boolean; coupang: boolean } | null>(null);
  const loadKeys = useCallback(() => {
    Promise.all([
      api<{ connected: boolean }>('/api/ideas/trend?topics=').then(r => r.connected).catch(() => false),
      api<{ connected: boolean }>('/api/coupang/key').then(r => r.connected).catch(() => false),
    ]).then(([naver, coupang]) => setKeys({ naver, coupang }));
  }, []);
  useEffect(loadKeys, [loadKeys]);
  useConnectionsChanged(useCallback(() => {
    loadKeys();
    api<{ mails: MailRow[]; accounts?: { provider: string }[] }>('/api/mail').then(setMail).catch(() => {});
  }, [loadKeys])); // eslint-disable-line react-hooks/exhaustive-deps

  const today = todayKst();
  // 다가오는 7일: 내 원고 게시 예정 · 협찬 마감·신청 마감 · 구글·네이버 일정(보는 계정대로)
  const week = useMemo(() => {
    const end = addDays(today, 7);
    const rows: { day: string; label: string; tag: string; cls: string; go: () => void }[] = [];
    for (const d of drafts) if (d.planned_on && d.status !== 'published' && d.planned_on >= today && d.planned_on <= end) rows.push({ day: d.planned_on, label: `${d.title.trim() || '이름 없는 원고'} 게시`, tag: '내 원고', cls: 'mine', go: () => onOpenDraft(d.id) });
    for (const c of camps) {
      if (c.deadline && ['proposed', 'in_progress', 'posted'].includes(c.status) && c.deadline >= today && c.deadline <= end) rows.push({ day: c.deadline, label: `${c.brand} 마감`, tag: '협찬', cls: 'deal', go: () => onGo('campaigns') });
      if (c.apply_by && c.status === 'interested' && c.apply_by >= today && c.apply_by <= end) rows.push({ day: c.apply_by, label: `${c.brand} 신청 마감`, tag: '협찬', cls: 'deal', go: () => onGo('campaigns') });
    }
    if (source !== 'naver') for (const e of gcal?.events ?? []) if (e.day >= today && e.day <= end) rows.push({ day: e.day, label: `${e.title}${e.start ? ` ${e.start}` : ''}`, tag: '구글', cls: 'google', go: () => onGo('calendar') });
    if (source !== 'google') for (const e of ncal?.events ?? []) if (e.day >= today && e.day <= end) rows.push({ day: e.day, label: `${e.title}${e.start ? ` ${e.start}` : ''}`, tag: '네이버', cls: 'naver', go: () => onGo('calendar') });
    return rows.sort((a, b) => a.day.localeCompare(b.day)).slice(0, 6);
  }, [drafts, camps, gcal, ncal, source, today, onOpenDraft, onGo]);

  const waiting = (mail?.mails ?? []).filter(m => !!m.needs_reply && m.kind !== 'other' && m.kind !== 'outgoing' && (m.status === 'new' || m.status === 'drafted') && mailInSource(m.account, source));

  // 진행 흐름: 협찬 한 건·내 글 한 편을 한 줄로, 지금 할 단계에 ▶
  const flows = useMemo(() => {
    const byId = new Map(drafts.map(d => [d.id, d]));
    const rows: { key: string; name: string; tag: string; stages: string[]; now: number; nowLabel: string; go: () => void }[] = [];
    for (const c of camps.filter(x => x.kind === 'sponsor' && ['interested', 'applied', 'proposed', 'in_progress', 'posted'].includes(x.status)).slice(0, 5)) {
      const linked = c.draft_id ? byId.get(c.draft_id) : undefined;
      // 단계 이름 통일(2026-12-06): 협찬은 신청 → 진행 → 게시 → 정산
      const now = c.status === 'posted' ? 3 : c.status === 'in_progress' ? (linked && linked.status === 'approved' ? 2 : 1) : 0;
      const nowLabel = now === 0 ? (c.status === 'interested' ? '신청' : c.status === 'applied' ? '선정 기다림' : '답장') : now === 1 ? (linked?.body.trim() ? '원고 점검' : '원고 쓰기') : now === 2 ? '게시' : '입금 확인';
      rows.push({ key: `c${c.id}`, name: c.brand, tag: '협찬', stages: ['신청', '진행', '게시', '정산'], now, nowLabel,
        go: () => ((now === 1 || now === 2) && c.draft_id ? onOpenDraft(c.draft_id) : onGo('campaigns')) });
    }
    const sponsorDrafts = new Set(camps.map(c => c.draft_id).filter(Boolean));
    for (const d of drafts.filter(x => x.status !== 'published' && !sponsorDrafts.has(x.id)).sort((a, b) => b.updated_at - a.updated_at).slice(0, 3)) {
      // 점검까지 끝낸 원고(approved)는 경험·초안 칸이 비어 있어도 '올리기' 단계로 본다
      const checked = d.status !== 'draft';
      const done = [(d.photo_count ?? 0) > 0, checked || !!d.experience.trim(), checked || !!d.body.trim(), checked, false];
      let now = done.findIndex((v, i) => !v && i > 0); // 사진은 선택이라 건너뛴다
      if (now < 0) now = 4;
      rows.push({ key: `d${d.id}`, name: d.title.trim() || '제목 없는 원고', tag: '내 글', stages: ['사진', '경험', '초안', '점검', '올리기'], now, nowLabel: ['사진', '경험 적기', '초안', '점검', '올리기'][now], go: () => onOpenDraft(d.id) });
    }
    return rows;
  }, [camps, drafts, onOpenDraft, onGo]);

  // L2A: 옆 칸 '다음' 3줄(가까운 일정 → 답장할 메일 → 진행 중인 일 순)
  const next = useMemo(() => {
    // 11개 고치기 ⑤(2026-12-06): 일정은 바로 아래 '다가오는 7일'에 있으니 여기선 빼고, 메일·진행 중인 일만(같은 협찬이 여러 번 안 보이게)
    const rows: { day: string; label: string; tag: string; cls: string; go: () => void }[] = [];
    if (waiting.length && rows.length < 3) rows.push({ day: '', label: `답장할 메일 ${waiting.length}통`, tag: '메일', cls: 'mine', go: () => onGo('mail') });
    for (const f of flows) { if (rows.length >= 3) break; rows.push({ day: '', label: `${f.name} · ${f.nowLabel}`, tag: f.tag, cls: f.tag === '협찬' ? 'deal' : 'mine', go: f.go }); }
    return rows.slice(0, 3);
  }, [waiting.length, flows, onGo]);

  const paidMonth = camps.filter(c => c.status === 'paid' && c.paid_on?.startsWith(today.slice(0, 7))).reduce((n, c) => n + c.amount, 0);
  const providers = new Set((mail?.accounts ?? []).map(a => a.provider));
  const links: [string, boolean][] = [['네이버 메일', providers.has('naver')], ['Gmail', providers.has('gmail')], ['구글 일정', !!gcal?.connected], ...(ncal?.available ? [['네이버 일정', !!ncal.connected] as [string, boolean]] : []), ...(keys ? [['네이버 API', keys.naver], ['쿠팡', keys.coupang]] as [string, boolean][] : [])];

  // U1-A(2026-12-06): 시작하기는 접힌 칸 밖으로. 원고가 없으면 할 일 바로 아래, 있으면 맨 아래
  const firstCheck = <FirstCheck name={name} drafts={drafts.length} onGo={t => onGo(t)} onCreate={onCreate} />;
  const autoCount = brief?.auto ? brief.auto.campaigns + brief.auto.thumbs + brief.auto.mails : 0;
  return (
    <div className="today" aria-label="오늘 보드">
      {/* ①(2026-12-05): 지금 할 일 하나 + 진행 줄만 위에, 자동으로 해 둔 일·다음·7일·메일·이번 주는 한 겹 접기 안으로 */}
      {brief === null ? <Skeleton rows={3} label="오늘 할 일을 불러오는 중…" /> : <BriefCard hero name={name} data={brief} campaigns={camps} autoCount={autoCount} onGo={t => onGo(t === 'drafts' ? 'calendar' : t)} drafts={drafts} onOpenDraft={onOpenDraft} onCreate={onCreate} onIdeas={() => onGo('ideas')} lead={drafts.length === 0 ? firstCheck : null}>
          {brief.style_new ? <StyleNudge count={brief.style_new} onOpen={() => onGo('style')} /> : null}
          {brief.auto && <AutoDoneBox auto={brief.auto} onGo={onGo} />}
          <section className="card step" aria-labelledby="t-next">
            <div className="row-between"><h2 id="t-next" className="step-title">다음</h2>{flows.length > 0 && <button type="button" className="link-btn small phone-only" onClick={() => onGo('campaigns')}>단계판 →</button>}</div>
            {next.length === 0 ? <p className="muted small" style={{ margin: 0 }}>일주일 안에 잡힌 일과 답장할 메일이 없어요.</p> : (
              <ul className="today-list">
                {next.map((w, i) => <li key={i}><button type="button" onClick={w.go}>{w.day && <span className="today-day">{w.day}</span>}<span className="today-t">{w.label}</span><span className={`today-tag t-${w.cls}`}>{w.tag}</span></button></li>)}
              </ul>
            )}
          </section>
          <section className="card step" aria-labelledby="t-week">
            <div className="row-between"><h2 id="t-week" className="step-title">다가오는 7일</h2>{twoSources && <SourceSwitch note={source === 'naver' ? '네이버 일정·메일만' : '구글 일정·Gmail만'} />}<button type="button" className="link-btn small" onClick={() => onGo('calendar')}>캘린더 →</button></div>
            <div className="week-strip" aria-hidden="true">
              {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map(d => {
                const kinds = [...new Set(week.filter(w => w.day === d).map(w => w.cls))];
                return <span key={d} className={d === today ? 'on' : ''}><b>{['일', '월', '화', '수', '목', '금', '토'][new Date(`${d}T00:00:00Z`).getUTCDay()]}</b>{Number(d.slice(8))}<i>{kinds.map(k => <em key={k} className={`wd-${k}`} />)}</i></span>;
              })}
            </div>
            {week.length === 0 ? <p className="muted small" style={{ margin: 0 }}>일주일 안에 잡힌 일이 없어요.</p> : (
              <ul className="today-list">
                {week.map((w, i) => <li key={i}><button type="button" onClick={w.go}><span className="today-day">{md(w.day)}</span><span className="today-t">{w.label}</span><span className={`today-tag t-${w.cls}`}>{w.tag}</span></button></li>)}
              </ul>
            )}
          </section>
          <section className="card step" aria-labelledby="t-mail">
            <div className="row-between"><h2 id="t-mail" className="step-title">답장할 메일<span className="step-sub">{waiting.length}통</span></h2><button type="button" className="link-btn small" onClick={() => onGo('mail')}>메일함 →</button></div>
            {mail === null ? <Skeleton rows={2} compact label="메일을 불러오는 중…" /> : waiting.length === 0 ? <p className="muted small" style={{ margin: 0 }}>{mail.accounts?.length ? '답장 기다리는 메일이 없어요.' : '메일이 아직 연결되지 않았어요.'}</p> : (
              <ul className="today-list">
                {waiting.slice(0, 3).map(m => <li key={m.id}><button type="button" onClick={() => onGo('mail')}><span className={`today-tag t-${m.account === 'gmail' ? 'google' : 'naver'}`}>{m.account === 'gmail' ? 'Gmail' : '네이버'}</span><span className="today-t">{m.brand || m.from_name || m.from_addr} · {m.subject}</span>{m.campaign_id && <span className="muted small">협찬 담음</span>}</button></li>)}
              </ul>
            )}
          </section>
      {flows.length > 0 && (
        <section className="card step today-flows" aria-labelledby="t-flow">
          <div className="row-between"><h2 id="t-flow" className="step-title">진행 흐름<span className="step-sub">주황 칸이 지금 할 단계</span></h2><button type="button" className="link-btn small" onClick={() => onGo('campaigns')}>단계판 →</button></div>
          <ul className="flow-list">
            {flows.map(f => (
              <li key={f.key} className="flow-row">
                <span className="flow-name"><b id={`fn-${f.key}`}>{f.name}</b><span className={`today-tag t-${f.tag === '협찬' ? 'deal' : 'mine'}`}>{f.tag}</span></span>
                <ol className="flow-steps" aria-describedby={`fn-${f.key}`}>
                  {f.stages.map((st, i) => i === f.now
                    ? <li key={st} className="now"><button type="button" onClick={f.go} aria-describedby={`fn-${f.key}`}>{f.nowLabel} ▶</button></li>
                    : <li key={st} className={i < f.now ? 'done' : ''}>{st}{i < f.now ? ' ✓' : ''}</li>)}
                </ol>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* K-B: 오늘의 키워드 3개(키가 없으면 한 줄 안내) */}
      <DailyKeywords onStart={onCreateKeyword} onSettings={() => onGo('settings')} />
      {/* 시안 3: 블로그·받을 돈·새 공고를 '이번 주' 한 카드에 숫자로, 연결 계정은 맨 아래 한 줄 */}
      <section className="card step today-week" aria-labelledby="t-sum">
        <h2 id="t-sum" className="step-title">이번 주</h2>
        <ul className="week-sum">
          <li><button type="button" onClick={() => onGo('blog')}><span className="muted small">게시</span><b>{brief?.counts.posted_week ?? 0}편</b><span className="muted small">권장 3~5편</span></button></li>
          {(brief?.counts.receivable || paidMonth) ? <li><button type="button" onClick={() => onGo('campaigns')}><span className="muted small">정산 대기</span><b>{won(brief?.counts.receivable ?? 0)}</b><span className="muted small">{Number(today.slice(5, 7))}월 받음 {won(paidMonth)}</span></button></li> : null}
          <NewFeedCell onGo={() => { openFinderNext(); onGo('campaigns'); }} />
        </ul>
      </section>
      {/* U1-A(2026-12-06): ✕ 목록은 오류처럼 보여서, 연결된 것만 적고 나머지는 숫자로 */}
      <section className="small muted today-links" aria-label="연결 계정">{mail === null || gcal === null ? '연결 확인하는 중…' : links.some(([, on]) => on) ? `연결 ${links.filter(([, on]) => on).length}/${links.length}: ${links.filter(([, on]) => on).map(([n]) => n).join(' · ')}` : '아직 연결한 곳이 없어요'} <button type="button" className="link-btn small" onClick={() => { focusSettings('connect'); onGo('settings'); }}>{links.every(([, on]) => on) ? '설정 →' : '설정에서 연결 →'}</button></section>
      </BriefCard>}
      {brief !== null && drafts.length > 0 && firstCheck}
    </div>
  );
}

/** 오늘 보드 '이번 주': 새 체험단 공고(공개 목록·알림 메일, 서버가 6시간마다 모음) 수와 내 지역·분야에 맞는 수 */
function NewFeedCell({ onGo }: { onGo: () => void }) {
  const [feed, setFeed] = useState<{ items: FeedItem[]; error?: string } | null>(null);
  useEffect(() => { api<{ items: FeedItem[]; error?: string }>('/api/campaigns/feed').then(setFeed).catch(() => setFeed({ items: [], error: 'x' })); }, []);
  const prefs = loadPrefs();
  const mine = feed ? matchFeed(feed.items, prefs.region, prefs.topic) : [];
  const soon = mine.filter(i => i.days_left !== null && i.days_left <= 2).length;
  const has = !!(prefs.region || prefs.topic);
  return (
    <li><button type="button" onClick={onGo} aria-label="새 공고 보러 가기">
      <span className="muted small">새 공고</span>
      <b>{feed === null ? '…' : feed.error && !feed.items.length ? '—' : `${has ? mine.length : feed.items.length}개`}</b>
      <span className="muted small">{feed === null ? '불러오는 중' : feed.error && !feed.items.length ? '지금은 못 불러옴' : has ? `내 조건${soon ? ` · 곧 마감 ${soon}` : ''} · 전체 ${feed.items.length}` : '지역·분야를 정하면 골라 줘요'}</span>
    </button></li>
  );
}

/** 시안 3: 앱이 사람 대신 미리 해 둔 일. 하나도 없으면 보이지 않는다(누르면 그 화면에서 확인·되돌리기) */
function AutoDoneBox({ auto, onGo }: { auto: NonNullable<Brief['auto']>; onGo: (t: Target | 'ideas') => void }) {
  const rows: [string, string, Target][] = [];
  if (auto.campaigns) rows.push([`체험단 공고 ${auto.campaigns}개를 관심에 담음`, '확인', 'campaigns']);
  if (auto.thumbs) rows.push([`썸네일 시안 준비 · 원고 ${auto.thumbs}개`, '보기', 'drafts']);
  if (auto.mails) rows.push([`메일 ${auto.mails}통 분류${auto.replies ? ` · 답장 초안 ${auto.replies}통` : ''}`, '메일함', 'mail']);
  if (!rows.length) return null;
  return (
    <section className="auto-done" aria-labelledby="t-auto">
      <h2 id="t-auto" className="step-title">자동으로 해 둔 일<span className="step-sub">보내기·신청·게시는 직접 해요</span></h2>
      <ul>
        {rows.map(([t, b, go]) => <li key={t}><span className="small">{t}</span><button type="button" className="link-btn small" onClick={() => onGo(go)}>{b} →</button></li>)}
      </ul>
    </section>
  );
}
