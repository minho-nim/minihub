import React from 'react';

/** 시작 시각의 1시간 뒤(2026-12-05 소유자 '시작을 고르면 끝은 1시간 뒤로'). 자정을 넘으면 23:55에서 멈춘다(하루 안 일정) */
export function hourAfter(start: string) {
  const [h, m] = start.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return start;
  const t = Math.min(h * 60 + m + 60, 23 * 60 + 55);
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
}

export function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [hour = '09', minute = '00'] = value.split(':');
  const minutes = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));
  const legacy = !minutes.includes(minute);
  return <div role="group" aria-label={label} className="flex items-center gap-1 w-full min-w-0">
    <select aria-label={label + ' 시'} value={hour} onChange={e => onChange(e.target.value + ':' + String(Math.floor(Number(minute) / 5) * 5).padStart(2, '0'))} className="min-w-0 flex-1 bg-transparent text-sm text-app-ink focus:outline-none">
      {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map(h => <option key={h} value={h}>{h}</option>)}
    </select><span aria-hidden="true">:</span>
    <select aria-label={label + ' 분'} value={minute} onChange={e => onChange(hour + ':' + e.target.value)} className="min-w-0 flex-1 bg-transparent text-sm text-app-ink focus:outline-none">
      {legacy && <option value={minute}>{minute}분 (기존)</option>}{minutes.map(m => <option key={m} value={m}>{m}</option>)}
    </select>
  </div>;
}
