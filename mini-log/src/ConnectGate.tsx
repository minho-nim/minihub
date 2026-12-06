import { useState, type ReactNode } from 'react';

// ④ 연결 먼저 화면(2026-12-05 소유자 '12345 ㄱ'): 연결이 없는 기능은 입력 칸 대신 '무엇을 해 주는지·순서·연결하러 가기/나중에' 카드를 먼저 보인다.
// '연결하러 가기'는 그 자리의 연결 칸을 펴거나(onGo가 없을 때) 설정으로 간다. '나중에'는 이 기기에 기억하고 한 줄 안내로 줄인다.
const LATER_KEY = 'minilog.gate.later';
const readLater = (): string[] => { try { const v = JSON.parse(localStorage.getItem(LATER_KEY) ?? '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; } catch { return []; } };
const writeLater = (ids: string[]) => { try { localStorage.setItem(LATER_KEY, JSON.stringify([...new Set(ids)].slice(-20))); } catch { /* 이 기기 기억만 못 함 */ } };
/** 시험 도우미가 켜 두면 예전처럼 연결 칸을 바로 보인다(기능 시험이 카드를 거치지 않게) */
const skipGates = () => { try { return localStorage.getItem('minilog.gate.skip') === '1'; } catch { return false; } };

export function ConnectGate({ id, title, what, steps, connected, onGo, goLabel = '연결하러 가기', compact = false, children }: {
  /** '나중에' 기억 이름 */ id: string;
  /** 무엇을 연결하나(예: 구글 캘린더) */ title: string;
  /** 연결하면 무엇을 해 주는지 한 줄 */ what: string;
  /** 연결 순서(2~4줄) */ steps: string[];
  /** null이면 아직 모름(아무것도 안 보임), true면 그대로 children */ connected: boolean | null;
  /** 있으면 설정 등 다른 곳으로 보낸다. 없으면 이 자리에서 children(연결 칸)을 편다 */ onGo?: () => void;
  goLabel?: string;
  /** 처음부터 한 줄 안내로(오늘 화면처럼 이 사람이 직접 연결할 수 없는 곳) */ compact?: boolean;
  children?: ReactNode;
}) {
  const [mode, setMode] = useState<'gate' | 'open' | 'later'>(() => (compact || readLater().includes(id) ? 'later' : 'gate'));
  if (connected === null) return null;
  if (connected || mode === 'open' || skipGates()) return <>{children}</>;
  const go = () => { if (onGo) onGo(); else setMode('open'); };
  if (mode === 'later') return (
    <p className="gate-line small" role="note">
      <span><b>{title}</b> 연결 전이에요 · {what}</span>
      <button type="button" className="link-btn small" onClick={go} aria-label={`${title} ${goLabel}`}>{goLabel} →</button>
    </p>
  );
  return (
    <section className="card gate" aria-label={`${title} 연결`}>
      <span className="gate-tag">연결 먼저</span>
      <h2 className="step-title">{title}</h2>
      <p className="small" style={{ margin: 0 }}>{what}</p>
      <ol className="gate-steps small">{steps.map(s => <li key={s}>{s}</li>)}</ol>
      <div className="ai-row">
        <button type="button" className="btn primary" onClick={go} aria-label={`${title} ${goLabel}`}>{goLabel}</button>
        <button type="button" className="btn ghost" onClick={() => { writeLater([...readLater(), id]); setMode('later'); }} aria-label={`${title} 나중에`}>나중에</button>
      </div>
    </section>
  );
}
