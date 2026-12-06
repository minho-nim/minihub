import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { api } from '../../shared/client/api';
import { Tomong } from './Tomong';
import { CalendarFeed } from './CalendarFeed';
import { InstaGrid } from './InstaGrid';
import { SourceSwitch, useSource } from './source';
import { STATUS_LABEL as CAMPAIGN_STATUS, todayKst, type Campaign } from './Campaigns';
import { ConnectGate } from './ConnectGate';

// 콘텐츠 캘린더: 게시 예정 원고·게시 완료 원고·협찬 마감을 한 달 달력에(모두 본인 것, 날짜는 한국 시간)
export interface CalendarDraft { id: string; title: string; status: 'draft' | 'approved' | 'published'; planned_on: string | null; published_at: number | null; cover_id?: string | null }
type Kind = 'planned' | 'published' | 'deadline' | 'google' | 'naver';
type Item = { kind: Kind; id: string; label: string; sub?: string; draftId?: string; cover?: string | null; approved?: boolean };
/** D1 협찬 기간 띠: 시작(제안 받은 날·처음 적은 날)부터 마감일까지 */
interface Band { id: string; label: string; from: string; to: string; late: boolean }
interface GoogleEvent { day: string; title: string; start: string | null; end: string | null; location: string }
interface GoogleCal { connected: boolean; masked?: string; events: GoogleEvent[]; error?: string }
interface NaverCal { available: boolean; connected: boolean; account?: string; calendars?: { href: string; name: string; hidden: boolean }[]; events: (GoogleEvent & { calendar?: string })[]; error?: string }
const KIND_LABEL: Record<Kind, string> = { planned: '게시 예정', published: '게시 완료', deadline: '협찬 마감', google: '구글 일정', naver: '네이버 일정' };
// 보이기 토글은 이 기기에만 기억한다(못 읽어도 다 보임)
const HIDE_KEY = 'minilog.calendar.hidden';
// 2026-12-05 소유자 '달력 보기가 먼저': 기본을 달력으로 바꾸며 기억 이름도 새로(예전 '한눈에' 기억은 버림)
const VIEW_KEY = 'minilog.calendar.view2';
const readKey = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const writeKey = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* 기억만 못 함 */ } };
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const readHidden = (): Kind[] => { try { const v = JSON.parse(localStorage.getItem(HIDE_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((k): k is Kind => k in KIND_LABEL) : []; } catch { return []; } };

const kstDate = (ms: number) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10);
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const DRAG_TYPE = 'application/x-minilog-draft';

function monthDays(month: string) {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = new Date(first.getTime() - first.getUTCDay() * 86400000); // 그 주 일요일부터
  return Array.from({ length: 42 }, (_, i) => new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10));
}
const shiftMonth = (month: string, delta: number) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
};

export function CalendarView<D extends CalendarDraft>({ drafts, onBack, onOpenDraft, onCreate, onSaved, onQuickAdd }: {
  drafts: D[]; onBack: () => void; onOpenDraft: (id: string) => void; onCreate: (date: string) => void; onSaved: (drafts: D[]) => void;
  /** 빠른 추가: 이 날 게시할 원고를 제목만으로 만든다(달력에 그대로 머문다) */
  onQuickAdd?: (date: string, title: string) => Promise<void>;
}) {
  // 빠른 추가 판(소유자 결정 2026-11-29, 6-A): 날짜를 두 번 누르거나 '+ 빠른 추가' → 그 옆에 제목만 묻는 작은 판
  const [quick, setQuick] = useState<{ day: string; x: number; y: number } | null>(null);
  const lastClick = useRef<{ day: string; t: number; switched: boolean } | null>(null);
  const today = todayKst();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [connectOpen, setConnectState] = useState(() => { try { return localStorage.getItem('minilog.cal.connect') === '1'; } catch { return false; } });
  const setConnectOpen = (v: boolean) => { setConnectState(v); try { localStorage.setItem('minilog.cal.connect', v ? '1' : '0'); } catch { /* 기억만 못 함 */ } };
  const [selected, setSelected] = useState(today);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [error, setError] = useState('');
  const [rhythm, setRhythm] = useState<number[]>([]);
  const [dropDay, setDropDay] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  // 구글 캘린더 겹쳐 보기(읽기만, 계정마다 주소 하나): 캘린더를 열 때마다 서버가 읽어 온다
  const [gcal, setGcal] = useState<GoogleCal | null>(null);
  const loadGcal = () => api<GoogleCal>('/api/calendar/google').then(setGcal).catch(() => setGcal({ connected: false, events: [], error: '구글 캘린더를 불러오지 못했어요.' }));
  useEffect(() => { void loadGcal(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 네이버 캘린더 겹쳐 보기(읽기만, CalDAV): 관리자가 계정을 넣어 둔 사람만 켤 수 있다
  const [ncal, setNcal] = useState<NaverCal | null>(null);
  const loadNcal = () => api<NaverCal>('/api/calendar/naver').then(setNcal).catch(() => setNcal({ available: false, connected: false, events: [], error: '네이버 캘린더를 불러오지 못했어요.' }));
  useEffect(() => { void loadNcal(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [hidden, setHidden] = useState<Kind[]>(readHidden);
  // 보는 계정: 네이버면 구글 일정을, 구글이면 네이버 일정을 뺀다(내 원고·협찬은 늘 보임)
  const source = useSource();
  const off = (k: Kind) => hidden.includes(k) || (source === 'naver' && k === 'google') || (source === 'google' && k === 'naver');
  // 보기: '달력'(기본) / '한눈에'(할 일 목록). 썸네일 미리보기는 달력 옆에 늘 보인다
  const [view, setViewState] = useState<'agenda' | 'month'>(() => (readKey(VIEW_KEY) === 'agenda' ? 'agenda' : 'month'));
  const setView = (v: 'agenda' | 'month') => { setViewState(v); writeKey(VIEW_KEY, v); };
  /** 달을 넘기면 고른 날도 그 달로(오늘이 있으면 오늘, 아니면 1일): 달과 아래 목록이 어긋나지 않게 */
  const goMonth = (next: string) => { setMonth(next); setSelected(today.startsWith(next) ? today : `${next}-01`); };
  const toggleKind = (k: Kind) => setHidden(h => {
    const next = h.includes(k) ? h.filter(x => x !== k) : [...h, k];
    try { localStorage.setItem(HIDE_KEY, JSON.stringify(next)); } catch { /* 기억만 못 함 */ }
    return next;
  });

  useEffect(() => {
    api<{ campaigns: Campaign[] }>('/api/campaigns').then(d => setCampaigns(d.campaigns)).catch(e => setError(e instanceof Error ? e.message : '협찬 마감을 불러오지 못했어요.'));
    api<{ days: number[] }>('/api/plan').then(d => setRhythm(d.days)).catch(() => setRhythm([])); // 게시 요일이 없어도 달력은 그대로
  }, []);

  // 날짜 없는 원고 서랍(Planoly·Later처럼): 끌어서 날짜 칸에 놓거나, 날짜를 고른 뒤 '이 날로'를 누른다
  const unscheduled = drafts.filter(d => d.status !== 'published' && !d.planned_on);
  async function assign(id: string, day: string) {
    setError(''); setNotice('');
    try {
      const { draft } = await api<{ draft: D }>(`/api/drafts/${id}`, { method: 'PUT', body: { planned_on: day } });
      onSaved([draft]);
      setNotice(`'${draft.title.trim() || '제목 없는 원고'}'을 ${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일에 잡았어요.`);
    } catch (e) { setError(e instanceof Error ? e.message : '날짜를 잡지 못했어요.'); }
  }

  const byDay = useMemo(() => {
    const map = new Map<string, Item[]>();
    const add = (day: string, item: Item) => { if (!off(item.kind)) map.set(day, [...(map.get(day) ?? []), item]); };
    for (const d of drafts) {
      const title = d.title.trim() || '제목 없는 원고';
      if (d.status === 'published' && d.published_at) add(kstDate(d.published_at), { kind: 'published', id: `p${d.id}`, label: title, sub: '게시 완료', draftId: d.id, cover: d.cover_id });
      else if (d.planned_on) add(d.planned_on, { kind: 'planned', id: `d${d.id}`, label: title, sub: d.status === 'approved' ? '올릴 준비 · 게시 예정' : '게시 예정', draftId: d.id, cover: d.cover_id, approved: d.status === 'approved' });
    }
    for (const c of campaigns) {
      if (c.deadline && ['proposed', 'in_progress', 'posted'].includes(c.status)) {
        add(c.deadline, { kind: 'deadline', id: `c${c.id}`, label: `${c.brand}${c.title ? ` · ${c.title}` : ''}`, sub: `협찬 마감 · ${CAMPAIGN_STATUS[c.status]}`, draftId: c.draft_id ?? undefined });
      }
      if (c.apply_by && c.status === 'interested') add(c.apply_by, { kind: 'deadline', id: `a${c.id}`, label: `${c.brand}${c.title ? ` · ${c.title}` : ''}`, sub: '체험단 신청 마감' });
    }
    (gcal?.events ?? []).forEach((e, i) => add(e.day, { kind: 'google', id: `g${i}`, label: e.title, sub: ['구글 캘린더', e.start ? `${e.start}${e.end ? `~${e.end}` : ''}` : '종일', e.location].filter(Boolean).join(' · ') }));
    (ncal?.events ?? []).forEach((e, i) => add(e.day, { kind: 'naver', id: `n${i}`, label: e.title, sub: [`네이버 캘린더${e.calendar ? `(${e.calendar})` : ''}`, e.start ? `${e.start}${e.end ? `~${e.end}` : ''}` : '종일', e.location].filter(Boolean).join(' · ') }));
    return map;
  }, [drafts, campaigns, gcal, ncal, hidden, source]); // eslint-disable-line react-hooks/exhaustive-deps
  const bands = useMemo<Band[]>(() => off('deadline') ? [] : campaigns
    .filter(c => c.deadline && ['proposed', 'in_progress', 'posted'].includes(c.status))
    .map(c => {
      const start = c.pitch?.on ?? kstDate(c.created_at);
      return { id: c.id, label: c.brand, from: start < c.deadline! ? start : c.deadline!, to: c.deadline!, late: c.deadline! < today && c.status !== 'posted' };
    }), [campaigns, hidden]); // eslint-disable-line react-hooks/exhaustive-deps
  const kinds: Kind[] = ['planned', 'published', 'deadline', ...(gcal?.connected && source !== 'naver' ? ['google' as const] : []), ...(ncal?.connected && source !== 'google' ? ['naver' as const] : [])];

  const days = monthDays(month);
  const items = byDay.get(selected) ?? [];
  const [y, m] = month.split('-').map(Number);
  const selectedShort = `${Number(selected.slice(5, 7))}/${Number(selected.slice(8))}`;
  const selectedLabel = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC' }).format(new Date(`${selected}T00:00:00Z`));

  return (
    <article className="stack" aria-labelledby="cal-title">
      <div className="editor-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="btn ghost back" onClick={onBack}>← 목록</button>
          <h1 id="cal-title" style={{ margin: 0, fontSize: '1.375rem', letterSpacing: '-0.02em' }}>캘린더</h1>
        </div>
        <div className="style-tabs" role="tablist" aria-label="캘린더 보기">
          <button role="tab" aria-selected={view === 'month'} onClick={() => setView('month')}>달력</button>
          <button role="tab" aria-selected={view === 'agenda'} onClick={() => setView('agenda')}>한눈에</button>
        </div>
        {view === 'month' && <div className="actions cal-nav">
          <button className="btn" onClick={() => goMonth(shiftMonth(month, -1))} aria-label="이전 달">‹</button>
          <span className="cal-month" aria-live="polite">{y}년 {m}월</span>
          <button className="btn" onClick={() => goMonth(shiftMonth(month, 1))} aria-label="다음 달">›</button>
          <button className="btn ghost" onClick={() => { setMonth(today.slice(0, 7)); setSelected(today); }}>오늘</button>
        </div>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="cal-legend" aria-label="표시">
        {kinds.map(k => (
          <li key={k}><button type="button" className={`cal-toggle${hidden.includes(k) ? ' off' : ''}`} aria-pressed={!hidden.includes(k)} onClick={() => toggleKind(k)} title={hidden.includes(k) ? '누르면 보여요' : '누르면 숨겨요'}><i className={`k-${k}`} />{KIND_LABEL[k]}</button></li>
        ))}
      </ul>

      <SourceSwitch note={source === 'naver' ? '네이버 일정만(내 원고·협찬은 늘 보여요)' : '구글 일정만(내 원고·협찬은 늘 보여요)'} />
      {notice && <p className="muted small" role="status" style={{ margin: 0 }}>{notice}</p>}
      {view === 'agenda' && <Agenda byDay={byDay} today={today} unscheduled={unscheduled.length} onOpenDraft={onOpenDraft} onCreate={onCreate} onMonth={day => { setSelected(day); setMonth(day.slice(0, 7)); setView('month'); }} />}
      {view === 'month' && <div className="cal-layout">
      <section className="card step cal-drawer" aria-labelledby="drawer-title">
        <h2 id="drawer-title" className="step-title">날짜 없는 원고<span className="step-sub">{unscheduled.length}개</span></h2>
        {unscheduled.length === 0 ? <p className="muted small" style={{ margin: 0 }}>모든 원고에 게시일이 있어요.</p> : (
          <>
            <ul className="drawer-list" aria-label="날짜 없는 원고">
              {unscheduled.slice(0, 30).map(d => {
                const title = d.title.trim() || '제목 없는 원고';
                return (
                  <li key={d.id} draggable onDragStart={e => { e.dataTransfer.setData(DRAG_TYPE, d.id); e.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => setDropDay(null)}>
                    <span className="drawer-title" title={title}>{title}</span>
                    <button type="button" className="btn small" aria-label={`'${title}' ${selectedShort}로 잡기`} onClick={() => { void assign(d.id, selected); }}>{selectedShort}로</button>
                  </li>
                );
              })}
            </ul>
            <p className="muted small" style={{ margin: 0 }}>끌어서 날짜 칸에 놓거나, 달력에서 날짜를 고르고 버튼을 누르세요.</p>
          </>
        )}
      </section>
      <div className="cal-center">
      <div className="card cal" role="grid" aria-label={`${y}년 ${m}월`}>
        <div className="cal-row cal-head" role="row">{WEEK.map((w, i) => <span key={w} role="columnheader" className={i === 0 ? 'sun' : i === 6 ? 'sat' : ''}>{w}</span>)}</div>
        {Array.from({ length: 6 }, (_, week) => {
          const wk = days.slice(week * 7, week * 7 + 7);
          // 이 주에 걸친 협찬 띠(두 줄까지, 넘치면 그 칸 목록과 아래 날짜 목록에서 봐요)
          const rowBands = bands.filter(b => b.from <= wk[6] && b.to >= wk[0]).slice(0, 2);
          return (
          <div className="cal-row" role="row" key={week} style={{ ['--bands' as string]: rowBands.length }}>
            {rowBands.length > 0 && <span className="cal-bands" aria-hidden="true">{rowBands.map((b, n) => {
              const a = Math.max(0, wk.indexOf(b.from < wk[0] ? wk[0] : b.from)), z = wk.indexOf(b.to > wk[6] ? wk[6] : b.to);
              return <span key={b.id} className={`cal-band${b.late ? ' late' : ''}${b.from < wk[0] ? ' cont' : ''}${b.to > wk[6] ? ' more' : ''}`} style={{ gridColumn: `${a + 1} / ${z + 2}`, gridRow: n + 1 }}>{b.label}{b.to <= wk[6] ? ' 마감' : ''}</span>;
            })}</span>}
            {wk.map((day, i) => {
              const list = byDay.get(day) ?? [];
              // 11개 고치기 ⑧(2026-12-06): 띠로 보이는 협찬 마감은 그 칸 글자 칩에서 빼서 두 번 안 보이게(날짜 목록·점에는 그대로)
              const chips = list.filter(it => !(it.kind === 'deadline' && rowBands.some(b => `c${b.id}` === it.id)));
              const out = day.slice(0, 7) !== month;
              return (
                <button key={day} role="gridcell" aria-selected={day === selected} aria-label={`${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일, 일정 ${list.length}개`}
                  className={`cal-day${out ? ' out' : ''}${day === today ? ' today' : ''}${i === 0 ? ' sun' : i === 6 ? ' sat' : ''}${dropDay === day ? ' drop' : ''}`}
                  onClick={() => {
                    // 달이 막 바뀐 직후의 두 번째 누름(두 번 누르기)은 다른 칸에 떨어진 것이라 무시
                    if (lastClick.current?.switched && Date.now() - lastClick.current.t < 600) return;
                    lastClick.current = { day, t: Date.now(), switched: out }; setSelected(day); if (out) setMonth(day.slice(0, 7));
                  }}
                  onDoubleClick={e => {
                    if (!onQuickAdd) return;
                    // 다음·지난달 날짜는 첫 누름에 달이 바뀌어 두 번째 누름이 다른 칸에 떨어진다 → 첫 번째로 누른 날짜를 쓴다
                    const first = lastClick.current && Date.now() - lastClick.current.t < 600 ? lastClick.current.day : day;
                    const r = e.currentTarget.getBoundingClientRect(); setQuick({ day: first, x: r.left, y: r.bottom });
                  }}
                  onDragOver={e => { if (e.dataTransfer.types.includes(DRAG_TYPE)) { e.preventDefault(); setDropDay(day); } }}
                  onDragLeave={() => setDropDay(d => (d === day ? null : d))}
                  onDrop={e => { e.preventDefault(); setDropDay(null); const id = e.dataTransfer.getData(DRAG_TYPE); if (id) { setSelected(day); void assign(id, day); } }}>
                  <span className="cal-num">{Number(day.slice(8))}</span>
                  <span className="cal-items">
                    {(() => {
                      // D1 원고 사진 카드: 사진 있는 원고 하나는 대표 사진이 큰 카드로, 나머지는 칩
                      const card = chips.find(it => it.cover && (it.kind === 'planned' || it.kind === 'published'));
                      const rest = chips.filter(it => it !== card);
                      const room = card ? 2 : 3;
                      return <>
                        {card && <span className={`cal-card k-${card.kind}`}><img src={`/api/photos/${card.cover}`} alt="" loading="lazy" /><span className="cal-card-t">{card.kind === 'published' ? '✓ ' : card.approved ? '준비 · ' : ''}{card.label}</span></span>}
                        {rest.slice(0, room).map(item => <span key={item.id} className={`cal-chip k-${item.kind}`}>{item.label}</span>)}
                        {rest.length > room && <span className="cal-more">+{rest.length - room}</span>}
                      </>;
                    })()}
                  </span>
                  <span className="cal-dots" aria-hidden="true">{list.slice(0, 4).map(item => <i key={item.id} className={`k-${item.kind}`} />)}</span>
                </button>
              );
            })}
          </div>
          );
        })}
      </div>

      <section className="card step" aria-labelledby="cal-day-title">
        <div className="row-between">
          <h2 id="cal-day-title" className="step-title">{selectedLabel}{selected === today && <span className="step-sub">오늘</span>}</h2>
          <div className="ai-row">
            {onQuickAdd && <button className="btn" onClick={e => { const r = e.currentTarget.getBoundingClientRect(); setQuick({ day: selected, x: r.left, y: r.bottom }); }}>+ 빠른 추가</button>}
            <button className="btn primary" onClick={() => onCreate(selected)}>이 날 게시할 원고 만들기</button>
          </div>
        </div>
        {quick && onQuickAdd && <QuickAdd at={quick} label={dayLabel(quick.day)} onClose={() => setQuick(null)} onAdd={title => onQuickAdd(quick.day, title)} onOpen={() => { const d = quick.day; setQuick(null); onCreate(d); }} />}
        {items.length === 0 ? (
          <div className="profile"><Tomong kind="minilog" size={40} /><p className="muted small" style={{ margin: 0 }}>이 날은 비어 있어요.</p></div>
        ) : (
          <ul className="cal-list">
            {items.map(item => (
              <li key={item.id}>
                <i className={`k-${item.kind}`} aria-hidden="true" />
                <span className="c-main"><b>{item.label}</b><span className="muted small">{item.sub}</span></span>
                {item.draftId && <button className="btn ghost small" onClick={() => onOpenDraft(item.draftId!)}>원고 열기</button>}
              </li>
            ))}
          </ul>
        )}
      </section>
      </div>
      <div className="cal-side">
        {/* 2026-12-05 소유자: '인스타 격자'는 '썸네일 미리보기'로, 접기·열기 버튼 없이 늘 보인다 */}
        <InstaGrid drafts={drafts} today={today} onSaved={onSaved} rhythm={rhythm} />
      </div>
      </div>}
      {/* 11개 고치기 ⑧(2026-12-06): 달력 아래 연결 카드 3장은 접기 한 줄로(펴면 예전 그대로) */}
      <details className="card cal-connect" open={connectOpen} onToggle={e => setConnectOpen((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>캘린더 연결<span className="muted small"> · 구글 {gcal?.connected ? '✓' : '–'}{ncal?.available ? ` · 네이버 ${ncal.connected ? '✓' : '–'}` : ''} · 휴대폰 달력 알림</span>
          {/* L(2026-12-06 소유자 B): 늘 접어 두고, 아무것도 연결 안 했으면 접힌 줄에 '연결하기' 버튼 */}
          {!connectOpen && gcal && !gcal.connected && !ncal?.connected && <button type="button" className="btn small primary cal-connect-go" onClick={e => { e.preventDefault(); setConnectOpen(true); }}>연결하기</button>}
        </summary>
        <div className="stack">
        {/* ④(2026-12-05): 연결이 없으면 입력 칸 대신 '연결 먼저' 카드부터 */}
        <ConnectGate id="gcal" title="구글 캘린더" what="구글 일정이 이 달력에 회색으로 겹쳐 보여요(읽기만, 구글 일정은 바꾸지 않아요)." connected={gcal ? gcal.connected : null}
          steps={['PC에서 구글 캘린더 → 설정 → 내 캘린더를 열어요', "‘캘린더 통합’의 ‘비공개 주소’를 복사해요", '여기 붙여 넣고 연결을 눌러요']}>
          <GoogleCalendarCard gcal={gcal} onChanged={loadGcal} />
        </ConnectGate>
        {ncal?.available && <NaverCalendarCard ncal={ncal} onChanged={loadNcal} />}
        <CalendarFeed gate />
        </div>
      </details>
    </article>
  );
}

/** 구글 캘린더 연결(읽기만): 'iCal 형식의 비공개 주소'를 계정에 저장. 미니로그는 구글 캘린더를 바꾸지 않는다 */
function GoogleCalendarCard({ gcal, onChanged }: { gcal: GoogleCal | null; onChanged: () => Promise<void> }) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  async function connect() {
    setBusy(true); setMsg(null);
    try { await api('/api/calendar/google', { method: 'PUT', body: { url } }); setUrl(''); await onChanged(); setMsg({ kind: 'info', text: '연결했어요. 구글 일정이 달력에 회색으로 겹쳐 보여요.' }); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '연결하지 못했어요.' }); }
    finally { setBusy(false); }
  }
  async function disconnect() {
    setBusy(true); setMsg(null);
    try { await api('/api/calendar/google', { method: 'DELETE' }); await onChanged(); setMsg({ kind: 'info', text: '구글 캘린더 연결을 끊었어요.' }); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '끊지 못했어요.' }); }
    finally { setBusy(false); }
  }
  return (
    <section className="card step" aria-labelledby="gcal-title">
      <h2 id="gcal-title" className="step-title">구글 일정 겹쳐 보기{gcal?.connected && <span className="step-sub">일정 {gcal.events.length}개</span>}</h2>
      {gcal?.connected ? (
        <div className="ai-row">
          <span className="small" style={{ overflowWrap: 'anywhere' }}>연결됨 · {gcal.masked}</span>
          <button type="button" className="btn small ghost" onClick={() => { void disconnect(); }} disabled={busy}>연결 끊기</button>
        </div>
      ) : (
        <form className="stack" style={{ gap: 6 }} onSubmit={e => { e.preventDefault(); void connect(); }}>
          <label htmlFor="gcal-url" className="small">구글 캘린더 → 설정 → 내 캘린더 → 캘린더 통합의 ‘비공개 주소’</label>
          <div className="ai-row">
            <input id="gcal-url" className="input" type="url" inputMode="url" autoComplete="off" spellCheck={false} value={url} onChange={e => setUrl(e.target.value)} placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" style={{ flex: '1 1 260px' }} />
            <button type="submit" className="btn" disabled={busy || !url.trim()}>{busy ? '확인하는 중…' : '연결'}</button>
          </div>
        </form>
      )}
      {gcal?.error && <p className="error small" role="alert" style={{ margin: 0 }}>{gcal.error}</p>}
      {msg && <p className={msg.kind === 'error' ? 'error small' : 'muted small'} role={msg.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{msg.text}</p>}
      <p className="muted small" style={{ margin: 0 }}>읽기만 해요(구글 캘린더는 바꾸지 않아요). 지난 한 달~앞으로 90일 일정을 볼 때마다 새로 읽고 저장하지 않아요. 비공개 주소는 남에게 알려 주지 마세요. 새어 나갔다면 구글에서 주소를 다시 만들고 여기서 다시 연결해 주세요.</p>
    </section>
  );
}

/** 네이버 캘린더 연결(읽기만, CalDAV): 켜기/끄기와 보일 캘린더 고르기. 계정·비밀번호는 Cloudflare 비밀값에만 있다 */
function NaverCalendarCard({ ncal, onChanged }: { ncal: NaverCal; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  async function save(body: { enabled?: boolean; hidden?: string[] }, done: string) {
    setBusy(true); setMsg(null);
    try { await api('/api/calendar/naver', { method: 'PUT', body }); await onChanged(); setMsg({ kind: 'info', text: done }); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '바꾸지 못했어요.' }); }
    finally { setBusy(false); }
  }
  const cals = ncal.calendars ?? [];
  // 체크는 바로 바뀌고(저장은 뒤에서), 실패하면 서버 값으로 돌아간다
  const [hide, setHide] = useState<string[] | null>(null);
  const shownHide = hide ?? cals.filter(c => c.hidden).map(c => c.href);
  const toggleCal = (href: string) => {
    const next = shownHide.includes(href) ? shownHide.filter(h => h !== href) : [...shownHide, href];
    setHide(next);
    void save({ hidden: next }, '보일 캘린더를 바꿨어요.').finally(() => setHide(null));
  };
  return (
    <section className="card step" aria-labelledby="ncal-title">
      <h2 id="ncal-title" className="step-title">네이버 일정 겹쳐 보기{ncal.connected && <span className="step-sub">일정 {ncal.events.length}개</span>}</h2>
      <div className="ai-row">
        <span className="small">{ncal.account} · {ncal.connected ? '켜짐' : '꺼짐'}</span>
        {ncal.connected
          ? <button type="button" className="btn small ghost" onClick={() => { void save({ enabled: false }, '네이버 일정을 껐어요.'); }} disabled={busy}>끄기</button>
          : <button type="button" className="btn small" onClick={() => { void save({ enabled: true }, '켰어요. 네이버 일정이 달력에 초록색으로 겹쳐 보여요.'); }} disabled={busy}>{busy ? '확인하는 중…' : '네이버 일정 켜기'}</button>}
      </div>
      {ncal.connected && cals.length > 0 && (
        <fieldset className="ncal-list" disabled={busy}>
          <legend className="small">보일 캘린더</legend>
          {cals.map(c => (
            <label key={c.href} className="small"><input type="checkbox" checked={!shownHide.includes(c.href)} onChange={() => toggleCal(c.href)} /> {c.name}</label>
          ))}
        </fieldset>
      )}
      {ncal.error && <p className="error small" role="alert" style={{ margin: 0 }}>{ncal.error}</p>}
      {msg && <p className={msg.kind === 'error' ? 'error small' : 'muted small'} role={msg.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{msg.text}</p>}
      <p className="muted small" style={{ margin: 0 }}>읽기만 해요(네이버 캘린더는 바꾸지 않아요). 메일과 같은 네이버 계정의 애플리케이션 비밀번호로 읽고, 일정은 저장하지 않아요. 가족 캘린더처럼 여기서 안 보고 싶은 것은 체크를 빼 주세요.</p>
    </section>
  );
}

/** 한눈에: 놓친 것 · 오늘 · 이번 주 · 다음 주 · 그 뒤(30일까지)를 한 목록으로. 원고는 바로 열고, 빈 날 없이 일정 있는 날만 */
function Agenda({ byDay, today, unscheduled, onOpenDraft, onCreate, onMonth }: {
  byDay: Map<string, Item[]>; today: string; unscheduled: number; onOpenDraft: (id: string) => void; onCreate: (date: string) => void; onMonth: (day: string) => void;
}) {
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay();
  const weekEnd = addDays(today, 6 - dow), nextEnd = addDays(weekEnd, 7), until = addDays(today, 30);
  // 놓친 것: 지난 7일 안의 게시 예정(아직 안 올림)·협찬 마감
  const missed: [string, Item[]][] = [];
  for (let i = 7; i >= 1; i--) {
    const d = addDays(today, -i);
    const list = (byDay.get(d) ?? []).filter(it => it.kind === 'planned' || it.kind === 'deadline');
    if (list.length) missed.push([d, list]);
  }
  const days = (from: string, to: string) => {
    const out: [string, Item[]][] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) { const list = byDay.get(d); if (list?.length) out.push([d, list]); }
    return out;
  };
  const groups: { key: string; title: string; rows: [string, Item[]][]; late?: boolean }[] = [
    { key: 'missed', title: '놓친 것', rows: missed, late: true },
    { key: 'today', title: '오늘', rows: days(today, today) },
    { key: 'week', title: '이번 주', rows: today < weekEnd ? days(addDays(today, 1), weekEnd) : [] },
    { key: 'next', title: '다음 주', rows: days(addDays(weekEnd, 1), nextEnd) },
    { key: 'later', title: '그 뒤(30일까지)', rows: days(addDays(nextEnd, 1), until) },
  ];
  const total = groups.reduce((n, g) => n + g.rows.reduce((m, [, l]) => m + l.length, 0), 0);
  const label = (d: string) => new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric', weekday: 'short', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
  return (
    <section className="card step agenda" aria-labelledby="agenda-title">
      <div className="row-between">
        <h2 id="agenda-title" className="step-title">할 일 한눈에<span className="step-sub">{total}개{unscheduled ? ` · 날짜 없는 원고 ${unscheduled}개` : ''}</span></h2>
        <button className="btn primary" onClick={() => onCreate(today)}>오늘 게시할 원고 만들기</button>
      </div>
      {total === 0 && <p className="muted small" style={{ margin: 0 }}>앞으로 30일 안에 잡힌 일이 없어요. 글감에서 다음 글을 골라 볼까요?</p>}
      {groups.filter(g => g.rows.length).map(g => (
        <div key={g.key} className={`agenda-group${g.late ? ' late' : ''}`} role="group" aria-label={g.title}>
          <h3 className="agenda-head">{g.title}</h3>
          <ul className="cal-list">
            {g.rows.flatMap(([d, list]) => list.map(item => (
              <li key={`${d}-${item.id}`}>
                <button type="button" className="agenda-date" onClick={() => onMonth(d)} aria-label={`${label(d)} 달력에서 보기`}>{label(d)}</button>
                <i className={`k-${item.kind}`} aria-hidden="true" />
                <span className="c-main"><b>{item.label}</b><span className="muted small">{item.sub}</span></span>
                {item.draftId && <button className="btn ghost small" onClick={() => onOpenDraft(item.draftId!)}>원고 열기</button>}
              </li>
            )))}
          </ul>
        </div>
      ))}
    </section>
  );
}

const dayLabel = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;
/** 빠른 추가 판: 누른 날짜(또는 버튼) 바로 아래, 화면 밖으로 나가지 않게. 휴대폰은 아래에서 올라오는 판 */
function QuickAdd({ at, label, onClose, onAdd, onOpen }: { at: { x: number; y: number }; label: string; onClose: () => void; onAdd: (title: string) => Promise<void>; onOpen: () => void }) {
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const down = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) onClose(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const t = window.setTimeout(() => document.addEventListener('mousedown', down), 0);
    window.addEventListener('keydown', key);
    return () => { window.clearTimeout(t); document.removeEventListener('mousedown', down); window.removeEventListener('keydown', key); };
  }, [onClose]);
  const W = 320;
  const left = Math.max(12, Math.min(at.x, window.innerWidth - W - 12));
  const top = Math.min(at.y + 6, window.innerHeight - 220);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) { setError('제목을 적어 주세요.'); return; }
    setBusy(true); setError('');
    try { await onAdd(title.trim()); onClose(); }
    catch (err) { setError(err instanceof Error ? err.message : '만들지 못했어요.'); }
    finally { setBusy(false); }
  }
  return (
    <form ref={box} className="quick-add card" role="dialog" aria-label={`${label} 빠른 추가`} style={{ left, top, width: W }} onSubmit={e => { void submit(e); }}>
      <b className="small">{label} · 게시할 원고</b>
      <input className="input" aria-label="원고 제목" autoFocus maxLength={100} placeholder="예) 성수 소금빵 맛집 후기" value={title} onChange={e => setTitle(e.target.value)} />
      {error && <p className="error small" role="alert" style={{ margin: 0 }}>{error}</p>}
      <div className="ai-row">
        <button type="button" className="btn ghost small" onClick={onOpen}>원고 열어 쓰기</button>
        <button type="submit" className="btn primary small" disabled={busy}>{busy ? '추가하는 중…' : '추가'}</button>
      </div>
    </form>
  );
}
