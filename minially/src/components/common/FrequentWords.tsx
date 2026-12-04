import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Preset, Schedule } from '../../types';
import { frequentTyped } from '../../utils/presetSuggest';
import { getTodayDateString } from '../../utils/dateHelpers';
import { phraseOrder } from '../../utils/phrases';

const KEY = 'minially.frequent.dismissed';
const readDismissed = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(-200) : []; } catch { return []; } };

/** ② 자주 적은 말(2026-12-04 소유자 "다 적은 걸로 나중에 프리셋 기능 탭에서"): 프리셋 없이 여러 번 직접 친 말을 프리셋 관리 맨 위에 접어서 보여 준다.
 *  '그만 묻기'는 이 기기에만 기억한다. 후보가 없으면 아무것도 그리지 않는다(기존 화면 그대로) */
export function FrequentWords({ presets, schedules, onSavePreset }: { presets: Preset[]; schedules: Schedule[]; onSavePreset: (p: Preset) => Promise<void> | void }) {
  const [dismissed, setDismissed] = useState(readDismissed);
  const [busy, setBusy] = useState(false), [done, setDone] = useState('');
  const words = useMemo(() => frequentTyped(presets, schedules, getTodayDateString(), dismissed), [presets, schedules, dismissed]);
  if (!words.length) return done ? <p role="status" className="text-xs text-app-muted mb-3">{done}</p> : null;
  const dismiss = (text: string) => { const next = [...dismissed, text]; setDismissed(next); try { localStorage.setItem(KEY, JSON.stringify(next.slice(-200))); } catch { /* 기억만 못 함 */ } };
  const add = async (text: string) => {
    if (busy) return; setBusy(true);
    try {
      const now = Date.now();
      await onSavePreset({ id: crypto.randomUUID(), text, type: 'title', isFavorite: false, usageCount: 0, createdAt: now, updatedAt: now, sortOrder: Math.max(0, ...presets.map(phraseOrder)) + 1 });
      setDone(`‘${text}’를 프리셋으로 만들었어요.`);
    } finally { setBusy(false); }
  };
  const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  return <details data-frequent-words className="mb-3 rounded-xl border border-app-line bg-app-canvas">
    <summary className="min-h-10 px-3 py-2 cursor-pointer text-sm font-semibold">자주 적은 말 <span className="text-app-muted font-normal">{words.length}개 · 프리셋으로 만들까요?</span></summary>
    <ul aria-label="자주 적은 말" className="px-3 pb-2">
      {words.map(w => <li key={w.text} className="flex items-center gap-2 py-1.5 border-t border-app-line">
        <span className="min-w-0 flex-1"><span className="block text-sm break-words">{w.text}</span><span className="block text-xs text-app-muted">{w.count}번 · 마지막 {md(w.last)}</span></span>
        <button type="button" className="shrink-0 min-h-8 px-2 rounded-lg text-xs text-app-muted" aria-label={`${w.text} 그만 묻기`} onClick={() => dismiss(w.text)}>그만 묻기</button>
        <button type="button" disabled={busy} className="shrink-0 min-h-8 px-2.5 rounded-lg bg-app-soft text-app-accent-ink text-xs font-semibold flex items-center gap-1 disabled:opacity-50" aria-label={`${w.text} 프리셋으로 만들기`} onClick={() => void add(w.text)}><Plus aria-hidden="true" className="w-3.5 h-3.5" />프리셋</button>
      </li>)}
    </ul>
    {done && <p role="status" className="px-3 pb-2 text-xs text-app-muted">{done}</p>}
  </details>;
}
