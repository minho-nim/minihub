// 다음 말 추천에 쓸 내 글 모음. App이 일정·메모를 넘겨 주면, 입력 칸들이 같은 모델을 함께 쓴다(이 기기 안에서만).
import { useSyncExternalStore } from 'react';
import type { Note, Schedule } from '../types';
import { buildNextWordModel, type NextWordModel } from '../utils/nextWord';

let schedules: Schedule[] = [], notes: Note[] = [];
let model: NextWordModel | null = null;
const listeners = new Set<() => void>();

/** App에서 일정·메모가 바뀔 때 부른다. 모델은 처음 쓸 때 다시 만든다 */
export function setNextWordSources(nextSchedules: Schedule[], nextNotes: Note[]) {
  if (nextSchedules === schedules && nextNotes === notes) return;
  schedules = nextSchedules; notes = nextNotes; model = null;
  listeners.forEach(l => l());
}

function* texts() {
  const recent = [...schedules].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 3000);
  for (const s of recent) { yield s.title; if (s.memo) yield s.memo; }
  for (const n of notes) if (!n.deletedAt) { yield n.title; yield n.body; }
}

function current() { return model ??= buildNextWordModel(texts()); }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
let version = 0; listeners.add(() => { version += 1; });

/** 지금 모델(일정·메모가 바뀌면 새로 만든다) */
export function useNextWordModel(enabled = true): NextWordModel | null {
  useSyncExternalStore(subscribe, () => version);
  return enabled ? current() : null;
}
