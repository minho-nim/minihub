import React, { useEffect, useState } from 'react';
import { ArrowRight, Bell, CalendarClock, Check, CheckCircle2, Copy, MapPin, Mic, Share, Smartphone, Zap } from 'lucide-react';
import { SHORTCUT_RECORD, isAppleMobile, runRecordShortcut } from '../../utils/recordAlarm';
import { currentSubscription, disableRecordPush, enableRecordPush, isStandalone, pushSupported, testRecordPush } from '../../utils/recordPush';
import { syncEngine } from '../../sync/syncEngine';

/** 설정 › 달력 › 녹음 알림: 일정 시작 시각에 '녹음 시작' 알림(웹 푸시). 알림을 열면 그 장소 근처인지 확인하고 녹음 시작 버튼.
 *  준비: ① 홈 화면에 추가(아이폰) ② 로그인 ③ 이 기기 알림 켜기 ④(선택) 녹음 단축어 1개 */
export function RecordPushGuide() {
  const iphone = isAppleMobile();
  const [on, setOn] = useState<boolean | null>(null), [busy, setBusy] = useState(''), [msg, setMsg] = useState(''), [copied, setCopied] = useState(false);
  const loggedIn = !!syncEngine.code, standalone = isStandalone(), supported = pushSupported();
  const installed = !iphone || standalone;
  useEffect(() => { void currentSubscription().then(s => setOn(!!s)); }, []);
  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key); setMsg('');
    try { await fn(); setMsg(ok); } catch (e) { setMsg(e instanceof Error ? e.message : '잠시 뒤 다시 해 주세요.'); }
    finally { setBusy(''); setOn(!!(await currentSubscription())); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(SHORTCUT_RECORD); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* 복사 못 함 */ } };
  const Done = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => ok
    ? <p className="flex items-center gap-1.5 text-emerald-700 font-semibold"><CheckCircle2 aria-hidden="true" className="w-4 h-4" />{children}</p> : null;
  const Step = ({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) => <section aria-label={title} className="rounded-2xl border border-app-line bg-app-canvas p-3 space-y-2">
    <h3 className="flex items-center gap-2 text-sm font-bold text-app-ink"><span aria-hidden="true" className={`w-6 h-6 rounded-full text-xs flex items-center justify-center ${done ? 'bg-emerald-600 text-white' : 'bg-app-accent-ink text-white'}`}>{done ? <Check className="w-3.5 h-3.5" /> : n}</span>{title}</h3>
    {children}
  </section>;
  const btn = 'min-h-10 px-3 rounded-lg font-semibold inline-flex items-center justify-center gap-1.5';

  return <div data-record-guide className="space-y-3 text-xs">
    <section aria-label="녹음 알림 한눈에" className="rounded-2xl border border-app-line bg-white p-4 space-y-3">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="w-10 h-10 shrink-0 rounded-full border border-app-line flex items-center justify-center text-app-accent-ink"><Mic className="w-5 h-5" /></span>
        <div className="min-w-0"><p className="text-sm font-bold text-app-ink">그 시간에 ‘녹음 시작’ 알림</p><p className="text-app-muted">녹음해야 하는 일정을 잊거나 미루지 않게, 시작 시각에 알림이 와요.</p></div>
      </div>
      <ol className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 text-center text-[12px] text-app-ink">
        <li className="flex flex-col items-center gap-1"><CalendarClock aria-hidden="true" className="w-5 h-5 text-app-accent-ink" />일정에서<br />녹음 알림 켜기</li>
        <ArrowRight aria-hidden="true" className="w-4 h-4 text-app-muted" />
        <li className="flex flex-col items-center gap-1"><Bell aria-hidden="true" className="w-5 h-5 text-app-accent-ink" />시작 시각에<br />알림</li>
        <ArrowRight aria-hidden="true" className="w-4 h-4 text-app-muted" />
        <li className="flex flex-col items-center gap-1"><MapPin aria-hidden="true" className="w-5 h-5 text-app-accent-ink" />열면 장소 확인<br />→ 녹음 시작</li>
      </ol>
      <div aria-label="알림 미리보기" role="img" className="rounded-2xl bg-stone-100 p-2.5">
        <div className="rounded-xl bg-white/90 border border-app-line px-3 py-2 flex gap-2.5 items-start">
          <span aria-hidden="true" className="w-8 h-8 shrink-0 rounded-lg border border-app-line flex items-center justify-center text-app-accent-ink"><Mic className="w-4 h-4" /></span>
          <span className="min-w-0 flex-1"><span className="flex justify-between text-[12px] text-app-muted"><span>미니어리</span><span>지금</span></span>
            <b className="block text-app-ink truncate">녹음 시작 · 주간 회의</b><span className="block text-app-muted truncate">3층 회의실에 있으면 눌러서 녹음하세요</span></span>
        </div>
      </div>
      <p className="text-app-muted">미니어리는 마이크를 켜지 않아요. 위치는 알림을 연 뒤에만 이 기기에서 확인하고, 서버로 보내지 않아요.</p>
    </section>

    {iphone && <Step n={1} title="홈 화면에 추가" done={standalone}>
      <Done ok={standalone}>홈 화면 앱으로 열었어요</Done>
      {!standalone && <p className="text-app-muted flex flex-wrap items-center gap-1">아이폰은 홈 화면 앱에서만 알림이 와요. 사파리 아래 <Share aria-hidden="true" className="w-3.5 h-3.5 inline" /> 공유 → <b className="text-app-ink">홈 화면에 추가</b> → 홈 화면의 미니어리로 다시 열어 주세요.</p>}
    </Step>}

    <Step n={iphone ? 2 : 1} title="로그인(동기화)" done={loggedIn}>
      <Done ok={loggedIn}>로그인했어요 · 일정의 녹음 알림이 서버에 올라가요</Done>
      {!loggedIn && <p className="text-app-muted">서버가 시작 시각을 알아야 알림을 보낼 수 있어요. 설정 › 공유·백업에서 내 연결 코드로 로그인해 주세요.</p>}
    </Step>

    <Step n={iphone ? 3 : 2} title="이 기기에서 알림 켜기" done={!!on}>
      {on ? <>
        <Done ok>이 기기에서 녹음 알림을 받아요</Done>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={!!busy} onClick={() => run('test', testRecordPush, '시험 알림을 보냈어요. 몇 초 안에 ‘녹음 시작 · 미니어리 시험’이 오면 성공이에요.')} className={btn + ' bg-app-accent-ink text-white'}><Bell aria-hidden="true" className="w-4 h-4" />{busy === 'test' ? '보내는 중' : '시험 알림 받기'}</button>
          <button type="button" disabled={!!busy} onClick={() => run('off', disableRecordPush, '이 기기의 녹음 알림을 껐어요.')} className={btn + ' bg-white border border-app-line text-app-ink'}>{busy === 'off' ? '끄는 중' : '이 기기에서 끄기'}</button>
        </div>
      </> : <>
        <button type="button" disabled={!!busy || !loggedIn || !installed || !supported} onClick={() => run('on', enableRecordPush, '켰어요. ‘시험 알림 받기’로 확인해 보세요.')} className={btn + ' w-full bg-app-accent-ink text-white disabled:opacity-50'}><Bell aria-hidden="true" className="w-4 h-4" />{busy === 'on' ? '켜는 중' : '녹음 알림 켜기'}</button>
        <p className="text-app-muted">{!installed ? '먼저 홈 화면에 추가한 앱으로 열어 주세요.' : !loggedIn ? '먼저 로그인해 주세요.' : !supported ? '이 브라우저는 알림을 받을 수 없어요.' : '누르면 알림 허용을 한 번 물어봐요.'}</p>
      </>}
      {msg && <p role="status" className="text-app-ink">{msg}</p>}
    </Step>

    {iphone && <Step n={4} title="(선택) 녹음 단축어 하나 만들기">
      <p className="text-app-muted">알림을 열었을 때 ‘녹음 시작’ 버튼 한 번으로 음성 메모가 녹음하게 해요. 없으면 음성 메모를 직접 열면 돼요.</p>
      <div className="flex items-center gap-2 rounded-lg bg-white border border-app-line px-2 py-1.5"><span className="min-w-0 flex-1 font-semibold text-app-ink truncate">{SHORTCUT_RECORD}</span>
        <button type="button" aria-label="단축어 이름 복사" onClick={copy} className="shrink-0 min-h-8 px-2 rounded-md border border-app-line bg-white text-[12px] font-semibold text-app-ink inline-flex items-center gap-1">{copied ? <><Check aria-hidden="true" className="w-3.5 h-3.5 text-emerald-600" />복사함</> : <><Copy aria-hidden="true" className="w-3.5 h-3.5" />복사</>}</button></div>
      <ol className="space-y-1.5">
        <li className="flex gap-2.5 items-start rounded-xl border border-app-line bg-white px-3 py-2.5"><span aria-hidden="true" className="w-7 h-7 shrink-0 rounded-lg border border-app-line flex items-center justify-center text-app-accent-ink"><Mic className="w-4 h-4" /></span>
          <span className="min-w-0 flex-1 leading-5 text-app-ink"><span className="block text-[12px] text-app-muted">단축어 앱 → + → 이름을 위처럼</span>‘동작 추가’에서 음성 메모를 찾아 <b>녹음(새로운 녹음 시작)</b> 동작 하나만 넣어요.</span></li>
      </ol>
      <button type="button" onClick={runRecordShortcut} className={btn + ' w-full bg-white border border-app-line text-app-ink'}><Mic aria-hidden="true" className="w-4 h-4" />녹음 시작 시험</button>
    </Step>}

    {!iphone && <p className="flex items-center gap-2 px-1 text-app-muted"><Smartphone aria-hidden="true" className="w-4 h-4 shrink-0" />녹음은 휴대폰에서 하니, 휴대폰의 미니어리에서도 켜 주세요.</p>}

    <details className="rounded-2xl border border-app-line bg-white p-3">
      <summary className="min-h-8 flex items-center gap-2 cursor-pointer font-bold text-app-ink"><Zap aria-hidden="true" className="w-4 h-4" />알아 둘 것</summary>
      <ul className="mt-2 space-y-1.5 text-app-muted list-disc list-inside">
        <li>일정 창 → 상세 옵션 → <b className="text-app-ink">녹음 알림</b>을 켜고 장소를 찾거나 ‘지금 여기’를 눌러요. 장소 없이 켜도 시각 알림은 와요.</li>
        <li>알림은 시작 시각 무렵(1분 안팎)에 와요. 휴대폰이 꺼져 있거나 인터넷이 없으면 10분까지 기다렸다 받아요.</li>
        <li>그 장소에 있는지는 알림을 연 뒤에 확인해요(아이폰은 닫힌 웹앱에 위치를 주지 않아요). 300m 안이면 ‘근처’예요.</li>
        <li>반복 일정은 처음 등록한 날만 알려요. 매번 알림이 필요하면 회차마다 켜 주세요.</li>
      </ul>
    </details>
  </div>;
}
