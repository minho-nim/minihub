import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Bell, Check, ChevronLeft, Copy, Mic, Share, Zap } from 'lucide-react';
import { SHORTCUT_RECORD, isAppleMobile, runRecordShortcut } from '../../utils/recordAlarm';
import { currentSubscription, disableRecordPush, enableRecordPush, isStandalone, pushSupported, recordCronAt, testRecordPush } from '../../utils/recordPush';
import { syncEngine } from '../../sync/syncEngine';

type StepId = 'intro' | 'home' | 'login' | 'allow' | 'shortcut' | 'done';

/** 설정 › 달력 › 녹음 알림(2026-12-05 소유자 시안 B: 한 단계씩 넘기기).
 *  소개 → (아이폰) 홈 화면에 추가 → 로그인 → 알림 허용 → (아이폰, 선택) 단축어 → 준비 끝.
 *  이미 켠 기기는 '준비 끝'에서 시작한다. 장소 확인(GPS)은 보조 수단이라 준비 단계에 넣지 않는다 */
export function RecordPushGuide({ onGoLogin }: { onGoLogin?: () => void }) {
  const iphone = isAppleMobile();
  const loggedIn = !!syncEngine.code, standalone = isStandalone(), supported = pushSupported();
  const steps = useMemo<StepId[]>(() => ['intro', ...(iphone ? ['home' as const] : []), 'login', 'allow', ...(iphone ? ['shortcut' as const] : []), 'done'], [iphone]);
  const [on, setOn] = useState<boolean | null>(null), [busy, setBusy] = useState(''), [msg, setMsg] = useState(''), [copied, setCopied] = useState(false);
  const [i, setI] = useState(0);
  // 서버 예약 상태: undefined 확인 중 · null 한 번도 안 돎 · 숫자 마지막 실행 시각(앱을 닫았을 때 알림은 이게 돌아야 온다)
  const [cronAt, setCronAt] = useState<number | null | undefined>(undefined), [cronErr, setCronErr] = useState(false);
  useEffect(() => { void currentSubscription().then(s => { setOn(!!s); if (s) setI(steps.length - 1); }); }, [steps]);
  const step = steps[i];
  const go = (n: number) => { setMsg(''); setI(Math.max(0, Math.min(steps.length - 1, n))); };
  const next = () => go(i + 1);
  const run = async (key: string, fn: () => Promise<unknown>, ok: string, after?: () => void) => {
    setBusy(key); setMsg('');
    try { await fn(); setMsg(ok); after?.(); } catch (e) { setMsg(e instanceof Error ? e.message : '잠시 뒤 다시 해 주세요.'); }
    finally { setBusy(''); setOn(!!(await currentSubscription())); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(SHORTCUT_RECORD); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* 복사 못 함 */ } };

  const dots = steps.slice(1);
  const numbered: StepId[] = steps.filter(s => s !== 'intro' && s !== 'done');
  const label = numbered.includes(step) ? `${numbered.indexOf(step) + 1} / ${numbered.length}` : '';
  const art = 'h-44 sm:h-48 rounded-3xl flex items-center justify-center p-4';
  const primary = 'w-full min-h-12 rounded-2xl bg-app-accent-ink text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50';
  const ghost = 'w-full min-h-11 rounded-xl text-sm font-semibold text-app-muted';

  const Notice = () => <div className="w-56 rounded-[28px] bg-app-ink px-3 py-4 space-y-2">
    <p className="text-center text-white text-3xl font-light">13:00</p>
    <div className="rounded-xl bg-white/95 p-2.5 flex gap-2 items-start">
      <span aria-hidden="true" className="w-7 h-7 shrink-0 rounded-lg border border-app-outline bg-app-canvas text-app-accent-ink flex items-center justify-center"><Mic className="w-4 h-4" /></span>
      <span className="min-w-0 text-left"><b className="block text-xs text-app-ink truncate">주간 회의 · 녹음 시작</b><span className="block text-[11px] leading-4 text-app-muted">3층 회의실 · 눌러서 녹음하세요</span></span>
    </div>
  </div>;

  return <div data-record-guide data-step={step} className="max-w-md mx-auto space-y-4">
    <div className="flex items-center gap-2">
      <button type="button" aria-label="이전 단계" onClick={() => go(i - 1)} disabled={i === 0} className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-app-ink disabled:opacity-30"><ChevronLeft className="w-5 h-5" /></button>
      <div role="progressbar" aria-label="녹음 알림 준비" aria-valuemin={0} aria-valuemax={dots.length} aria-valuenow={i} className="flex-1 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${dots.length}, minmax(0, 1fr))` }}>
        {dots.map((_, n) => <span key={n} className={`h-1.5 rounded-full ${n < i ? 'bg-app-accent-ink' : 'bg-app-outline'}`} />)}
      </div>
      <span className="w-10" aria-hidden="true" />
    </div>

    <section aria-label={stepTitle(step)} className="space-y-4">
      {step === 'intro' && <>
        <div className={art + ' bg-app-accent-ink'}><Notice /></div>
        <div className="space-y-1.5"><h3 className="text-xl font-extrabold leading-7 text-app-ink">녹음할 시간을<br />대신 기억해 드려요</h3>
          <p className="text-sm leading-6 text-app-muted">일정에서 녹음 알림을 켜 두면 시작 시각에 이렇게 알림이 와요. 준비는 1분이면 끝나요.</p></div>
        <button type="button" className={primary} onClick={next}>시작하기<ArrowRight aria-hidden="true" className="w-4 h-4" /></button>
      </>}

      {step === 'home' && <>
        <div className={art + ' bg-app-line flex-col gap-3'}>
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="w-14 h-14 rounded-2xl bg-white border border-app-outline flex items-center justify-center text-app-ink"><Share className="w-6 h-6" /></span>
            <ArrowRight aria-hidden="true" className="w-5 h-5 text-app-accent-ink" />
            <span aria-hidden="true" className="w-14 h-14 rounded-2xl bg-app-accent-ink text-white text-[11px] font-bold leading-tight flex items-center justify-center text-center">미니<br />어리</span>
          </div>
          <p className="text-xs text-app-ink">사파리 아래 <b>공유</b> → <b>홈 화면에 추가</b></p>
        </div>
        <div className="space-y-1.5"><p className="text-xs font-bold text-app-accent-ink">{label} · 아이폰만</p><h3 className="text-xl font-extrabold text-app-ink">홈 화면에 추가해요</h3>
          <p className="text-sm leading-6 text-app-muted">아이폰은 홈 화면 앱에서만 알림이 와요. 추가한 뒤 홈 화면의 미니어리로 다시 열어 주세요.</p></div>
        {standalone ? <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><Check aria-hidden="true" className="w-4 h-4" />홈 화면 앱으로 열었어요</p> : null}
        <button type="button" className={primary} onClick={next}>{standalone ? '다음' : '추가했어요'}</button>
      </>}

      {step === 'login' && <>
        <div className={art + ' bg-app-line'}><span aria-hidden="true" className="w-20 h-20 rounded-full bg-white border border-app-outline flex items-center justify-center text-app-accent-ink"><Bell className="w-9 h-9" /></span></div>
        <div className="space-y-1.5"><p className="text-xs font-bold text-app-accent-ink">{label}</p><h3 className="text-xl font-extrabold text-app-ink">로그인(동기화)</h3>
          <p className="text-sm leading-6 text-app-muted">서버가 일정 시작 시각을 알아야 알림을 보낼 수 있어요. 내 연결 코드로 로그인해 주세요.</p></div>
        {loggedIn
          ? <><p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><Check aria-hidden="true" className="w-4 h-4" />로그인했어요</p><button type="button" className={primary} onClick={next}>다음</button></>
          : <button type="button" className={primary} onClick={onGoLogin} disabled={!onGoLogin}>로그인하러 가기</button>}
      </>}

      {step === 'allow' && <>
        <div className={art + ' bg-app-line'}>
          <div className="w-60 rounded-2xl bg-white shadow-lg overflow-hidden text-center">
            <div className="px-4 pt-4 pb-3"><b className="block text-sm text-app-ink">‘미니어리’에서 알림을 보내려고 해요</b><span className="text-xs text-app-muted">소리, 배지, 알림 표시</span></div>
            <div className="grid grid-cols-2 border-t border-app-line text-sm"><span className="py-2.5 text-app-muted border-r border-app-line">허용 안 함</span><b className="py-2.5 text-app-accent-ink">허용</b></div>
          </div>
        </div>
        <div className="space-y-1.5"><p className="text-xs font-bold text-app-accent-ink">{label}</p><h3 className="text-xl font-extrabold text-app-ink">알림을 허용해요</h3>
          <p className="text-sm leading-6 text-app-muted">아래 버튼을 누르면 이런 창이 떠요. <b className="text-app-ink">허용</b>을 누르면 바로 시험 알림을 보내 드려요.</p></div>
        {on
          ? <><p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><Check aria-hidden="true" className="w-4 h-4" />이 기기에서 알림을 받아요</p><button type="button" className={primary} onClick={next}>다음</button></>
          : <>
            <button type="button" className={primary} disabled={!!busy || !loggedIn || (iphone && !standalone) || !supported}
              onClick={() => run('on', async () => { await enableRecordPush(); await testRecordPush().catch(() => {}); }, '켰어요. 몇 초 안에 ‘녹음 알림 시험 · 녹음 시작’ 알림이 오면 성공이에요.')}>
              <Bell aria-hidden="true" className="w-4 h-4" />{busy === 'on' ? '켜는 중' : '녹음 알림 켜기'}</button>
            <p className="text-xs text-app-muted">{iphone && !standalone ? '먼저 홈 화면에 추가한 앱으로 열어 주세요.' : !loggedIn ? '먼저 로그인해 주세요.' : !supported ? '이 브라우저는 알림을 받을 수 없어요.' : '누르면 알림 허용을 한 번 물어봐요.'}</p>
          </>}
      </>}

      {step === 'shortcut' && <>
        <div className={art + ' bg-app-line flex-col gap-2 items-stretch px-6'}>
          <div className="rounded-xl bg-white border border-app-outline px-3 py-2.5 flex items-center gap-2.5"><span aria-hidden="true" className="w-7 h-7 rounded-lg bg-app-accent-ink text-white flex items-center justify-center"><Zap className="w-4 h-4" /></span><b className="text-sm text-app-ink">{SHORTCUT_RECORD}</b></div>
          <span aria-hidden="true" className="self-center w-0.5 h-3 bg-app-accent" />
          <div className="rounded-xl bg-white border border-app-outline px-3 py-2.5 flex items-center gap-2.5"><span aria-hidden="true" className="w-7 h-7 rounded-lg bg-app-ink text-white flex items-center justify-center"><Mic className="w-4 h-4" /></span><span className="text-sm text-app-ink">음성 메모 · <b>녹음</b></span></div>
        </div>
        <div className="space-y-1.5"><p className="text-xs font-bold text-app-accent-ink">{label} · 선택</p><h3 className="text-xl font-extrabold text-app-ink">버튼 한 번에 녹음되게</h3>
          <p className="text-sm leading-6 text-app-muted">단축어 앱 → + → ‘음성 메모’의 <b className="text-app-ink">녹음</b> 동작 하나만 넣고, 이름을 아래처럼 바꾸면 알림 속 ‘녹음 시작’이 바로 녹음해요.</p>
          <p className="text-xs leading-5 text-app-muted">‘음성 메모’ 동작이 안 보이면 음성 메모 앱이 지워진 거예요. App Store에서 ‘음성 메모’(Apple, 무료)를 받은 뒤 다시 만들어 주세요.</p></div>
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-app-accent bg-white px-3 py-1.5">
          <b className="min-w-0 flex-1 truncate text-sm text-app-ink">{SHORTCUT_RECORD}</b>
          <button type="button" aria-label="단축어 이름 복사" onClick={copy} className="shrink-0 min-h-9 px-3 rounded-lg border border-app-line text-xs font-semibold text-app-ink inline-flex items-center gap-1">{copied ? <><Check aria-hidden="true" className="w-3.5 h-3.5 text-emerald-600" />복사함</> : <><Copy aria-hidden="true" className="w-3.5 h-3.5" />복사</>}</button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => { window.location.href = 'shortcuts://'; }} className="min-h-11 rounded-xl border border-app-line bg-white text-sm font-semibold text-app-ink">단축어 앱 열기</button>
          <button type="button" onClick={runRecordShortcut} className="min-h-11 rounded-xl border border-app-line bg-white text-sm font-semibold text-app-ink inline-flex items-center justify-center gap-1.5"><Mic aria-hidden="true" className="w-4 h-4" />녹음 시작 시험</button>
        </div>
        <button type="button" className={primary} onClick={next}>다 만들었어요</button>
        <button type="button" className={ghost} onClick={next}>나중에 할게요</button>
      </>}

      {step === 'done' && on && <CronStatus at={cronAt} failed={cronErr} onCheck={() => { setCronAt(undefined); setCronErr(false); recordCronAt().then(setCronAt, () => setCronErr(true)); }} />}
      {step === 'done' && <>
        <div className={art + ' bg-emerald-50'}><span aria-hidden="true" className="w-20 h-20 rounded-full bg-emerald-700 text-white flex items-center justify-center"><Check className="w-10 h-10" /></span></div>
        <div className="space-y-1.5"><h3 className="text-xl font-extrabold text-app-ink">{on ? '준비 끝!' : '거의 다 됐어요'}</h3>
          <p className="text-sm leading-6 text-app-muted">{on
            ? <>일정 창 › 상세 옵션에서 <b className="text-app-ink">녹음 알림</b>을 켜면 시작 시각에 알림이 와요. 장소는 적어 두면 알림에 함께 보이고, 위치 확인은 참고용이에요.</>
            : '이 기기에서 알림이 아직 꺼져 있어요. 앞 단계에서 녹음 알림을 켜 주세요.'}</p></div>
        {on && <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={!!busy} onClick={() => run('test', testRecordPush, '시험 알림을 보냈어요. 몇 초 안에 오면 성공이에요.')} className="min-h-11 rounded-xl bg-app-accent-ink text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"><Bell aria-hidden="true" className="w-4 h-4" />{busy === 'test' ? '보내는 중' : '시험 알림'}</button>
          <button type="button" disabled={!!busy} onClick={() => run('off', disableRecordPush, '이 기기의 녹음 알림을 껐어요.', () => go(steps.indexOf('allow')))} className="min-h-11 rounded-xl border border-app-line bg-white text-sm font-semibold text-app-ink">{busy === 'off' ? '끄는 중' : '이 기기에서 끄기'}</button>
        </div>}
        {!on && <button type="button" className={primary} onClick={() => go(steps.indexOf('allow'))}>알림 켜러 가기</button>}
        {on && <button type="button" className={ghost} onClick={() => go(0)}>처음부터 다시 보기</button>}
        <ul className="rounded-2xl bg-app-line px-4 py-3 text-xs leading-5 text-app-ink list-disc list-inside space-y-0.5">
          <li>미니어리는 마이크를 켜지 않아요. 녹음은 음성 메모가 해요.</li>
          <li>휴대폰이 꺼져 있거나 인터넷이 없으면 10분까지 기다렸다 받아요.</li>
          <li>반복 일정은 처음 날만 알려요.</li>
        </ul>
      </>}

      {msg && <p role="status" className="text-sm text-app-ink">{msg}</p>}
    </section>
  </div>;
}

function stepTitle(s: StepId) {
  return { intro: '녹음 알림 소개', home: '홈 화면에 추가', login: '로그인(동기화)', allow: '알림 허용', shortcut: '녹음 단축어(선택)', done: '준비 끝' }[s];
}

/** 앱을 닫아도 알림이 오려면 서버 예약(cron-job.org가 1분마다 깨움)이 돌아야 한다. 5분 넘게 안 돌았으면 멈춘 것 */
function CronStatus({ at, failed, onCheck }: { at: number | null | undefined; failed: boolean; onCheck: () => void }) {
  useEffect(() => { onCheck(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ago = typeof at === 'number' ? Math.max(0, Math.round((Date.now() - at) / 60000)) : null;
  const ok = ago !== null && ago <= 5;
  return <div role="status" data-cron-status={failed ? 'error' : at === undefined ? 'checking' : ok ? 'ok' : 'stopped'}
    className={`rounded-xl border px-3 py-2.5 text-xs leading-5 ${ok ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : at === undefined && !failed ? 'border-app-line bg-app-canvas text-app-muted' : 'border-amber-200 bg-amber-50 text-amber-950'}`}>
    {failed ? <p>서버 예약 상태를 확인하지 못했어요. 인터넷을 확인해 주세요.</p>
      : at === undefined ? <p>서버 예약 상태 확인 중…</p>
      : ok ? <p className="font-semibold">서버 예약이 돌고 있어요 · {ago === 0 ? '방금' : `${ago}분 전`} 확인. 앱을 닫아도 알림이 와요.</p>
      : <><p className="font-semibold">서버 예약이 멈춰 있어요{ago !== null ? ` · 마지막 ${ago < 120 ? `${ago}분` : `${Math.round(ago / 60)}시간`} 전` : ' · 한 번도 안 돌았어요'}</p>
        <p>그래서 앱을 닫으면 녹음 알림이 안 와요(앱을 열어 둘 때만 화면 위 줄로 알려요). 관리자가 cron-job.org 실행 기록을 봐 주세요. 401이면 RECORD_CRON_TOKEN 값이 서로 달라요.</p></>}
    {!(at === undefined && !failed) && <button type="button" className="mt-1 underline underline-offset-2 min-h-8" onClick={onCheck}>다시 확인</button>}
  </div>;
}
