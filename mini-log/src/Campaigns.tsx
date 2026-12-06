import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Skeleton } from './Skeleton';
import { Help } from './Help';
import { MoreMenu } from './MoreMenu';
import { EmptyState } from './EmptyState';
import { showUndo } from './UndoToast';
import { api, formatNumber } from '../../shared/client/api';
import { Tomong } from './Tomong';
import { GuideChips, GuideFill, type Guide, type GuideResult } from './GuideFill';
import { StepSheet, goStep } from './Modal';
import { campaignsCsv, downloadCsv } from './csvExport';
import { AD_SOURCE_LABEL, parseAdCsv, type AdSource } from './adsImport';
import { CampaignSites } from './CampaignSites';
import { RevisionHistory, type Revision, type RevisionSet } from './Revisions';
import { loadPrefs, PLATFORMS, savePrefs, searchUrl, peekOpenFinder, takeOpenFinder, type Shared } from './campaignFinder';
import { CampaignFeed } from './CampaignFeed';
import { AUTO_PER_DAY, emptyExcludes, preApplyCheck, readAutoPick, readExcludes, weekLoad, type AutoPick, type Excludes } from './campaignRules';
import { AffiliateIncome, AiCampaignSearch, ExcludeEditor, MallLinks, PreApply, ProgressBars, UrlImport, WeekLight, type Progress } from './CampaignTools';

/** 체험단 계획 자료(시안 3AB·4B·5AB): 제외 품목, 지난 게시일, 쓰는 중 원고 수, 일정 있는 날, 원고 진행 */
interface Plan { excludes: Excludes; finder?: { region: string; topic: string }; auto?: AutoPick; posted_days: string[]; writing: number; busy_days: string[]; progress: Record<string, Progress> }

// 협찬·광고 캠페인과 수익 기록(본인만 보는 계약 정보)
// H-B(2026-12-06 소유자): 금액이 없으면 '—' 대신 '+ 금액 넣기'. 카드를 열면서 금액 칸으로 간다(카드 전체가 버튼이라 글자 모양만 다르게)
let amountNext = false;
function AmountAdd() {
  return <span className="amount-add" onClick={() => { amountNext = true; }}>+ 금액 넣기</span>;
}

export type Kind = 'sponsor' | 'ad' | 'other' | 'affiliate';
export type Status = 'interested' | 'applied' | 'proposed' | 'in_progress' | 'posted' | 'paid' | 'cancelled';
export interface Campaign {
  id: string; kind: Kind; brand: string; title: string; provided: string; amount: number;
  deadline: string | null; status: Status; paid_on: string | null; draft_id: string | null; memo: string; guide: Guide | null; pitch: PitchLog | null; suggest?: { status: Status; reason: string } | null;
  source_url: string; apply_by: string | null; created_at: number; updated_at: number;
  /** 게시 완료로 바꾼 날(정산 확인 알림) */
  posted_on?: string | null;
  /** 아침 예약 작업이 내 조건으로 자동으로 담은 공고 */
  auto?: boolean;
}
/** 먼저 제안한 기록(제안 화면의 '보낸 걸로 기록') */
export interface PitchLog { on: string; via: 'mail' | 'dm'; reply: 'waiting' | 'yes' | 'no' }
const REPLY_LABEL: Record<PitchLog['reply'], string> = { waiting: '답장 기다림', yes: '좋다고 함', no: '거절' };
/** 제안 뒤 지난 날 수(한국 날짜) */
export const daysSince = (date: string) => Math.round((Date.parse(`${todayKst()}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86400000);
export const KIND_LABEL: Record<Kind, string> = { sponsor: '협찬', ad: '광고 수익', other: '기타', affiliate: '제휴 수익' };
export const STATUS_LABEL: Record<Status, string> = { interested: '관심', applied: '신청함', proposed: '제안 받음', in_progress: '진행 중', posted: '게시 완료', paid: '정산 완료', cancelled: '취소' };
const OPEN: Status[] = ['proposed', 'in_progress', 'posted'];
/** 체험단 공고를 담아 둔 단계(선정 전). 받을 금액에 넣지 않는다. */
const WISH: Status[] = ['interested', 'applied'];
/** 다음 단계로 한 번에: 관심 → 신청함 → 선정(진행 중) */
const NEXT: Partial<Record<Status, [Status, string]>> = { interested: ['applied', '신청했어요'], applied: ['in_progress', '선정됐어요'] };
interface BrandPast { id: string; title: string; amount: number; status: string; on: string | null; draft_id: string | null; views: number | null }
/** 같은 업체와 했던 협찬(게시·정산까지): 원고료·날짜·조회수. 업체 이름을 적고 0.5초 뒤에 찾는다 */
function BrandPastBox({ brand, except, onOpenDraft }: { brand: string; except: string | null; onOpenDraft: (id: string) => void }) {
  const [past, setPast] = useState<BrandPast[]>([]);
  useEffect(() => {
    const b = brand.trim();
    if (b.length < 2) { setPast([]); return; }
    let alive = true;
    const t = setTimeout(() => {
      api<{ past: BrandPast[] }>(`/api/campaigns/history?brand=${encodeURIComponent(b)}${except ? `&except=${except}` : ''}`).then(d => { if (alive) setPast(d.past); }).catch(() => { if (alive) setPast([]); });
    }, 500);
    return () => { alive = false; clearTimeout(t); };
  }, [brand, except]);
  if (!past.length) return null;
  return (
    <div className="brand-past" role="group" aria-label="이 업체와 지난 협찬">
      <b className="small">이 업체와 지난 협찬 {past.length}건</b>
      <ul>
        {past.map(p => (
          <li key={p.id} className="small">
            <span>{p.on ? p.on.slice(2, 7).replace('-', '.') : '—'} · {p.title || '협찬'} · {p.amount ? won(p.amount) : '원고료 없음'} · {p.status === 'paid' ? '정산 완료' : '게시 완료'}{p.views !== null ? ` · 조회 ${formatNumber(p.views)}` : ''}</span>
            {p.draft_id && <button type="button" className="btn ghost small" onClick={() => onOpenDraft(p.draft_id!)}>원고</button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 단계판(칸반) 칸 순서. 취소는 칸에 두지 않고 목록의 '취소'에서 본다 */
const BOARD: Status[] = ['interested', 'applied', 'proposed', 'in_progress', 'posted', 'paid'];
type Filter = 'open' | 'wish' | 'paid' | 'cancelled' | 'all' | 'brand' | 'board';
const FILTERS: [Filter, string][] = [['board', '단계판'], ['open', '진행 중'], ['wish', '관심·신청'], ['paid', '정산 완료'], ['cancelled', '취소'], ['all', '전체'], ['brand', '업체별']];

export const won = (n: number) => `${formatNumber(n)}원`;
/** 한국 날짜(YYYY-MM-DD) */
export const todayKst = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
export function dDay(deadline: string) {
  const diff = Math.round((Date.parse(`${deadline}T00:00:00Z`) - Date.parse(`${todayKst()}T00:00:00Z`)) / 86400000);
  return diff === 0 ? 'D-day' : diff > 0 ? `D-${diff}` : `${-diff}일 지남`;
}

type Form = Omit<Campaign, 'id' | 'created_at' | 'updated_at' | 'amount'> & { amount: string };
const EMPTY: Form = { kind: 'sponsor', brand: '', title: '', provided: '', amount: '', deadline: null, status: 'proposed', paid_on: null, draft_id: null, memo: '', guide: null, pitch: null, source_url: '', apply_by: null, posted_on: null };

/** 메일 초안(정산 확인·게시 보고): 새 메일 쓰기에 채워 주고, 보내기는 사람이 메일 화면에서 */
export interface ComposeSeed { to: string; subject: string; text: string }
export const PAYMENT_DAYS = 14;

export function CampaignsView({ drafts, onBack, onOpenDraft, onProposal, shared = null, onCompose, onDraftsChanged }: {
  drafts: { id: string; title: string }[]; onBack: () => void; onOpenDraft: (id: string) => void; onProposal: () => void;
  onCompose?: (seed: ComposeSeed) => void;
  /** 진행 중이 되며 원고를 새로 준비했을 때(원고 목록 다시 읽기) */
  onDraftsChanged?: () => void;
  /** 휴대폰 공유로 받은 공고(있으면 '관심' 새 협찬으로 연다) */
  shared?: Shared | null;
}) {
  const [items, setItems] = useState<Campaign[] | null>(null);
  const [moreHidden, setMoreHidden] = useState(false);
  const [importing, setImporting] = useState(false);
  // 단계판으로 보던 기기는 다음에도 단계판으로(이 기기에만 기억)
  const [filter, setFilterState] = useState<Filter>(() => { if (peekOpenFinder()) return 'wish'; try { return localStorage.getItem('minilog.campaigns.view') === 'board' ? 'board' : 'open'; } catch { return 'open'; } });
  const setFilter = (f: Filter) => { setFilterState(f); try { localStorage.setItem('minilog.campaigns.view', f === 'board' ? 'board' : 'list'); } catch { /* 기억만 못 함 */ } };
  const [editing, setEditing] = useState<{ id: string | null; form: Form } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [checking, setChecking] = useState<string | null>(null);
  const [affOpen, setAffOpen] = useState(false);
  useEffect(() => { api<Plan>('/api/campaigns/plan').then(p => setPlan({ ...p, excludes: readExcludes(p.excludes) })).catch(() => setPlan(null)); }, []);
  async function saveExcludes(next: Excludes) {
    setPlan(p => p ? { ...p, excludes: next } : p);
    try { await api('/api/campaigns/plan', { method: 'PUT', body: { excludes: next } }); }
    catch (e) { setMessage({ kind: 'error', text: e instanceof Error ? e.message : '제외 품목을 저장하지 못했어요.' }); }
  }

  const [shareUrl] = useState(shared?.url ?? '');
  useEffect(() => {
    if (!shared) return;
    setFilter('wish');
    setEditing({ id: null, form: { ...EMPTY, status: 'interested', source_url: shared.url, title: shared.title } });
    setMessage({ kind: 'info', text: '공유한 공고를 관심으로 담을게요. \'정리하기\'를 누르면 공고 내용으로 칸을 채워요.' });
  }, [shared]);
  useEffect(() => {
    api<{ campaigns: Campaign[]; more?: boolean }>('/api/campaigns').then(d => { setItems(d.campaigns); setMoreHidden(!!d.more); })
      .catch(e => setMessage({ kind: 'error', text: e instanceof Error ? e.message : '불러오지 못했어요.' }));
  }, []);

  // 단계 이동 제안이 있는 협찬은 어느 목록에서든 보이게(놓치지 않게)
  const shown = useMemo(() => (items ?? []).filter(c => filter === 'all' || !!c.suggest || (filter === 'open' ? OPEN.includes(c.status) : filter === 'wish' ? WISH.includes(c.status) : c.status === filter)), [items, filter]);
  // 업체별: 같은 업체와 한 일을 모아 건수·받은 금액·마지막 날
  const brands = useMemo(() => {
    const map = new Map<string, { brand: string; count: number; paid: number; open: number; last: string }>();
    for (const c of items ?? []) {
      if (c.kind !== 'sponsor') continue;
      const key = c.brand.trim();
      const cur = map.get(key) ?? { brand: key, count: 0, paid: 0, open: 0, last: '' };
      cur.count++;
      if (c.status === 'paid') cur.paid += c.amount;
      if (OPEN.includes(c.status)) cur.open++;
      const day = c.paid_on ?? c.deadline ?? c.pitch?.on ?? new Date(c.updated_at + 9 * 3600000).toISOString().slice(0, 10);
      if (day > cur.last) cur.last = day;
      map.set(key, cur);
    }
    return [...map.values()].sort((a, b) => b.paid - a.paid || b.count - a.count);
  }, [items]);
  const month = todayKst().slice(0, 7);

  function startNew(kind: Kind = 'sponsor') {
    setMessage(null);
    setEditing({ id: null, form: { ...EMPTY, kind, status: kind === 'sponsor' ? 'proposed' : 'paid', paid_on: kind === 'sponsor' ? null : todayKst() } });
  }
  function startEdit(c: Campaign) {
    setMessage(null);
    setEditing({ id: c.id, form: { ...c, amount: String(c.amount) } });
    // H-B: '+ 금액 넣기'를 눌러 열었으면 금액 칸으로 바로
    if (amountNext) { amountNext = false; window.setTimeout(() => { const el = document.getElementById('c-amount'); el?.scrollIntoView({ block: 'center' }); el?.focus({ preventScroll: true }); }, 60); }
  }
  const set = (patch: Partial<Form>) => setEditing(e => (e ? { ...e, form: { ...e.form, ...patch } } : e));
  // 가이드 정리 결과는 빈 칸만 채우고(이미 적은 건 그대로), 가이드는 새로 바꾼다
  const fillFromGuide = (r: GuideResult, sourceUrl?: string) => setEditing(e => {
    if (!e) return e;
    const f = e.form;
    return { ...e, form: { ...f, brand: f.brand.trim() || r.brand, title: f.title.trim() || r.title, provided: f.provided.trim() || r.provided,
      amount: f.amount.trim() || (r.amount ? String(r.amount) : ''), deadline: f.deadline || r.deadline, guide: r.guide,
      apply_by: f.apply_by || r.apply_by || null, source_url: f.source_url.trim() || sourceUrl || '' } };
  });

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const { form } = editing;
    if (form.kind === 'sponsor' && !form.brand.trim()) { setMessage({ kind: 'error', text: '업체 이름을 적어 주세요.' }); return; }
    const amount = form.amount.replace(/[,\s원]/g, '');
    if (amount && !/^\d+$/.test(amount)) { setMessage({ kind: 'error', text: '금액은 숫자로 적어 주세요.' }); return; }
    setBusy(true);
    try {
      const body = { ...form, amount: Number(amount || 0) };
      const { campaign, prepared_draft } = editing.id
        ? await api<{ campaign: Campaign; prepared_draft?: { planned_on: string | null } | null }>(`/api/campaigns/${editing.id}`, { method: 'PUT', body })
        : await api<{ campaign: Campaign; prepared_draft?: { planned_on: string | null } | null }>('/api/campaigns', { body });
      setItems(list => (editing.id ? (list ?? []).map(c => (c.id === campaign.id ? campaign : c)) : [campaign, ...(list ?? [])]));
      setEditing(null);
      afterSave(prepared_draft);
      setMessage({ kind: 'info', text: `저장했어요.${preparedText(prepared_draft)}` });
    } catch (e) { setMessage({ kind: 'error', text: e instanceof Error ? e.message : '저장하지 못했어요.' }); }
    finally { setBusy(false); }
  }

  /** 진행 중이 되며 서버가 원고를 준비했으면 알려 주고 원고 목록을 다시 읽는다 */
  const preparedText = (p: { planned_on: string | null } | null | undefined) =>
    p ? ` 가이드·필수 해시태그를 넣은 빈 원고를 ${p.planned_on ? `${Number(p.planned_on.slice(5, 7))}/${Number(p.planned_on.slice(8))} 게시 예정으로 ` : ''}준비했어요.` : '';
  const afterSave = (p: { planned_on: string | null } | null | undefined) => { if (p) onDraftsChanged?.(); };

  /** 정산 확인·게시 보고 메일 초안을 받아 메일 화면 '새 메일'에 채운다(보내지 않음) */
  async function mailDraft(c: Campaign, kind: 'payment' | 'report') {
    try {
      const seed = await api<ComposeSeed>(`/api/campaigns/${c.id}/mail`, { body: { kind } });
      onCompose?.(seed);
    } catch (e) { setMessage({ kind: 'error', text: e instanceof Error ? e.message : '메일 초안을 만들지 못했어요.' }); }
  }

  /** 단계판에서 칸 옮기기(버튼·끌어 놓기). 진행 중으로 오면 원고 준비 알림 */
  async function move(c: Campaign, status: Status) {
    if (c.status === status) return;
    try {
      const { campaign, prepared_draft } = await api<{ campaign: Campaign; prepared_draft?: { planned_on: string | null } | null }>(`/api/campaigns/${c.id}`, { method: 'PUT', body: { status } });
      setItems(list => (list ?? []).map(x => (x.id === campaign.id ? campaign : x)));
      afterSave(prepared_draft);
      setMessage({ kind: 'info', text: `${c.brand}: ${STATUS_LABEL[status]}(으)로 옮겼어요.${preparedText(prepared_draft)}` });
    } catch (e) { setMessage({ kind: 'error', text: e instanceof Error ? e.message : '옮기지 못했어요.' }); }
  }

  /** 목록에서 바로 다음 단계로(관심 → 신청함 → 선정). 선정되면 진행 중 목록으로 옮겨 간다. */
  async function saveAuto(next: AutoPick) {
    setPlan(p => p ? { ...p, auto: next } : p);
    try { await api('/api/campaigns/plan', { method: 'PUT', body: { auto: next } }); }
    catch (e) { setMessage({ kind: 'error', text: e instanceof Error ? e.message : '자동 담기 설정을 저장하지 못했어요.' }); }
  }
  /** 자동으로 담은 공고 빼기(같은 공고는 다시 담지 않음) */
  async function drop(c: Campaign) {
    try {
      await api(`/api/campaigns/${c.id}`, { method: 'DELETE' });
      setItems(list => (list ?? []).filter(x => x.id !== c.id));
      setMessage({ kind: 'info', text: `${c.brand}: 관심에서 뺐어요. 이 공고는 다시 담지 않아요.` });
    } catch (e) { setMessage({ kind: 'error', text: e instanceof Error ? e.message : '빼지 못했어요.' }); }
  }
  async function advance(c: Campaign) {
    const next = NEXT[c.status];
    if (!next) return;
    try {
      const { campaign, prepared_draft } = await api<{ campaign: Campaign; prepared_draft?: { planned_on: string | null } | null }>(`/api/campaigns/${c.id}`, { method: 'PUT', body: { status: next[0] } });
      setItems(list => (list ?? []).map(x => (x.id === campaign.id ? campaign : x)));
      afterSave(prepared_draft);
      setMessage({ kind: 'info', text: next[0] === 'in_progress' ? `${c.brand}: 선정! 진행 중으로 옮겼어요.${preparedText(prepared_draft) || ' 리뷰 마감일을 적어 두세요.'}` : `${c.brand}: 신청함으로 바꿨어요.` });
    } catch (e) { setMessage({ kind: 'error', text: e instanceof Error ? e.message : '바꾸지 못했어요.' }); }
  }

  /** 메일로 본 단계 이동 제안: '옮기기'면 그 단계로, '아니에요'면 제안만 지운다 */
  async function decide(c: Campaign, accept: boolean) {
    if (!c.suggest) return;
    try {
      const { campaign, prepared_draft } = await api<{ campaign: Campaign; prepared_draft?: { planned_on: string | null } | null }>(`/api/campaigns/${c.id}`, { method: 'PUT', body: accept ? { status: c.suggest.status } : { suggest: null } });
      setItems(list => (list ?? []).map(x => (x.id === campaign.id ? campaign : x)));
      afterSave(prepared_draft);
      setMessage({ kind: 'info', text: accept ? `${c.brand}: ${STATUS_LABEL[c.suggest.status]}(으)로 옮겼어요.${preparedText(prepared_draft)}` : `${c.brand}: 제안을 지웠어요. 단계는 그대로예요.` });
    } catch (e) { setMessage({ kind: 'error', text: e instanceof Error ? e.message : '바꾸지 못했어요.' }); }
  }

  // 지우기: 확인 창 대신 바로 지우고 '되돌리기' 알림(서버 휴지통에 10분)
  async function remove() {
    if (!editing?.id) return;
    const id = editing.id, name = editing.form.brand.trim() || '협찬';
    try {
      await api(`/api/campaigns/${id}`, { method: 'DELETE' });
      setItems(list => (list ?? []).filter(c => c.id !== id));
      setEditing(null);
      showUndo(`'${name.slice(0, 20)}' 기록을 지웠어요`, async () => {
        await api(`/api/trash/${id}/restore`, { method: 'POST', body: {} });
        const d = await api<{ campaigns: Campaign[] }>('/api/campaigns');
        setItems(d.campaigns);
      });
    } catch (e) { setMessage({ kind: 'error', text: e instanceof Error ? e.message : '지우지 못했어요.' }); }
  }

  // U6-A(2026-12-06): 기록이 하나도 없으면 빈 화면의 버튼 하나만(위 '새 협찬'·돈 안내 줄은 같은 말이라 뺀다)
  // F3 업체 수정 요청(협찬별). 진행 중·게시한 협찬 카드에서 보고 담는다
  const [revs, setRevs] = useState<Record<string, Revision[]>>({});
  useEffect(() => { api<{ items: RevisionSet[] }>('/api/campaigns/revisions').then(d => setRevs(Object.fromEntries(d.items.map(x => [x.campaign_id, x.revisions])))).catch(() => { /* 없어도 쓴다 */ }); }, []);
  const blank = items?.length === 0 && (filter === 'open' || filter === 'wish');
  const draftTitle = (id: string | null) => (id ? drafts.find(d => d.id === id)?.title.trim() || '제목 없는 원고' : '');

  return (
    <article className="stack" aria-labelledby="camp-title">
      <div className="editor-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="btn ghost back" onClick={onBack}>← 목록</button>
          <h1 id="camp-title" style={{ margin: 0, fontSize: '1.375rem', letterSpacing: '-0.02em' }}>협찬·수익</h1>
        </div>
        {/* 힉의 법칙: 자주 쓰는 '새 협찬' 하나만 보이고, 가끔 쓰는 것은 ⋯ 안으로 */}
        <div className="actions">
          {!blank && <button className="btn primary" onClick={() => startNew('sponsor')}>새 협찬</button>}
          <MoreMenu label="협찬 메뉴" text="더 보기">
            <button className="btn ghost" onClick={onProposal}>제안서·메일 만들기</button>
            <button className="btn ghost" onClick={() => setImporting(v => !v)} aria-expanded={importing}>광고 수익 가져오기</button>
            <button className="btn ghost" onClick={() => startNew('ad')}>광고 수익 적기</button>
            <button className="btn ghost" onClick={() => setAffOpen(true)}>제휴 수익 적기</button>
            <button className="btn ghost" disabled={!items?.length} onClick={() => {
              const list = filter === 'brand' ? items ?? [] : shown;
              downloadCsv(campaignsCsv(list), `minilog_campaigns_${todayKst().replace(/-/g, '')}.csv`);
              setMessage({ kind: 'info', text: `${list.length}건을 CSV로 받았어요(지금 보는 목록 기준).` });
            }}>CSV로 받기</button>
          </MoreMenu>
        </div>
      </div>
      {message && <p className={message.kind === 'error' ? 'error' : 'muted small'} role={message.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{message.text}</p>}

      {importing && <AdImport onClose={() => setImporting(false)} onDone={() => { api<{ campaigns: Campaign[] }>('/api/campaigns').then(d => setItems(d.campaigns)).catch(() => {}); }} />}

      {items && <AffiliateIncome items={items} open={affOpen} onOpen={setAffOpen} onAdded={c => setItems(list => [c as Campaign, ...(list ?? [])])} />}
      {items && items.length > 0 && <MoneyBoard items={items} onOpen={startEdit} />}

      {editing && (
        // 소유자 결정(2026-11-29, 2-B): 단계형 팝업. 단계 칸을 누르면 그 묶음으로 바로 이동(칸은 모두 한 판에 있어 숨기지 않음)
        <CampaignSheet title={editing.id ? '기록 고치기' : editing.form.kind === 'sponsor' ? '새 협찬' : '새 수익'} sponsor={editing.form.kind === 'sponsor'} onClose={() => setEditing(null)}>
        <form className="campaign-form" onSubmit={save} aria-label={editing.id ? '캠페인 고치기' : '새 기록'}>
          <section id="cs-basic" className="cs-step" aria-label="기본">
            <h3 className="cs-title"><span className="n">1</span>기본</h3>
            <div className="form-grid">
            <div className="field">
              <label htmlFor="c-kind">종류</label>
              <select id="c-kind" className="input" value={editing.form.kind} onChange={e => set({ kind: e.target.value as Kind })}>
                {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="c-status">상태</label>
              <select id="c-status" className="input" value={editing.form.status} onChange={e => { const status = e.target.value as Status; set({ status, paid_on: status === 'paid' ? editing.form.paid_on || todayKst() : editing.form.paid_on }); }}>
                {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="c-brand">{editing.form.kind === 'sponsor' ? '업체' : '어디서(선택)'}</label>
              <input id="c-brand" className="input" value={editing.form.brand} maxLength={60} placeholder={editing.form.kind === 'ad' ? '예: 애드포스트' : '예: ○○카페'} onChange={e => set({ brand: e.target.value })} />
              {editing.form.kind === 'sponsor' && <BrandPastBox brand={editing.form.brand} except={editing.id} onOpenDraft={onOpenDraft} />}
            </div>
            <div className="field">
              <label htmlFor="c-title">캠페인 이름(선택)</label>
              <input id="c-title" className="input" value={editing.form.title} maxLength={100} onChange={e => set({ title: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="c-draft">연결 원고(선택)</label>
              <select id="c-draft" className="input" value={editing.form.draft_id ?? ''} onChange={e => set({ draft_id: e.target.value || null })}>
                <option value="">없음</option>
                {drafts.map(d => <option key={d.id} value={d.id}>{d.title.trim() || '제목 없는 원고'}</option>)}
              </select>
            </div>
            </div>
          </section>
          <section id="cs-money" className="cs-step" aria-label="돈·일정">
            <h3 className="cs-title"><span className="n">2</span>돈·일정</h3>
            <div className="form-grid">
            <div className="field">
              <label htmlFor="c-amount">금액(원)</label>
              <input id="c-amount" className="input" inputMode="numeric" value={editing.form.amount} placeholder="0" onChange={e => set({ amount: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="c-deadline">마감일(선택)</label>
              <input id="c-deadline" className="input" type="date" value={editing.form.deadline ?? ''} onChange={e => set({ deadline: e.target.value || null })} />
            </div>
            {editing.form.status === 'paid' && (
              <div className="field">
                <label htmlFor="c-paid">받은 날</label>
                <input id="c-paid" className="input" type="date" value={editing.form.paid_on ?? ''} onChange={e => set({ paid_on: e.target.value || null })} />
              </div>
            )}
              {editing.form.kind === 'sponsor' && (<>
              <div className="field">
                <label htmlFor="c-apply">신청 기한(선택)</label>
                <input id="c-apply" className="input" type="date" value={editing.form.apply_by ?? ''} onChange={e => set({ apply_by: e.target.value || null })} />
              </div>
              </>)}
            </div>
          </section>
          <section id="cs-guide" className="cs-step" aria-label={editing.form.kind === 'sponsor' ? '공고·가이드' : '메모'}>
            <h3 className="cs-title"><span className="n">3</span>{editing.form.kind === 'sponsor' ? '공고·가이드' : '메모'}</h3>
            {editing.form.kind === 'sponsor' && <GuideFill onFill={fillFromGuide} initialUrl={!editing.id && editing.form.source_url === shareUrl ? shareUrl : ''} />}
          {editing.form.kind === 'sponsor' && editing.form.guide && (
            <div>
              <GuideChips guide={editing.form.guide} />
              <button type="button" className="btn ghost small" onClick={() => set({ guide: null })}>가이드 지우기</button>
            </div>
          )}
            {editing.form.kind === 'sponsor' && (
              <div className="form-grid">
              <div className="field">
                <label htmlFor="c-source">모집 공고 주소(선택)</label>
                <input id="c-source" className="input" type="url" inputMode="url" maxLength={500} placeholder="https://… 체험단 공고 페이지" value={editing.form.source_url} onChange={e => set({ source_url: e.target.value })} />
              </div>
              </div>
            )}
            {editing.form.kind === 'sponsor' && (
            <div className="field">
              <label htmlFor="c-provided">제공 내용(선택)</label>
              <textarea id="c-provided" className="textarea" style={{ minHeight: 80 }} value={editing.form.provided} maxLength={500} placeholder="예: 2인 식사권, 원고료 10만 원, 사진 5장 이상" onChange={e => set({ provided: e.target.value })} />
            </div>
            )}
          {editing.form.pitch && (
            <div className="field">
              <label htmlFor="c-reply">답장 · {editing.form.pitch.on.slice(5).replace('-', '/')} {editing.form.pitch.via === 'mail' ? '메일' : 'DM'}로 제안</label>
              <select id="c-reply" className="input" value={editing.form.pitch.reply} onChange={e => {
                const reply = e.target.value as PitchLog['reply'];
                const status = reply === 'yes' && editing.form.status === 'proposed' ? 'in_progress' : reply === 'no' ? 'cancelled' : editing.form.status;
                set({ pitch: { ...editing.form.pitch!, reply }, status });
              }}>
                {Object.entries(REPLY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
          )}
          <div className="field">
            <label htmlFor="c-memo">메모(선택)</label>
            <textarea id="c-memo" className="textarea" style={{ minHeight: 70 }} value={editing.form.memo} maxLength={1000} onChange={e => set({ memo: e.target.value })} />
          </div>
          </section>
          <div className="cs-foot">
          <div className="ai-row">
            <button className="btn primary" type="submit" disabled={busy}>{busy ? '저장하는 중…' : '저장'}</button>
            <button className="btn ghost" type="button" onClick={() => setEditing(null)}>취소</button>
            {editing.id && <button className="btn ghost" type="button" onClick={remove}>지우기</button>}
          </div>
          </div>
        </form>
        </CampaignSheet>
      )}

      <section className="card step" aria-labelledby="camp-list">
        {/* L6A(2026-12-04): 보는 방식(목록·단계판·업체별)은 오른쪽 따로, 상태 탭은 목록일 때만 4개(취소는 '전체' 안에서) */}
        <div className="row-between">
          <h2 id="camp-list" className="step-title">기록</h2>
          <div className="seg camp-view" role="tablist" aria-label="보는 방식">
            {([['list', '목록'], ['board', '단계판'], ['brand', '업체별']] as const).map(([key, label]) => {
              const on = key === 'list' ? filter !== 'board' && filter !== 'brand' : filter === key;
              return <button key={key} type="button" role="tab" aria-selected={on} onClick={() => setFilter(key === 'list' ? 'open' : key)}>{label}</button>;
            })}
          </div>
        </div>
        {filter !== 'board' && filter !== 'brand' && (
          <div className="row camp-status" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="style-tabs camp-tabs" role="tablist" aria-label="협찬 거르기">
              {([['open', '진행 중'], ['wish', '관심·신청'], ['paid', '정산 완료'], ['all', '전체']] as [Filter, string][]).map(([key, label]) => <button key={key} role="tab" aria-selected={key === 'all' ? filter === 'all' || filter === 'cancelled' : filter === key} onClick={() => setFilter(key)}>{label}</button>)}
            </div>
            {(filter === 'all' || filter === 'cancelled') && <button type="button" className="btn small ghost" aria-pressed={filter === 'cancelled'} onClick={() => setFilter(filter === 'cancelled' ? 'all' : 'cancelled')}>{filter === 'cancelled' ? '취소만 보는 중 ✕' : '취소만 보기'}</button>}
          </div>
        )}
        {filter === 'wish' && plan && <WeekLight load={weekLoad(items ?? [], plan.writing, plan.posted_days, todayKst())} />}
        {filter === 'wish' && <Finder savedUrls={(items ?? []).map(c => c.source_url).filter(Boolean)} onAdded={c => setItems(list => [c as Campaign, ...(list ?? [])])}
          excludes={plan?.excludes ?? emptyExcludes()} onExcludes={plan ? next => { void saveExcludes(next); } : undefined} serverFinder={plan?.finder}
          auto={plan ? readAutoPick(plan.auto) : undefined} onAuto={next => { void saveAuto(next); }}
          onManual={url => setEditing({ id: null, form: { ...EMPTY, status: 'interested', source_url: /^https:\/\//.test(url) ? url : '' } })} />}
        {items === null && !message && <Skeleton rows={4} />}
        {items && filter === 'brand' && (brands.length === 0
          ? <p className="muted small" style={{ margin: 0 }}>협찬 기록이 생기면 업체별로 모아 보여요.</p>
          : (
            <ul className="brand-list" aria-label="업체별">
              {brands.map(b => (
                <li key={b.brand}>
                  <button className="campaign" onClick={() => { setFilter('all'); }} aria-label={`${b.brand} 기록 보기`}>
                    <span className="c-main">
                      <span className="c-brand">{b.brand}</span>
                      <span className="c-meta"><span className="muted small">{b.count}건{b.open ? ` · 진행 중 ${b.open}` : ''} · 마지막 {b.last.slice(2).replace(/-/g, '.')}</span></span>
                    </span>
                    <span className="c-amount">{b.paid ? won(b.paid) : '—'}</span>
                  </button>
                </li>
              ))}
            </ul>
          ))}
        {items && filter === 'board' && <Board items={items} onMove={(c, st) => { void move(c, st); }} onOpen={startEdit} />}
        {items && filter !== 'brand' && filter !== 'board' && shown.length === 0 && (
          filter === 'open' ? <EmptyState title="진행 중인 협찬이 없어요" desc="받은 제안·마감·금액을 한곳에서 챙겨요. 마감일은 캘린더에도 떠요." action={{ label: blank ? '새 협찬' : '첫 협찬 적기', onClick: () => startNew('sponsor') }}
            example={<div className="campaign-example"><b>성수과일당 · 겨울 타르트 체험단</b><span className="muted small">제안 받음 · 마감 12/20 · 50,000원</span></div>} />
          : filter === 'wish' ? <EmptyState title="관심 있는 체험단이 없어요" desc="공고를 새 협찬으로 담고 상태를 '관심'으로 두면, 신청 마감일이 달력에도 떠요." action={{ label: blank ? '새 협찬' : '첫 협찬 적기', onClick: () => startNew('sponsor') }} />
          : <EmptyState title="기록이 없어요" />
        )}
        {moreHidden && <p className="muted small" style={{ margin: 0 }}>협찬이 많아 끝난 것 중 오래된 일부는 목록과 CSV에서 빠졌어요(대시보드 합계·월간 보고는 전체 기준).</p>}
        {filter !== 'brand' && filter !== 'board' && shown.length > 0 && (
          <ul className="campaigns">
            {shown.map(c => (
              <li key={c.id}>
                <button className="campaign" onClick={() => startEdit(c)} aria-label={`${c.brand} ${c.title} 고치기`}>
                  <span className="c-main">
                    <span className="c-brand">{c.brand}{c.title && <span className="muted"> · {c.title}</span>}</span>
                    <span className="c-meta">
                      <span className={`badge s-${c.status}`}>{STATUS_LABEL[c.status]}</span>
                      {c.kind !== 'sponsor' && <span className="badge">{KIND_LABEL[c.kind]}</span>}
                      {c.auto && c.status === 'interested' && <span className="badge auto">자동으로 담음</span>}
                      {c.apply_by && c.status === 'interested' && <span className={`dday${dDay(c.apply_by).includes('지남') ? ' late' : ''}`}>신청 {c.apply_by.slice(5).replace('-', '/')} · {dDay(c.apply_by)}</span>}
                      {c.deadline && OPEN.includes(c.status) && <span className={`dday${dDay(c.deadline).includes('지남') ? ' late' : ''}`}>{c.deadline.slice(5).replace('-', '/')} · {dDay(c.deadline)}</span>}
                      {c.status === 'paid' && c.paid_on && <span className="muted small">{c.paid_on.slice(5).replace('-', '/')} 받음</span>}
                      {c.draft_id && <span className="muted small">원고: {draftTitle(c.draft_id)}</span>}
                      {c.pitch && c.status === 'proposed' && (
                        <span className={`pitch-chip${c.pitch.reply === 'waiting' && daysSince(c.pitch.on) >= 7 ? ' late' : ''}`}>
                          {c.pitch.via === 'mail' ? '메일' : 'DM'} 제안 · {c.pitch.reply === 'waiting' ? (daysSince(c.pitch.on) >= 7 ? `${daysSince(c.pitch.on)}일째 답장 없음, 다시 연락해 볼까요?` : `${daysSince(c.pitch.on)}일째 답장 기다림`) : REPLY_LABEL[c.pitch.reply]}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="c-amount">{c.amount ? won(c.amount) : <AmountAdd />}</span>
                </button>
                {c.suggest && (
                  <div className="suggest" role="group" aria-label={`${c.brand} 단계 제안`}>
                    <span className="small">📩 {c.suggest.reason}</span>
                    <button type="button" className="btn small primary" onClick={() => { void decide(c, true); }}>{STATUS_LABEL[c.suggest.status]}(으)로 옮기기</button>
                    <button type="button" className="btn small ghost" onClick={() => { void decide(c, false); }}>아니에요</button>
                  </div>
                )}
                {c.auto && c.status === 'interested' && <button className="btn small ghost" aria-label={`${c.brand} 관심에서 빼기`} onClick={() => { void drop(c); }}>빼기</button>}
                {c.status === 'interested' && <button className="btn small ghost" aria-expanded={checking === c.id} onClick={() => setChecking(v => v === c.id ? null : c.id)}>신청 전 확인</button>}
                {NEXT[c.status] && <button className="btn small" onClick={() => { void advance(c); }}>{NEXT[c.status]![1]}</button>}
                {c.source_url && /^https:\/\//.test(c.source_url) && <a className="btn ghost small" href={c.source_url} target="_blank" rel="noopener noreferrer">공고 열기</a>}
                {c.draft_id && <button className="btn ghost small" onClick={() => onOpenDraft(c.draft_id!)}>원고 열기</button>}
                {onCompose && c.kind === 'sponsor' && c.status === 'posted' && (() => {
                  const n = c.posted_on ? daysSince(c.posted_on) : 0;
                  return <button className={`btn small${n >= PAYMENT_DAYS ? ' primary' : ' ghost'}`} onClick={() => { void mailDraft(c, 'payment'); }}>{n >= PAYMENT_DAYS ? `게시 ${n}일, 입금 확인 메일` : '입금 확인 메일'}</button>;
                })()}
                {onCompose && c.kind === 'sponsor' && (c.status === 'posted' || c.status === 'paid') && <button className="btn ghost small" onClick={() => { void mailDraft(c, 'report'); }}>게시 보고 메일</button>}
                {c.status === 'in_progress' && plan?.progress[c.id] && <ProgressBars p={plan.progress[c.id]} />}
                {c.kind === 'sponsor' && (c.status === 'in_progress' || c.status === 'posted' || !!revs[c.id]?.length) && <RevisionHistory campaignId={c.id} brand={c.brand} initial={revs[c.id] ?? []} onChange={list => setRevs(m => ({ ...m, [c.id]: list }))} />}
                {checking === c.id && <PreApply items={preApplyCheck(c, items ?? [], plan?.excludes ?? emptyExcludes(), plan?.busy_days ?? [])} applyUrl={c.source_url} onApplied={() => { setChecking(null); void advance(c); }} />}
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}

/** 단계판(칸반): 관심 → 신청 → 제안 → 진행 → 게시 → 정산 칸. 카드를 끌어 놓거나 ‹ › 버튼으로 옮긴다(키보드·휴대폰은 버튼).
 *  정산 칸은 최근 것 8개만(오래된 것은 '정산 완료' 목록에서) */
const prevMonth = (m: string) => { const [y, mo] = m.split('-').map(Number); return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`; };
const STEPS: [Status[], string][] = [[['proposed'], '제안'], [['in_progress'], '진행'], [['posted'], '게시'], [['paid'], '정산']];

/** B1+B2+B3 돈 한눈에: 이번 달 돈 막대 한 줄 → 숫자 카드 4개(지난달보다 ▲▼) → 협찬별 진행 막대(마감 가까운 5개) */
export function MoneyBoard({ items, onOpen }: { items: Campaign[]; onOpen: (c: Campaign) => void }) {
  const month = todayKst().slice(0, 7), last = prevMonth(month);
  const paidIn = (m: string) => items.filter(c => c.status === 'paid' && c.paid_on?.startsWith(m)).reduce((n, c) => n + c.amount, 0);
  const paid = paidIn(month), paidLast = paidIn(last);
  const waiting = items.filter(c => c.status === 'posted');
  const going = items.filter(c => c.status === 'proposed' || c.status === 'in_progress');
  const sum = (l: Campaign[]) => l.reduce((n, c) => n + c.amount, 0);
  const waitSum = sum(waiting), goSum = sum(going), total = paid + waitSum + goSum;
  const late = waiting.filter(c => c.posted_on && daysSince(c.posted_on) >= PAYMENT_DAYS);
  const open = items.filter(c => OPEN.includes(c.status));
  const next = open.filter(c => c.deadline && c.status !== 'posted').sort((a, b) => a.deadline!.localeCompare(b.deadline!))[0];
  const diff = paid - paidLast;
  const rows = items.filter(c => c.kind === 'sponsor' && OPEN.includes(c.status))
    .sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')).slice(0, 5);
  const pct = (n: number) => (total ? `${(n / total) * 100}%` : '0');
  // U3: 진행·정산 기록이 하나도 없으면 0원 카드 대신 한 줄 안내(기록이 생기면 카드가 나타난다)
  if (!open.length && !paid && !paidLast && !waiting.length) return (
    <section className="money" aria-label="돈 한눈에">
      <p className="card money-empty muted small">아직 협찬 기록이 없어요. 새 협찬을 기록하면 이번 달 돈 흐름과 숫자 카드 4개가 나타나요.</p>
    </section>
  );
  return (
    <section className="money" aria-label="돈 한눈에">
      <div className="card money-bar-card">
        <div className="row-between"><b className="small">{Number(month.slice(5))}월 돈 흐름</b><span className="muted small">모두 {won(total)}</span></div>
        <div className="money-bar" role="img" aria-label={`받음 ${won(paid)}, 정산 기다림 ${won(waitSum)}, 진행 중 ${won(goSum)}`}>
          {total > 0 ? <><span className="mb-paid" style={{ width: pct(paid) }} /><span className="mb-wait" style={{ width: pct(waitSum) }} /><span className="mb-go" style={{ width: pct(goSum) }} /></> : null}
        </div>
        <ul className="money-legend small">
          <li><i className="mb-paid" />받음 {won(paid)}</li>
          <li><i className="mb-wait" />정산 기다림 {won(waitSum)}</li>
          <li><i className="mb-go" />진행 중 {won(goSum)}</li>
        </ul>
      </div>
      <div className="kpis four">
        <div className="card kpi"><span className="label">{Number(month.slice(5))}월 받은 금액</span><span className="value">{won(paid)}</span>
          <span className={`hint${diff > 0 ? ' up' : diff < 0 ? ' down' : ''}`}>{diff > 0 ? `▲ ${won(diff)}` : diff < 0 ? `▼ ${won(-diff)}` : '지난달과 같아요'}{diff !== 0 && ' · 지난달보다'}</span></div>
        <div className="card kpi"><span className="label">받을 금액</span><span className="value">{won(waitSum + goSum)}</span><span className="hint">진행 중 {formatNumber(open.length)}건의 합계</span></div>
        <div className="card kpi"><span className="label">밀린 정산</span><span className={`value${late.length ? ' off' : ''}`}>{formatNumber(late.length)}건</span><span className="hint">{late.length ? `게시 ${PAYMENT_DAYS}일 넘음 · ${won(sum(late))}` : `게시 ${PAYMENT_DAYS}일 안에 들어와요`}</span></div>
        <div className="card kpi"><span className="label">다음 마감</span><span className={`value${next && dDay(next.deadline!).includes('지남') ? ' off' : ''}`}>{next ? dDay(next.deadline!) : '—'}</span><span className="hint">{next ? `${next.brand} · ${next.deadline!.slice(5).replace('-', '/')}` : '마감 있는 협찬이 없어요'}</span></div>
      </div>
      {rows.length > 0 && (
        <div className="card money-rows">
          <b className="small">협찬별 진행</b>
          <ul>
            {rows.map(c => {
              const at = STEPS.findIndex(([st]) => st.includes(c.status));
              return (
                <li key={c.id}>
                  <button type="button" className="mr-open" onClick={() => onOpen(c)}>
                    <span className="mr-name"><b>{c.brand}</b>{c.title && <span className="muted small"> {c.title}</span>}</span>
                    <span className="mr-steps" aria-hidden="true">{STEPS.map(([, label], i) => <span key={label} className={i < at ? 'done' : i === at ? 'now' : ''}>{label}</span>)}</span>
                    <span className="sr-only">{STEPS[at]?.[1]} 단계</span>
                    <span className="mr-meta small">{c.amount ? won(c.amount) : <AmountAdd />}{c.deadline && c.status !== 'posted' && <span className={`dday${dDay(c.deadline).includes('지남') ? ' late' : ''}`}> · {dDay(c.deadline)}</span>}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {items.filter(c => c.kind === 'sponsor' && OPEN.includes(c.status)).length > 5 && <p className="muted small" style={{ margin: 0 }}>마감 가까운 5개만 보여요. 나머지는 아래 단계판에서 봐요.</p>}
        </div>
      )}
    </section>
  );
}

function Board({ items, onMove, onOpen }: { items: Campaign[]; onMove: (c: Campaign, status: Status) => void; onOpen: (c: Campaign) => void }) {
  const [over, setOver] = useState<Status | null>(null);
  const sponsor = items.filter(c => c.kind === 'sponsor');
  const DRAG = 'application/x-minilog-campaign';
  return (
    <div className="board" aria-label="협찬 단계판">
      {BOARD.map((st, i) => {
        const col = sponsor.filter(c => c.status === st);
        const list = st === 'paid' ? [...col].sort((a, b) => (b.paid_on ?? '').localeCompare(a.paid_on ?? '')).slice(0, 8) : col;
        const sum = col.reduce((n, c) => n + c.amount, 0);
        return (
          <section key={st} className={`board-col${over === st ? ' drop' : ''}`} aria-label={`${STATUS_LABEL[st]} ${col.length}건`}
            onDragOver={e => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); setOver(st); } }}
            onDragLeave={() => setOver(o => (o === st ? null : o))}
            onDrop={e => { e.preventDefault(); setOver(null); const c = sponsor.find(x => x.id === e.dataTransfer.getData(DRAG)); if (c) onMove(c, st); }}>
            <h3 className="board-head"><span className={`badge s-${st}`}>{STATUS_LABEL[st]}</span><span className="muted small">{col.length}건{sum ? ` · ${won(sum)}` : ''}</span></h3>
            {list.length === 0 ? <p className="muted small board-empty">여기로 끌어 놓기</p> : (
              <ul>
                {list.map(c => {
                  const due = st === 'interested' || st === 'applied' ? c.apply_by : OPEN.includes(st) ? c.deadline : null;
                  return (
                    <li key={c.id} className="board-card" draggable onDragStart={e => { e.dataTransfer.setData(DRAG, c.id); e.dataTransfer.effectAllowed = 'move'; }}>
                      <button type="button" className="board-open" onClick={() => onOpen(c)} aria-label={`${c.brand} 고치기`}>
                        <b>{c.brand}</b>{c.title && <span className="muted small">{c.title}</span>}
                        <span className="small">{c.amount ? won(c.amount) : <AmountAdd />}{due && <span className={`dday${dDay(due).includes('지남') ? ' late' : ''}`}> · {dDay(due)}</span>}{c.suggest && ' · 📩 제안'}</span>
                      </button>
                      <span className="board-move">
                        <button type="button" className="btn ghost small" disabled={i === 0} onClick={() => onMove(c, BOARD[i - 1])} aria-label={`${c.brand} ${i > 0 ? STATUS_LABEL[BOARD[i - 1]] : ''}(으)로`}>‹</button>
                        <button type="button" className="btn ghost small" disabled={i === BOARD.length - 1} onClick={() => onMove(c, BOARD[i + 1])} aria-label={`${c.brand} ${i < BOARD.length - 1 ? STATUS_LABEL[BOARD[i + 1]] : ''}(으)로`}>›</button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

// 광고 수익 가져오기(CSV): 애드센스·애드포스트 보고서를 달마다 더해 '광고' 수익으로 기록. 자동 연결은 준비 중.
function AdImport({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const [source, setSource] = useState<AdSource>('adsense');
  const [preview, setPreview] = useState<{ months: { month: string; amount: number }[]; rows: number; skipped: number } | null>(null);
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function read(file: File | undefined) {
    setMessage(null); setPreview(null);
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setMessage({ kind: 'error', text: '파일이 너무 커요(5MB까지).' }); return; }
    const parsed = parseAdCsv(await file.text());
    if (typeof parsed === 'string') setMessage({ kind: 'error', text: parsed }); else setPreview(parsed);
  }
  async function save() {
    if (!preview) return;
    setBusy(true); setMessage(null);
    try {
      const r = await api<{ added: number; updated: number }>('/api/campaigns/import-ads', { body: { source, months: preview.months } });
      setMessage({ kind: 'info', text: `${AD_SOURCE_LABEL[source]} 수익을 기록했어요(새로 ${r.added}달, 바꿈 ${r.updated}달). 월간 보고·대시보드에 들어가요.` });
      setPreview(null); onDone();
    } catch (e) { setMessage({ kind: 'error', text: e instanceof Error ? e.message : '기록하지 못했어요.' }); }
    finally { setBusy(false); }
  }

  // 소유자 결정(2026-11-29, 3-B): 마법사 팝업 ① 어디서 받나 → ② 파일 넣기 → ③ 확인·기록. 단계 칸을 누르면 이동
  return (
    <StepSheet title="광고 수익 가져오기(CSV)" onClose={onClose} steps={[['ad-where', '어디서 받나'], ['ad-file', '파일 넣기'], ['ad-check', '확인·기록']]}>
      <section id="ad-where" className="cs-step" aria-label="어디서 받나">
        <h3 className="cs-title"><span className="n">1</span>어디서 받나요?</h3>
        <div className="wiz-pick" role="radiogroup" aria-label="광고 종류">
          {(Object.keys(AD_SOURCE_LABEL) as AdSource[]).map(k => (
            <button key={k} type="button" role="radio" aria-checked={source === k} className={`wiz-choice${source === k ? ' on' : ''}`} onClick={() => { setSource(k); goStep('ad-file'); }}>
              <b>{AD_SOURCE_LABEL[k]}</b><span className="muted small">{k === 'adsense' ? '보고서 → 날짜별 보고서 → 내보내기(CSV)' : '수입 내역 → 엑셀(CSV) 받기'}</span>
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="ad-source">광고 종류</label>
        <select id="ad-source" className="sr-only" value={source} onChange={e => setSource(e.target.value as AdSource)} tabIndex={-1}>
          {(Object.keys(AD_SOURCE_LABEL) as AdSource[]).map(k => <option key={k} value={k}>{AD_SOURCE_LABEL[k]}</option>)}
        </select>
      </section>
      <section id="ad-file" className="cs-step" aria-label="파일 넣기">
        <h3 className="cs-title"><span className="n">2</span>받은 CSV 파일 넣기</h3>
        <label className="dropzone pick"
          onDragOver={e => { e.preventDefault(); }}
          onDrop={e => { e.preventDefault(); void read(e.dataTransfer.files[0]).then(() => goStep('ad-check')); }}>
          <input type="file" accept=".csv,.tsv,text/csv,text/plain" className="sr-only" onChange={e => { void read(e.target.files?.[0]).then(() => goStep('ad-check')); e.target.value = ''; }} />
          <span><b>CSV 파일 고르기</b> · 끌어다 놓아도 돼요 · {AD_SOURCE_LABEL[source]}</span>
        </label>
        <p className="muted small" style={{ margin: 0 }}>같은 달을 다시 올리면 새로 만들지 않고 금액만 바꿔요. 달러 보고서는 원화로 바꿔 받아 주세요.</p>
      </section>
      <section id="ad-check" className="cs-step" aria-label="확인·기록">
        <h3 className="cs-title"><span className="n">3</span>확인하고 기록하기</h3>
        {message && <p className={message.kind === 'error' ? 'error' : 'muted small'} role={message.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{message.text}</p>}
        {preview ? (
          <>
            <table className="mini-table" aria-label="가져올 광고 수익">
              <thead><tr><th>달</th><th>수익</th></tr></thead>
              <tbody>{preview.months.map(m => <tr key={m.month}><td>{m.month.slice(0, 4)}년 {Number(m.month.slice(5))}월</td><td>{won(m.amount)}</td></tr>)}</tbody>
            </table>
            <p className="muted small" style={{ margin: 0 }}>{preview.rows}줄을 읽었어요{preview.skipped ? `(합계·빈 줄 ${preview.skipped}줄 제외)` : ''}.</p>
            <button className="btn primary" style={{ justifySelf: 'start' }} onClick={() => { void save(); }} disabled={busy}>{busy ? '기록하는 중…' : `${preview.months.length}달 기록하기`}</button>
          </>
        ) : !message && <p className="muted small" style={{ margin: 0 }}>파일을 넣으면 달마다 더한 금액이 여기 보여요.</p>}
        <p className="muted small" style={{ margin: 0 }}>애드센스 자동 연결(매일 자동으로 가져오기)은 구글 앱 승인이 필요해서 준비 중이에요.</p>
      </section>
    </StepSheet>
  );
}

const MORE_KEY = 'minilog.finder.more';
/** 체험단 찾기: 내 지역·분야로 검색 화면을 연다(미니로그는 공고 사이트를 긁지 않음). 고른 공고는 주소를 붙여 넣거나 휴대폰 공유로 담는다. */
function Finder({ savedUrls, onAdded, excludes, onExcludes, onManual, serverFinder, auto, onAuto }: { savedUrls: string[]; onAdded: (c: unknown) => void; excludes: Excludes; onExcludes?: (next: Excludes) => void; onManual: (url: string) => void; serverFinder?: { region: string; topic: string }; auto?: AutoPick; onAuto: (next: AutoPick) => void }) {
  const [prefs, setPrefs] = useState(loadPrefs);
  // 지역·분야는 계정에도 저장해 아침 '새 공고' 알림에 쓴다(이 기기에 없으면 계정 것을 가져옴)
  const synced = useRef(false);
  useEffect(() => {
    if (!serverFinder || synced.current) return;
    synced.current = true;
    if (!prefs.region && !prefs.topic && (serverFinder.region || serverFinder.topic)) { setPrefs(serverFinder); savePrefs(serverFinder); }
    else if (prefs.region !== serverFinder.region || prefs.topic !== serverFinder.topic) void api('/api/campaigns/plan', { method: 'PUT', body: { finder: prefs } }).catch(() => {});
  }, [serverFinder, prefs]);
  const saveTimer = useRef(0);
  useEffect(() => {
    if (!synced.current) return;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => { void api('/api/campaigns/plan', { method: 'PUT', body: { finder: prefs } }).catch(() => {}); }, 800);
    return () => window.clearTimeout(saveTimer.current);
  }, [prefs]);
  // 처음 열 때만 정한다(지역을 치는 순간 접히지 않게): 아직 정한 게 없으면 펼쳐 둔다
  const [jump] = useState(takeOpenFinder);
  const [startOpen] = useState(() => jump || (!prefs.region && !prefs.topic));
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (jump) setTimeout(() => box.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 100); }, [jump]);
  const set = (patch: Partial<typeof prefs>) => setPrefs(p => { const next = { ...p, ...patch }; savePrefs(next); return next; });
  // 화면을 열 때 기준으로 정한다(처음 쓰는 사람이 지역을 치는 순간 접히거나 순서가 바뀌지 않게)
  const [hasPrefs] = useState(() => { const p = loadPrefs(); return !!(p.region || p.topic); });
  const [moreOpen, setMoreOpen] = useState(() => { try { return localStorage.getItem(MORE_KEY) === '1'; } catch { return false; } });
  const feed = <CampaignFeed region={prefs.region} topic={prefs.topic} savedUrls={savedUrls} onAdded={onAdded} excludes={excludes} />
  return (
    <details ref={box} className="finder" open={startOpen}>
      <summary>체험단 찾기 <span className="muted small">{[prefs.region, prefs.topic].filter(Boolean).join(' · ') || '지역·분야를 정해 두세요'}</span></summary>
      {/* U8: 조건을 정해 둔 사람은 새 공고가 맨 위, 나머지 찾는 방법은 '더 찾기'(연 상태는 이 기기에 기억). 처음엔 조건부터 */}
      {hasPrefs && feed}
      {auto && (
        <div className="auto-pick" role="group" aria-label="자동 담기">
          <label className="small"><input type="checkbox" checked={auto.on} onChange={e => onAuto({ ...auto, on: e.target.checked })} /> 아침마다 맞는 새 공고를 관심에 자동으로 담기</label>
          <label className="small">하루 <select className="input" aria-label="하루에 담을 공고 수" value={auto.per_day} disabled={!auto.on} onChange={e => onAuto({ ...auto, per_day: Number(e.target.value) as AutoPick['per_day'] })}>
            {AUTO_PER_DAY.map(n => <option key={n} value={n}>{n}개</option>)}
          </select> 까지</label>
          <span className="muted small">{prefs.region || prefs.topic ? '마감 3일 넘게 남은 공고만, 제외 품목은 빼고 담아요. 신청은 사이트에서 직접 해요.' : '지역이나 분야를 정하면 자동으로 담기 시작해요.'}</span>
        </div>
      )}
      <details className="finder-more" open={moreOpen || !hasPrefs} onToggle={e => { const on = (e.currentTarget as HTMLDetailsElement).open; if (hasPrefs && on !== moreOpen) { setMoreOpen(on); try { localStorage.setItem(MORE_KEY, on ? '1' : ''); } catch { /* 이번 화면만 */ } } }}>
        <summary className="small"><b>더 찾기</b> <span className="muted">AI · 주소로 담기 · 사이트 · 쇼핑몰 · 조건·제외 품목</span></summary>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="f-region">지역</label>
            <input id="f-region" className="input" maxLength={30} placeholder="예) 성수, 마포" value={prefs.region} onChange={e => set({ region: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="f-topic">분야</label>
            <input id="f-topic" className="input" maxLength={30} placeholder="예) 맛집, 뷰티, 배송형" value={prefs.topic} onChange={e => set({ topic: e.target.value })} />
          </div>
        </div>
        <div className="finder-links">
          <a className="btn small" href={searchUrl(prefs)} target="_blank" rel="noopener noreferrer">네이버에서 찾기</a>
          {PLATFORMS.map(([name, url]) => <a key={url} className="btn small" href={url} target="_blank" rel="noopener noreferrer">{name}</a>)}
        </div>
        <CampaignSites />
        {onExcludes && <ExcludeEditor value={excludes} onChange={onExcludes} />}
        <UrlImport onAdded={onAdded} onManual={onManual} />
        <AiCampaignSearch region={prefs.region} topic={prefs.topic} savedUrls={savedUrls} onAdded={onAdded} />
        <MallLinks />
      </details>
      {!hasPrefs && feed}
      <p className="muted small" style={{ margin: 0 }}>휴대폰에 설치한 미니로그로 공고를 공유해도 관심으로 담겨요. 신청은 그 사이트에서 직접 해요.</p>
    </details>
  );
}

/** 새 협찬·기록 고치기 팝업 */
function CampaignSheet({ title, sponsor, onClose, children }: { title: string; sponsor: boolean; onClose: () => void; children: React.ReactNode }) {
  return <StepSheet title={title} onClose={onClose} steps={[['cs-basic', '기본'], ['cs-money', '돈·일정'], ['cs-guide', sponsor ? '공고·가이드' : '메모']]}>{children}</StepSheet>;
}
