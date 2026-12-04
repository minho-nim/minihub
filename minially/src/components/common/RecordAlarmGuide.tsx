import React, { useState } from 'react';
import { ArrowRight, Bell, BellPlus, CalendarClock, Check, Copy, ListOrdered, Mic, Smartphone, TextCursorInput, Zap } from 'lucide-react';
import { SHORTCUT_RECORD, SHORTCUT_SET, isAppleMobile, recordUrl, runRecordShortcut, testReminderUrl } from '../../utils/recordAlarm';

/** 설정 › 달력 › 녹음 알림: 아이폰에서 단축어 2개를 만드는 안내 + 시험 버튼.
 *  ① '미니어리 녹음 시작' = 음성 메모 녹음(1동작) ② '미니어리 녹음 알림' = 미리 알림에 '녹음 시작' 넣기(4동작) */
export function RecordAlarmGuide() {
  const [copied, setCopied] = useState('');
  const [tested, setTested] = useState('');
  const phone = isAppleMobile();
  const copy = async (key: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(c => c === key ? '' : c), 2000); } catch { setCopied(''); }
  };
  const CopyBtn = ({ k, text, label }: { k: string; text: string; label: string }) => <button type="button" aria-label={`${label} 복사`} onClick={() => copy(k, text)}
    className="shrink-0 min-h-8 px-2 rounded-md border border-app-line bg-white text-[12px] font-semibold text-app-ink inline-flex items-center gap-1">
    {copied === k ? <><Check aria-hidden="true" className="w-3.5 h-3.5 text-emerald-600" />복사함</> : <><Copy aria-hidden="true" className="w-3.5 h-3.5" />복사</>}
  </button>;
  const Chip = ({ children }: { children: React.ReactNode }) => <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-sky-50 text-sky-800 font-semibold">{children}</span>;
  const Action = ({ icon: Icon, app, children }: { icon: typeof Mic; app: string; children: React.ReactNode }) => <li className="flex gap-2.5 items-start rounded-xl border border-app-line bg-white px-3 py-2.5">
    <span aria-hidden="true" className="w-7 h-7 shrink-0 rounded-lg border border-app-line flex items-center justify-center text-app-accent-ink"><Icon className="w-4 h-4" /></span>
    <span className="min-w-0 flex-1 text-xs leading-5 text-app-ink"><span className="block text-[12px] text-app-muted">{app}</span>{children}</span>
  </li>;
  const Step = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => <section aria-label={title} className="rounded-2xl border border-app-line bg-app-canvas p-3 space-y-2.5">
    <h3 className="flex items-center gap-2 text-sm font-bold text-app-ink"><span aria-hidden="true" className="w-6 h-6 rounded-full bg-app-accent-ink text-white text-xs flex items-center justify-center">{n}</span>{title}</h3>
    {children}
  </section>;
  const runTest = () => { setTested('reminder'); window.location.href = testReminderUrl(); };

  return <div data-record-guide className="space-y-3 text-xs">
    {/* 한눈에 */}
    <section aria-label="녹음 알림 한눈에" className="rounded-2xl border border-app-line bg-white p-4 space-y-3">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="w-10 h-10 shrink-0 rounded-full border border-app-line flex items-center justify-center text-app-accent-ink"><Mic className="w-5 h-5" /></span>
        <div className="min-w-0"><p className="text-sm font-bold text-app-ink">그 시간에 ‘녹음 시작’ 알림</p><p className="text-app-muted">녹음해야 하는 일정을 잊거나 미루지 않게, 시작 시각에 아이폰 알림이 와요.</p></div>
      </div>
      <ol className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-1 text-center text-[12px] text-app-ink">
        <li className="flex flex-col items-center gap-1"><CalendarClock aria-hidden="true" className="w-5 h-5 text-app-accent-ink" />일정에서<br />녹음 알림 켜기</li>
        <ArrowRight aria-hidden="true" className="w-4 h-4 text-app-muted" />
        <li className="flex flex-col items-center gap-1"><Bell aria-hidden="true" className="w-5 h-5 text-app-accent-ink" />그 날 그 시각<br />아이폰 알림</li>
        <ArrowRight aria-hidden="true" className="w-4 h-4 text-app-muted" />
        <li className="flex flex-col items-center gap-1"><Mic aria-hidden="true" className="w-5 h-5 text-app-accent-ink" />링크 한 번에<br />녹음 시작</li>
      </ol>
      {/* 알림 모양 미리보기 */}
      <div aria-label="알림 미리보기" role="img" className="rounded-2xl bg-stone-100 p-2.5">
        <div className="rounded-xl bg-white/90 border border-app-line px-3 py-2 flex gap-2.5 items-start">
          <span aria-hidden="true" className="w-8 h-8 shrink-0 rounded-lg border border-app-line flex items-center justify-center text-app-accent-ink"><ListOrdered className="w-4 h-4" /></span>
          <span className="min-w-0 flex-1"><span className="flex justify-between text-[12px] text-app-muted"><span>미리 알림</span><span>지금</span></span>
            <b className="block text-app-ink truncate">녹음 시작: 주간 회의 · 3층 회의실</b><span className="block text-app-muted">그 자리에 있으면 눌러서 녹음하세요</span></span>
        </div>
      </div>
      <p className="text-app-muted">미니어리는 마이크를 켜지 않아요. 녹음 파일은 아이폰 음성 메모에만 있어요. 처음 한 번, 아이폰 단축어 앱에서 단축어 2개를 만들어 주세요(5분).</p>
    </section>

    <Step n={1} title="단축어 ‘미니어리 녹음 시작’ 만들기">
      <p className="text-app-muted">단축어 앱 → 오른쪽 위 <b className="text-app-ink">+</b> → 이름을 아래처럼 바꾸고 동작 하나만 넣어요.</p>
      <div className="flex items-center gap-2 rounded-lg bg-white border border-app-line px-2 py-1.5"><span className="min-w-0 flex-1 font-semibold text-app-ink truncate">{SHORTCUT_RECORD}</span><CopyBtn k="n1" text={SHORTCUT_RECORD} label="단축어 이름" /></div>
      <ol className="space-y-1.5">
        <Action icon={Mic} app="음성 메모">‘동작 추가’에서 <Chip>음성 메모</Chip>를 찾아 <b>녹음(새로운 녹음 시작)</b> 동작을 넣어요.</Action>
      </ol>
    </Step>

    <Step n={2} title="단축어 ‘미니어리 녹음 알림’ 만들기">
      <p className="text-app-muted">미니어리가 ‘시각|제목’을 넘기면 미리 알림 앱에 그 시각 알림을 넣는 단축어예요. 동작 4개를 차례로 넣어요.</p>
      <div className="flex items-center gap-2 rounded-lg bg-white border border-app-line px-2 py-1.5"><span className="min-w-0 flex-1 font-semibold text-app-ink truncate">{SHORTCUT_SET}</span><CopyBtn k="n2" text={SHORTCUT_SET} label="단축어 이름" /></div>
      <ol className="space-y-1.5">
        <Action icon={TextCursorInput} app="텍스트 분할"><Chip>단축어 입력</Chip>을 <Chip>사용자 지정</Chip> <Chip>|</Chip> 로 나누기 <span className="inline-block align-middle ml-1"><CopyBtn k="bar" text="|" label="나누는 글자" /></span></Action>
        <Action icon={ListOrdered} app="목록에서 항목 가져오기"><Chip>첫 번째 항목</Chip> 가져오기 → 알림 시각</Action>
        <Action icon={ListOrdered} app="목록에서 항목 가져오기">위 동작을 한 번 더 넣고 <Chip>마지막 항목</Chip> → 제목 <span className="text-app-muted">(입력은 ‘분할된 텍스트’로)</span></Action>
        <Action icon={BellPlus} app="미리 알림 추가(또는 ‘미리 알림 만들기’)">제목 <Chip>마지막 항목</Chip>, 알림(마감일) <Chip>첫 번째 항목</Chip>, URL(없으면 메모)에 녹음 링크
          <span className="mt-1 flex items-center gap-2 rounded-lg bg-app-canvas border border-app-line px-2 py-1"><span className="min-w-0 flex-1 truncate text-[12px] text-app-muted">{recordUrl()}</span><CopyBtn k="url" text={recordUrl()} label="녹음 링크" /></span></Action>
      </ol>
    </Step>

    <Step n={3} title="시험해 보기">
      {phone ? <>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={runTest} className="min-h-10 px-2 rounded-lg bg-app-accent-ink text-white font-semibold inline-flex items-center justify-center gap-1.5"><Bell aria-hidden="true" className="w-4 h-4" />2분 뒤 시험 알림</button>
          <button type="button" onClick={() => { setTested('record'); runRecordShortcut(); }} className="min-h-10 px-2 rounded-lg border border-app-line bg-white text-app-ink font-semibold inline-flex items-center justify-center gap-1.5"><Mic aria-hidden="true" className="w-4 h-4" />녹음 시작 시험</button>
        </div>
        <p role="status" className="text-app-muted">{tested === 'reminder' ? '2분 뒤 ‘녹음 시작: 미니어리 시험’ 알림이 오면 성공이에요. 알림을 열고 링크를 눌러 녹음까지 확인해 보세요(시험 알림은 미리 알림 앱에서 지워요).'
          : tested === 'record' ? '음성 메모가 열리며 녹음이 시작되면 성공이에요.' : '단축어를 다 만들었으면 눌러 확인해요. 처음 한 번 ‘허용’을 물어보면 허용해 주세요.'}</p>
      </> : <p className="flex items-center gap-2 text-app-muted"><Smartphone aria-hidden="true" className="w-4 h-4 shrink-0" />아이폰에서 미니어리를 열면 여기서 바로 시험할 수 있어요.</p>}
    </Step>

    <details className="rounded-2xl border border-app-line bg-white p-3">
      <summary className="min-h-8 flex items-center gap-2 cursor-pointer font-bold text-app-ink"><Zap aria-hidden="true" className="w-4 h-4" />더 빠르게 녹음 켜기(선택)</summary>
      <ul className="mt-2 space-y-1.5 text-app-muted list-disc list-inside">
        <li><b className="text-app-ink">뒷면 두 번 톡</b>: 설정 → 손쉬운 사용 → 터치 → 뒷면 탭 → 이중 탭 → ‘{SHORTCUT_RECORD}’.</li>
        <li><b className="text-app-ink">잠금 화면·제어 센터</b>: 편집 → 제어 항목 추가 → 단축어 → ‘{SHORTCUT_RECORD}’.</li>
        <li><b className="text-app-ink">동작 버튼</b>(있는 기종): 설정 → 동작 버튼 → 단축어 → ‘{SHORTCUT_RECORD}’.</li>
      </ul>
    </details>

    <ul className="px-1 space-y-1 text-app-muted list-disc list-inside">
      <li>일정 창 → 상세 옵션 → <b className="text-app-ink">녹음 알림</b>을 켜고 장소를 적은 뒤 ‘아이폰 알림 넣기’를 눌러요. 날짜가 멀어도 바로 넣을 수 있어요.</li>
      <li>알림이 안 오면 아이폰 설정 → 알림 → 미리 알림이 켜져 있는지 봐 주세요.</li>
      <li>그 자리에 있는지는 자동으로 확인하지 않아요. 알림의 장소를 보고 맞으면 녹음하세요.</li>
      <li>일정 시간을 바꾸면 ‘알림 다시 넣기’가 떠요. 예전 알림은 미리 알림 앱에서 지워 주세요.</li>
    </ul>
  </div>;
}
