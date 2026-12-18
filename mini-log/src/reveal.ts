// 한 단계씩 보기에서 다른 단계에 있는 칸으로 가야 할 때(점검의 '고치기'가 사진 칸을 가리키는 것처럼):
// 그 칸이 든 단계로 넘기고, 접힌 칸이면 연 뒤에 그 칸으로 데려간다(2026-12-18 사용성 훑기).
export const STEP_EVENT = 'minilog-step';

export function reveal(el: HTMLElement | null, then?: (el: HTMLElement) => void) {
  if (!el) return;
  el.closest('details')?.setAttribute('open', '');
  const box = el.closest<HTMLElement>('[data-wstep]');
  const hidden = el.offsetParent === null;
  if (hidden && box?.dataset.wstep) {
    const step = Number(box.dataset.wstep.split(' ')[0]);
    if (Number.isFinite(step)) window.dispatchEvent(new CustomEvent(STEP_EVENT, { detail: step }));
  }
  const go = () => { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); then?.(el); };
  if (hidden) window.setTimeout(go, 80); else go();
}
