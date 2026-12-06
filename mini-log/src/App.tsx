import type { ThumbText } from './thumbDraw';
import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { askConfirm } from './confirm';
import { Skeleton } from './Skeleton';
import { AI_ERROR_LABEL, AI_TASK_LABEL } from '../../shared/client/aiLabels';
import { shrinkPhoto } from './shrinkPhoto';
import { canReadClipboard, hasFiles, imagesFromDrop, imagesFromPaste, readClipboardImages } from './clipboardPhotos';
import { createPortal } from 'react-dom';
import { passkeyLogin, passkeySupported } from './passkey';
import { LoginSecurity } from './LoginSecurity';
import { ExperienceFields, type SponsorSeed } from './ExperienceFields';
import { Modal } from './Modal';
import { InstaMock } from './PostMock';
import { AffiliateBox } from './AffiliateBox';
import { DirectionCard } from './Direction';
import { AfterPost } from './AfterPost';
import { StuckHelp } from './StuckHelp';
import { ErrorBoundary } from './ErrorBoundary';
import { ConfirmHost } from './confirm';
import { ErrorLogBox, FeedbackBox, buildLabel } from './Reports';
import { CampaignPrefsBox, CoupangKeyBox, NaverKeyBox, SettingsGroup, focusSettings, useSettingsOpen, useSettingsStatus, type GroupKey } from './Settings';
import { ConnectGate } from './ConnectGate';
import { ShootChecklist, TopPosts } from './ShootPrep';
import { DraftCheck, relatedPosts, type MyPost } from './DraftCheck';
import { NavIcon } from './NavIcon';
import { FirstSteps } from './FirstSteps';
import { PushCard, usePhone } from './Brief';
import { CalendarFeed } from './CalendarFeed';
import { openFinderNext } from './campaignFinder';
import { ConnectCard } from './Connect';
import { MineView } from './Mine';
import { PlaceInfo } from './PlaceInfo';
import { orderedTypes, outlineOf, PostTypesCard, usePostTypes } from './PostTypes';
import { refineIntent } from './StyleNudge';
import { ReplyDrafts } from './ReplyDrafts';
import { PhotoFinder } from './PhotoFinder';
import { PrivacyCheck } from './PrivacyCheck';
import { fillGap, publishGaps, type Gap, type GapKey } from './publishGaps';
import { TodayBoard } from './Today';
import { setUiPrefs, type UiPrefs } from './uiPrefs';
import { CommandPalette, openPalette, type Command } from './CommandPalette';
import { BodyEditor } from './BodyEditor';
import { Help } from './Help';
import { BarList, Columns, Donut } from './Charts';
import { GoalBar } from './GoalBar';
import { CategoryPick } from './CategoryPick';
import { isStructure, outlineText, POST_TYPES, STRUCTURES, type PostType, type Structure } from '../functions/_postTypes';
import { FLOWS, type Flow } from '../functions/_variety';
import { abortAll, api, ApiError, APP_LINKS, formatNumber } from '../../shared/client/api';
import { Tomong, Signature } from './Tomong';
import { renumberMarkers } from './photoMarkers';
import { fullText, instaCheck, instagramText, photoFileName, richHtml, richPlain } from './publishKit';
import { PhotoNotes } from './PhotoNotes';
import { PhotoEdit } from './PhotoEdit';
import { PhotoOrder } from './PhotoOrder';
import { PhotoPicks } from './PhotoPicks';
import { FixNote, FRESH_MS } from './FixNote';
import { readShare } from './campaignFinder';
import { PostPreview } from './PostPreview';
import { DraftQuestions } from './DraftQuestions';
import { OutlinePlanner, TitleIdeas, VersionHistory, type OutlineExtras, type OutlineSection } from './Writing';
import { KeywordPick, PrePublish, type KeywordChoice } from './Keywords';
import { SharedPhotos } from './SharedPhotos';
import { SocialPosts } from './SocialPosts';
import { OneGo } from './OneGo';
import { ChannelStats } from './ChannelStats';
import { ReviewCard } from './Review';
import { MoreMenu } from './MoreMenu';
import { showUndo, UndoToast } from './UndoToast';
import { NextToast, showNext } from './NextToast';
import { TagSets } from './TagSets';
import { Lessons } from './Lessons';
import type { Idea } from './Ideas';
import { BackupCard } from './Backup';
import { AccountsCard } from './Accounts';
import { applyTheme, type Theme } from '../../shared/client/theme';
import { CampaignsView, type ComposeSeed, dDay, STATUS_LABEL as CAMPAIGN_STATUS, won, type Status as CampaignStatus } from './Campaigns';
// 처음 화면에 안 쓰는 큰 화면은 열 때 불러온다(첫 화면 파일을 가볍게)
const ThumbnailMaker = lazy(() => import('./Thumbnail').then(m => ({ default: m.ThumbnailMaker })));
const ThumbReady = lazy(() => import('./ThumbReady').then(m => ({ default: m.ThumbReady })));
const CardNews = lazy(() => import('./CardNews').then(m => ({ default: m.CardNews })));
const StructureView = lazy(() => import('./Structure').then(m => ({ default: m.StructureView })));
const CalendarView = lazy(() => import('./Calendar').then(m => ({ default: m.CalendarView<Draft> })));
const IdeasView = lazy(() => import('./Ideas').then(m => ({ default: m.IdeasView<Draft> })));
const ReportView = lazy(() => import('./Report').then(m => ({ default: m.ReportView })));
const ProposalView = lazy(() => import('./Proposal').then(m => ({ default: m.ProposalView })));
const MailView = lazy(() => import('./Mail').then(m => ({ default: m.MailView })));
const BlogView = lazy(() => import('./Blog').then(m => ({ default: m.BlogView })));


type Status = 'draft' | 'approved' | 'published';
interface Draft {
  id: string; title: string; body: string; hashtags: string[]; experience: string;
  status: Status; published_url: string; published_at: number | null; style_id: string; post_type: string; planned_on: string | null; created_at: number; updated_at: number;
  photo_count?: number;
  /** 맨 앞 사진(캘린더 카드) */
  cover_id?: string | null;
}
interface Photo { id: string; name: string; size: number; position: number; expires_at: number | null; note?: string; capture?: number; edit?: string; has_orig?: number; ai?: number }
const STATUS_LABEL: Record<Status, string> = { draft: '쓰는 중', approved: '올릴 준비', published: '게시됨' };
/** 주간 리듬: 이번 주(월~일, 한국 시간)에 게시한 원고 수. 몰아서 올리기보다 주 3~5편이 꾸준해요 */
function WeekRhythm({ drafts }: { drafts: Draft[] }) {
  const kst = new Date(Date.now() + 9 * 3600000);
  const monday = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() - ((kst.getUTCDay() + 6) % 7)) - 9 * 3600000;
  const n = drafts.filter(d => d.status === 'published' && (d.published_at ?? 0) >= monday).length;
  return <p className="muted small week-rhythm" aria-label="이번 주 게시">이번 주 게시 <b>{n}편</b> · 권장 3~5편{n > 5 ? ' (하루에 몰아 올리기보다 나눠 올려요)' : ''}</p>;
}
const dayLabel = (ms: number) => new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric' }).format(ms);

/** 화면 캡처·내려받은 그림으로 보이나: 카메라 사진은 JPG·HEIC라서 PNG·WEBP 원본이면 캡처로 본다(표시용, 막지 않음) */
const looksCaptured = (file: File) => /^image\/(png|webp)$/.test(file.type);
async function uploadPhoto(draftId: string, file: File): Promise<Photo> {
  const blob = await shrinkPhoto(file);
  let response: Response;
  try {
    response = await fetch(`/api/drafts/${draftId}/photos`, {
      method: 'POST', body: blob, credentials: 'same-origin',
      headers: { 'content-type': 'image/jpeg', 'x-file-name': encodeURIComponent(file.name.slice(0, 120)), 'x-capture': looksCaptured(file) ? '1' : '0' },
    });
  } catch { throw new Error('인터넷 연결을 확인해 주세요.'); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError((data as { error?: string }).error ?? '사진을 올리지 못했어요.', response.status);
  return (data as { photo: Photo }).photo;
}
interface Me { user: 'C' | 'D'; name: string; theme: Theme; gemini: { connected: boolean }; ui?: UiPrefs }
type State = { kind: 'loading' } | { kind: 'login' } | { kind: 'error'; message: string } | { kind: 'ready'; me: Me };

export default function App() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const load = useCallback(async () => {
    try {
      const me = await api<Me | { user: null }>('/api/me');
      if (me.user) applyTheme((me as Me).theme); // hub 설정에서 고른 테마
      setUiPrefs(me.user ? (me as Me).ui : null); // 계정의 화면 설정(밑줄·첫 안내)
      setState(me.user ? { kind: 'ready', me: me as Me } : { kind: 'login' });
    } catch (error) {
      setState({ kind: 'error', message: error instanceof Error ? error.message : '불러오지 못했어요.' });
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (state.kind === 'loading') return <main className="page"><Skeleton rows={2} /></main>;
  if (state.kind === 'login') return <Login onDone={load} />;
  if (state.kind === 'error') {
    return (
      <main className="page">
        <div className="card login stack" role="alert">
          <p className="error">{state.message}</p>
          <button className="btn" onClick={() => { setState({ kind: 'loading' }); void load(); }}>다시 시도</button>
        </div>
      </main>
    );
  }
  return <Workspace me={state.me} onLogout={() => setState({ kind: 'login' })} onRenamed={name => setState({ kind: 'ready', me: { ...state.me, name } })} />;
}

const LOGIN_METHOD = 'minilog.login.method';
function Login({ onDone }: { onDone: () => void }) {
  // 마지막에 들어온 방법을 기억한다(처음은 긴 코드)
  const [method, setMethod] = useState<'id' | 'code'>(() => { try { return localStorage.getItem(LOGIN_METHOD) === 'id' ? 'id' : 'code'; } catch { return 'code'; } });
  const [code, setCode] = useState('');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const remember = (m: 'id' | 'code') => { try { localStorage.setItem(LOGIN_METHOD, m); } catch { /* 기억 못 해도 로그인은 된다 */ } };
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (method === 'code' && !code.trim()) { setError('코드를 입력해 주세요.'); return; }
    if (method === 'id' && (!loginId.trim() || !password)) { setError('아이디와 비밀번호를 입력해 주세요.'); return; }
    setBusy(true); setError('');
    try {
      await api('/api/login', { body: method === 'code' ? { code } : { id: loginId, password } });
      remember(method); setCode(''); setPassword(''); onDone();
    }
    catch (err) { setError(err instanceof Error ? err.message : '로그인하지 못했어요.'); }
    finally { setBusy(false); }
  }
  async function withPasskey() {
    setBusy(true); setError('');
    try { if (await passkeyLogin()) onDone(); }
    catch (err) { setError(err instanceof Error ? err.message : '로그인하지 못했어요.'); }
    finally { setBusy(false); }
  }
  return (
    <main className="page">
      <form className="card login stack" onSubmit={submit} noValidate>
        <div className="login-hero">
          <Tomong kind="minilog" size={88} pose="wave" bounce />
          <h1 className="sr-only">미니로그 로그인</h1>
          <Signature kind="minilog" word="log" size={22} tomong={0} />
          <p className="hand login-line">{method === 'id' ? '아이디로 들어가요' : '코드를 입력해 주세요'}</p>
        </div>
        {passkeySupported() && <button type="button" className="btn" onClick={() => { void withPasskey(); }} disabled={busy}>얼굴·지문으로 들어가기</button>}
        <div className="style-tabs" role="group" aria-label="들어가는 방법">
          <button type="button" aria-pressed={method === 'id'} onClick={() => { setMethod('id'); setError(''); }}>아이디</button>
          <button type="button" aria-pressed={method === 'code'} onClick={() => { setMethod('code'); setError(''); }}>긴 코드</button>
        </div>
        {method === 'id' ? <>
          <div className="field">
            <label htmlFor="login-id">아이디</label>
            <input id="login-id" name="username" className="input" value={loginId} onChange={e => setLoginId(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} />
          </div>
          <div className="field">
            <label htmlFor="login-pw">비밀번호</label>
            <input id="login-pw" name="password" className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" maxLength={64} aria-invalid={!!error} aria-describedby={error ? 'code-error' : 'id-help'} />
            <p id="id-help" className="muted small" style={{ margin: 0 }}>아이디는 긴 코드로 들어온 뒤 설정 &gt; 로그인에서 정해요. 브라우저가 저장을 물으면 저장하세요.</p>
          </div>
        </> : <>
          {/* 브라우저 비밀번호 저장(이 기기에 코드 기억)을 쓰도록: 숨은 사용자 칸 + 비밀번호 칸 */}
          <input type="text" name="username" autoComplete="username" value="minihub" readOnly hidden />
          <div className="field">
            <label htmlFor="code">로그인 코드</label>
            <div className="code-row">
              <input id="code" name="password" className="input" type={showCode ? 'text' : 'password'} value={code} onChange={e => setCode(e.target.value)} autoComplete="current-password" autoCapitalize="characters" spellCheck={false} aria-invalid={!!error} aria-describedby={error ? 'code-error' : 'code-help'} />
              <button type="button" className="btn ghost small" onClick={() => setShowCode(v => !v)} aria-pressed={showCode}>{showCode ? '숨기기' : '보기'}</button>
            </div>
            <p id="code-help" className="muted small" style={{ margin: 0 }}>브라우저가 "비밀번호 저장"을 물으면 저장하세요. 다음부터 이 기기에서 자동으로 채워져요. 한 번 로그인하면 쓰는 동안 계속 유지돼요.</p>
          </div>
        </>}
        {error && <p id="code-error" className="error" role="alert">{error}</p>}
        <button className="btn primary" type="submit" disabled={busy}>{busy ? '확인하는 중…' : '로그인'}</button>
      </form>
    </main>
  );
}

const dateLabel = (ms: number) => new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(ms);

const SIDE_KEY = 'minilog.side';
type SideState = { w: number; mini: boolean };
const readSide = (): SideState => {
  try { const v = JSON.parse(localStorage.getItem(SIDE_KEY) ?? 'null') as Partial<SideState> | null; return { w: typeof v?.w === 'number' ? Math.min(400, Math.max(200, v.w)) : 260, mini: v?.mini === true }; }
  catch { return { w: 260, mini: false }; }
};
function Workspace({ me, onLogout, onRenamed }: { me: Me; onLogout: () => void; onRenamed: (name: string) => void }) {
  // 옆 메뉴 폭·접기(이 기기에 기억)
  const [side, setSide] = useState<SideState>(readSide);
  const sideRef = useRef(side); sideRef.current = side;
  const sideDrag = useRef<number | null>(null);
  // 2026-12-05 소유자 '목록들 접었다 열었다': 묶음마다 직접 접고 편다(이 기기에 기억). 고른 적 없으면 지금 보는 묶음만 펼침
  const [folds, setFolds] = useState<Record<string, boolean>>(() => { try { const v = JSON.parse(localStorage.getItem(FOLD_KEY) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } });
  const toggleFold = (id: string, open: boolean) => setFolds(f => { const next = { ...f, [id]: !open }; try { localStorage.setItem(FOLD_KEY, JSON.stringify(next)); } catch { /* 기억 못 해도 된다 */ } return next; });
  const saveSide = (v: SideState) => { setSide(v); try { localStorage.setItem(SIDE_KEY, JSON.stringify(v)); } catch { /* 기억 못 해도 된다 */ } };
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [listError, setListError] = useState('');
  // 원고는 최근 200개씩: 더 오래된 원고가 남았으면 목록 끝에 '이전 원고 더 보기'
  const [olderCursor, setOlderCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(() => readRoute().draftId);
  // 휴대폰 공유로 열렸으면(/?url=…) 협찬 화면에서 '관심'으로 담는다. 주소의 ?…는 한 번 읽고 지운다.
  const [shared] = useState(() => readShare(window.location.search));
  // 휴대폰 '공유 → 미니로그'로 사진이 오면(/?share-photos=N) 어느 원고에 넣을지 묻는다
  const [sharePhotos, setSharePhotos] = useState(() => new URLSearchParams(window.location.search).has('share-photos'));
  const [view, setView] = useState<View>(() => (shared ? 'campaigns' : readRoute().view));
  // 답장 기다리는 메일 수(메뉴 '메일' 옆 숫자). 켤 때 한 번, 메일 화면에서 바뀌면 다시
  const [mailWaiting, setMailWaiting] = useState(0);
  useEffect(() => { api<{ waiting: number }>('/api/mail').then(d => setMailWaiting(d.waiting)).catch(() => { /* 메일이 없어도 앱은 쓴다 */ }); }, []);
  // 메뉴 빨간 숫자: 오늘 할 일 전체 · 그중 협찬 쪽(마감·신청·단계 확인·입금 확인)
  const [todo, setTodo] = useState<{ all: number; deal: number }>({ all: 0, deal: 0 });
  useEffect(() => { api<{ items: { target: string }[] }>('/api/brief').then(b => setTodo({ all: b.items.length, deal: b.items.filter(i => i.target === 'campaigns').length })).catch(() => {}); }, []);
  useEffect(() => { if (window.location.search) window.history.replaceState(null, '', window.location.pathname + window.location.hash); }, []);
  // 지금 탭·원고를 주소(#ideas, #draft/아이디)에 남긴다: 새로고침해도 그대로, 휴대폰 뒤로 가기는 이전 화면으로
  const firstRoute = useRef(true);
  const bootHash = useRef(window.location.hash);
  useEffect(() => {
    // 화면이 막 뜨는 사이에 주소가 바뀌었으면(뒤로 가기 듣기 전) 덮어쓰지 않고 그 주소로 맞춘다
    if (firstRoute.current && window.location.hash !== bootHash.current) {
      firstRoute.current = false;
      const route = readRoute(); setView(route.view); setSelectedId(route.draftId);
      return;
    }
    const hash = routeHash(view, selectedId);
    if (window.location.hash !== hash) window.history[firstRoute.current ? 'replaceState' : 'pushState'](null, '', hash);
    firstRoute.current = false;
  }, [view, selectedId]);
  useEffect(() => {
    const onPop = () => { const route = readRoute(); setView(route.view); setSelectedId(route.draftId); };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const [creating, setCreating] = useState(false);
  // 원고 여러 개 골라 지우기(시험으로 만든 원고 정리 등). 10분 안에 한 번에 되돌릴 수 있다
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [removing, setRemoving] = useState(false);
  async function removePicked() {
    const ids = [...picked];
    if (!ids.length) return;
    setRemoving(true);
    const done: string[] = [];
    try {
      for (const id of ids) { await api(`/api/drafts/${id}`, { method: 'DELETE' }); done.push(id); }
    } catch (error) { setListError(error instanceof Error ? error.message : '일부 원고를 지우지 못했어요.'); }
    finally {
      setRemoving(false);
      setDrafts(list => list?.filter(d => !done.includes(d.id)) ?? null);
      if (selectedId && done.includes(selectedId)) setSelectedId(null);
      setPicked(new Set()); setPicking(false);
      if (done.length) showUndo(`원고 ${done.length}개를 지웠어요`, async () => {
        for (const id of done) await api(`/api/trash/${id}/restore`, { method: 'POST', body: {} });
        await refresh();
      });
    }
  }
  // 협찬 화면에서 만든 메일 초안을 메일 화면 '새 메일'로 넘긴다
  const [mailSeed, setMailSeed] = useState<ComposeSeed | null>(null);

  // '내 글'을 열 때 원고 목록을 다시 읽되, 방금 읽었으면(30초 안) 건너뛴다(지운 직후 되돌리기 안내가 휴지통 정리에 밀리지 않게)
  const lastRefresh = useRef(0);
  const refresh = useCallback(async () => {
    lastRefresh.current = Date.now();
    try { const data = await api<{ drafts: Draft[]; more?: boolean; next_before?: string | null }>('/api/drafts'); setDrafts(data.drafts); setOlderCursor(data.more ? data.next_before ?? null : null); setListError(''); }
    catch (error) {
      if (error instanceof ApiError && error.status === 401) onLogout();
      else setListError(error instanceof Error ? error.message : '원고 목록을 불러오지 못했어요.');
    }
  }, [onLogout]);
  useEffect(() => { void refresh(); }, [refresh]);

  async function create(plannedOn?: string) {
    setCreating(true);
    try {
      const { draft } = await api<{ draft: Draft }>('/api/drafts', { method: 'POST', body: plannedOn ? { planned_on: plannedOn } : {} });
      setDrafts(list => [draft, ...(list ?? [])]);
      setSelectedId(draft.id);
      setView('drafts');
    } catch (error) { setListError(error instanceof Error ? error.message : '새 원고를 만들지 못했어요.'); }
    finally { setCreating(false); }
  }

  // 메뉴 이동: 원고가 아닌 화면으로 가면 열린 원고를 닫는다
  const go = (key: Exclude<View, 'proposal'>) => { setView(key); if (key !== 'drafts') setSelectedId(null); };
  const phone = usePhone(); // 휴대폰은 첫 화면이 원고 목록이라 브리핑 카드를 목록 위에
  // R2: 휴대폰 '+' 버튼은 아래로 읽는 동안 잠깐 비켜 준다(위로 올리거나 멈추면 다시 나옴)
  const [fabAway, setFabAway] = useState(false);
  useEffect(() => {
    if (!phone) return; // '+' 버튼은 휴대폰에만 있다(넓은 화면은 스크롤마다 다시 그리지 않게)
    let last = window.scrollY, timer = 0;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) > 6) { const away = y > last && y > 80; setFabAway(v => (v === away ? v : away)); }
      last = y;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setFabAway(v => (v ? false : v)), 900);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); window.clearTimeout(timer); };
  }, [phone]);

  // 글감으로 원고 만들기: 제목·해시태그를 채운 새 원고를 열고, 경험 칸은 사용자가 직접 쓴다
  async function draftFromIdea(idea: Idea, plannedOn: string | null) {
    const { draft } = await api<{ draft: Draft }>('/api/drafts', { method: 'POST', body: { title: idea.title || idea.topic, hashtags: idea.hashtags, ...(plannedOn ? { planned_on: plannedOn } : {}) } });
    setDrafts(list => [draft, ...(list ?? [])]);
    setSelectedId(draft.id);
    setView('drafts');
  }

  async function logout() {
    abortAll(); // 아직 오는 중인 요청은 멈춘다
    try { await api('/api/logout', { method: 'POST', body: {} }); } catch { /* 화면은 로그아웃 */ }
    onLogout();
  }

  const selected = drafts?.find(d => d.id === selectedId) ?? null;
  const group = groupOf(view);
  const [pins, setPins] = useState<MenuView[]>(loadPins);
  const togglePin = (key: MenuView) => setPins(list => { const next = list.includes(key) ? list.filter(k => k !== key) : TOOL_KEYS.filter(k => k === key || list.includes(k)); try { localStorage.setItem(PIN_KEY, JSON.stringify(next)); } catch { /* 이 기기 기억만 못 함 */ } return next; });
  const sideSub = (key: MenuView, kind: 'sub' | 'top' = 'sub') => (
    <button key={key} type="button" className={kind === 'top' ? 'sub top' : 'sub'} title={side.mini ? VIEW_LABEL[key] : undefined} aria-current={kind === 'top' && key === 'campaigns' ? (DEAL_KEYS as string[]).includes(menuKeyNow(view, !!selected)) : menuKeyNow(view, !!selected) === key} onClick={() => go(key)}>
      <NavIcon name={key} />{VIEW_LABEL[key]}
      {key === 'mine' && drafts && drafts.length > 0 && <span className="nav-count" aria-hidden="true">{drafts.length}</span>}
      {key === 'mail' && mailWaiting > 0 && <span className="nav-badge" aria-label={`답장 기다리는 메일 ${mailWaiting}통`}>{mailWaiting}</span>}
      {key === 'campaigns' && todo.deal + (kind === 'top' ? mailWaiting : 0) > 0 && <span className="nav-badge" aria-label={kind === 'top' && mailWaiting > 0 ? `협찬 할 일 ${todo.deal}개, 답장 기다리는 메일 ${mailWaiting}통` : `협찬 할 일 ${todo.deal}개`}>{todo.deal + (kind === 'top' ? mailWaiting : 0)}</span>}
    </button>
  );
  // 빠른 찾기 목록: 할 일 → 화면 → 원고 제목(최근 순)
  const commands = useMemo<Command[]>(() => [
    { id: 'new', label: '새 원고 만들기', group: '할 일', run: () => { void create(); } },
    ...GROUPS.flatMap(g => g.keys.map(key => ({ id: `v-${key}`, label: VIEW_LABEL[key], hint: g.label, group: '화면', run: () => go(key) }))),
    { id: 'v-structure', label: '블로그 구조', hint: '분석', group: '화면', run: () => go('structure') },
    { id: 'v-settings', label: '설정', hint: '계정·백업', group: '화면', run: () => go('settings') },
    ...(drafts ?? []).map(d => ({ id: `d-${d.id}`, label: d.title.trim() || '제목 없는 원고', hint: STATUS_LABEL[d.status], group: '원고', run: () => { setSelectedId(d.id); setView('drafts'); } })),
  ], [drafts]); // 화면 이동·새 원고는 상태를 바꾸는 함수만 써서 원고 목록이 바뀔 때만 다시 만든다
  const onSaved = useCallback((draft: Draft) => setDrafts(list => list?.map(d => (d.id === draft.id ? { ...draft, photo_count: draft.photo_count ?? d.photo_count, cover_id: draft.cover_id !== undefined ? draft.cover_id : d.cover_id } : d)).sort((a, b) => b.updated_at - a.updated_at) ?? null), []);
  const onPhotoCount = useCallback((n: number) => setDrafts(list => {
    if (!list || !selectedId) return list;
    const current = list.find(d => d.id === selectedId);
    return current && current.photo_count !== n ? list.map(d => (d.id === selectedId ? { ...d, photo_count: n } : d)) : list;
  }), [selectedId]);
  const onDeleted = useCallback((id: string) => { setDrafts(list => list?.filter(d => d.id !== id) ?? null); setSelectedId(null); setView('mine'); }, []); // 지우면 '내 글'로

  // '내 글' 화면에 넘기는 조각: 여러 개 지우기 막대, 이전 원고 더 보기
  const pickBar = drafts && drafts.length > 0 ? (
          <div className="pick-bar">
            {!picking ? <button type="button" className="link-btn pick-open" onClick={() => { setPicking(true); setPicked(new Set()); }}>여러 개 지우기</button> : (
              <>
                <button type="button" className="btn ghost small" onClick={() => setPicked(p => (p.size === drafts.length ? new Set() : new Set(drafts.map(d => d.id))))}>{picked.size === drafts.length ? '모두 풀기' : '모두 고르기'}</button>
                <button type="button" className="btn small danger" disabled={!picked.size || removing} onClick={() => { void removePicked(); }}>{removing ? '지우는 중…' : `${picked.size}개 지우기`}</button>
                <button type="button" className="btn ghost small" onClick={() => { setPicking(false); setPicked(new Set()); }}>취소</button>
              </>
            )}
          </div>
  ) : null;
  const olderButton = olderCursor ? (
          <button className="btn ghost small" disabled={loadingOlder} onClick={async () => {
            setLoadingOlder(true);
            try {
              const data = await api<{ drafts: Draft[]; more?: boolean; next_before?: string | null }>(`/api/drafts?before=${encodeURIComponent(olderCursor)}`);
              setDrafts(list => { const seen = new Set((list ?? []).map(d => d.id)); return [...(list ?? []), ...data.drafts.filter(d => !seen.has(d.id))]; });
              setOlderCursor(data.more ? data.next_before ?? null : null);
            } catch (error) { setListError(error instanceof Error ? error.message : '이전 원고를 불러오지 못했어요.'); }
            finally { setLoadingOlder(false); }
          }}>{loadingOlder ? '불러오는 중…' : '이전 원고 더 보기'}</button>
  ) : null;
  return (
    <div className={`shell${selected || view !== 'drafts' ? ' editing' : ''}${side.mini ? ' side-mini' : ''}`} style={{ ['--side-w' as string]: `${side.mini ? 68 : side.w}px` }}>
      <UndoToast />
      <NextToast />
      <StuckHelp onSettings={() => go('settings')} />
      <ConfirmHost />
      <CommandPalette commands={commands} />
      <aside className="side" aria-label="원고 목록">
        <div className="brand"><a className="brand-home" href="/" aria-label="미니로그 첫 화면으로(새로고침)"><Signature kind="minilog" word="log" size={17} tomong={32} /></a>
          <button type="button" className="side-collapse" onClick={() => saveSide({ ...side, mini: !side.mini })} aria-label={side.mini ? '메뉴 펼치기' : '메뉴 접기'} title={side.mini ? '메뉴 펼치기' : '메뉴 접기'} aria-expanded={!side.mini}>{side.mini ? '»' : '«'}</button>
        </div>
        {/* 옆 메뉴 폭: 오른쪽 끝을 끌어서 바꾼다(좁히면 접힘). 화살표 키로도 */}
        <div className="side-resize" role="separator" aria-orientation="vertical" aria-label="메뉴 폭 조절" aria-valuemin={200} aria-valuemax={400} aria-valuenow={side.mini ? 68 : side.w} tabIndex={0}
          onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); sideDrag.current = e.currentTarget.parentElement!.getBoundingClientRect().left; }}
          onPointerMove={e => { if (sideDrag.current === null) return; const w = e.clientX - sideDrag.current; setSide(w < 140 ? { ...side, mini: true } : { mini: false, w: Math.min(400, Math.max(200, Math.round(w))) }); }}
          onPointerUp={() => { sideDrag.current = null; saveSide(sideRef.current); }} onPointerCancel={() => { sideDrag.current = null; }}
          onDoubleClick={() => saveSide({ mini: false, w: 260 })}
          onKeyDown={e => { const d = e.key === 'ArrowLeft' ? -16 : e.key === 'ArrowRight' ? 16 : 0; if (d) { e.preventDefault(); saveSide(side.mini ? { mini: false, w: 200 } : { mini: false, w: Math.min(400, Math.max(200, side.w + d)) }); } }} />
        <button className="btn primary new-draft" onClick={() => { void create(); }} disabled={creating} aria-busy={creating}><NavIcon name="plus" size={16} />{creating ? '만드는 중…' : '새 원고'}</button>
        {/* R8: 찾기는 위 막대 하나로(옆 메뉴 '빠른 찾기'는 숨김, Ctrl K 그대로) */}
        {SHOW_SIDE_SEARCH && <button type="button" className="side-search" onClick={openPalette}><span>빠른 찾기</span><kbd aria-hidden="true">Ctrl K</kbd></button>}
        <nav className="views" aria-label="미니로그 메뉴">
          {/* 하는 일 순서: 오늘(첫 화면) → 만들기 → 일정·협찬 → 분석. 처리할 것이 있으면 빨간 숫자 */}
          <button type="button" className="nav-today" title={side.mini ? '오늘' : undefined} aria-current={view === 'drafts' && !selected} onClick={() => { setSelectedId(null); go('drafts'); }}>
            <NavIcon name="today" />오늘{todo.all > 0 && <span className="nav-badge" aria-label={`오늘 할 일 ${todo.all}개`}>{todo.all}</span>}
          </button>
          {SHOW_TOOLBOX && (<>
            {(['mine', 'calendar', 'campaigns'] as MenuView[]).map(key => sideSub(key, 'top'))}
            {pins.map(key => sideSub(key, 'top'))}
            {(() => {
              const here = group?.id === 'tools' && !pins.includes(menuKeyOf(view) as MenuView);
              const open = 'tools' in folds ? folds.tools : here;
              const loose = TOOL_KEYS.filter(k => !pins.includes(k));
              return (
                <div className={`view-group tool-group${open ? ' open' : ''}${here && !open ? ' has-current' : ''}`} role="group" aria-label="도구함">
                  <button type="button" className="group-head" aria-label="도구함 묶음" title={side.mini ? '도구함' : undefined} aria-expanded={open}
                    onClick={() => { if (side.mini) go(loose[0] ?? 'ideas'); else toggleFold('tools', open); }}>
                    <NavIcon name="tools" size={19} />도구함
                    <span className="group-chev" aria-hidden="true"><NavIcon name="chevron" size={16} /></span>
                  </button>
                  {(side.mini ? here : open) && loose.map(key => (
                    <div key={key} className="tool-row">
                      {sideSub(key)}
                      {!side.mini && <button type="button" className="pin-btn" aria-label={`메뉴에 고정: ${VIEW_LABEL[key]}`} title="메뉴에 고정" onClick={() => togglePin(key)}><NavIcon name="pin" size={15} /></button>}
                    </div>
                  ))}
                  {open && !side.mini && pins.length > 0 && (
                    <p className="pin-note small muted">메뉴에 고정함: {pins.map(key => <button key={key} type="button" className="link-btn small" aria-label={`고정 풀기: ${VIEW_LABEL[key]}`} onClick={() => togglePin(key)}>{VIEW_LABEL[key]} ✕</button>)}</p>
                  )}
                </div>
              );
            })()}
          </>)}
          {!SHOW_TOOLBOX && SIDE_SECTIONS.map(section => {
            // L5(2026-12-04 소유자 A+B): 지금 묶음만 펼치고, 분석(대시보드·월간보고·블로그)은 한 칸으로 합쳐 화면 위 탭으로 고른다
            const here = (selected && view === 'drafts' ? 'make' : group?.id) === section.id;
            const merged = SIDE_MERGED.has(section.id);
            const badge = section.id === 'deal' ? todo.deal + mailWaiting : 0;
            if (!SHOW_SIDE_ACCORDION) return (
              <div key={section.label} className="view-group" role="group" aria-label={section.label}>
                <span className="view-group-label big" aria-hidden="true"><NavIcon name={section.icon} size={19} />{section.label}</span>
                {section.keys.map(key => sideSub(key))}
              </div>
            );
            // 고른 적 있으면 그대로, 없으면 지금 묶음만 펼침. 접힌 아이콘 메뉴(mini)에서는 누르면 그 묶음으로 간다
            const open = !merged && (section.id in folds ? folds[section.id] : here);
            return (
              <div key={section.label} className={`view-group${open ? ' open' : ''}${here && !open ? ' has-current' : ''}`} role="group" aria-label={section.label}>
                <button type="button" className="group-head" aria-label={`${section.label} 묶음`} title={side.mini ? section.label : undefined}
                  aria-current={merged ? here : undefined} aria-expanded={merged ? undefined : open}
                  onClick={() => { if (merged || side.mini) go(section.keys[0]); else toggleFold(section.id, open); }}>
                  <NavIcon name={section.icon} size={19} />{section.label}
                  {!open && badge > 0 && <span className="nav-badge" aria-hidden="true">{badge}</span>}
                  {!merged && <span className="group-chev" aria-hidden="true"><NavIcon name="chevron" size={16} /></span>}
                </button>
                {(side.mini ? here : open) && !merged && section.keys.map(key => sideSub(key))}
              </div>
            );
          })}
        </nav>
        {phone && view === 'drafts' && !selected && <TodayBoard user={me.user} name={me.name} drafts={drafts ?? []} onOpenDraft={id => { setSelectedId(id); setView('drafts'); }} onCreate={() => { void create(); }} onGo={t => go(t)} />}
        {listError && <p className="error" role="alert">{listError}</p>}
        {drafts === null && !listError && <Skeleton rows={4} compact label="원고 목록을 불러오는 중…" />}
        {/* 원고 목록·빈 원고 안내·여러 개 지우기는 '내 글' 화면으로 옮김(원고가 많아도 옆 메뉴가 길어지지 않게). 예전 옆 목록은 코드만 남김(SHOW_SIDE_LIST) */}
        {SHOW_SIDE_LIST && (<>
        {drafts?.length === 0 && (
          <div className="list-empty">
            <Tomong kind="minilog" size={44} />
            <p className="muted small" style={{ margin: 0 }}>아직 원고가 없어요. <b>새 원고</b>로 시작하세요.</p>
          </div>
        )}
        {drafts && drafts.length > 0 && <WeekRhythm drafts={drafts} />}
        {drafts && drafts.length > 0 && (
          <div className="pick-bar">
            {!picking ? <button type="button" className="link-btn pick-open" onClick={() => { setPicking(true); setPicked(new Set()); }}>여러 개 지우기</button> : (
              <>
                <button type="button" className="btn ghost small" onClick={() => setPicked(p => (p.size === drafts.length ? new Set() : new Set(drafts.map(d => d.id))))}>{picked.size === drafts.length ? '모두 풀기' : '모두 고르기'}</button>
                <button type="button" className="btn small danger" disabled={!picked.size || removing} onClick={() => { void removePicked(); }}>{removing ? '지우는 중…' : `${picked.size}개 지우기`}</button>
                <button type="button" className="btn ghost small" onClick={() => { setPicking(false); setPicked(new Set()); }}>취소</button>
              </>
            )}
          </div>
        )}
        {drafts && drafts.length > 0 && (
          <nav className="list" aria-label="원고">
            {drafts.map(d => picking ? (
              <label key={d.id} className={`pick-row${picked.has(d.id) ? ' on' : ''}`}>
                <input type="checkbox" checked={picked.has(d.id)} onChange={() => setPicked(p => { const n = new Set(p); if (n.has(d.id)) n.delete(d.id); else n.add(d.id); return n; })} />
                <span><span className="t">{d.title.trim() || '제목 없는 원고'}</span><span className="m">{STATUS_LABEL[d.status]} · {dateLabel(d.updated_at)}</span></span>
              </label>
            ) : (
              <button key={d.id} aria-current={d.id === selectedId} onClick={() => { setSelectedId(d.id); setView('drafts'); }}>
                <span className="t">{d.title.trim() || '제목 없는 원고'}</span>
                <span className="m">{STATUS_LABEL[d.status]}{d.photo_count ? ` · 사진 ${d.photo_count}` : ''} · {dateLabel(d.updated_at)}</span>
              </button>
            ))}
          </nav>
        )}
        {olderCursor && (
          <button className="btn ghost small" disabled={loadingOlder} onClick={async () => {
            setLoadingOlder(true);
            try {
              const data = await api<{ drafts: Draft[]; more?: boolean; next_before?: string | null }>(`/api/drafts?before=${encodeURIComponent(olderCursor)}`);
              setDrafts(list => { const seen = new Set((list ?? []).map(d => d.id)); return [...(list ?? []), ...data.drafts.filter(d => !seen.has(d.id))]; });
              setOlderCursor(data.more ? data.next_before ?? null : null);
            } catch (error) { setListError(error instanceof Error ? error.message : '이전 원고를 불러오지 못했어요.'); }
            finally { setLoadingOlder(false); }
          }}>{loadingOlder ? '불러오는 중…' : '이전 원고 더 보기'}</button>
        )}
        </>)}
        <button type="button" className="side-settings" title={side.mini ? '설정' : undefined} aria-current={view === 'settings'} onClick={() => go('settings')}><NavIcon name="settings" />설정</button>
        <div className="side-foot">
          <a className="btn ghost small" href={APP_LINKS.hub}>hub</a>
          <span className="small muted side-name">{me.name}</span>
          <button className="btn ghost small" onClick={logout}>로그아웃</button>
        </div>
      </aside>
      <main className="main" key={`${view}-${selected ? selected.id : ''}`} data-motion={selected ? undefined : 'enter'}>
        {/* 위 막대(넓은 화면): 찾기·화면 이동과 빠른 추가 */}
        {!phone && !selected && (
          <div className="top-bar">
            <button type="button" className="top-search" onClick={openPalette}><NavIcon name="search" size={16} /><span>원고·화면 찾기, 바로 이동</span><kbd aria-hidden="true">Ctrl K</kbd></button>
            {/* R1: 새 원고는 옆 메뉴 버튼 하나로(위 막대 '+ 원고'는 숨김) */}
            {SHOW_DUP_NEW && <button type="button" className="btn small" onClick={() => { void create(); }} disabled={creating}>+ 원고</button>}
            <button type="button" className="btn small soft" onClick={() => go('campaigns')}>+ 협찬</button>
            <button type="button" className="btn small soft" onClick={() => go('calendar')}>+ 일정</button>
          </div>
        )}
        {/* L5: 넓은 화면에서 합친 묶음(분석)은 화면 위 탭으로 고른다(휴대폰은 위 칩이 같은 일) */}
        {!phone && !selected && SHOW_TOOLBOX && (STATS_KEYS as string[]).includes(menuKeyOf(view)) && (
          <nav className="group-tabs" aria-label="분석 메뉴">
            {STATS_KEYS.map(key => <button key={key} type="button" aria-current={menuKeyNow(view, false) === key} onClick={() => go(key)}>{VIEW_LABEL[key]}</button>)}
          </nav>
        )}
        {!phone && !selected && SHOW_TOOLBOX && (DEAL_KEYS as string[]).includes(view) && (
          <nav className="group-tabs" aria-label="협찬 메뉴">
            {DEAL_KEYS.map(key => <button key={key} type="button" aria-current={view === key} onClick={() => go(key)}>{VIEW_LABEL[key]}{key === 'mail' && mailWaiting > 0 && <span className="nav-badge" aria-label={`답장 기다리는 메일 ${mailWaiting}통`}>{mailWaiting}</span>}</button>)}
          </nav>
        )}
        {!phone && !selected && !SHOW_TOOLBOX && SHOW_SIDE_ACCORDION && group && SIDE_MERGED.has(group.id) && (
          <nav className="group-tabs" aria-label={`${group.label} 메뉴`}>
            {group.keys.map(key => <button key={key} type="button" aria-current={menuKeyNow(view, false) === key} onClick={() => go(key)}>{VIEW_LABEL[key]}</button>)}
          </nav>
        )}
        {sharePhotos && drafts && <SharedPhotos drafts={drafts} onClose={() => setSharePhotos(false)} onUpload={async (draftId, files, progress) => {
          let id = draftId;
          if (!id) { const { draft } = await api<{ draft: Draft }>('/api/drafts', { method: 'POST', body: {} }); setDrafts(list => [draft, ...(list ?? [])]); id = draft.id; }
          setSelectedId(null); // 연 원고에 넣을 때도 사진 목록을 새로 읽게 닫았다 연다
          for (let i = 0; i < files.length; i++) { await uploadPhoto(id, files[i]); progress(i + 1); }
          await refresh(); setSelectedId(id); setView('drafts');
        }} />}
        {/* L4: 한 화면에서 오류가 나도 흰 화면이 되지 않게(오류는 기록 O1) */}
        <ErrorBoundary where={`#${view}${selected ? '/draft' : ''}`} version={`${__APP_COMMIT__} ${__APP_BUILT__}`} note={selected ? '쓰던 원고는 마지막 저장까지 남아 있어요.' : undefined}>
        <Suspense fallback={<Skeleton rows={4} label="화면을 불러오는 중…" />}>
        {view === 'proposal' ? <ProposalView name={me.name} onBack={() => setView('campaigns')} />
        : view === 'report' ? <ReportView user={me.name} onBack={() => setView('drafts')} onProposal={() => setView('proposal')} />
        : view === 'mail' ? <MailView onBack={() => setView('drafts')} onCampaigns={() => setView('campaigns')} onWaiting={setMailWaiting} seed={mailSeed} onSeedUsed={() => setMailSeed(null)} />
        : view === 'ideas' ? <IdeasView onBack={() => setView('drafts')} onUse={draftFromIdea} onPlanned={made => setDrafts(list => [...made, ...(list ?? [])])} />
        : view === 'style' ? <StylesView onBack={() => setView('drafts')} />
        : null}
        {(view === 'blog' || view === 'structure') && (
          <div className="seg blog-switch" role="group" aria-label="블로그 화면 고르기">
            <button type="button" className="btn small" aria-pressed={view === 'blog'} onClick={() => go('blog')}>내 블로그 글</button>
            <button type="button" className="btn small" aria-pressed={view === 'structure'} onClick={() => go('structure')}>블로그 구조</button>
          </div>
        )}
        {view === 'proposal' || view === 'report' || view === 'mail' || view === 'ideas' || view === 'style' ? null
        : view === 'structure' ? <StructureView onBack={() => setView('drafts')} onOpenDraft={id => { setSelectedId(id); setView('drafts'); }} />
        : view === 'blog' ? <BlogView onBack={() => setView('drafts')} onOpenDraft={id => { setSelectedId(id); setView('drafts'); }} canAi={me.gemini.connected} />
        : view === 'calendar' ? <CalendarView drafts={drafts ?? []} onBack={() => setView('drafts')} onOpenDraft={id => { setSelectedId(id); setView('drafts'); }} onCreate={date => { void create(date); }} onSaved={list => list.forEach(onSaved)} onQuickAdd={async (date, title) => { const { draft } = await api<{ draft: Draft }>('/api/drafts', { body: { planned_on: date, title } }); setDrafts(list => [draft, ...(list ?? [])]); }} />
        : view === 'mine' ? <MineView drafts={drafts} onRefresh={() => { if (Date.now() - lastRefresh.current > 30000) void refresh(); }} creating={creating} onCreate={() => { void create(); }} onOpenDraft={id => { setSelectedId(id); setView('drafts'); }} onMail={() => setView('mail')}
            pickBar={pickBar} picking={picking} picked={picked} onPick={id => setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; })} olderButton={olderButton}
            rhythm={drafts && drafts.length > 0 ? <WeekRhythm drafts={drafts} /> : null} />
        : view === 'settings' ? <SettingsView name={me.name} onRenamed={onRenamed} onBack={() => setView('drafts')} onGo={go} />
        : view === 'dashboard' ? <DashboardView onBack={() => setView('drafts')} onOpen={id => { setSelectedId(id); setView('drafts'); }} onCampaigns={() => setView('campaigns')} />
        : view === 'campaigns' ? <CampaignsView drafts={drafts ?? []} onCompose={seed => { setMailSeed(seed); setView('mail'); }} onDraftsChanged={() => { void refresh(); }} onProposal={() => setView('proposal')} onBack={() => setView('drafts')} onOpenDraft={id => { setSelectedId(id); setView('drafts'); }} shared={shared} />
        : selected
          ? <Editor key={selected.id} draft={selected} gemini={me.gemini.connected} myName={me.name} otherTitles={(drafts ?? []).filter(d => d.id !== selected.id && d.title.trim()).map(d => d.title)} recentPublished={(drafts ?? []).filter(d => d.id !== selected.id && d.status === 'published').sort((a, b) => (b.published_at ?? 0) - (a.published_at ?? 0)).slice(0, 5).map(d => d.id)} myPosts={(drafts ?? []).filter(d => d.id !== selected.id && d.status === 'published' && d.published_url).map(d => ({ id: d.id, title: d.title, url: d.published_url, hashtags: d.hashtags }))} onSaved={onSaved} onCopied={copy => setDrafts(list => [copy, ...(list ?? [])])} onPhotoCount={onPhotoCount} onDeleted={onDeleted} onRestored={d => { setDrafts(list => [d, ...(list ?? []).filter(x => x.id !== d.id)]); setSelectedId(d.id); setView('drafts'); }} onBack={() => { setSelectedId(null); setView('mine'); }} />
          : (
            <div className="stack">
            {!phone && <TodayBoard user={me.user} name={me.name} drafts={drafts ?? []} onOpenDraft={id => { setSelectedId(id); setView('drafts'); }} onCreate={() => { void create(); }} onGo={t => go(t)} />}
            {/* R9: 위 '새 글 시작하기'와 같은 말을 하는 큰 카드는 빼고, 원고가 0개일 때만 '처음 3단계'를 작게(키 안내는 그대로) */}
            {SHOW_BIG_EMPTY && (drafts?.length === 0 || !me.gemini.connected) && <div className="card empty">
              <Tomong kind="minilog" size={104} pose="wave" />
              <h1 style={{ margin: 0, fontSize: '1.35rem', letterSpacing: '-0.02em' }}>사진과 경험으로 블로그 원고 만들기</h1>
              <p className="hand empty-line">오늘은 어떤 이야기를 써 볼까요?</p>
              <p className="muted small" style={{ margin: 0 }}>왼쪽에서 원고를 고르거나 새 원고를 만드세요.</p>
              {!me.gemini.connected && <p className="error">Gemini 키가 아직 연결되지 않아 AI 초안은 만들 수 없어요. 원고 저장은 할 수 있어요.</p>}
              {drafts?.length === 0 && <FirstSteps onNew={() => { void create(); }} />}
            </div>}
            {!SHOW_BIG_EMPTY && drafts?.length === 0 && <FirstSteps onNew={() => { void create(); }} />}
            {/* 11개 고치기 ⑨(2026-12-06): 키는 관리자가 넣으니 오늘 화면에선 처음부터 한 줄 안내로 */}
            {/* ④(2026-12-05): 빨간 오류 줄 대신 '연결 먼저' 카드(나중에 → 한 줄 안내). 원고 저장은 키 없이도 된다 */}
            {!SHOW_BIG_EMPTY && <ConnectGate compact id="gemini" title="Gemini(AI 초안)" what="사진·경험으로 AI 초안·점검·제목을 만들어요. 키가 없어도 원고 저장과 직접 쓰기는 돼요." connected={me.gemini.connected}
              steps={['Google AI Studio에서 무료 API 키를 만들어요', '관리자에게 AI 연결을 부탁해요(키는 화면·채팅에 붙이지 않아요)', '새로고침한 뒤 원고에서 AI 초안을 눌러 확인해요']} goLabel="연결 상태 보기" onGo={() => { focusSettings('connect'); go('settings'); }} />}
            </div>
          )}
        </Suspense>
        </ErrorBoundary>
      </main>
      {/* 휴대폰(839px 이하): 아래 탭 4개 + 묶음 안 메뉴는 위 칩 + '새 원고' 둥근 버튼. 원고를 쓰는 동안은 쓰기 막대에 자리를 내준다 */}
      {!(view === 'drafts' && selected) && (
        <>
          {group && group.keys.length > 1 && (
            <nav className="m-chips" aria-label={`${group.label} 메뉴`}>
              {group.keys.map(key => <button key={key} type="button" aria-current={menuKeyNow(view, !!selected) === key} onClick={() => go(key)}>{VIEW_LABEL[key]}</button>)}
              <button type="button" className="m-gear" aria-label="설정" onClick={() => go('settings')}><NavIcon name="settings" size={20} /></button>
            </nav>
          )}
          {(!group || group.keys.length === 1) && <button type="button" className="m-gear m-gear-alone" aria-label="설정" onClick={() => go('settings')}><NavIcon name="settings" size={20} /></button>}
          {(view === 'drafts' || view === 'mine') && <button type="button" className={`m-fab${fabAway ? ' away' : ''}`} aria-label="새 원고" disabled={creating} onClick={() => { void create(); }}><NavIcon name="plus" size={24} /></button>}
          <nav className="m-tabs" aria-label="미니로그 묶음">
            {GROUPS.map(g => (
              <button key={g.id} type="button" aria-label={`${g.label} 묶음`} aria-current={(selected && view === 'drafts' ? (SHOW_TOOLBOX ? 'mine' : 'make') : group?.id) === g.id} onClick={() => { if (g.id === 'today') setSelectedId(null); go(g.keys[0]); }}>
                <span className="m-tab-icon"><NavIcon name={g.icon} size={20} />{(() => { const n = g.id === 'today' ? todo.all : g.id === 'deal' ? todo.deal + mailWaiting : 0; return n > 0 && <span className="m-tab-badge" aria-hidden="true" data-n={n} />; })()}</span>{g.label}
              </button>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}

/** 주소 ↔ 화면: '' 또는 #drafts = 원고 목록, #draft/아이디 = 원고 편집, #ideas 등 = 그 탭 */
function readRoute(): { view: View; draftId: string | null } {
  const hash = window.location.hash.slice(1);
  const draft = hash.match(/^draft\/([0-9a-f-]{36})$/);
  if (draft) return { view: 'drafts', draftId: draft[1] };
  return { view: (VIEWS as string[]).includes(hash) || hash === 'proposal' ? (hash as View) : 'drafts', draftId: null }; // 제안서는 메뉴 대신 협찬 화면에서 연다
}
const routeHash = (view: View, draftId: string | null) => (view === 'drafts' ? (draftId ? `#draft/${draftId}` : '#drafts') : `#${view}`);

type View = 'drafts' | 'mine' | 'proposal' | 'report' | 'ideas' | 'calendar' | 'dashboard' | 'campaigns' | 'blog' | 'structure' | 'style' | 'mail' | 'settings';
const SIDE_W = { min: 300, max: 680, def: 400, key: 'minilog.editor.sideWidth' };
const clampSide = (n: number) => Math.min(SIDE_W.max, Math.max(SIDE_W.min, Math.round(n)));
const SHOW_SIDE_LIST = false;
/** R1·R8(2026-12-01): 같은 일을 하는 두 번째 버튼은 화면에서만 숨긴다(코드는 남김) */
const SHOW_DUP_NEW = false;
const SHOW_SIDE_SEARCH = false;
/** R4: 원고 보기 전환은 ⋯ 메뉴 안으로(위쪽 줄에서는 숨김) */
/** 1B(2026-12-06): 한 단계씩의 '앞 단계 요약·열기' 줄(숨김, 다시 켤 때 true) */
const SHOW_DONE_ROWS = false;
const SHOW_MODE_SEG = false;
/** L1A(2026-12-04): 원고 옆 칸 위 바로가기 탭 4개는 숨기고 '지금 할 일' 한 칸으로(코드는 남김) */
const SHOW_SIDE_JUMP = false;
/** R9: 오늘 화면 아래 큰 빈 상태 카드(위 카드와 같은 말)는 숨김 */
const SHOW_BIG_EMPTY = false;
const VIEW_LABEL: Record<Exclude<View, 'proposal'>, string> = { drafts: '오늘', mine: '내 글', ideas: '글감', style: '문체', calendar: '캘린더', campaigns: '협찬', mail: '메일', dashboard: '대시보드', report: '월간보고', blog: '블로그', structure: '구조', settings: '설정' };
type MenuView = Exclude<View, 'proposal' | 'structure' | 'settings'>;
// 메뉴 묶음 4개(휴대폰 아래 탭과 같음). 구조는 '블로그' 안에서 바꿔 보고, 설정은 맨 아래 따로
// 큰 묶음 4개(4-1) 아래 하는 일 순서의 하위 메뉴(4-2). 휴대폰은 큰 묶음이 아래 탭, 하위 메뉴는 위 칩
const OLD_GROUPS: { id: string; label: string; icon: string; keys: MenuView[] }[] = [
  { id: 'today', label: '오늘', icon: 'today', keys: ['drafts'] },
  { id: 'make', label: '쓰기', icon: 'style', keys: ['mine', 'ideas', 'style', 'calendar'] },
  { id: 'deal', label: '협찬', icon: 'campaigns', keys: ['campaigns', 'mail'] },
  { id: 'stats', label: '분석', icon: 'dashboard', keys: ['dashboard', 'report', 'blog'] },
];
/** ③(2026-12-05 소유자 '12345 ㄱ'): 메뉴는 오늘·내 글·캘린더·협찬 4개, 나머지는 도구함(메뉴에 고정 가능). 끄면 예전 묶음 4개(OLD_GROUPS) */
const SHOW_TOOLBOX = true;
/** K(2026-12-06 소유자 B): 메일은 도구함에서 빼고 협찬 안 탭으로(메일 화면 코드는 그대로) */
const TOOL_KEYS: MenuView[] = ['ideas', 'style', 'dashboard', 'report', 'blog'];
const DEAL_KEYS: MenuView[] = ['campaigns', 'mail'];
const GROUPS: { id: string; label: string; icon: string; keys: MenuView[] }[] = SHOW_TOOLBOX ? [
  { id: 'today', label: '오늘', icon: 'today', keys: ['drafts'] },
  { id: 'mine', label: '내 글', icon: 'mine', keys: ['mine'] },
  { id: 'calendar', label: '캘린더', icon: 'calendar', keys: ['calendar'] },
  { id: 'deal', label: '협찬', icon: 'campaigns', keys: DEAL_KEYS },
  { id: 'tools', label: '도구함', icon: 'tools', keys: TOOL_KEYS },
] : OLD_GROUPS;
/** 넓은 화면에서 화면 위 탭으로 서로 오가는 분석 화면 */
const STATS_KEYS: MenuView[] = ['dashboard', 'report', 'blog'];
const PIN_KEY = 'minilog.menu.pins';
const loadPins = (): MenuView[] => { try { const v = JSON.parse(localStorage.getItem(PIN_KEY) ?? '[]'); return Array.isArray(v) ? TOOL_KEYS.filter(k => v.includes(k)) : []; } catch { return []; } };
// 넓은 화면 옆 메뉴는 묶음 이름 3개(일정·협찬은 메뉴가 적어 한 묶음으로 보임)
const SIDE_SECTIONS = GROUPS.slice(1);
/** L5: 옆 메뉴는 지금 묶음만 펼침(끄면 예전처럼 모두 펼침). 분석은 한 칸으로 합침 */
const SHOW_SIDE_ACCORDION = true;
const SIDE_MERGED = new Set(['stats']);
const FOLD_KEY = 'minilog-side-folds';
/** 지금 화면이 어느 메뉴 칸에 불이 들어오는지(구조→블로그, 제안서→협찬) */
const menuKeyOf = (v: View): MenuView | 'settings' => (v === 'structure' ? 'blog' : v === 'proposal' ? 'campaigns' : v);
/** 원고를 연 동안은 '내 글'에 불이 들어온다 */
const menuKeyNow = (v: View, editing: boolean) => (v === 'drafts' && editing ? 'mine' : menuKeyOf(v));
const groupOf = (v: View) => GROUPS.find(g => (g.keys as string[]).includes(menuKeyOf(v))) ?? null;
const VIEWS: Exclude<View, 'proposal'>[] = [...GROUPS.flatMap(g => g.keys), 'structure', 'settings'];

interface Dashboard {
  since: string; gemini: { connected: boolean };
  ai: { calls: number; errors: number; input_tokens: number; output_tokens: number; tasks: { task: string; calls: number; tokens: number }[]; error_codes: { error_code: string; count: number }[] };
  drafts: { draft: number; approved: number; published: number; published_this_month: number; months: { month: string; count: number }[] };
  photos: { count: number; bytes: number; expiring: { id: string; title: string; count: number; expires_at: number }[] };
  top_posts: { title: string; url: string; views: number; likes: number | null }[];
  goal: number | null;
  revenue: { this_month: number; months: { month: string; total: number; count: number }[]; pending: { total: number; count: number }; upcoming: { id: string; brand: string; title: string; deadline: string; status: CampaignStatus }[] };
}
/** 그래프 위 짧은 금액: 12,000 → 1.2만 */
const shortWon = (n: number) => (n >= 10000 ? `${Math.round(n / 1000) / 10}만` : formatNumber(n));
const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}MB`;

function DashboardView({ onBack, onOpen, onCampaigns }: { onBack: () => void; onOpen: (id: string) => void; onCampaigns: () => void }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api<Dashboard>('/api/dashboard').then(setData).catch(e => setError(e instanceof Error ? e.message : '불러오지 못했어요.'));
  }, []);
  const month = data ? new Date(data.since).getUTCMonth() + 1 : 0;
  const totalDrafts = data ? data.drafts.draft + data.drafts.approved + data.drafts.published : 0;
  const hasMonths = !!data && (data.drafts.months ?? []).some(m => m.count > 0);
  const emptyCards = data ? [totalDrafts === 0 && '원고 현황', !hasMonths && '월별 게시', data.ai.tasks.length === 0 && 'AI 작업', data.top_posts.length === 0 && '조회수 TOP3(블로그 탭에서 통계 캡처를 올리면 보여요)'].filter((x): x is string => !!x) : [];
  return (
    <article className="stack" aria-labelledby="dash-title">
      <div className="editor-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="btn ghost back" onClick={onBack}>← 목록</button>
          <h1 id="dash-title" style={{ margin: 0, fontSize: '1.375rem', letterSpacing: '-0.02em' }}>내 대시보드</h1>
        </div>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <Skeleton rows={3} />}
      {data && (
        <>
          {/* R7: 이번 달 숫자가 모두 0이면 카드 4개 대신 한 줄 */}
          {(data.drafts.published_this_month || data.drafts.published || data.ai.calls || data.ai.errors) ? (
          <div className="kpis">
            <div className="card kpi"><span className="label">{month}월 게시한 글</span><span className="value">{formatNumber(data.drafts.published_this_month)}</span><span className="hint">전체 게시 {formatNumber(data.drafts.published)}</span></div>
            <div className="card kpi"><span className="label">{month}월 AI 호출</span><span className="value">{formatNumber(data.ai.calls)}</span><span className="hint">미니로그에서만</span></div>
            <div className="card kpi"><span className="label">{month}월 토큰</span><span className="value">{formatNumber(data.ai.input_tokens + data.ai.output_tokens)}</span><span className="hint">입력 {formatNumber(data.ai.input_tokens)} · 출력 {formatNumber(data.ai.output_tokens)}</span></div>
            <div className="card kpi"><span className="label">{month}월 오류</span><span className={`value${data.ai.errors ? ' off' : ''}`}>{formatNumber(data.ai.errors)}</span><span className="hint">{data.gemini.connected ? 'Gemini 연결됨' : 'Gemini 연결 안 됨'}</span></div>
          </div>
          ) : <p className="card muted small dash-zero" style={{ margin: 0 }}>{month}월 기록이 아직 없어요. 글을 게시하거나 AI를 쓰면 여기에 숫자가 모여요.{data.gemini.connected ? '' : ' (Gemini 연결 안 됨)'}</p>}

          <div className="dash-grid">
            <ReviewCard />
            {totalDrafts > 0 && <section className="card step" aria-labelledby="d-drafts">
              <h2 id="d-drafts" className="step-title">원고 현황<span className="step-sub">전체 {formatNumber(totalDrafts)}개</span></h2>
              {totalDrafts === 0 ? <p className="muted small" style={{ margin: 0 }}>아직 원고가 없어요.</p> : (
                <Donut label="원고 현황" sub="개" slices={[
                  { label: '쓰는 중', value: data.drafts.draft, color: '#C9B8AE' },
                  { label: '올릴 준비', value: data.drafts.approved, color: '#F2B66D' },
                  { label: '게시됨', value: data.drafts.published, color: 'var(--app)' },
                ]} />
              )}
            </section>}

            {hasMonths && <section className="card step" aria-labelledby="d-months">
              <h2 id="d-months" className="step-title">월별 게시 글<span className="step-sub">최근 6개월</span></h2>
              {(data.drafts.months ?? []).some(m => m.count > 0)
                ? <Columns label="월별 게시 글" items={data.drafts.months.map(m => ({ label: `${Number(m.month.slice(5))}월`, value: m.count }))} format={n => `${n}개`} />
                : <p className="muted small" style={{ margin: 0 }}>게시 완료한 글이 생기면 달마다 막대로 보여요.</p>}
            </section>}

            <section className="card step" aria-labelledby="d-photos">
              <h2 id="d-photos" className="step-title">사진 저장<span className="step-sub">{formatNumber(data.photos.count)}장 · {megabytes(data.photos.bytes)}</span></h2>
              {data.photos.expiring.length === 0 ? (
                <p className="muted small" style={{ margin: 0 }}>삭제 예정인 사진이 없어요. 게시 완료한 원고의 사진은 30일 뒤에 지워져요.</p>
              ) : (
                <ul className="expiring">
                  {data.photos.expiring.map(item => (
                    <li key={item.id}>
                      <button className="link-button" onClick={() => onOpen(item.id)}>{item.title.trim() || '제목 없는 원고'}</button>
                      <span className="muted small">사진 {item.count}장 · {dayLabel(item.expires_at)} 삭제</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {data.ai.tasks.length > 0 && <section className="card step" aria-labelledby="d-ai">
              <h2 id="d-ai" className="step-title">AI 작업별</h2>
              {data.ai.tasks.length === 0 ? <p className="muted small" style={{ margin: 0 }}>이번 달에는 아직 AI를 쓰지 않았어요.</p> : (
                <BarList label="AI 작업별 호출" format={n => `${formatNumber(n)}회`} items={data.ai.tasks.slice(0, 5).map(t => ({ label: AI_TASK_LABEL[t.task] ?? t.task, value: t.calls, hint: `${formatNumber(t.tokens)} 토큰` }))} />
              )}
              {data.ai.tasks.length > 5 && (
                <p className="muted small" style={{ margin: 0 }}>그 밖에 {data.ai.tasks.length - 5}가지 작업 {formatNumber(data.ai.tasks.slice(5).reduce((n, t) => n + t.calls, 0))}회</p>
              )}
              {data.ai.error_codes.length > 0 && (
                <p className="chips" aria-label="오류 종류">{data.ai.error_codes.map(e => <span key={e.error_code} className="chip warn">{AI_ERROR_LABEL[e.error_code] ?? e.error_code} {e.count}</span>)}</p>
              )}
            </section>}

            {data.top_posts.length > 0 && <section className="card step" aria-labelledby="d-top">
              <h2 id="d-top" className="step-title">조회수 TOP 3</h2>
              {data.top_posts.length === 0 ? (
                <p className="muted small" style={{ margin: 0 }}>블로그 탭에서 내 글을 가져오고 통계 캡처를 올리면 잘된 글이 여기에 보여요.</p>
              ) : (
                <BarList label="조회수 TOP 3" format={n => `${formatNumber(n)}회`} items={data.top_posts.map((p, i) => ({ label: `${i + 1}. ${p.title}`, value: p.views, href: p.url.startsWith('https://') ? p.url : undefined }))} />
              )}
            </section>}
            {/* U5: 비어 있는 카드는 숨기고 이름만 한 줄로(기록이 생기면 그 카드가 나타난다) */}
            {emptyCards.length > 0 && <p className="card dash-empty muted small" style={{ margin: 0 }}>아직 기록 없음: {emptyCards.join(' · ')}</p>}

            {/* 11개 고치기 ⑪(2026-12-06): 받을 돈·받은 돈·마감이 모두 없으면 0원 숫자·빈 막대 대신 한 줄(목표 정하기는 그대로) */}
            {(() => { const noRev = !data.revenue.pending.total && !data.revenue.this_month && !data.revenue.months.some(m => m.total > 0) && !data.revenue.upcoming.length; return noRev ? (
              <section className="card step" aria-labelledby="d-revenue">
                <h2 id="d-revenue" className="step-title">협찬·광고 수익</h2>
                <p className="muted small" style={{ margin: 0 }}>아직 기록이 없어요. 협찬을 담고 받은 날을 적으면 여기에 모여요.</p>
                <GoalBar goal={data.goal} paid={0} pending={0} month={month} onChange={goal => setData(d => d && { ...d, goal })} />
                <button type="button" className="link-btn small" style={{ justifySelf: 'start' }} onClick={onCampaigns}>협찬·수익 →</button>
              </section>
            ) : <section className="card step" aria-labelledby="d-revenue">
              <h2 id="d-revenue" className="step-title">협찬·광고 수익<span className="step-sub">받을 금액 {won(data.revenue.pending.total)} · {data.revenue.pending.count}건</span></h2>
              <p style={{ margin: 0 }}><span className="muted small">{month}월 받은 금액</span><br /><strong className="revenue-now">{won(data.revenue.this_month)}</strong></p>
              <GoalBar goal={data.goal} paid={data.revenue.this_month} pending={data.revenue.pending.total} month={month} onChange={goal => setData(d => d && { ...d, goal })} />
              {data.revenue.months.some(m => m.total > 0) ? (
              <Columns label="최근 6개월 받은 금액" items={data.revenue.months.map(m => ({ label: `${Number(m.month.slice(5))}월`, value: m.total }))} format={shortWon} />
              ) : <p className="muted small" style={{ margin: 0 }}>최근 6개월 받은 금액이 아직 없어요.</p>}
              {data.revenue.upcoming.length > 0 && (
                <ul className="expiring">
                  {data.revenue.upcoming.map(u => (
                    <li key={u.id}><span><b>{u.brand}</b>{u.title && <span className="muted"> · {u.title}</span>}</span><span className="muted small">{CAMPAIGN_STATUS[u.status]} · 마감 {u.deadline.slice(5).replace('-', '/')} ({dDay(u.deadline)})</span></li>
                  ))}
                </ul>
              )}
              <button className="btn" style={{ justifySelf: 'start' }} onClick={onCampaigns}>협찬·수익 기록 보기</button>
            </section>; })()}
          </div>
          <p className="muted small" style={{ margin: 0 }}>내 계정·데이터 백업은 메뉴의 <b>설정</b>으로 옮겼어요.</p>
        </>
      )}
    </article>
  );
}

// 설정: 내 계정(공개 아이디·바깥 서비스 연결 상태)과 데이터 백업. 대시보드에는 숫자만 둔다.
/** 내 이름: 화면에 보이는 이름(미니허브와 같은 값). 로그인 코드와는 상관없다 */
function NameCard({ name, onRenamed }: { name: string; onRenamed: (name: string) => void }) {
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const { name: saved } = await api<{ name: string }>('/api/me', { method: 'PUT', body: { name: value } });
      onRenamed(saved); setValue(saved);
      setMsg({ kind: 'info', text: '이름을 바꿨어요. 미니허브에도 같은 이름으로 보여요.' });
    } catch (err) { setMsg({ kind: 'error', text: err instanceof Error ? err.message : '바꾸지 못했어요.' }); }
    finally { setBusy(false); }
  }
  return (
    <section className="card step" aria-labelledby="name-title">
      <h2 id="name-title" className="step-title">내 이름</h2>
      <form className="ai-row" onSubmit={e => { void save(e); }}>
        <input id="my-name" className="input" aria-label="화면에 보일 이름" value={value} maxLength={20} autoComplete="nickname" onChange={e => setValue(e.target.value)} style={{ flex: '1 1 200px' }} />
        <button className="btn" type="submit" disabled={busy || !value.trim() || value.trim() === name}>{busy ? '바꾸는 중…' : '이름 바꾸기'}</button>
      </form>
      <p className="muted small" style={{ margin: 0 }}>인사말·메뉴·제안서에 보이는 이름이에요(1~20자). 로그인 코드는 그대로예요.</p>
      {msg && <p className={msg.kind === 'error' ? 'error small' : 'muted small'} role={msg.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{msg.text}</p>}
    </section>
  );
}

function SettingsView({ name, onRenamed, onBack, onGo }: { name: string; onRenamed: (name: string) => void; onBack: () => void; onGo: (v: Exclude<View, 'proposal'>) => void }) {
  // U1 설정 B: 묶음 7개를 접어 두고 제목 줄에 상태 한 줄. 연 묶음은 기억한다
  const { open, toggle } = useSettingsOpen();
  const [ver, setVer] = useState(0);
  const st = useSettingsStatus(ver);
  const bump = () => setVer(v => v + 1);
  const keysOn = (st.naver ? 1 : 0) + (st.coupang ? 1 : 0);
  const connTotal = st.mailTotal === undefined ? null : st.mailTotal + 2;
  const connOn = (st.mail ?? 0) + keysOn;
  const g = (id: GroupKey) => ({ id, open: open.includes(id), onToggle: toggle });
  return (
    <article className="stack" aria-labelledby="settings-title">
      <div className="editor-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="btn ghost back" onClick={onBack}>← 목록</button>
          <h1 id="settings-title" style={{ margin: 0, fontSize: '1.375rem', letterSpacing: '-0.02em' }}>설정</h1>
        </div>
      </div>
      <div className="set-groups">
        <SettingsGroup {...g('me')} title="내 정보·로그인" status={name}>
          <NameCard name={name} onRenamed={onRenamed} />
          <LoginSecurity />
          <AccountsCard />
        </SettingsGroup>
        <SettingsGroup {...g('connect')} title="연결" status={connTotal === null ? '확인하는 중…' : `${connOn}/${connTotal} 연결됨`} warn={connTotal !== null && connOn === 0}>
          <ConnectCard onConnected={bump} />
          <NaverKeyBox onChanged={bump} />
          <CoupangKeyBox onChanged={bump} />
          <p className="muted small" style={{ margin: 0 }}>글감·원고·체험단 화면에서도 그 자리에서 바로 연결할 수 있어요.</p>
        </SettingsGroup>
        <SettingsGroup {...g('direction')} title="내 블로그 방향" status={st.direction ? st.direction : '아직 없음'}>
          <DirectionCard />
        </SettingsGroup>
        <SettingsGroup {...g('writing')} title="글쓰기" status="글 종류 · 문체">
          <PostTypesCard />
          <p className="small" style={{ margin: 0 }}>문체(내 말투·참고 블로그)는 <button type="button" className="link-btn small" onClick={() => onGo('style')}>문체 화면 →</button></p>
        </SettingsGroup>
        <SettingsGroup {...g('campaign')} title="체험단" status={st.excludes ? `제외 품목 ${st.excludes}` : '지역·분야 · 제외 품목'}>
          <CampaignPrefsBox onGoFinder={() => { openFinderNext(); onGo('campaigns'); }} onChanged={bump} />
        </SettingsGroup>
        <SettingsGroup {...g('alerts')} title="알림" status="아침 알림 · 휴대폰 달력">
          <PushCard />
          <CalendarFeed />
        </SettingsGroup>
        <SettingsGroup {...g('backup')} title="백업" status="받기 · 불러오기">
          <BackupCard />
        </SettingsGroup>
        {/* O2: 문의·의견(우리 서버에만 남김) */}
        <SettingsGroup {...g('help')} title="문의·의견" status="불편한 점·바라는 기능 보내기">
          <FeedbackBox />
          <ErrorLogBox />
        </SettingsGroup>
      </div>
      {/* Q6: 어느 판인지(문의할 때 같이 알려 주세요) */}
      <p className="muted small app-version" style={{ margin: 0 }}>미니로그 빌드 {buildLabel()}</p>
    </article>
  );
}

interface StyleProfile { summary: string; tone: string; sentence: string; structure: string; expressions: string[]; emoji: string; hashtags: string; avoid?: string[] }
interface RefineProposal { style_id: string; current: StyleProfile; proposed: StyleProfile; changes: string[]; used: number }
interface Style { id: string; kind: 'mine' | 'reference'; name: string; source: string; samples: string[]; profile: StyleProfile | null; analyzed_at: number | null; updated_at: number }

/** 문체 목록: 내 문체 1개 + 참고 문체 여러 개. 하나를 골라 글을 넣고 분석한다. */
function StylesView({ onBack }: { onBack: () => void }) {
  const [styles, setStyles] = useState<Style[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSource, setNewSource] = useState('');
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [refineReady, setRefineReady] = useState(0);
  const [habits, setHabits] = useState<Habits | null>(null);

  useEffect(() => {
    api<{ styles: Style[]; refine_ready?: number; habits?: Habits }>('/api/styles')
      .then(data => { setStyles(data.styles); setSelectedId(data.styles[0]?.id ?? null); setRefineReady(data.refine_ready ?? 0); setHabits(data.habits ?? null); })
      .catch(error => setMessage({ kind: 'error', text: error instanceof Error ? error.message : '불러오지 못했어요.' }));
  }, []);

  async function addReference(event: FormEvent) {
    event.preventDefault();
    if (!newName.trim()) { setMessage({ kind: 'error', text: '참고할 블로그 이름을 적어 주세요.' }); return; }
    try {
      const { style } = await api<{ style: Style }>('/api/styles', { body: { name: newName, source: newSource } });
      setStyles(list => [...(list ?? []), style]);
      setSelectedId(style.id);
      setAdding(false); setNewName(''); setNewSource(''); setMessage(null);
    } catch (error) { setMessage({ kind: 'error', text: error instanceof Error ? error.message : '추가하지 못했어요.' }); }
  }

  const replace = useCallback((style: Style) => setStyles(list => list?.map(s => (s.id === style.id ? style : s)) ?? null), []);
  const remove = useCallback((id: string) => { setStyles(list => list?.filter(s => s.id !== id) ?? null); setSelectedId(current => (current === id ? null : current)); }, []);
  const selected = styles?.find(s => s.id === selectedId) ?? null;

  return (
    <article className="stack" aria-labelledby="style-title">
      <div className="editor-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="btn ghost back" onClick={onBack}>← 목록</button>
          <h1 id="style-title" style={{ margin: 0, fontSize: '1.375rem', letterSpacing: '-0.02em' }}>문체</h1>
        </div>
      </div>
      {message && <p className={message.kind === 'error' ? 'error' : 'muted small'} role={message.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{message.text}</p>}
      {styles === null && !message && <Skeleton rows={3} />}
      {styles && (
        <div className="style-tabs" role="tablist" aria-label="문체 고르기">
          {styles.map(style => (
            <button key={style.id} role="tab" aria-selected={style.id === selectedId} onClick={() => setSelectedId(style.id)}>
              {style.kind === 'mine' ? '내 문체' : style.name}
              <span className={`dot${style.profile ? ' on' : ''}`} aria-label={style.profile ? '분석됨' : '분석 전'} />
            </button>
          ))}
          {styles.filter(s => s.kind === 'reference').length < 10 && (
            <button className="add" onClick={() => setAdding(v => !v)} aria-expanded={adding}>+ 참고 블로그</button>
          )}
        </div>
      )}
      {adding && (
        <form className="card step" onSubmit={addReference} aria-label="참고 블로그 추가">
          <Help short={'붙여 넣은 글에서 쓰는 방식만 정리해 참고해요.'}>따라 하고 싶은 블로거의 글을 붙여 넣으면 <b>쓰는 방식</b>(말투·문장 리듬·구성)만 정리해 참고해요. 그 사람의 문장이나 고유한 표현은 쓰지 않도록 AI에 안내해요.</Help>
          <div className="field"><label htmlFor="ref-name">이름</label><input id="ref-name" className="input" value={newName} maxLength={40} placeholder="예: 동네맛집 블로거" onChange={e => setNewName(e.target.value)} /></div>
          <div className="field"><label htmlFor="ref-source">출처 메모(선택)</label><input id="ref-source" className="input" value={newSource} maxLength={300} placeholder="올린 글 주소 https://blog.naver.com/… 또는 ○○.tistory.com/…" onChange={e => setNewSource(e.target.value)} /></div>
          <div className="ai-row"><button className="btn primary" type="submit">추가</button><button className="btn ghost" type="button" onClick={() => setAdding(false)}>취소</button></div>
        </form>
      )}
      {selected && <StyleEditor key={selected.id} style={selected} refineReady={refineReady} habits={habits} onChange={replace} onDeleted={remove} />}
    </article>
  );
}

const PROFILE_FIELDS: [keyof StyleProfile, string][] = [['summary', '요약'], ['tone', '말투'], ['sentence', '문장'], ['structure', '구성'], ['emoji', '이모티콘'], ['hashtags', '해시태그'], ['expressions', '자주 쓰는 표현'], ['avoid', '피하는 표현']];
const profileText = (p: StyleProfile, key: keyof StyleProfile) => { const v = p[key]; return Array.isArray(v) ? v.join(', ') : (v ?? ''); };

/** '더 내 스타일로': 승인·게시한 원고에서 AI 초안을 어떻게 고쳤는지 보고 내 문체를 다듬은 안을 받아, 바뀔 내용을 보여 준 뒤 사람이 적용한다. */
function RefineStyle({ ready, onApplied }: { ready: number; onApplied: (s: Style) => void }) {
  const [busy, setBusy] = useState<'propose' | 'apply' | null>(null);
  const [proposal, setProposal] = useState<RefineProposal | null>(null);
  const [error, setError] = useState('');
  // 첫 화면 '문체 다시 맞추기'로 왔으면 바로 다듬은 안을 만든다(적용은 사람이)
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (refineIntent.now && ready) { refineIntent.now = false; box.current?.scrollIntoView({ block: 'center' }); void propose(); } }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  async function propose() {
    setBusy('propose'); setError('');
    try { setProposal(await api<RefineProposal>('/api/styles/refine', { body: {} })); }
    catch (e) { setError(e instanceof Error ? e.message : '다듬지 못했어요.'); }
    finally { setBusy(null); }
  }
  async function apply() {
    if (!proposal) return;
    setBusy('apply'); setError('');
    try { const { style } = await api<{ style: Style }>(`/api/styles/${proposal.style_id}`, { method: 'PUT', body: { profile: proposal.proposed } }); setProposal(null); onApplied(style); }
    catch (e) { setError(e instanceof Error ? e.message : '적용하지 못했어요.'); }
    finally { setBusy(null); }
  }
  const changed = proposal ? PROFILE_FIELDS.filter(([k]) => profileText(proposal.current, k) !== profileText(proposal.proposed, k)) : [];
  return (
    <div className="refine stack" style={{ gap: 8 }} ref={box}>
      <div className="ai-row">
        <button className="btn" onClick={propose} disabled={!ready || busy !== null}>{busy === 'propose' ? '고친 원고를 읽는 중…' : '더 내 스타일로'}</button>
        <span className="muted small">{ready ? `AI 초안을 고쳐 승인·게시한 원고 ${ready}개로 내 문체를 다시 맞춰요.` : 'AI 초안을 고쳐서 승인하거나 게시한 원고가 생기면 쓸 수 있어요.'}</span>
        {busy === 'propose' && <span className="ai-busy" role="status"><Tomong kind="minilog" size={32} bounce /><span className="hand">토몽이가 고친 곳을 보고 있어요</span></span>}
      </div>
      {error && <p className="error" role="alert" style={{ margin: 0 }}>{error}</p>}
      {proposal && (
        <section className="refine-proposal stack" aria-label="바뀔 내 문체" style={{ gap: 8 }}>
          <p className="small" style={{ margin: 0 }}><b>원고 {proposal.used}개</b>를 보고 이렇게 바꾸자고 해요. 적용해야 저장돼요.</p>
          {proposal.changes.length > 0 && <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{proposal.changes.map(c => <li key={c}>{c}</li>)}</ul>}
          {changed.length ? (
            <dl className="kv refine-diff">
              {changed.map(([k, label]) => <Fragment key={k}><dt>{label}</dt><dd><span className="muted refine-old">{profileText(proposal.current, k) || '(없음)'}</span><span aria-hidden="true"> → </span><b>{profileText(proposal.proposed, k) || '(없음)'}</b></dd></Fragment>)}
            </dl>
          ) : <p className="muted small" style={{ margin: 0 }}>지금 문체와 달라진 곳이 없어요.</p>}
          <div className="ai-row">
            <button className="btn primary" onClick={apply} disabled={busy !== null || !changed.length}>{busy === 'apply' ? '적용하는 중…' : '적용'}</button>
            <button className="btn ghost" onClick={() => setProposal(null)} disabled={busy !== null}>그대로 두기</button>
          </div>
        </section>
      )}
    </div>
  );
}

interface Habits { removed: string[]; endings: string[]; pairs: number }
function StyleEditor({ style, refineReady, habits, onChange, onDeleted }: { style: Style; refineReady: number; habits: Habits | null; onChange: (s: Style) => void; onDeleted: (id: string) => void }) {
  const [samples, setSamples] = useState<string[]>(style.samples.length ? style.samples : ['']);
  const [name, setName] = useState(style.name);
  const [source, setSource] = useState(style.source);
  const [busy, setBusy] = useState<'save' | 'analyze' | null>(null);
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const mine = style.kind === 'mine';
  const dirty = JSON.stringify(samples.map(x => x.trim()).filter(Boolean)) !== JSON.stringify(style.samples) || (!mine && (name.trim() !== style.name || source.trim() !== style.source));

  async function save() {
    setBusy('save'); setMessage(null);
    try {
      const { style: saved } = await api<{ style: Style }>(`/api/styles/${style.id}`, { method: 'PUT', body: mine ? { samples } : { samples, name, source } });
      onChange(saved); setSamples(saved.samples.length ? saved.samples : ['']); setName(saved.name); setSource(saved.source);
      setMessage({ kind: 'info', text: '저장했어요.' });
      return true;
    } catch (error) { setMessage({ kind: 'error', text: error instanceof Error ? error.message : '저장하지 못했어요.' }); return false; }
    finally { setBusy(null); }
  }

  async function analyze() {
    if (dirty && !(await save())) return;
    setBusy('analyze'); setMessage(null);
    try {
      const { style: saved } = await api<{ style: Style }>(`/api/styles/${style.id}/analyze`, { method: 'POST', body: {} });
      onChange(saved);
      setMessage({ kind: 'info', text: mine ? '문체를 정리했어요. AI 초안이 이 문체로 써요.' : '참고 문체를 정리했어요. 원고에서 이 문체를 고를 수 있어요.' });
    } catch (error) { setMessage({ kind: 'error', text: error instanceof Error ? error.message : '분석하지 못했어요.' }); }
    finally { setBusy(null); }
  }

  async function removeStyle() {
    if (!await askConfirm(`'${style.name}' 참고 문체를 지울까요? 이 문체를 고른 원고는 내 문체로 바뀌어요.`)) return;
    try { await api(`/api/styles/${style.id}`, { method: 'DELETE' }); onDeleted(style.id); }
    catch (error) { setMessage({ kind: 'error', text: error instanceof Error ? error.message : '지우지 못했어요.' }); }
  }

  const total = samples.reduce((n, x) => n + x.trim().length, 0);
  const profile = style.profile;
  return (
    <>
      {message && <p className={message.kind === 'error' ? 'error' : 'muted small'} role={message.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{message.text}</p>}
      <section className="card step" aria-labelledby="profile-title">
        <h2 id="profile-title" className="step-title">{mine ? '정리된 내 문체' : `정리된 참고 문체 · ${style.name}`}{style.analyzed_at ? <span className="step-sub">{dateLabel(style.analyzed_at)} 분석</span> : null}</h2>
        {profile ? (
          <div className="profile">
            <Tomong kind="minilog" size={56} />
            <div className="stack" style={{ gap: 10 }}>
              <p className="hand profile-summary">{profile.summary}</p>
              <dl className="kv">
                {profile.tone && <><dt>말투</dt><dd>{profile.tone}</dd></>}
                {profile.sentence && <><dt>문장</dt><dd>{profile.sentence}</dd></>}
                {profile.structure && <><dt>구성</dt><dd>{profile.structure}</dd></>}
                {profile.emoji && <><dt>이모티콘</dt><dd>{profile.emoji}</dd></>}
                {profile.hashtags && <><dt>해시태그</dt><dd>{profile.hashtags}</dd></>}
              </dl>
              {mine && profile.expressions.length > 0 && <p className="chips" aria-label="자주 쓰는 표현">{profile.expressions.map(x => <span key={x} className="chip">{x}</span>)}</p>}
              {mine && !!profile.avoid?.length && <p className="chips" aria-label="피하는 표현">{profile.avoid.map(x => <span key={x} className="chip warn">{x}</span>)}</p>}
              <p className="muted small" style={{ margin: 0 }}>{mine ? 'AI 초안을 만들 때 기본으로 이 문체를 따라 써요.' : '원고의 "어떤 문체로 쓸까요?"에서 고르면 쓰는 방식만 참고해요(문장·표현은 베끼지 않음).'}</p>
            </div>
          </div>
        ) : (
          <div className="profile">
            <Tomong kind="minilog" size={56} />
            <p className="muted small" style={{ margin: 0 }}>아직 정리하지 않았어요. 아래에 글을 붙여 넣고 <b>문체 분석하기</b>를 눌러 주세요.</p>
          </div>
        )}
        {mine && habits && (
          <div className="habits" aria-label="고친 원고에서 배운 버릇">
            <b className="small">고친 원고에서 저절로 배운 버릇</b>
            {habits.removed.length || habits.endings.length ? <>
              {habits.removed.length > 0 && <p className="chips" aria-label="자주 지운 표현"><span className="muted small">자주 지운 표현</span>{habits.removed.map(x => <span key={x} className="chip warn">{x}</span>)}</p>}
              {habits.endings.length > 0 && <p className="chips" aria-label="즐겨 쓰는 끝맺음"><span className="muted small">즐겨 쓰는 끝맺음</span>{habits.endings.map(x => <span key={x} className="chip">…{x}</span>)}</p>}
              <p className="muted small" style={{ margin: 0 }}>누르지 않아도 다음 AI 초안부터 반영돼요(승인·게시한 원고 {habits.pairs}개 기준).</p>
            </> : <p className="muted small" style={{ margin: 0 }}>AI 초안을 고쳐서 승인·게시한 원고가 쌓이면, 자주 지운 표현과 즐겨 쓰는 끝맺음을 저절로 배워 다음 초안에 반영해요(지금 {habits.pairs}개).</p>}
          </div>
        )}
        {mine && profile && <RefineStyle ready={refineReady} onApplied={saved => { onChange(saved); setMessage({ kind: 'info', text: '내 문체를 고친 원고에 맞춰 다듬었어요. 다음 AI 초안부터 반영돼요.' }); }} />}
      </section>

      <section className="card step" aria-labelledby="samples-title">
        <h2 id="samples-title" className="step-title">{mine ? '내가 예전에 쓴 글' : '참고할 글'}<span className="step-sub">{total.toLocaleString('ko-KR')}자 · {samples.filter(x => x.trim()).length}/5개</span></h2>
        {!mine && (
          <div className="ref-meta">
            <div className="field"><label htmlFor="ref-name-edit">이름</label><input id="ref-name-edit" className="input" value={name} maxLength={40} onChange={e => setName(e.target.value)} /></div>
            <div className="field"><label htmlFor="ref-source-edit">출처 메모</label><input id="ref-source-edit" className="input" value={source} maxLength={300} onChange={e => setSource(e.target.value)} /></div>
          </div>
        )}
        <p className="muted small" style={{ margin: 0 }}>
          {mine
            ? '내 블로그 글 1~5개를 그대로 복사해 붙여 넣어요(합쳐서 200자 이상). 글은 내 계정에만 저장되고 문체를 정리하는 데만 써요.'
            : '참고할 블로거의 글 1~5개를 붙여 넣어요(합쳐서 200자 이상). 내 계정에만 저장되고, 문체를 정리하는 데만 써요. 남의 글을 그대로 게시하면 저작권 문제가 될 수 있어요.'}
        </p>
        {samples.map((sample, index) => (
          <div className="field" key={index}>
            <div className="row-between">
              <label htmlFor={`sample-${index}`}>글 {index + 1}</label>
              {samples.length > 1 && <button className="btn ghost small" onClick={() => setSamples(list => list.filter((_, i) => i !== index))}>빼기</button>}
            </div>
            <textarea id={`sample-${index}`} className="textarea" value={sample} maxLength={8000} onChange={e => setSamples(list => list.map((x, i) => (i === index ? e.target.value : x)))} />
          </div>
        ))}
        <div className="ai-row">
          {samples.length < 5 && <button className="btn" onClick={() => setSamples(list => [...list, ''])}>글 하나 더</button>}
          <button className="btn" onClick={save} disabled={!dirty || busy !== null}>{busy === 'save' ? '저장하는 중…' : '저장'}</button>
          <button className="btn primary" onClick={analyze} disabled={busy !== null || total < 200}>{busy === 'analyze' ? '분석하는 중…' : '문체 분석하기'}</button>
          {!mine && <button className="btn ghost" onClick={removeStyle}>참고 문체 지우기</button>}
          {busy === 'analyze' && <span className="ai-busy" role="status"><Tomong kind="minilog" size={32} bounce /><span className="hand">토몽이가 글을 읽고 있어요</span></span>}
        </div>
      </section>
    </>
  );
}

type SaveState = 'saved' | 'dirty' | 'saving' | 'failed';
type Fields = Pick<Draft, 'title' | 'body' | 'experience' | 'hashtags' | 'status' | 'style_id' | 'post_type' | 'planned_on'>;

const isPostTypeKey = (v: string): v is PostType => v in POST_TYPES;

const BUY_KEY = 'minilog.buyguide';
const BUY_GUIDE: Record<string, string> = { who: '추천 대상', price: '가격·예약 방법', compare: '비교표' };
const RELATED_HEAD = '함께 읽으면 좋은 글';

function Editor({ draft, gemini, onSaved, onCopied, onPhotoCount, onDeleted, onRestored, onBack, otherTitles, recentPublished = [], myPosts = [], myName = '나' }: {
  myName?: string; myPosts?: MyPost[];
  draft: Draft; gemini: boolean; otherTitles: string[]; recentPublished?: string[]; onSaved: (d: Draft) => void; onCopied: (d: Draft) => void; onPhotoCount: (n: number) => void; onDeleted: (id: string) => void; onRestored: (draft: Draft) => void; onBack: () => void;
}) {
  // 동시 수정 보호: 이 화면이 마지막으로 본 원고 수정 시각. 서버가 더 새것이면 덮어쓰지 않고 사본으로 남긴다.
  const baseUpdatedAt = useRef(draft.updated_at);
  useEffect(() => { baseUpdatedAt.current = Math.max(baseUpdatedAt.current, draft.updated_at); }, [draft.updated_at]);
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [storage, setStorage] = useState(true);
  const [uploading, setUploading] = useState(0);
  const [publishUrl, setPublishUrl] = useState(draft.published_url);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [thumbOpen, setThumbOpen] = useState(false);
  const [thumbPhoto, setThumbPhoto] = useState<string | null>(null);
  /** 준비된 썸네일에서 고른 시안(편집기가 이 시안으로 열림) */
  const [thumbPreset, setThumbPreset] = useState<{ text: Partial<ThumbText> | null; pick: number; font?: { id: string; name: string } | null } | undefined>(undefined);
  // 인스타 게시물 글: 처음엔 규칙으로 만든 글, 'AI로 인스타 글 쓰기'를 누르면 AI 글. 고친 내용은 이 화면에서만(저장 안 함)
  const [insta, setInsta] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const [oneGo, setOneGo] = useState(false);
  const [sharesVer, setSharesVer] = useState(0); // '올렸어요'가 바뀌면 숫자 칸을 새로
  const [instaBusy, setInstaBusy] = useState(false);
  const [published, setPublished] = useState({ url: draft.published_url, at: draft.published_at });
  // ③ 게시 뒤 24시간 안에는 제목·본문·해시태그를 잠근다('지금 고치기'로 풀 수 있음)
  const [unlocked, setUnlocked] = useState(false);
  const fresh = draft.status === 'published' && !!published.at && Date.now() - published.at < FRESH_MS;
  const editLocked = fresh && !unlocked;
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    api<{ photos: Photo[]; storage: boolean }>(`/api/drafts/${draft.id}/photos`)
      .then(data => { if (alive) { setPhotos(data.photos); setStorage(data.storage); } })
      .catch(() => { if (alive) { setPhotos([]); setMessage({ kind: 'error', text: '사진 목록을 불러오지 못했어요.' }); } });
    return () => { alive = false; };
  }, [draft.id]);
  useEffect(() => { if (photos) onPhotoCount(photos.length); }, [photos, onPhotoCount]);

  const [dropping, setDropping] = useState(false);
  // 사진 고치기(같은 id에 덮어쓰기). 바꾼 뒤 브라우저에 남은 예전 그림을 새로 받는다
  const [editPhoto, setEditPhoto] = useState<string | null>(null);
  const [photoVer, setPhotoVer] = useState<Record<string, number>>({});
  /** 사진 고치기에서 저장한 사진(여러 장 적용 포함): 목록 정보를 바꾸고 그림을 새로 받는다 */
  // 'AI로 만든 사진' 표시(시안 3B): 사진마다 켜고 끈다. 점검·올리기 전 확인이 이 표시로 'AI 활용' 문구를 챙긴다
  async function toggleAiPhoto(photo: Photo) {
    const next = !photo.ai;
    setPhotos(list => list?.map(p => (p.id === photo.id ? { ...p, ai: next ? 1 : 0 } : p)) ?? list);
    try { await api(`/api/photos/${photo.id}`, { method: 'PATCH', body: { ai: next } }); }
    catch (e) { setPhotos(list => list?.map(p => (p.id === photo.id ? { ...p, ai: next ? 0 : 1 } : p)) ?? list); setMessage({ kind: 'error', text: e instanceof Error ? e.message : 'AI 표시를 저장하지 못했어요.' }); }
  }
  function onPhotoEdited(saved: Record<string, unknown> & { id: string }) {
    setPhotos(list => list?.map(p => (p.id === saved.id ? { ...p, ...(saved as Partial<Photo>) } : p)) ?? list);
    setPhotoVer(v => ({ ...v, [saved.id]: Date.now() }));
  }
  // 이 원고와 연결된 협찬(있으면 경험 칸에 업체·키워드·공정위 문구를 넣을 수 있게)
  const [sponsorSeed, setSponsorSeed] = useState<SponsorSeed | null>(null);
  useEffect(() => {
    let alive = true;
    api<{ campaigns: { brand: string; provided?: string; draft_id: string | null; guide: { keywords?: string[] } | null }[] }>('/api/campaigns')
      .then(d => { const c = d.campaigns.find(x => x.draft_id === draft.id); if (alive) setSponsorSeed(c ? { brand: c.brand, provided: c.provided ?? '', keywords: c.guide?.keywords ?? [] } : null); })
      .catch(() => { /* 없어도 적을 수 있다 */ });
    return () => { alive = false; };
  }, [draft.id]);
  async function addPhotos(files: FileList | File[] | null) {
    if (!files?.length) return;
    const list = [...files].slice(0, 20 - (photos?.length ?? 0));
    if (list.length < files.length) setMessage({ kind: 'error', text: '사진은 원고 하나에 20장까지예요. 넘는 사진은 빼고 올려요.' });
    else setMessage(null);
    setUploading(list.length);
    for (const file of list) {
      try {
        const photo = await uploadPhoto(draft.id, file);
        setPhotos(current => [...(current ?? []), photo]);
      } catch (error) {
        setMessage({ kind: 'error', text: error instanceof Error ? error.message : '사진을 올리지 못했어요.' });
      } finally {
        setUploading(n => n - 1);
      }
    }
    if (fileInput.current) fileInput.current.value = '';
  }

  // 복사한 사진 붙여넣기(Ctrl+V): 그림이면 원고 사진으로 바로 올린다(썸네일 편집기가 열려 있으면 편집기가 먼저 받는다)
  const addPhotosRef = useRef(addPhotos); addPhotosRef.current = addPhotos;
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => { const files = imagesFromPaste(e); if (files.length) { e.preventDefault(); void addPhotosRef.current(files); } };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);
  // 화면 어디에 끌어다 놓아도 사진 여러 장(폴더째도)을 한 번에 올린다. 팝업(사진 고치기·썸네일 크게 편집) 위는 그 팝업 몫
  const [dragAll, setDragAll] = useState(false);
  useEffect(() => {
    let depth = 0;
    const mine = (e: DragEvent) => hasFiles(e.dataTransfer) && !(e.target as HTMLElement | null)?.closest?.('.modal, .thumb-maker');
    const enter = (e: DragEvent) => { if (!mine(e)) return; depth++; setDragAll(true); };
    const over = (e: DragEvent) => { if (!mine(e)) return; e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; };
    const leave = (e: DragEvent) => { if (!hasFiles(e.dataTransfer)) return; depth = Math.max(0, depth - 1); if (!depth) setDragAll(false); };
    const drop = (e: DragEvent) => {
      depth = 0; setDragAll(false);
      if (!mine(e) || !e.dataTransfer || e.defaultPrevented) return;
      e.preventDefault();
      void imagesFromDrop(e.dataTransfer).then(files => { if (files.length) void addPhotosRef.current(files); else setMessage({ kind: 'error', text: '사진 파일만 넣을 수 있어요.' }); });
    };
    window.addEventListener('dragenter', enter); window.addEventListener('dragover', over); window.addEventListener('dragleave', leave); window.addEventListener('drop', drop);
    return () => { window.removeEventListener('dragenter', enter); window.removeEventListener('dragover', over); window.removeEventListener('dragleave', leave); window.removeEventListener('drop', drop); };
  }, []);
  async function pastePhotos() {
    try {
      const files = await readClipboardImages();
      if (!files.length) { setMessage({ kind: 'error', text: '복사한 사진이 없어요. 사진을 길게 눌러 복사한 뒤 다시 눌러 주세요.' }); return; }
      await addPhotos(files);
    } catch { setMessage({ kind: 'error', text: '복사한 사진을 읽지 못했어요. 붙여넣기를 허용해 주세요.' }); }
  }
  /** 썸네일 편집기에서 휴대폰 사진을 바로 올린다(원고 사진에도 들어감, 20장까지) */
  async function addThumbPhoto(file: File): Promise<Photo | null> {
    if ((photos?.length ?? 0) >= 20) { setMessage({ kind: 'error', text: '사진은 원고 하나에 20장까지예요.' }); return null; }
    try {
      const photo = await uploadPhoto(draft.id, file);
      setPhotos(current => [...(current ?? []), photo]);
      return photo;
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : '사진을 올리지 못했어요.' });
      return null;
    }
  }

  /** 사진 순서가 바뀌면 본문의 [사진 n] 번호도 맞춘다(바뀐 게 있을 때만 저장). */
  function syncMarkers(before: Photo[], after: Photo[]) {
    const body = renumberMarkers(fields.body, before.map(p => p.id), after.map(p => p.id));
    if (body !== fields.body) change({ body });
  }

  async function removePhoto(photo: Photo, index: number) {
    if (!photos) return;
    const before = photos, body = fields.body;
    try {
      await api(`/api/photos/${photo.id}`, { method: 'DELETE' });
      const next = photos.filter(p => p.id !== photo.id);
      syncMarkers(photos, next);
      setPhotos(next);
      // 사진과 본문의 [사진 n] 표시를 함께 되돌린다
      showUndo(`사진 ${index + 1}을 지웠어요(본문 표시도 함께)`, async () => {
        await api(`/api/trash/${photo.id}/restore`, { method: 'POST', body: {} });
        setPhotos(before); change({ body });
      });
    } catch (error) { setMessage({ kind: 'error', text: error instanceof Error ? error.message : '사진을 지우지 못했어요.' }); }
  }

  /** 사진 순서 저장: 화면을 먼저 바꾸고, 실패하면 되돌린다. 본문 [사진 n] 번호도 맞춘다. */
  async function saveOrder(before: Photo[], next: Photo[]) {
    if (next.every((p, i) => p.id === before[i]?.id)) { setPhotos(before); return; }
    setPhotos(next);
    try {
      await api(`/api/drafts/${draft.id}/photos`, { method: 'PUT', body: { order: next.map(p => p.id) } });
      syncMarkers(before, next);
    } catch (error) {
      setPhotos(before);
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : '순서를 바꾸지 못했어요.' });
    }
  }

  async function movePhoto(index: number, delta: -1 | 1) {
    if (!photos) return;
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const next = [...photos];
    [next[index], next[target]] = [next[target], next[index]];
    await saveOrder(photos, next);
  }

  // A2 끌어서 옮기기: 손잡이를 누른 채 다른 사진 위로 가면 그 자리로. 손을 떼면 한 번만 저장(마우스·손가락 같이)
  const photoList = useRef<HTMLOListElement>(null);
  const [dragPhoto, setDragPhoto] = useState<string | null>(null);
  function photoDragStart(e: React.PointerEvent, id: string) {
    if (!photos) return;
    e.preventDefault();
    const before = photos;
    let current = photos;
    setDragPhoto(id);
    const onMove = (ev: PointerEvent) => {
      const items = [...(photoList.current?.children ?? [])] as HTMLElement[];
      let to = -1, best = Infinity;
      items.forEach((el, i) => {
        const b = el.getBoundingClientRect();
        const d = Math.hypot(ev.clientX - (b.left + b.width / 2), ev.clientY - (b.top + b.height / 2));
        if (d < best) { best = d; to = i; }
      });
      const from = current.findIndex(p => p.id === id);
      if (to < 0 || to === from) return;
      const next = [...current]; const [it] = next.splice(from, 1); next.splice(to, 0, it);
      current = next; setPhotos(next);
    };
    const onUp = () => {
      setDragPhoto(null);
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
      void saveOrder(before, current);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  async function setPublish(next: 'published' | 'approved') {
    await flush();
    try {
      const { draft: saved } = await api<{ draft: Draft }>(`/api/drafts/${draft.id}`, { method: 'PUT', body: next === 'published' ? { status: 'published', published_url: publishUrl } : { status: 'approved' } });
      setFields(current => ({ ...current, status: saved.status }));
      setPublished({ url: saved.published_url, at: saved.published_at });
      onSaved(saved);
      if (next === 'published') setPhotos(current => current?.map(p => ({ ...p, expires_at: (saved.published_at ?? Date.now()) + 30 * 86400000 })) ?? null);
      else setPhotos(current => current?.map(p => ({ ...p, expires_at: null })) ?? null);
      setMessage({ kind: 'info', text: next === 'published' ? '게시 완료로 기록했어요. 사진은 30일 뒤에 지워져요.' : '게시 기록을 취소했어요. 사진 삭제 예정도 취소했어요.' });
      if (next === 'published') showNext('게시 완료! 다음: 인스타·스레드에도 올리고, 7일 뒤 돌아보기를 적어요.', 'SNS 글 만들기', () => document.getElementById('ed-publish')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : '게시 상태를 바꾸지 못했어요.' });
    }
  }
  const [fields, setFields] = useState<Fields>({ title: draft.title, body: draft.body, experience: draft.experience, hashtags: draft.hashtags, status: draft.status, style_id: draft.style_id, post_type: draft.post_type ?? 'none', planned_on: draft.planned_on });
  const [styleOptions, setStyleOptions] = useState<Style[]>([]);
  useEffect(() => { api<{ styles: Style[] }>('/api/styles').then(d => setStyleOptions(d.styles)).catch(() => setStyleOptions([])); }, []);
  const [tagText, setTagText] = useState(draft.hashtags.map(t => `#${t}`).join(' '));
  const [save, setSave] = useState<SaveState>('saved');
  const [aiBusy, setAiBusy] = useState(false);
  // 글 전개: 자동이면 글마다 다르게(최근에 쓴 방식은 피함). 지난 초안이 어떤 방식이었는지·최근 원고와 많이 겹치는지 보여 준다
  const [flow, setFlow] = useState<'auto' | Flow>('auto');
  // E-B(2026-12-06 소유자): 글 종류는 그대로, 고른 것만 AI 초안 마무리에(이 기기에 기억)
  const [buyGuide, setBuyGuide] = useState<string[]>(() => { try { return (localStorage.getItem(BUY_KEY) ?? '').split(',').filter(k => k in BUY_GUIDE); } catch { return []; } });
  const toggleBuy = (k: string) => setBuyGuide(list => {
    const next = list.includes(k) ? list.filter(x => x !== k) : [...list, k];
    try { localStorage.setItem(BUY_KEY, next.join(',')); } catch { /* 이번 화면만 */ }
    return next;
  });
  const [aiNote, setAiNote] = useState<{ variety: string | null; similar: { id: string; title: string; percent: number } | null } | null>(null);
  // AI 초안 되돌리기: 초안을 넣기 직전의 제목·본문·해시태그(이 화면을 떠나기 전까지 한 번)와 AI가 넣은 본문
  const [beforeAi, setBeforeAi] = useState<{ title: string; body: string; hashtags: string[]; aiBody: string } | null>(null);
  // 올리기 칸: 인스타·카드뉴스·스레드·X는 '다른 곳에도 올리기'로 접어 둔다(펼친 상태는 기기에 기억)
  const [kitMore, setKitMore] = useState(() => { try { return localStorage.getItem('minilog.kitMore') === '1'; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem('minilog.kitMore', kitMore ? '1' : '0'); } catch { /* 기억 못 해도 됨 */ } }, [kitMore]);
  // 글 구조(기본·홈피드형)와 자주 쓴 글 종류는 계정 기반(서버): 어느 기기에서든 같고 미니허브에서도 보인다
  const [structure, setStructureState] = useState<Structure>('basic');
  const [typeUse, setTypeUse] = useState<{ type: string; count: number }[]>([]);
  const structurePicked = useRef(false);
  useEffect(() => {
    let alive = true;
    api<{ structure: string; type_usage: { type: string; count: number }[] }>('/api/prefs')
      // 늦게 온 응답이 사람이 방금 고른 구조를 덮어쓰지 않게(느린 망에서 고른 값이 '기본'으로 돌아가던 문제)
      .then(d => { if (!alive) return; if (!structurePicked.current) setStructureState(isStructure(d.structure) ? d.structure : 'basic'); setTypeUse(d.type_usage); })
      .catch(() => { /* 못 불러오면 기본 구조·기본 순서 */ });
    return () => { alive = false; };
  }, []);
  const setStructure = (next: Structure) => {
    structurePicked.current = true;
    setStructureState(next);
    api('/api/prefs', { method: 'PUT', body: { structure: next } }).catch(e => setMessage({ kind: 'error', text: e instanceof Error ? e.message : '글 구조를 저장하지 못했어요.' }));
  };
  // 2번 칸: 문체·먼저 질문 받기는 '자세히 설정' 안에(가끔 바꾸는 것), 글 종류는 자주 쓴 3개만 먼저
  const [aiMore, setAiMore] = useState(false);
  const [allTypes, setAllTypes] = useState(false);
  // 글 종류 버튼: 설정(계정마다)의 순서 — 기본 자주 쓴 순, 내가 정한 순이 있으면 그 순서. 숨긴 종류는 빼되 이 원고가 고른 것은 보인다
  const typeData = usePostTypes();
  const typeList = orderedTypes(typeData);
  const pickedDef = typeData.types.find(t => t.key === fields.post_type);
  const frequent = typeList.slice(0, 3);
  const typesShown = allTypes ? [...typeList, ...(pickedDef && !typeList.includes(pickedDef) ? [pickedDef] : [])] : [...frequent, ...(pickedDef && !frequent.includes(pickedDef) ? [pickedDef] : [])];
  const typesHidden = Math.max(0, typeList.length - typesShown.length);
  // 원고 편집 2단(Buffer 작성 화면처럼): 쓰는 칸 옆에 점검·미리보기·올리기. '집중'을 누르면 옆 칸을 접는다(기기에 기억)
  const [focus, setFocus] = useState(() => { try { return localStorage.getItem('minilog.focus') === '1'; } catch { return false; } });
  // M1(2026-12-04 소유자 승인): 휴대폰은 고른 적이 없으면 '한 단계씩'(지금 단계만 펼침)이 기본. 데스크톱은 그대로 '한 화면에 다'
  const [wmode, setWmode] = useState<'step' | 'all'>(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('minilog.editor.mode'); } catch { /* 기억 없음 */ }
    if (saved === 'step' || saved === 'all') return saved;
    return 'step'; // ⑤(2026-12-05 소유자): PC도 고른 적이 없으면 '한 단계씩'
  });
  const setMode = (m: 'step' | 'all') => { setWmode(m); try { localStorage.setItem('minilog.editor.mode', m); } catch { /* 기억 못 해도 됨 */ } };
  // 한 단계씩: 처음엔 아직 안 끝난 첫 단계부터(사진이 없으면 사진부터)
  const [wstep, setWstep] = useState(() => (!draft.experience.trim() ? 0 : !draft.body.trim() ? 2 : draft.status === 'draft' ? 3 : 4));
  const [stepsOpen, setStepsOpen] = useState(false);
  const toggleFocus = () => setFocus(f => { try { localStorage.setItem('minilog.focus', f ? '0' : '1'); } catch { /* 기억 못 해도 됨 */ } return !f; });
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const pending = useRef<Fields | null>(null);
  const timer = useRef<number | undefined>(undefined);
  // 지금 화면의 칸 값(다른 곳에서 setFields로 바꾼 것도 따라감). change()가 여러 번 잇달아 불려도 앞의 입력을 잃지 않게
  const latestFields = useRef(fields);
  useEffect(() => { latestFields.current = fields; }, [fields]);

  // leaving=true: 창을 닫거나 다른 앱으로 갈 때. 브라우저가 요청을 끊지 않게 keepalive(64KB 이하일 때만 가능)
  const flush = useCallback(async (leaving = false) => {
    window.clearTimeout(timer.current);
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    setSave('saving');
    try {
      const keepalive = leaving && new Blob([JSON.stringify(next)]).size < 60000;
      const { draft: saved } = await api<{ draft: Draft }>(`/api/drafts/${draft.id}`, { method: 'PUT', body: { ...next, base_updated_at: baseUpdatedAt.current }, keepalive });
      baseUpdatedAt.current = saved.updated_at;
      onSaved(saved);
      setSave(pending.current ? 'dirty' : 'saved');
    } catch (error) {
      const conflict = error instanceof ApiError && error.code === 'conflict' ? error.data as { draft: Draft; copy: Draft } : null;
      if (conflict) {
        // 다른 기기에서 먼저 고친 원고: 최신 내용을 보여 주고, 이 기기에서 고친 내용은 사본 원고로
        pending.current = null;
        baseUpdatedAt.current = conflict.draft.updated_at;
        const latest = conflict.draft;
        setFields({ title: latest.title, body: latest.body, experience: latest.experience, hashtags: latest.hashtags, status: latest.status, style_id: latest.style_id, post_type: latest.post_type ?? 'none', planned_on: latest.planned_on });
        setTagText(latest.hashtags.map(t => `#${t}`).join(' '));
        onSaved(latest);
        onCopied(conflict.copy);
        setSave('saved');
        setMessage({ kind: 'error', text: `${error instanceof Error ? error.message : ''} 목록의 '${conflict.copy.title}'에서 확인해 주세요.` });
        return;
      }
      pending.current = pending.current ?? next;
      setSave('failed');
    }
  }, [draft.id, onSaved, onCopied]);

  // 자동 저장: 입력을 멈추고 0.8초 뒤. 화면을 떠날 때도 남은 것을 저장한다.
  // 저장할 내용은 입력한 그 순간에 정한다. 화면 상태 함수 안에서 정하면 바쁜 컴퓨터에서 다시 그리기가 0.8초보다 늦을 때
  // 타이머가 빈 내용으로 먼저 돌아 '저장 대기'에 멈추고 고친 내용이 서버에 안 올라갔다
  function change(patch: Partial<Fields>) {
    const next = { ...(pending.current ?? latestFields.current), ...patch };
    pending.current = next;
    latestFields.current = next;
    setFields(next);
    setSave('dirty');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void flush(); }, 800);
  }
  useEffect(() => () => { void flush(); }, [flush]);
  // 창 닫기·새로고침·다른 앱으로 넘어갈 때 0.8초를 기다리지 않고 바로 저장. 저장 전이면 닫기 전에 한 번 묻는다.
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') void flush(true); };
    const onPageHide = () => { void flush(true); };
    const onBeforeUnload = (event: BeforeUnloadEvent) => { if (pending.current) { void flush(true); event.preventDefault(); } };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [flush]);

  // K1: 고른 키워드(개요·초안은 서버가 읽고, 화면 점검은 메인 키워드를 핵심어로 쓴다)
  const [kwChoice, setKwChoice] = useState<KeywordChoice | null>(null);
  /** experienceOverride: '먼저 질문 받기'에서 답을 붙인 경험 글(경험 칸도 그 글로 바뀜) */
  async function generate(experienceOverride?: string, outline?: OutlineSection[], extras?: OutlineExtras) {
    const experience = typeof experienceOverride === 'string' ? experienceOverride : fields.experience;
    if (experience.trim().length < 10) { setMessage({ kind: 'error', text: '실제 방문·사용 경험을 10자 이상 적어 주세요.' }); return false; }
    if (fields.body.trim() && !await askConfirm('지금 본문을 AI 초안으로 바꿀까요? 바꾼 뒤 이 화면에서 \'AI 초안 되돌리기\'로 지금 내용을 다시 불러올 수 있어요.')) return false;
    await flush();
    const before = { title: fields.title, body: fields.body, hashtags: fields.hashtags };
    let ok = false;
    setAiBusy(true); setMessage(null);
    try {
      const { draft: made, guide, variety, similar } = await api<{ draft: Draft; guide?: string | null; variety?: string | null; similar?: { id: string; title: string; percent: number } | null }>(`/api/drafts/${draft.id}/generate`, { body: { experience, post_type: fields.post_type, structure, ...(flow !== 'auto' ? { flow } : {}), ...(outline ? { outline } : {}), ...(extras?.intro ? { intro: extras.intro } : {}), ...(extras?.questions.length ? { questions: extras.questions } : {}), ...(buyGuide.length ? { buy_guide: buyGuide } : {}) } });
      setAiNote({ variety: variety ?? null, similar: similar ?? null });
      setBeforeAi(before.title.trim() || before.body.trim() || before.hashtags.length ? { ...before, aiBody: made.body } : null);
      setFields({ title: made.title, body: made.body, experience: made.experience, hashtags: made.hashtags, status: made.status, style_id: made.style_id, post_type: made.post_type ?? 'none', planned_on: made.planned_on });
      setTagText(made.hashtags.map(t => `#${t}`).join(' '));
      onSaved(made);
      ok = true;
      // C-B(2026-12-06 소유자): 같이 보면 좋은 내 글을 초안 끝에 바로 붙인다. 본문 글자라 고치거나 지울 수 있다
      const rel = relatedPosts(made.title, made.hashtags, made.body, myPosts);
      if (rel.length) {
        // AI 초안으로 서버 원고가 막 바뀌었으니 그 판을 기준으로 저장한다(안 그러면 '다른 기기에서 고침'으로 잘못 본다)
        baseUpdatedAt.current = Math.max(baseUpdatedAt.current, made.updated_at);
        latestFields.current = { ...latestFields.current, title: made.title, body: made.body, experience: made.experience, hashtags: made.hashtags, status: made.status, style_id: made.style_id, post_type: made.post_type ?? 'none', planned_on: made.planned_on };
        change({ body: `${made.body.replace(/\s+$/, '')}\n\n${RELATED_HEAD}\n${rel.map(p => `${p.title}\n${p.url}`).join('\n')}` });
      }
      setMessage({ kind: 'info', text: `AI 초안을 넣었어요${photos?.length ? `(사진 ${Math.min(photos.length, 8)}장 분석)` : ''}${outline ? ' · 고친 개요대로' : ''}${kwChoice ? ` · 키워드 '${kwChoice.main}'` : ''}${guide ? ` · ${guide} 협찬 가이드(필수 키워드·해시태그·광고 표시) 반영` : ''}${rel.length ? ` · 끝에 '${RELATED_HEAD}' ${rel.length}개를 붙였어요(고치거나 지워도 돼요)` : ''}. [작성자 확인 필요] 표시가 있으면 꼭 고쳐 주세요.` });
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'AI 초안을 만들지 못했어요.' });
    } finally { setAiBusy(false); }
    return ok;
  }

  async function undoAi() {
    if (!beforeAi) return;
    if (fields.body !== beforeAi.aiBody && !await askConfirm('AI 초안을 넣은 뒤 고친 내용도 함께 사라져요. 되돌릴까요?')) return;
    change({ title: beforeAi.title, body: beforeAi.body, hashtags: beforeAi.hashtags });
    setTagText(beforeAi.hashtags.map(t => `#${t}`).join(' '));
    setBeforeAi(null);
    setMessage({ kind: 'info', text: 'AI 초안을 넣기 전 내용으로 되돌렸어요.' });
  }

  // 올리기 보조: 한 번에 복사(따로 복사는 미리보기에서 눌러서)
  // 올리기 전 확인(시안 3B): 빠진 것이 있으면 복사 전에 한 번 보여 준다. 없으면 바로 복사
  const [finder, setFinder] = useState(false);
  // 사진 개인정보 확인(시안 1A): 확인한 사진 id를 이 기기에 원고별로 기억
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const privacyKey = `minilog-privacy-${draft.id}`;
  const [privacyDone, setPrivacyDone] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(privacyKey) ?? '[]'); } catch { return []; } });
  const markPrivacy = (ids: string[]) => setPrivacyDone(prev => { const next = [...new Set([...prev, ...ids])]; try { localStorage.setItem(privacyKey, JSON.stringify(next)); } catch { /* 이번만 */ } return next; });
  const privacyPending = (photos ?? []).filter(p => !privacyDone.includes(p.id)).length;
  const [gate, setGate] = useState<Gap[] | null>(null);
  const gapsNow = () => publishGaps({ body: fields.body, postType: fields.post_type, experience: fields.experience, aiPhotos: (photos ?? []).filter(p => p.ai).length });
  function fill(key: GapKey) {
    if (key === 'privacy') { setPrivacyOpen(true); return; }
    const body = fillGap(fields.body, key);
    change({ body });
    setGate(g => (g ? g.filter(x => x.key !== key) : g));
  }
  // rich: 서식째 복사(시안 1A) — 네이버 편집기에 붙여 넣으면 소제목·굵게·인용·구분선이 남는다
  const [richCopied, setRichCopied] = useState(false);
  /** ② 올리기 순서(2026-12-05): 끝낸 번호는 ✓, 다음 번호에 주황 테두리. 이 원고를 보는 동안만 기억 */
  const [kitDone, setKitDone] = useState<{ copy?: boolean; photos?: boolean }>({});
  const gateRich = useRef(false);
  async function copyAll(force = false, rich = gateRich.current) {
    gateRich.current = rich;
    if (!force) { const gaps = gapsNow(); if (gaps.length) { setGate(gaps); return; } }
    setGate(null);
    if (rich) {
      const html = richHtml(fields.title, fields.body, fields.hashtags), plain = richPlain(fields.title, fields.body, fields.hashtags);
      try {
        if (typeof ClipboardItem === 'undefined' || !navigator.clipboard.write) throw new Error('no rich');
        await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([plain], { type: 'text/plain' }) })]);
        setRichCopied(true); setCopied(false); setKitDone(d => ({ ...d, copy: true }));
        setMessage({ kind: 'info', text: '서식째 복사했어요. 네이버 글쓰기에 붙여 넣으면 소제목·굵게·인용·구분선이 그대로 들어가요. 사진은 📷 자리에 넣어 주세요.' });
      } catch { setMessage({ kind: 'error', text: '이 브라우저에서는 서식째 복사가 안 돼요. \'글자만 복사\'를 써 주세요.' }); }
      return;
    }
    const text = fullText(fields.title, fields.body, fields.hashtags);
    if (!text) { setMessage({ kind: 'error', text: '복사할 내용이 없어요.' }); return; }
    try { await navigator.clipboard.writeText(text); setCopied(true); setKitDone(d => ({ ...d, copy: true })); setMessage({ kind: 'info', text: `제목·본문·해시태그를 복사했어요. 글쓰기 화면에 붙여 넣으세요.${/\[사진\s*\d+\]/.test(fields.body) ? ' 📷 사진 n 자리에 사진을 넣으면 돼요.' : ''}` }); }
    catch { setMessage({ kind: 'error', text: '복사하지 못했어요. 글을 직접 선택해 복사해 주세요.' }); }
  }

  async function aiInstagram() {
    await flush();
    setInstaBusy(true); setMessage(null);
    try {
      const r = await api<{ caption: string; hashtags: string[] }>(`/api/drafts/${draft.id}/instagram`, { body: {} });
      setInsta(instagramText(fields.title, fields.body, r.hashtags.length ? r.hashtags : fields.hashtags, r.caption));
      setMessage({ kind: 'info', text: 'AI가 인스타 글을 썼어요. 고친 뒤 복사해서 올리세요.' });
    } catch (error) { setMessage({ kind: 'error', text: error instanceof Error ? error.message : '인스타 글을 만들지 못했어요.' }); }
    finally { setInstaBusy(false); }
  }
  async function copyInstagram(text: string) {
    try { await navigator.clipboard.writeText(text); setMessage({ kind: 'info', text: '인스타 글을 복사했어요. 인스타 새 게시물의 문구 칸에 붙여 넣으세요.' }); }
    catch { setMessage({ kind: 'error', text: '복사하지 못했어요. 글을 직접 선택해 복사해 주세요.' }); }
  }

  // 사진을 글 순서대로 번호 붙인 파일로 받는다(minilog_날짜_01.jpg …)
  async function downloadPhotos() {
    if (!photos?.length) return;
    setDownloading(true); setMessage(null);
    try {
      for (const [index, photo] of photos.entries()) {
        const response = await fetch(`/api/photos/${photo.id}`, { credentials: 'same-origin' });
        if (!response.ok) throw new Error(`사진 ${index + 1}을 받지 못했어요.`);
        const url = URL.createObjectURL(await response.blob());
        const link = document.createElement('a');
        link.href = url; link.download = photoFileName(index);
        document.body.append(link); link.click();
        window.setTimeout(() => { link.remove(); URL.revokeObjectURL(url); }, 10000);
        await new Promise(resolve => window.setTimeout(resolve, 250)); // 브라우저가 여러 파일 받기를 막지 않게 조금씩
      }
      setKitDone(d => ({ ...d, photos: true }));
      setMessage({ kind: 'info', text: `사진 ${photos.length}장을 받았어요. 브라우저가 "여러 파일 다운로드"를 물으면 허용해 주세요.` });
    } catch (error) { setMessage({ kind: 'error', text: error instanceof Error ? error.message : '사진을 받지 못했어요.' }); }
    finally { setDownloading(false); }
  }

  // 지우기: 확인 창 대신 바로 지우고 '되돌리기' 알림(서버 휴지통에 10분)
  async function remove() {
    window.clearTimeout(timer.current);
    pending.current = null;
    const id = draft.id, title = fields.title.trim() || '제목 없는 원고';
    try {
      await api(`/api/drafts/${id}`, { method: 'DELETE' });
      onDeleted(id);
      showUndo(`'${title.slice(0, 20)}' 원고를 지웠어요`, async () => {
        const r = await api<{ draft: Draft }>(`/api/trash/${id}/restore`, { method: 'POST', body: {} });
        onRestored(r.draft);
      });
    } catch (error) { setMessage({ kind: 'error', text: error instanceof Error ? error.message : '지우지 못했어요.' }); }
  }

  // 쓰기 | 점검·올리기 사이 폭(넓은 화면에서 끌어서, 이 기기에 기억)
  const colsRef = useRef<HTMLDivElement>(null);
  const [sideW, setSideW] = useState(() => { try { const n = Number(localStorage.getItem(SIDE_W.key)); return n ? clampSide(n) : SIDE_W.def; } catch { return SIDE_W.def; } });
  const keepSideW = (n: number) => { const w = clampSide(n); setSideW(w); try { localStorage.setItem(SIDE_W.key, String(w)); } catch { /* 기억만 못 함 */ } };
  function sideDrag(e: React.PointerEvent<HTMLDivElement>) {
    const right = colsRef.current?.getBoundingClientRect().right ?? window.innerWidth;
    e.currentTarget.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => setSideW(clampSide(right - ev.clientX));
    const up = (ev: PointerEvent) => { keepSideW(right - ev.clientX); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  }

  const saveLabel = { saved: '저장됨', dirty: '저장 대기', saving: '저장 중…', failed: '저장 실패' }[save];

  // 지금 단계의 메인 버튼 하나만 진하게: 본문이 비면 AI 초안, 쓰는 중이면 원고 승인, 승인·게시 뒤엔 한 번에 복사
  const stage: 'write' | 'approve' | 'post' = !fields.body.trim() ? 'write' : fields.status === 'draft' ? 'approve' : 'post';
  const kitNow = kitDone.copy ? (kitDone.photos || !photos?.length ? 3 : 2) : 1;
  // 진행 막대: 화면만 봐도 다음에 할 일을 알 수 있게 단계마다 끝났는지 보이고, 다음 단계 하나만 진한 버튼(누르면 그 칸으로)
  const steps: { key: string; label: string; done: boolean; target: string; action: string; optional?: boolean }[] = [
    { key: 'photo', label: '사진', done: (photos?.length ?? 0) > 0, target: 's1', action: '사진 올리기', optional: true },
    { key: 'exp', label: '경험', done: !!fields.experience.trim(), target: 's2', action: '겪은 일 적기' },
    { key: 'body', label: '초안', done: !!fields.body.trim(), target: 's3', action: 'AI 초안 만들기(또는 직접 쓰기)' },
    { key: 'check', label: '점검', done: fields.status !== 'draft', target: 'ed-check', action: '점검 끝내고 올릴 준비로' },
    { key: 'post', label: '올리기', done: fields.status === 'published', target: 'ed-publish', action: '복사해서 블로그에 올리고 게시 완료 표시' },
  ];
  const nextStep = steps.find(st => !st.done && !st.optional) ?? null;
  const textLen = (t: string) => t.replace(/\s/g, '').length.toLocaleString('ko-KR');
  const stepSummary = (i: number) => i === 0 ? (photos?.length ? `${photos.length}장` : '사진 없음')
    : i === 1 ? (fields.experience.trim() ? `${textLen(fields.experience)}자` : '아직 안 적음')
    : i === 2 ? (fields.body.trim() ? `${fields.title.trim() ? fields.title.trim().slice(0, 30) + ' · ' : ''}${textLen(fields.body)}자` : '아직 없음')
    : fields.status === 'draft' ? '점검 전' : '올릴 준비';
  // '한 단계씩'(2-1 마법사): 한 단계 칸만 보이고 아래 [← 이전 · 다음] 자리는 고정. 오른쪽 남은 할 일(2-2)은 그대로. 고른 보기는 이 기기에 기억
  const wizNext = (i: number) => (i === 0 ? '경험 적기' : i === 1 ? 'AI 초안' : i === 2 ? '점검' : i === 3 ? (fields.status === 'draft' ? '올릴 준비로' : '올리기') : '');
  // 2026-12-06 점검: 경험 단계의 주 버튼은 아래 하나(본문이 비면 AI 초안을 만들고 초안 단계로), 제목·본문 없는 원고는 승인하지 않는다
  const aiNext = wstep === 1 && Boolean(gemini) && !fields.body.trim();
  const approveBlock = wstep === 3 && fields.status === 'draft' ? (!fields.body.trim() ? '본문을 먼저 써 주세요' : !fields.title.trim() ? '제목을 먼저 써 주세요' : '') : '';
  const goNextStep = () => {
    if (approveBlock) return;
    if (aiNext) { void generate().then(ok => { if (ok) { setWstep(2); window.scrollTo({ top: 0, behavior: 'smooth' }); } }); return; }
    if (wstep === 3 && fields.status === 'draft') change({ status: 'approved' });
    setWstep(w => Math.min(4, w + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  return (
    <article className="stack" aria-label="원고 편집">
      <div className="editor-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn ghost back keep" onClick={() => { void flush(); onBack(); }}>← 내 글</button>
          <span className={`badge ${fields.status}`}>{STATUS_LABEL[fields.status]}</span>
          <span key={save} className={`save-state${save === 'failed' ? ' fail' : ''}`} role="status">{saveLabel}</span>
          {save === 'failed' && <button className="btn small" onClick={() => { void flush(); }}>다시 저장</button>}
        </div>
        {/* 힉의 법칙: 위쪽에는 지금 할 일 하나(원고 승인)만, 나머지는 ⋯ 안으로 */}
        <div className="actions">
          {/* R4: 빈 원고에는 '원고 승인'을 숨기고 제목·본문이 생기면 보인다 */}
          {fields.status !== 'published' && (fields.title.trim() || fields.body.trim() || fields.status === 'approved') && (
            <button className={`btn${stage === 'approve' ? ' primary' : fields.status === 'approved' ? ' ghost' : ''}`} onClick={() => { const to = fields.status === 'approved' ? 'draft' : 'approved'; change({ status: to }); if (to === 'approved') showNext('올릴 준비가 됐어요. 다음: 한 번에 복사해서 블로그에 올리고 게시 주소를 넣어요.', '올리기 칸으로', () => document.getElementById('ed-publish')?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }}>{fields.status === 'approved' ? '다시 고치기' : '올릴 준비 끝'}</button>
          )}
          <MoreMenu label="원고 메뉴">
            <button type="button" className="btn ghost" onClick={() => { void copyAll(); }} disabled={!fields.title.trim() && !fields.body.trim()}>글자만 복사</button>
            <button type="button" className="btn ghost focus-toggle" aria-pressed={focus} onClick={toggleFocus}>{focus ? '옆 칸 펴기' : '옆 칸 접기(집중)'}</button>
            {/* R4: 보기 전환은 메뉴 안으로 */}
            <button type="button" className="btn ghost" aria-pressed={wmode === 'step'} onClick={() => setMode('step')}>한 단계씩 보기</button>
            <button type="button" className="btn ghost" aria-pressed={wmode === 'all'} onClick={() => setMode('all')}>한 화면에 다 보기</button>
            <button type="button" className="btn ghost danger-text" onClick={remove}>삭제</button>
          </MoreMenu>
        </div>
      </div>

      {message && <p className={message.kind === 'error' ? 'error' : 'muted small'} role={message.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{message.text}</p>}

      <nav className={`ed-steps${wmode === 'step' ? ' ed-steps-1b' : ''}`} aria-label="원고 진행 단계" data-side={focus ? undefined : 'on'}>
        {/* 1B(2026-12-06 소유자 '1b2a'): 한 단계씩에서는 위 줄을 '2 경험 · 다음: 초안'과 점 5개만, 점을 누르면 단계 목록이 펼쳐진다 */}
        {wmode === 'step' && (
          <div className="ed-now-line">
            <b className="ed-now-t">{wstep + 1} {steps[wstep].label}</b>
            {wstep < steps.length - 1 && <span className="small muted">다음: {steps[wstep + 1].label}</span>}
            <button type="button" className="ed-dots" aria-expanded={stepsOpen} aria-controls="ed-step-list" onClick={() => setStepsOpen(v => !v)} aria-label={`단계 ${stepsOpen ? '접기' : '모두 보기'} (${steps.filter(st => st.done).length}/${steps.length} 끝남)`}>
              {steps.map((st, i) => <i key={st.key} className={i === wstep ? 'now' : st.done ? 'done' : ''} aria-hidden="true" />)}
            </button>
          </div>
        )}
        <ol id="ed-step-list" hidden={wmode === 'step' && !stepsOpen}>
          {steps.map((st, i) => (
            <li key={st.key} className={[st.done ? 'done' : '', (wmode === 'step' ? wstep === i : st === nextStep) ? 'now' : ''].filter(Boolean).join(' ')}>
              <button type="button" onClick={() => { if (wmode === 'step') { setWstep(i); setStepsOpen(false); } else jump(st.target); }} aria-current={(wmode === 'step' ? wstep === i : st === nextStep) ? 'step' : undefined}>
                <span className="ed-step-n" aria-hidden="true">{st.done ? '✓' : i + 1}</span>{st.label}{st.optional && !st.done ? '(선택)' : ''}
              </button>
            </li>
          ))}
        </ol>
        {/* L1A: 넓은 화면(옆 칸 펼침)에서는 '지금 할 일'을 옆 칸 한 곳에만, 단계 줄에는 남은 수만 */}
        {wmode === 'all' && nextStep && <span className="small muted ed-left">{steps.filter(st => !st.done && !st.optional).length}단계 남음</span>}
        {wmode === 'all' && (nextStep ? <button type="button" className="btn small ed-next" onClick={() => jump(nextStep.target)}>지금 할 일: {nextStep.action} →</button>
          : <span className="small muted">다 끝났어요. 7일 뒤 대시보드에서 돌아보기를 적어 주세요.</span>)}
        {SHOW_MODE_SEG && <div className="seg ed-mode" role="group" aria-label="원고 보기">
          <button type="button" aria-pressed={wmode === 'step'} onClick={() => setMode('step')}>한 단계씩</button>
          <button type="button" aria-pressed={wmode === 'all'} onClick={() => setMode('all')}>한 화면에 다</button>
        </div>}
      </nav>

      {/* ⑤ 한 단계씩: 앞 단계는 한 줄 요약으로 접어 두고 눌러서 다시 연다 */}
      {/* 1B: 앞 단계 요약 줄은 뺀다(점을 눌러 단계 목록에서 다시 연다, 코드는 SHOW_DONE_ROWS로 남김) */}
      {SHOW_DONE_ROWS && wmode === 'step' && wstep > 0 && (
        <ol className="ed-done" aria-label="앞 단계 요약">
          {[0, 1, 2, 3].filter(i => i < wstep).map(i => (
            <li key={i}>
              <span className={steps[i].done ? 'ok' : 'skip'} aria-hidden="true">{steps[i].done ? '✓' : '–'}</span>
              <span className="ed-done-t">{steps[i].label}</span>
              <span className="small muted ed-done-s">{stepSummary(i)}</span>
              <button type="button" className="btn small ghost" onClick={() => setWstep(i)} aria-label={`${steps[i].label} 다시 열기`}>열기</button>
            </li>
          ))}
        </ol>
      )}
      {focus && <button type="button" className="side-handle" onClick={toggleFocus} aria-label="옆 칸 펴기">⟨ 점검·올리기</button>}
      <div ref={colsRef} className={`editor-cols${focus ? ' focus' : ''}${wmode === 'step' ? ` wiz-mode ws-${wstep}` : ''}`} style={{ ['--side-w' as string]: `${sideW}px` }}>
      <div className="editor-main" id="ed-write">
      <section className="card step" aria-labelledby="s1" data-wstep="0">
        <h2 id="s1" className="step-title"><span className="n">1</span>사진<span className="step-sub">{photos ? `${photos.length}/20장` : ''}</span></h2>
        {!storage ? (
          <div className="dropzone small">사진 저장소(R2)가 아직 연결되지 않아 사진을 올릴 수 없어요.</div>
        ) : (
          <>
            {photos === null && <p className="muted small" role="status">사진을 불러오는 중…</p>}
            {photos && photos.length > 0 && (
              <ol ref={photoList} className="photos" aria-label="올린 사진">
                {photos.map((photo, index) => (
                  <li key={photo.id} className={`photo${dragPhoto === photo.id ? ' dragging' : ''}`}>
                    <a href={`/api/photos/${photo.id}`} target="_blank" rel="noopener"><img src={`/api/photos/${photo.id}${photoVer[photo.id] ? `?v=${photoVer[photo.id]}` : ''}`} alt={`사진 ${index + 1}: ${photo.name}`} loading="lazy" /></a>
                    <span className="photo-n">사진 {index + 1}</span>
                    {photo.capture ? <span className="photo-cap" title="화면 캡처·내려받은 그림은 자르기·글자 넣기로 손봐 주세요">캡처</span> : null}
                    <button type="button" className={`photo-ai${photo.ai ? ' on' : ''}`} aria-pressed={!!photo.ai} onClick={() => { void toggleAiPhoto(photo); }} aria-label={`사진 ${index + 1} AI로 만든 사진`} title={photo.ai ? 'AI로 만든 사진(누르면 해제)' : 'AI로 만든 사진이면 눌러 표시'}>{photo.ai ? 'AI 활용' : 'AI'}</button>
                    <button type="button" className="photo-grip" onPointerDown={e => photoDragStart(e, photo.id)} aria-label={`사진 ${index + 1} 끌어서 옮기기`} title="끌어서 옮기기">⠿</button>
                    <button type="button" className="photo-edit-btn" onClick={() => setEditPhoto(photo.id)} aria-label={`사진 ${index + 1} 고치기`} title="자르기·돌리기·밝기">✎</button>
                    <button className="photo-x" onClick={() => removePhoto(photo, index)} aria-label={`사진 ${index + 1} 지우기`}>×</button>
                    <span className="photo-move">
                      <button onClick={() => movePhoto(index, -1)} disabled={index === 0} aria-label={`사진 ${index + 1} 앞으로`}>‹</button>
                      <button onClick={() => movePhoto(index, 1)} disabled={index === photos.length - 1} aria-label={`사진 ${index + 1} 뒤로`}>›</button>
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {editPhoto && photos?.some(p => p.id === editPhoto) && <PhotoEdit photos={photos} startId={editPhoto} onClose={() => setEditPhoto(null)} onSaved={onPhotoEdited} />}
            {dragAll && createPortal(
              <div className="drop-all" role="status" aria-live="polite">
                <div><b>여기에 놓으면 사진이 한 번에 올라가요</b><span>여러 장·폴더째로 놓아도 돼요 · 원고 하나에 20장까지(지금 {photos?.length ?? 0}장)</span></div>
              </div>, document.body)}
            {/* 사진 넣기: 누르기(앨범·카메라) · 끌어 놓기(화면 어디든, 여러 장·폴더) · 복사한 사진 붙여넣기 */}
            <label className={`dropzone pick${uploading ? ' busy' : ''}${dropping ? ' over' : ''}`}
              onDragOver={e => { if ([...e.dataTransfer.items].some(i => i.kind === 'file')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setDropping(true); } }}
              onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false); }}
              onDrop={e => { e.preventDefault(); setDropping(false); const dt = e.dataTransfer; void imagesFromDrop(dt).then(files => { if (files.length) void addPhotos(files); else setMessage({ kind: 'error', text: '사진 파일만 넣을 수 있어요.' }); }); }}>
              <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/*" multiple className="sr-only" onChange={e => { void addPhotos(e.target.files); }} disabled={uploading > 0 || (photos?.length ?? 0) >= 20} />
              {uploading > 0
                ? <span className="ai-busy" role="status"><Tomong kind="minilog" size={32} bounce /><span className="hand">사진 {uploading}장 올리는 중</span></span>
                : <span>{dropping ? <b>여기에 놓으면 올라가요</b> : <><b>사진 고르기</b> · 화면 어디든 끌어다 놓기(여러 장·폴더) · 복사한 사진은 Ctrl+V</>}</span>}
            </label>
            <CardTools label="사진 찾아오기·붙여넣기·촬영 목록·순서">
            {/* 사진 찾아오기(소유자 결정 2026-11-30): 무료 사진·네이버 이미지에서 찾아 그대로·그림체로·AI로 다시 그려 넣기 */}
            <button type="button" className="btn small" onClick={() => setFinder(true)} disabled={(photos?.length ?? 0) >= 20}>사진 찾아오기</button>
            {canReadClipboard() && <button type="button" className="btn small" onClick={() => { void pastePhotos(); }} disabled={uploading > 0 || (photos?.length ?? 0) >= 20}>복사한 사진 붙여넣기</button>}
            <ShootChecklist draftId={draft.id} />
            {photos && <PhotoOrder draftId={draft.id} photos={photos} canAi={gemini} onError={text => setMessage({ kind: 'error', text })} onApply={async order => {
              const byId = new Map(photos.map(p => [p.id, p]));
              await saveOrder(photos, order.map(id => byId.get(id)!).filter(Boolean));
            }} />}
            {photos && <PhotoPicks draftId={draft.id} photos={photos} canAi={gemini} onError={text => setMessage({ kind: 'error', text })}
              onThumb={id => { setThumbPhoto(id); setThumbOpen(true); setTimeout(() => document.getElementById('ed-thumb')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }} />}
            </CardTools>
            {(photos?.length ?? 0) > 0 && <button type="button" className="btn small" onClick={() => setPrivacyOpen(true)}>개인정보 확인{privacyPending ? ` (${privacyPending})` : ''}</button>}
            {privacyOpen && photos && <PrivacyCheck photos={photos} ver={photoVer} onClose={() => setPrivacyOpen(false)} onChecked={markPrivacy} onSaved={pid => setPhotoVer(v => ({ ...v, [pid]: Date.now() }))} />}
            {finder && <PhotoFinder draftId={draft.id} initialQuery={(fields.title.trim() || fields.hashtags[0] || '').slice(0, 60)} canAi={gemini} postType={fields.post_type} onClose={() => setFinder(false)}
              onAdded={p => setPhotos(list => [...(list ?? []), p as Photo])} />}
            {published.at && photos && photos.length > 0 && <p className="muted small" style={{ margin: 0 }}>게시 후 30일이 지나면 사진이 지워져요({dayLabel(published.at + 30 * 86400000)} 예정). 필요한 사진은 미리 받아 두세요.</p>}
          </>
        )}
      </section>

      <section className="card step" aria-labelledby="s2" data-wstep="1">
        <h2 id="s2" className="step-title"><span className="n">2</span>경험<span className="step-sub">실제 방문·사용</span></h2>
        <CardTools label="상위 글 참고·가게 정보·사진 메모"><TopPosts topic={fields.title.replace(/^\[[^\]]*\]\s*/, '').split(' ').slice(0, 3).join(' ')} titleLen={fields.title.trim().length} />
        <PlaceInfo draftId={draft.id} canAi={gemini} onInsert={lines => change({ experience: fields.experience.trim() ? `${lines}\n${fields.experience}` : lines })} />
        {photos && <PhotoNotes photos={photos} draftId={draft.id} canAi={gemini} onSaved={(id, note) => setPhotos(list => list?.map(p => (p.id === id ? { ...p, note } : p)) ?? null)} onError={text => setMessage({ kind: 'error', text })} />}
        </CardTools>
        {/* 글 종류: 자주 쓴 3개(+ 고른 것)만 먼저, 나머지는 '+N개'로 */}
        <div className="type-pick" role="group" aria-label="글 종류">
          {typesShown.map(t => (
            <button key={t.key} type="button" className="chip-btn" aria-pressed={fields.post_type === t.key} onClick={() => {
              const next = fields.post_type === t.key ? 'none' : t.key;
              const patch: Partial<Fields> = { post_type: next };
              // 경험 칸이 비었거나 이전 뼈대만 있으면 새 뼈대로 바꾼다(직접 쓴 글은 건드리지 않음)
              const prev = pickedDef ? outlineOf(pickedDef) : isPostTypeKey(fields.post_type) ? outlineText(fields.post_type) : '';
              if (next !== 'none' && (!fields.experience.trim() || fields.experience.trim() === prev.trim())) patch.experience = outlineOf(t);
              if (next === 'none' && fields.experience.trim() === prev.trim()) patch.experience = '';
              change(patch);
            }}>{t.label}</button>
          ))}
          {!allTypes && typesHidden > 0 && <button type="button" className="chip-btn more" onClick={() => setAllTypes(true)} aria-label={`글 종류 ${typesHidden}개 더 보기`}>+ {typesHidden}개</button>}
        </div>
        {photos && photos.length > 0 && <p className="muted small" style={{ margin: 0 }}>AI가 사진 {Math.min(photos.length, 8)}장도 함께 보고 써요{photos.length > 8 ? '(앞의 8장까지, 나머지는 사진 메모로)' : ''}.</p>}
        <ExperienceFields outline={pickedDef?.outline ?? []} value={fields.experience} onChange={experience => change({ experience })} sponsor={sponsorSeed} />
        {gemini && <KeywordPick draftId={draft.id} title={fields.title} experience={fields.experience} disabled={aiBusy} onChoice={setKwChoice} onError={text => setMessage({ kind: 'error', text })} />}
        <div className="ai-row">
          {/* 한 단계씩 보기에서 본문이 비면 아래 'AI 초안 만들기' 하나만(주황 버튼 두 개 겹치지 않게) */}
          {!(wmode === 'step' && aiNext) && <button className={`btn${stage === 'write' && wmode !== 'step' ? ' primary' : ''}`} onClick={() => { void generate(); }} disabled={aiBusy || !gemini}>
            {aiBusy ? 'AI가 쓰는 중…' : 'AI로 초안 만들기'}
          </button>}
          {beforeAi && !aiBusy && <button type="button" className="btn ghost" onClick={undoAi}>AI 초안 되돌리기</button>}
          {gemini && !aiBusy && <OutlinePlanner draftId={draft.id} experience={fields.experience} postType={fields.post_type} structure={structure} disabled={aiBusy}
            onWrite={(sections, extras) => { void generate(undefined, sections, extras); }} onError={text => setMessage({ kind: 'error', text })} />}
          {aiBusy && <span className="ai-busy" role="status"><Tomong kind="minilog" size={36} bounce /><span className="hand">토몽이가 열심히 쓰고 있어요</span></span>}
          <button type="button" className="btn ghost ai-more" aria-expanded={aiMore} onClick={() => setAiMore(v => !v)}>자세히 설정 {aiMore ? '▴' : '▾'}</button>
        </div>
        {/* R11: 두 버튼이 무엇이 다른지 한 줄 */}
        {gemini && !aiBusy && <p className="muted small" style={{ margin: 0 }}>초안: 바로 글 전체를 써요 · 개요: 소제목만 먼저 보고 고친 뒤 써요</p>}
        {/* 소유자 요청(2026-11-29): 글 구조·문체는 '자세히 설정'에 숨기지 않고 늘 보이게 */}
        <div className="write-picks">
            <div className="field">
              <span className="label-row"><label htmlFor="structure-pick">글 구조</label> <Help short="글 짜임새예요">기본: 경험 순서대로 담백하게. 홈피드형: 궁금해지는 도입 → 문장형 소단락 3개 → 마무리 질문으로 끝까지 읽게 해요(사실은 적은 것만).</Help></span>
              <select id="structure-pick" className="input" value={structure} onChange={e => setStructure(isStructure(e.target.value) ? e.target.value : 'basic')}>
                <option value="basic">기본</option>
                <option value="homefeed">홈피드형(궁금해지는 도입·문장형 소제목 3개·마무리 질문)</option>
              </select>
              {structure === 'homefeed' && <p className="muted small" style={{ margin: 0 }}>경험이 모자란 곳은 지어내지 않고 [작성자 확인 필요]로 남겨요. 채운 뒤 올려 주세요.</p>}
            </div>
          <div className="field style-pick">
            <label htmlFor="style-pick">어떤 문체로 쓸까요?</label>
            <select id="style-pick" className="input" value={fields.style_id} onChange={e => change({ style_id: e.target.value })}>
              <option value="mine">내 문체{styleOptions.find(s => s.kind === 'mine')?.profile ? '' : ' (아직 분석 전)'}</option>
              {styleOptions.filter(s => s.kind === 'reference').map(s => <option key={s.id} value={s.id}>참고: {s.name}{s.profile ? '' : ' (분석 전)'}</option>)}
              <option value="none">문체 없이</option>
            </select>
          </div>
          <div className="field">
            <span className="label-row"><label htmlFor="flow-pick">글 전개</label> <Help short="글마다 다르게 써요">자동이면 글마다 시작·전개·마무리 방식을 바꿔 골라요(최근 원고 3편에 쓴 방식은 피함). 최근 원고의 첫 문장과 여러 편에 되풀이된 표현도 피하게 해서 글이 비슷비슷해지지 않게 해요. 전개만 직접 고를 수도 있어요.</Help></span>
            <select id="flow-pick" className="input" value={flow} onChange={e => setFlow(e.target.value === 'auto' ? 'auto' : (e.target.value as Flow))}>
              <option value="auto">자동(글마다 다르게)</option>
              {(Object.keys(FLOWS) as Flow[]).map(k => <option key={k} value={k}>{FLOWS[k].label}</option>)}
            </select>
          </div>
          <fieldset className="field buy-pick">
            <legend className="label-row">마무리에 넣을 것 <Help short="구매·예약으로 이어지게">고른 것만 AI 초안 마무리 문단에 넣어요. 자료에 없는 가격은 지어내지 않고 [작성자 확인 필요]로 남겨요.</Help></legend>
            <div className="chip-row">
              {Object.entries(BUY_GUIDE).map(([k, label]) => (
                <label key={k} className="chip-check"><input type="checkbox" checked={buyGuide.includes(k)} onChange={() => toggleBuy(k)} /> {label}</label>
              ))}
            </div>
          </fieldset>
        </div>
        {aiNote && (aiNote.variety || aiNote.similar) && (
          <div className="ai-note" role="status">
            {aiNote.variety && <span className="small">이번 초안: <b>{aiNote.variety}</b></span>}
            {aiNote.similar && <span className="small warn-text">최근 원고 「{aiNote.similar.title}」와 {aiNote.similar.percent}% 겹쳐요. 다시 만들면 다른 방식으로 써요.</span>}
          </div>
        )}
        {aiMore ? (
          <div className="ai-more-box">
          <DraftQuestions draftId={draft.id} experience={fields.experience} postType={fields.post_type} disabled={aiBusy} canGenerate={Boolean(gemini)}
            onReady={experience => { change({ experience }); if (gemini) void generate(experience); }} onError={text => setMessage({ kind: 'error', text })} />
          </div>
        ) : <p className="muted small ai-more-sum" style={{ margin: 0 }}>먼저 질문 받기(AI가 모자란 경험을 물어봐요)는 '자세히 설정'에</p>}
        {!gemini && <p className="muted small" style={{ margin: 0 }}>Gemini 키가 연결되면 쓸 수 있어요(hub 설정 참고).</p>}
      </section>

      <section className="card step" aria-labelledby="s3" data-wstep="2 3">
        <h2 id="s3" className="step-title">{wmode === 'step' && wstep === 3 ? <><span className="n">4</span>점검<span className="step-sub">오른쪽 점검을 보고 고쳐요</span></> : <><span className="n">3</span>초안</>}</h2>
        {published.at && <FixNote draftId={draft.id} publishedAt={published.at} locked={editLocked} onUnlock={() => setUnlocked(true)} />}
        <fieldset className="lock-set" disabled={editLocked}>
        <div className="field">
          <label htmlFor="title">제목</label>
          <input id="title" className="input title-input" value={fields.title} maxLength={200} onChange={e => change({ title: e.target.value })} />
          {gemini && <TitleIdeas draftId={draft.id} body={fields.body} title={fields.title} disabled={aiBusy} onPick={title => change({ title })} onError={text => setMessage({ kind: 'error', text })} />}
        </div>
        <div className="field">
          <label htmlFor="body">본문</label>
          <BodyEditor value={fields.body} onChange={body => change({ body })} sources={[fields.experience, ...(photos ?? []).map(p => p.note ?? '')].join('\n')}
            draftId={draft.id} canAi={gemini} onError={text => setMessage({ kind: 'error', text })} />
        </div>
        <div className="field">
          <label htmlFor="tags">해시태그</label>
          <input
            id="tags" className="input" value={tagText} placeholder="#맛집 #서울카페"
            onChange={e => { setTagText(e.target.value); change({ hashtags: e.target.value.split(/[\s,]+/).map(t => t.replace(/^#+/, '')).filter(Boolean).slice(0, 30) }); }}
          />
          <TagSets tags={fields.hashtags} onApply={next => { setTagText(next.map(t => `#${t}`).join(' ')); change({ hashtags: next }); }} />
        </div>
        </fieldset>
        <Lessons draftId={draft.id} />
        <VersionHistory draftId={draft.id} onError={text => setMessage({ kind: 'error', text })} onRestore={v => {
          const prev = { title: fields.title, body: fields.body };
          change({ title: v.title, body: v.body });
          showUndo('예전 판으로 되돌렸어요', async () => { change(prev); });
        }} />
      </section>

      </div>
      <div className="ed-resize" role="separator" aria-orientation="vertical" aria-label="오른쪽 칸 폭" tabIndex={0}
        aria-valuemin={SIDE_W.min} aria-valuemax={SIDE_W.max} aria-valuenow={sideW} title="끌어서 좌우 폭 조절(두 번 누르면 처음 폭)"
        onPointerDown={sideDrag} onDoubleClick={() => keepSideW(SIDE_W.def)}
        onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); keepSideW(sideW + (e.key === 'ArrowLeft' ? 20 : -20)); } }} />
      <aside className="editor-side" aria-label="점검·미리보기·올리기">
      {SHOW_SIDE_JUMP && <nav className="side-jump" aria-label="옆 칸 바로가기">
        <button type="button" className="btn small ghost side-fold" onClick={toggleFocus} aria-label="옆 칸 접기">접기 ⟩</button>
        <button type="button" className="btn small" onClick={() => jump('ed-check')}>점검</button>
        <button type="button" className="btn small" onClick={() => jump('ed-preview')}>미리보기</button>
        <button type="button" className="btn small" onClick={() => jump('ed-publish')}>올리기</button>
      </nav>}
      {/* L1A(2026-12-04 소유자): 오른쪽 바로가기 탭 4개 대신 지금 단계 안내 한 칸 */}
      {wmode === 'step' && (
        <section className="card side-tip" aria-label="이 단계 도움말" data-wstep="0 1">
          {wstep === 0 ? <><b>사진</b><p className="small muted">사진이 많을수록 AI가 글을 잘 써요(5장 이상 좋아요). 사진마다 한 줄 메모를 적으면 그 사진 근처에 써요.</p></>
            : <><b>경험</b><p className="small muted">직접 겪은 것만 적어요. 언제·어디서·무엇을·어땠는지. 비운 칸은 AI가 지어내지 않고 [작성자 확인 필요]로 남겨요.</p></>}
        </section>
      )}
      {!SHOW_SIDE_JUMP && wmode === 'all' && <section className="card side-now" aria-label="지금 할 일">
        <div className="side-now-head">
          <span className="small muted">지금 할 일{nextStep ? ` · ${steps.indexOf(nextStep) + 1}/${steps.length}단계` : ''}</span>
          <button type="button" className="btn small ghost side-fold" onClick={toggleFocus} aria-label="옆 칸 접기" title="옆 칸 접기">⟩</button>
        </div>
        {nextStep ? <>
          <b>{nextStep.action}</b>
          <button type="button" className="btn small primary" onClick={() => jump(nextStep.target)}>{nextStep.label} 칸으로 →</button>
        </> : <span className="small">다 끝났어요. 7일 뒤 대시보드에서 돌아보기를 적어 주세요.</span>}
      </section>}
      <div className="side-check" data-wstep="2 3">
      <div id="ed-check" className="jump-target" />
      <DraftCheck draftId={draft.id} title={fields.title} body={fields.body} hashtags={fields.hashtags} photos={photos?.length ?? 0} captures={(photos ?? []).filter(p => p.capture).length} aiPhotos={(photos ?? []).filter(p => p.ai).length} experience={fields.experience} onFill={fill} privacyPending={privacyPending} postType={fields.post_type}
        sources={[fields.experience, ...(photos ?? []).map(p => p.note ?? '')].join('\n')} otherTitles={otherTitles} recentPublished={recentPublished} canAi={gemini}
        myPosts={myPosts} onAppend={text => change({ body: fields.body.replace(/\s+$/, '') + text })} keyword={kwChoice?.main} />
      {gemini && <PrePublish draftId={draft.id} title={fields.title} body={fields.body} sponsored={fields.post_type === 'sponsored'} disabled={aiBusy || editLocked} onBody={body => change({ body })} onError={text => setMessage({ kind: 'error', text })} />}
      <AffiliateBox key={draft.id} body={fields.body} onBody={body => change({ body })} draftId={draft.id} canAi={gemini} travel={fields.post_type === 'travel'} />
      </div>

      <section className="card step" aria-labelledby="s4" id="ed-publish" data-wstep="4">
        <h2 id="s4" className="step-title"><span className="n">5</span>올리기</h2>
        {/* 2026-12-05 소유자 '올렸다고 잘못 쓴 거 내릴 수 있어야': 주소가 없어도 게시 완료면 늘 취소할 수 있게 */}
        {fields.status === 'published' && !published.url && (
          <div className="published">
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: 0, fontWeight: 700 }}>게시 완료로 표시됨{published.at ? ` · ${dayLabel(published.at)}` : ''}</p>
              <span className="small muted">잘못 눌렀으면 취소하세요. 주소를 넣으려면 취소한 뒤 다시 게시 완료를 눌러요.</span>
            </div>
            <button className="btn ghost" onClick={() => { void setPublish('approved'); }}>게시 취소</button>
          </div>
        )}
        {fields.status === 'published' && published.url ? (
          <div className="published">
            <Tomong kind="minilog" size={44} pose="wave" />
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: 0, fontWeight: 700 }}>게시 완료{published.at ? ` · ${dayLabel(published.at)}` : ''}</p>
              <a className="small published-url" href={published.url} target="_blank" rel="noopener noreferrer">{published.url}</a>
            </div>
            <button className="btn ghost" onClick={() => { void setPublish('approved'); }}>게시 취소</button>
          </div>
        ) : null}
        {fields.status === 'published' && published.url && fresh && published.at && <AfterPost draftId={draft.id} title={fields.title} body={fields.body} url={published.url} publishedAt={published.at} postType={fields.post_type} />}
        {fields.status === 'published' ? null : (
          <>
<div className="ai-row" style={{ alignItems: 'flex-end' }}>
            <div className="field" style={{ maxWidth: 240 }}>
              <label htmlFor="planned-on">게시 예정일(캘린더에 표시)</label>
              <input id="planned-on" className="input" type="date" value={fields.planned_on ?? ''} onChange={e => change({ planned_on: e.target.value || null })} />
            </div>
            <CategoryPick draftId={draft.id} onMessage={setMessage} />
            </div>
            {/* ② 올리기 순서(2026-12-05 소유자): 꼭 할 것 1 글 복사 → 2 사진 받기 → 3 게시 완료, 나머지는 '더 올리기'로 접기 */}
            <ol className="post-kit">
              <li className={`kit-wide kit-step${kitDone.copy ? ' done' : ''}${kitNow === 1 ? ' now' : ''}`} data-kit-step="1">
                <span className="kit-label">글 복사</span>
                <div className="kit-buttons">
                  <button className={`btn${stage === 'post' ? ' primary' : ''}`} onClick={() => { void copyAll(false, false); }} disabled={!fields.title.trim() && !fields.body.trim()}>{copied ? '복사됨 ✓' : '글자만 복사'}</button>
                  <button className="btn" onClick={() => { void copyAll(false, true); }} disabled={!fields.title.trim() && !fields.body.trim()} title="소제목(## 또는 ■)·**굵게**·> 인용·--- 구분선을 네이버 서식으로">{richCopied ? '서식째 복사됨 ✓' : '네이버에 붙여넣기(서식째)'}</button>
                  {gate && gate.length > 0 && (
                    <div className="pub-gate" role="group" aria-label="올리기 전에 확인해요">
                      <b className="small">올리기 전에 확인해요</b>
                      {gate.map(g => (
                        <div key={g.key} className="pub-gate-row">
                          <span className="pub-gate-t"><span className="small">{g.label}</span><span className="muted small">{g.hint}</span></span>
                          <button type="button" className="btn small" onClick={() => fill(g.key)}>넣기</button>
                        </div>
                      ))}
                      <div className="kit-buttons">
                        <button type="button" className="btn small primary" onClick={() => { void copyAll(true); }}>그래도 복사하기</button>
                        <button type="button" className="btn small ghost" onClick={() => { setGate(null); jump('ed-check'); }}>고치러 가기</button>
                      </div>
                    </div>
                  )}
                  {gate && gate.length === 0 && <p className="small" role="status" style={{ margin: 0 }}>다 넣었어요. 다시 '글자만 복사'를 눌러 주세요.</p>}
                  {/* R12: 긴 설명은 ⓘ 안으로 */}
                  <Help short="어떤 걸 눌러요?">글자만 복사: 서식 없는 글자예요. 메모장·워드를 거치지 말고 네이버 글쓰기에 바로 붙여 넣으세요(숨은 서식이 같이 들어가면 유사문서로 볼 수 있어요). 네이버에 붙여넣기(서식째): 소제목·굵게·인용·구분선이 네이버 서식으로 들어가요. 아래 미리보기에서 제목·문단·사진·해시태그를 하나씩 눌러 복사할 수도 있어요.</Help>
                </div>
                <span id="ed-preview" className="jump-target" />
                <PostPreview title={fields.title} body={fields.body} hashtags={fields.hashtags} photos={photos ?? []} onMessage={setMessage} />
              </li>
              <li className="kit-sub">
                <span className="kit-label">글쓰기 열기</span>
                <div className="kit-buttons">
                  <a className="btn small" href="https://blog.naver.com/GoBlogWrite.naver" target="_blank" rel="noopener noreferrer">네이버 블로그 글쓰기 ↗</a>
                  <span className="muted small">티스토리는 내 블로그 관리 → 글쓰기</span>
                </div>
              </li>
              <li className={`kit-step${kitDone.photos ? ' done' : ''}${kitNow === 2 ? ' now' : ''}`} data-kit-step="2">
                <span className="kit-label">사진 받기</span>
                <div className="kit-buttons">
                  <button className="btn small" onClick={() => { void downloadPhotos(); }} disabled={!photos?.length || downloading}>{downloading ? '받는 중…' : `번호 붙여 받기${photos?.length ? `(${photos.length}장)` : ''}`}</button>
                  <span className="muted small">{photos?.length ? `${photoFileName(0)}부터 순서대로. 글쓰기에서 사진을 한꺼번에 골라 넣으면 순서가 맞아요.` : '올린 사진이 없어요.'}</span>
                </div>
              </li>
              <li className="kit-wide kit-sub" id="ed-thumb">
                <span className="kit-label">썸네일</span>
                <div className="kit-buttons">
                  <button className="btn small" aria-expanded={thumbOpen} onClick={() => { setThumbPreset(undefined); setThumbOpen(v => !v); }} disabled={!photos}>{thumbOpen ? '썸네일 닫기' : '썸네일 만들기'}</button>
                  <span className="muted small">{photos?.length ? '사진 위에 제목을 얹어 대표 이미지(1:1·4:3)로' : '휴대폰 사진을 바로 골라서 만들 수 있어요.'}</span>
                </div>
                {thumbOpen && photos && <Suspense fallback={<Skeleton rows={2} />}><ThumbnailMaker key={`${thumbPhoto ?? 'first'}-${thumbPreset?.pick ?? ''}`} photos={photos} title={fields.title} onMessage={setMessage} initialPhotoId={thumbPhoto} draftId={draft.id} canAi={gemini} onAddPhoto={addThumbPhoto} preset={thumbPreset} /></Suspense>}
                {/* 시안 1A: 제목·사진이 생기면 썸네일을 열지 않아도 시안을 미리 만들어 둔다 */}
                {!thumbOpen && photos && photos.length > 0 && fields.title.trim() && <Suspense fallback={null}><ThumbReady draftId={draft.id} title={fields.title} photoId={chosenThumbPhoto(draft.id, thumbPhoto, photos)} canAi={gemini} onUse={p => { setThumbPreset(p); setThumbOpen(true); }} /></Suspense>}
              </li>
              <li className={`kit-wide kit-step${kitNow === 3 ? ' now' : ''}`} data-kit-step="3">
                <span className="kit-label">게시 완료</span>
                <div className="kit-pub">
                  <p className="muted small" style={{ margin: 0 }}>올린 뒤 글 주소를 넣으면 게시 완료로 기록해요. 사진은 그로부터 30일 뒤에 지워져요.</p>
                  <div className="publish-row">
                    <label htmlFor="published-url" className="sr-only">게시한 글 주소</label>
                    <input id="published-url" className="input" type="url" inputMode="url" placeholder="올린 글 주소 https://blog.naver.com/… 또는 ○○.tistory.com/…" value={publishUrl} maxLength={500} onChange={e => setPublishUrl(e.target.value)} />
                    <button className="btn primary" onClick={() => { void setPublish('published'); }} disabled={!publishUrl.trim()}>게시 완료</button>
                  </div>
                </div>
              </li>
              <li className="kit-wide kit-more">
                <button type="button" className="btn ghost kit-more-toggle" aria-expanded={kitMore} onClick={() => setKitMore(v => !v)}>
                  더 올리기 <span className="muted small">댓글 답글·인스타·카드뉴스·스레드·X</span> <span aria-hidden="true">{kitMore ? '▴' : '▾'}</span>
                </button>
                {/* 소유자 결정(2026-11-30): 올릴 곳을 내가 고르고 → 한 번에 만들고 → 검토하고 → 올리기 */}
                <button type="button" className="btn small og-open" onClick={() => setOneGo(true)}>한 번에 만들기</button>
                {oneGo && <OneGo draftId={draft.id} name={myName} title={fields.title} body={fields.body} hashtags={fields.hashtags} url={publishUrl} photoIds={(photos ?? []).map(p => p.id)} canAi={Boolean(gemini)} beforeAi={flush} onClose={() => { setOneGo(false); setSharesVer(v => v + 1); }} onMessage={setMessage} />}
              </li>
              {kitMore && (<>
              <li className="kit-wide">
                <span className="kit-label">댓글 답글</span>
                <ReplyDrafts draftId={draft.id} canAi={gemini} hasBody={!!fields.body.trim()} beforeAsk={() => flush()} />
              </li>
              <li className="kit-wide">
                <span className="kit-label">인스타</span>
                <div className="kit-buttons">
                  <button className="btn small" onClick={() => setInsta(v => (v === null ? instagramText(fields.title, fields.body, fields.hashtags) : null))} aria-expanded={insta !== null}>{insta === null ? '인스타 게시물 글 만들기' : '인스타 글 닫기'}</button>
                  <span className="muted small">인스타는 앱이 대신 올릴 수 없어서 글을 복사해 올려요. 사진은 '번호 붙여 받기' 순서대로 최대 20장.</span>
                </div>
                {insta !== null && (
                  // 소유자 결정(2026-11-29, 5-B): 실제 게시물 모양을 보며 고치는 팝업
                  <Modal title="인스타 게시물" wide onClose={() => setInsta(null)}>
                    <div className="post-edit">
                      <InstaMock name={myName} text={insta} photoId={photos?.[0]?.id ?? null} />
                      <div className="post-edit-side">
                        <button className="btn small" onClick={() => { void aiInstagram(); }} disabled={instaBusy || fields.body.trim().length < 20}>{instaBusy ? '쓰는 중…' : 'AI로 인스타 글 쓰기'}</button>
                  <div className="insta-box">
                    <label htmlFor="insta-text" className="sr-only">인스타 게시물 글</label>
                    <textarea id="insta-text" className="textarea" rows={10} value={insta} onChange={e => setInsta(e.target.value)} />
                    <div className="kit-buttons">
                      <button className="btn small" onClick={() => { void copyInstagram(insta); }} disabled={!insta.trim()}>인스타 글 복사</button>
                      <span className={`small ${insta.length > 2200 ? 'error' : 'muted'}`}>{insta.length.toLocaleString('ko-KR')} / 2,200자 · 해시태그 {(insta.match(/#[^\s#]+/g) ?? []).length}/30개</span>
                    </div>
                    {(() => { const c = instaCheck(insta); return (
                      <div className="insta-check" aria-label="인스타 캡션 점검">
                        <p className="small" style={{ margin: 0 }}><b>피드에 보이는 부분</b> <span className="muted">(이 뒤는 '더 보기'로 접혀요)</span></p>
                        <p className="insta-preview small">{c.preview}{insta.length > 125 ? '… 더 보기' : ''}</p>
                        <ul className="check-list">{c.items.map(i => <li key={i.label} className={i.ok ? 'ok' : 'no'}><span aria-hidden="true">{i.ok ? '✓' : '!'}</span><span>{i.label}</span>{!i.ok && <span className="muted small check-hint">{i.hint}</span>}</li>)}</ul>
                      </div>
                    ); })()}
                  </div>
                      </div>
                    </div>
                  </Modal>
                )}
              </li>
              <li className="kit-wide">
                <span className="kit-label">카드뉴스</span>
                <div className="kit-buttons">
                  <button className="btn small" onClick={() => setCardOpen(v => !v)} aria-expanded={cardOpen}>{cardOpen ? '카드뉴스 닫기' : '카드뉴스 7장 만들기'}</button>
                  <span className="muted small">원고에서 장마다 글을 뽑아 4:5 카드로 그려요. 첫 장은 첫 사진을 써요.</span>
                </div>
                {cardOpen && <Suspense fallback={<Skeleton rows={2} />}><CardNews title={fields.title} body={fields.body} photoIds={(photos ?? []).map(p => p.id)} tags={fields.hashtags} onMessage={setMessage} /></Suspense>}
              </li>
              <li className="kit-wide">
                <span className="kit-label">스레드·X</span>
                <SocialPosts name={myName} draftId={draft.id} title={fields.title} body={fields.body} hashtags={fields.hashtags} url={publishUrl} instagram={insta ?? instagramText(fields.title, fields.body, fields.hashtags)} beforeAi={flush} onMessage={setMessage} onShared={() => setSharesVer(v => v + 1)} />
              </li>
              </>)}
            </ol>
            <ChannelStats key={sharesVer} draftId={draft.id} onMessage={setMessage} />
          </>
        )}
      </section>
      </aside>
      </div>
      {/* 휴대폰: 아래 막대로 쓰기·점검·미리보기·올리기 사이를 오간다. 한 단계씩 보기에서는 아래 단계 막대와 겹쳐서 뺀다(2026-12-06 점검) */}
      {wmode !== 'step' && <nav className="editor-tabbar" aria-label="원고 화면 바로가기">
        <button type="button" onClick={() => jump('ed-write')}>쓰기</button>
        <button type="button" onClick={() => jump('ed-check')}>점검</button>
        <button type="button" onClick={() => jump('ed-preview')}>미리보기</button>
        <button type="button" onClick={() => jump('ed-publish')}>올리기</button>
      </nav>}
      {/* 한 단계씩: 아래 버튼은 단계가 바뀌어도 같은 자리(이전 칸은 비어도 자리 유지) */}
      {wmode === 'step' && (
        <div className="wiz-foot ed-wiz-foot" role="group" aria-label="단계 이동">
          <button type="button" className="btn ghost" style={{ visibility: wstep > 0 ? 'visible' : 'hidden' }} disabled={wstep === 0} onClick={() => { setWstep(w => Math.max(0, w - 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>← {steps[Math.max(0, wstep - 1)].label}</button>
          {wstep < 4 ? <button type="button" className="btn primary" onClick={goNextStep} disabled={Boolean(approveBlock) || (aiNext && aiBusy)}>{approveBlock || (aiNext ? (aiBusy ? 'AI가 쓰는 중…' : 'AI 초안 만들기 →') : `다음: ${wizNext(wstep)} →`)}</button> : <span className="small muted">마지막 단계예요. 복사해서 블로그에 올린 뒤 게시 완료를 눌러 주세요.</span>}
        </div>
      )}
    </article>
  );
}

/** 준비된 썸네일에 쓸 사진(2026-12-04 소유자 "고르는 게 우선"): 썸네일용으로 고른 사진 → 편집기에서 마지막으로 쓰던 사진(이 기기) → 첫 번째 사진 */
function chosenThumbPhoto(draftId: string, picked: string | null, photos: { id: string }[]): string {
  const has = (id: unknown): id is string => typeof id === 'string' && photos.some(p => p.id === id);
  if (has(picked)) return picked;
  try { const saved = (JSON.parse(localStorage.getItem('minilog-thumb:' + draftId) ?? 'null') as { photoId?: unknown } | null)?.photoId; if (has(saved)) return saved; } catch { /* 저장된 것이 없거나 읽을 수 없으면 첫 사진 */ }
  return photos[0].id;
}

/** L1A(2026-12-04): 카드마다 흩어진 도구 버튼을 '도구 ▾' 하나로 접는다. 열림은 이 기기에 기억(한 번 열면 계속 열림) */
function CardTools({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(() => { try { return localStorage.getItem('minilog.editor.tools') === '1'; } catch { return false; } });
  return (
    <details className="card-tools" open={open} onToggle={e => { const o = e.currentTarget.open; if (o === open) return; setOpen(o); try { localStorage.setItem('minilog.editor.tools', o ? '1' : '0'); } catch { /* 기억 못 해도 됨 */ } }}>
      <summary><span className="card-tools-btn">도구 ▾</span><span className="small muted">{label}</span></summary>
      <div className="card-tools-body">{children}</div>
    </details>
  );
}
