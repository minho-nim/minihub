import { useState } from 'react';
import { saveUiPrefs, uiPrefs } from './uiPrefs';
import { Modal } from './Modal';
import { Tomong } from './Tomong';

// 11개 고치기 ⑨(2026-12-06): 위 '첫 글 쓰기'가 주황 버튼 하나라 여기 버튼은 모두 보통 버튼
// 첫 안내 3단계: U1-B(2026-12-06 소유자) 원고가 하나도 없을 때 처음 한 번 창으로 띄운다(휴대폰·PC 같음). 닫거나 첫 원고를 시작하면 다시 안 뜬다.
// '다 봤어요'·'건너뛰기'는 계정에 기억해 어느 기기에서든 다시 보이지 않는다(원고를 하나 만들어도 사라진다).
const KEY = 'minilog.firstSteps';
const STEPS = [
  { title: '원고를 하나 시작해요', body: '사진을 올리고, 직접 겪은 내용을 몇 줄 적으면 AI가 초안을 써요. 겪지 않은 내용은 지어내지 않고 [작성자 확인 필요]로 비워 둬요.' },
  { title: '밑줄을 따라 다듬어요', body: '본문 위 물결 밑줄과 오른쪽 원고 점검이 고칠 곳을 알려 줘요. ‘다음 문제’를 누르면 그 문장으로 바로 가요.' },
  { title: '올릴 날을 정하고 직접 올려요', body: '캘린더에 게시일을 잡고, 협찬은 마감일과 금액을 적어 두세요. 글은 미니로그가 대신 올리지 않아요. 복사해서 직접 올려요.' },
];

export function FirstSteps({ onNew }: { onNew: () => void }) {
  const [step, setStep] = useState(0);
  // 시험은 다른 화면을 가리지 않게 끈다(minilog.intro.off, 첫 안내 시험만 켬)
  const [hidden, setHidden] = useState(() => { try { if (localStorage.getItem('minilog.intro.off') === '1') return true; } catch { /* 없음 */ } const p = uiPrefs(); if (p) return p.steps_done; try { return localStorage.getItem(KEY) === 'done'; } catch { return false; } });
  if (hidden) return null;
  const done = () => { try { localStorage.setItem(KEY, 'done'); } catch { /* 기억 못 해도 됨 */ } setHidden(true); saveUiPrefs({ steps_done: true }).catch(() => { /* 다음에 다시 */ }); };
  const s = STEPS[step];
  return (
    <Modal title="미니로그 시작하기" onClose={done} className="first-steps-modal">
    <section className="first-steps" aria-labelledby="fs-title">
      <div className="fs-hero" aria-hidden="true"><Tomong kind="minilog" size={72} /></div>
      <ol className="fs-dots" aria-label={`첫 안내 ${STEPS.length}단계 중 ${step + 1}단계`}>
        {STEPS.map((x, i) => <li key={x.title} aria-current={i === step ? 'step' : undefined}><button type="button" aria-label={`${i + 1}단계: ${x.title}`} onClick={() => setStep(i)}>{i + 1}</button></li>)}
      </ol>
      <h2 id="fs-title" className="fs-title">{s.title}</h2>
      <p className="fs-body small">{s.body}</p>
      {step === 0 && <button type="button" className="btn primary fs-start" onClick={() => { done(); onNew(); }}>첫 원고 시작하기</button>}
      {/* 단계를 넘겨도 버튼 자리는 그대로: 왼쪽 이전 · 가운데 건너뛰기 · 오른쪽 다음(마지막은 다 봤어요) */}
      <div className="fs-actions">
        <button type="button" className="btn ghost" onClick={() => setStep(step - 1)} disabled={step === 0} style={{ visibility: step === 0 ? 'hidden' : 'visible' }}>← 이전</button>
        <button type="button" className="btn ghost" onClick={done} style={{ visibility: step < STEPS.length - 1 ? 'visible' : 'hidden' }}>건너뛰기</button>
        {step < STEPS.length - 1
          ? <button type="button" className="btn" onClick={() => setStep(step + 1)}>다음 안내</button>
          : <button type="button" className="btn" onClick={done}>다 봤어요</button>}
      </div>
    </section>
    </Modal>
  );
}
