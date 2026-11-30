import { useState } from 'react';

/** '더 내 스타일로' 알림(소유자 결정 2026-11-30, 시안 2A): 고친 원고가 5개 쌓이면 첫 화면에 한 줄. '나중에'는 다음 5개까지 숨긴다(이 기기에 기억). */
export const REFINE_EVERY = 5;
const KEY = 'minilog-style-nudge';
/** 첫 화면에서 누르면 문체 화면이 열리자마자 다듬은 안을 만든다 */
export const refineIntent = { now: false };

const read = () => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } };

export function StyleNudge({ count, onOpen }: { count: number; onOpen: () => void }) {
  const [snoozed, setSnoozed] = useState(read);
  const level = Math.floor(count / REFINE_EVERY);
  if (level < 1 || level <= snoozed) return null;
  const later = () => { try { localStorage.setItem(KEY, String(level)); } catch { /* 저장이 막혀도 이번만 숨김 */ } setSnoozed(level); };
  return (
    <section className="card style-nudge" aria-label="문체 다시 맞추기">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="nudge-ic"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
      <div className="nudge-t">
        <b>고친 원고 {count}개가 쌓였어요</b>
        <span className="muted small">AI 초안에서 자주 고친 곳을 보고 내 문체를 바꿀 안을 만들어요. 적용은 직접 눌러야 돼요.</span>
      </div>
      <div className="nudge-act">
        <button type="button" className="btn primary small" onClick={() => { refineIntent.now = true; onOpen(); }}>문체 다시 맞추기</button>
        <button type="button" className="btn ghost small" onClick={later}>나중에</button>
      </div>
    </section>
  );
}
