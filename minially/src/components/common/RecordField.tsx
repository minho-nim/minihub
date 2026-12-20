import React, { useEffect, useState } from 'react';
import { Crosshair, MapPin, Mic, Search, X } from 'lucide-react';
import type { RecordPlace } from '../../utils/recordDue';
import { syncEngine } from '../../sync/syncEngine';
import { currentSubscription } from '../../utils/recordPush';

interface Found { name: string; address: string; lat: number; lng: number }

/** 일정 창의 '녹음 알림'(시간 있는 일정만). 켜면 시작 시각에 녹음하라는 알림이 오고, 알림을 열면 그 장소 근처인지 확인한다.
 *  장소는 이름·주소로 찾거나(OpenStreetMap) '지금 여기'로 잡는다. 장소 없이 켜도 된다(시각만 알림) */
export function RecordField({ value, onChange, allDay, bare = false, compact = false }: { value: RecordPlace | null; onChange: (v: RecordPlace | null) => void; allDay: boolean; /** 켜고 끄기는 바깥 버튼이 맡을 때(할 일 창 마이크) */ bare?: boolean; /** 일정 창(2026-12-20 소유자 '녹음 알림 한 줄로'): 꺼져 있으면 상자 없이 체크 한 줄, 설명은 화면 읽기용으로만 */ compact?: boolean }) {
  const [q, setQ] = useState(''), [found, setFound] = useState<Found[] | null>(null), [busy, setBusy] = useState(''), [msg, setMsg] = useState('');
  // 5(2026-12-05 소유자 '장소는 일정 이름에 있을 듯'): 장소 칸은 접어 두고 눌러야 연다
  const [placeOpen, setPlaceOpen] = useState(false);
  // 이 기기에서 알림을 아직 안 켰으면 켜는 법 위치를 알려 준다
  const [pushOff, setPushOff] = useState(false);
  const on0 = !!value;
  useEffect(() => { if (!on0) return; let alive = true; currentSubscription().then(s => { if (alive) setPushOff(!s); }).catch(() => { if (alive) setPushOff(true); }); return () => { alive = false; }; }, [on0]);
  if (allDay) return null;
  const on = !!value;
  const code = syncEngine.code;
  const search = async () => {
    const text = q.trim();
    if (text.length < 2) { setMsg('장소 이름이나 주소를 두 글자 넘게 적어 주세요.'); return; }
    if (!code) { setMsg('장소 찾기는 로그인(동기화)한 뒤에 돼요. 지금은 이름만 적어 둘게요.'); onChange({ place: text.slice(0, 60) }); return; }
    setBusy('search'); setMsg(''); setFound(null);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/geocode?q=${encodeURIComponent(text)}`, { headers: { authorization: `Bearer ${code}` }, cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg(body.error || '장소를 찾지 못했어요.'); return; }
      const items = (body.items ?? []) as Found[];
      setFound(items);
      if (!items.length) setMsg('찾은 곳이 없어요. 주소로 다시 찾거나, 그 자리에서 ‘지금 여기’를 눌러 주세요.');
    } catch { setMsg('인터넷에 연결되어 있지 않아요.'); }
    finally { setBusy(''); }
  };
  const here = () => {
    if (!('geolocation' in navigator)) { setMsg('이 기기에서는 위치를 쓸 수 없어요.'); return; }
    setBusy('here'); setMsg('');
    navigator.geolocation.getCurrentPosition(p => {
      setBusy('');
      onChange({ place: (value?.place || q.trim() || '지금 있는 곳').slice(0, 60), lat: Math.round(p.coords.latitude * 1e6) / 1e6, lng: Math.round(p.coords.longitude * 1e6) / 1e6 });
      setFound(null);
    }, () => { setBusy(''); setMsg('위치를 받지 못했어요. 아이폰 설정 → 개인정보 보호 → 위치 서비스에서 미니어리(사파리)를 허용해 주세요.'); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  };
  const btn = 'min-h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0';
  // A(2026-12-05 소유자): 위치를 잡으면 찾기 줄은 접는다(× 눌러 지우면 다시 보임)
  const located = value?.lat !== undefined;
  const boxed = bare ? 'space-y-2' : compact && !on ? '' : 'rounded-xl border border-app-line bg-app-canvas px-3 py-2 space-y-2';
  return <div data-record-alarm className={boxed}>
    {!bare && <label className={compact ? 'flex items-center gap-2 min-h-9 cursor-pointer' : 'flex items-start gap-2 min-h-9 cursor-pointer'}>
      <input type="checkbox" className={compact ? '' : 'mt-1'} checked={on} onChange={e => { onChange(e.target.checked ? {} : null); setFound(null); setMsg(''); }} />
      <span className="min-w-0 flex-1"><span className="flex items-center gap-1 text-xs font-semibold text-app-ink"><Mic aria-hidden="true" className="w-3.5 h-3.5" />녹음 알림</span>
        <span className={compact ? 'sr-only' : 'block text-xs text-app-muted'}>시작 시각에 ‘녹음 시작’ 알림이 와요.</span></span>
    </label>}
    {on && <>
      {pushOff && <p className="text-xs text-app-muted">이 기기는 아직 알림이 꺼져 있어요. 켜는 법: 설정 › 달력 › 녹음 알림</p>}
      {!(value?.place || value?.lat !== undefined) && !placeOpen
        ? <button type="button" className="min-h-9 inline-flex items-center gap-1.5 text-xs font-semibold text-app-accent-ink" onClick={() => setPlaceOpen(true)}><MapPin aria-hidden="true" className="w-3.5 h-3.5" />장소 넣기(선택)</button>
        : <>
      {value?.place || value?.lat !== undefined
        ? <div className="flex items-center gap-2 rounded-lg bg-white border border-app-line px-2 py-1.5">
            <MapPin aria-hidden="true" className="w-4 h-4 shrink-0 text-app-accent-ink" />
            <span className="min-w-0 flex-1 text-xs"><b className="block truncate text-app-ink">{value.place || '고른 위치'}</b><span className="block text-app-muted">{value.lat !== undefined ? '위치 참고 가능' : '이름만(위치 확인 없음)'}</span></span>
            <button type="button" aria-label="녹음 장소 지우기" className="w-8 h-8 rounded-full flex items-center justify-center text-app-muted" onClick={() => onChange({})}><X className="w-4 h-4" /></button>
          </div>
        : <p className="text-xs text-app-muted">장소는 선택이에요. 적어 두면 알림에 함께 보이고, 위치를 잡으면 근처인지 참고로 알려 드려요.</p>}
      {!located && <div className="flex gap-2">
        <input value={q} onChange={e => setQ(e.target.value.slice(0, 100))} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void search(); } }} aria-label="녹음 장소 찾기" placeholder="장소 이름·주소" className="min-w-0 flex-1 min-h-9 px-2 rounded-lg border border-app-line bg-white text-app-ink text-sm" />
        <button type="button" className={btn + ' bg-app-accent-ink text-white'} onClick={() => void search()} disabled={!!busy}><Search aria-hidden="true" className="w-3.5 h-3.5" />{busy === 'search' ? '찾는 중' : '찾기'}</button>
        <button type="button" className={btn + ' bg-white border border-app-line text-app-ink'} onClick={here} disabled={!!busy}><Crosshair aria-hidden="true" className="w-3.5 h-3.5" />{busy === 'here' ? '확인 중' : '지금 여기'}</button>
      </div>}
      {found && found.length > 0 && <ul aria-label="찾은 장소" className="rounded-lg border border-app-line bg-white divide-y divide-app-line overflow-hidden">
        {found.map((f, i) => <li key={i}><button type="button" className="w-full text-left px-2 py-1.5 min-h-10 text-xs" onClick={() => { onChange({ place: f.name.slice(0, 60), lat: f.lat, lng: f.lng }); setFound(null); setQ(''); }}>
          <b className="block truncate text-app-ink">{f.name}</b><span className="block truncate text-app-muted">{f.address}</span></button></li>)}
      </ul>}
      </>}
      {msg && <p role="status" className="text-xs text-app-muted">{msg}</p>}
    </>}
  </div>;
}
