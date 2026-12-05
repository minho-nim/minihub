import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, MapPin, Mic, Navigation, X } from 'lucide-react';
import { distanceM, distanceText, NEAR_M } from '../../utils/recordDue';
import type { RecordOpen } from '../../utils/recordPush';
import { isAppleMobile, runRecordShortcut, SHORTCUT_RECORD } from '../../utils/recordAlarm';

type Geo = { kind: 'idle' | 'checking' | 'denied' } | { kind: 'done'; m: number };

/** 녹음 알림을 눌러 열렸을 때: 녹음 시작 버튼이 주인공, GPS는 보조(2026-12-05 소유자 "gps는 보조 수단")로 그 장소 근처인지 참고만 보여 주고(앱이 열린 뒤에만, 좌표는 저장·전송하지 않음) 녹음 시작 버튼을 보여 준다.
 *  마이크는 앱이 켜지 않는다. 녹음은 아이폰 단축어 '미니어리 녹음 시작'(음성 메모)이 한다 */
export function RecordNowModal({ info, onClose }: { info: RecordOpen; onClose: () => void }) {
  const hasSpot = info.lat !== undefined && info.lng !== undefined;
  const [geo, setGeo] = useState<Geo>({ kind: 'idle' });
  const check = (fresh = false) => {
    if (!hasSpot) return;
    if (!('geolocation' in navigator)) { setGeo({ kind: 'denied' }); return; }
    setGeo({ kind: 'checking' });
    navigator.geolocation.getCurrentPosition(
      p => setGeo({ kind: 'done', m: distanceM({ lat: p.coords.latitude, lng: p.coords.longitude }, { lat: info.lat!, lng: info.lng! }) }),
      () => setGeo({ kind: 'denied' }),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: fresh ? 0 : 30000 },
    );
  };
  // 2026-12-05 소유자 '누를 게 너무 많아': 알림을 눌러 열렸으면(아이폰) 녹음 단축어를 바로 실행한다. 안 열리면 아래 버튼으로
  const iphone = isAppleMobile();
  const [autoTried, setAutoTried] = useState(false);
  useEffect(() => { if (info.auto && iphone) { setAutoTried(true); runRecordShortcut(); } // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info.id]);
  useEffect(() => { check(); /* 열리면 한 번 */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info.id]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const near = geo.kind === 'done' && geo.m <= NEAR_M;
  const far = geo.kind === 'done' && geo.m > NEAR_M;
  return createPortal(<div className="fixed inset-0 z-[80] bg-black/40 flex items-end sm:items-center justify-center p-3" onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label="녹음할 시간" className="w-full max-w-sm rounded-2xl bg-white shadow-xl p-4 space-y-3" onClick={e => e.stopPropagation()}>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="w-10 h-10 shrink-0 rounded-full bg-app-accent-ink text-white flex items-center justify-center"><Mic className="w-5 h-5" /></span>
        <div className="min-w-0 flex-1"><p className="text-xs text-app-muted">녹음할 시간이에요</p><h2 className="text-base font-bold text-app-ink truncate">{info.title || '일정'}</h2>
          {info.place && <p className="flex items-center gap-1 text-xs text-app-muted"><MapPin aria-hidden="true" className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{info.place}</span></p>}</div>
        <button type="button" aria-label="닫기" className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-app-muted" onClick={onClose}><X className="w-5 h-5" /></button>
      </div>
      <div role="status" className={`rounded-xl border px-3 py-2.5 text-sm ${near ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-app-line bg-app-canvas text-app-ink'}`}>
        {!hasSpot && <p>{info.place ? `${info.place}에 있으면 녹음을 시작하세요.` : '그 자리에 있으면 녹음을 시작하세요.'}</p>}
        {hasSpot && geo.kind === 'checking' && <p className="flex items-center gap-2"><Navigation aria-hidden="true" className="w-4 h-4 animate-pulse" />지금 위치를 확인하는 중…</p>}
        {hasSpot && geo.kind === 'idle' && <p>위치를 확인하려면 아래를 눌러 주세요.</p>}
        {near && <p className="flex items-center gap-2 font-semibold"><CheckCircle2 aria-hidden="true" className="w-4 h-4 shrink-0" />지금 그 장소 근처예요 · {distanceText(geo.m)}</p>}
        {far && <p>그 장소에서 {distanceText(geo.m)} 떨어져 있어요 <span className="text-app-muted">(위치는 참고용이에요)</span></p>}
        {hasSpot && geo.kind === 'denied' && <p>위치는 확인하지 못했어요. 그 자리에 있으면 그냥 녹음을 시작하세요.</p>}
      </div>
      {iphone
        ? <button type="button" onClick={runRecordShortcut} className={`w-full min-h-11 rounded-xl font-semibold inline-flex items-center justify-center gap-2 bg-app-accent-ink text-white`}><Mic aria-hidden="true" className="w-4 h-4" />녹음 시작</button>
        : <p className="text-xs text-app-muted">휴대폰의 녹음 앱을 열어 녹음하세요.</p>}
      <div className="flex items-center justify-between gap-2 text-xs text-app-muted">
        {iphone ? <span>{autoTried ? '녹음 단축어를 바로 열었어요. 안 열렸으면 위 버튼을 눌러요.' : `단축어 ‘${SHORTCUT_RECORD}’가 음성 메모로 녹음해요.`} 단축어 화면만 열리면 ▶를 눌러요.</span> : <span />}
        {hasSpot && geo.kind !== 'checking' && <button type="button" className="shrink-0 underline underline-offset-2 min-h-8" onClick={() => check(true)}>위치 다시 확인</button>}
      </div>
    </div>
  </div>, document.body);
}
