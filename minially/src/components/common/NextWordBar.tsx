import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNextWordModel } from '../../hooks/useNextWord';
import { applyNextWord, recordNextWord, suggestNextWords } from '../../utils/nextWord';

type Field = HTMLInputElement | HTMLTextAreaElement;

/** 입력 칸 바로 위에 뜨는 다음 말 버튼(최대 3개). 칸에 커서가 있을 때만, 확실한 말이 있을 때만 보인다.
 *  누르면 커서 자리에 낱말과 띄어쓰기를 넣고, 키보드는 그대로 둔다 */
export function NextWordBar({ field, value, onChange, label = '다음 말 추천', className = '', hidden = false, below = false }: { field: React.RefObject<Field | null>; value: string; onChange: (next: string) => void; label?: string; className?: string; hidden?: boolean; /** 칸 아래에 붙인다(아래에 누를 것이 없는 칸, 2026-12-20 소유자 '다음 말 버튼 메모 칸 아래로') */ below?: boolean }) {
  const [focused, setFocused] = useState(false), [caret, setCaret] = useState(value.length);
  useEffect(() => {
    const el = field.current; if (!el) return;
    const sync = () => setCaret(el.selectionStart ?? el.value.length);
    const on = () => { setFocused(true); sync(); }, off = () => setFocused(false);
    if (document.activeElement === el) on();
    const events = ['select', 'keyup', 'input', 'click'] as const;
    el.addEventListener('focus', on); el.addEventListener('blur', off); events.forEach(e => el.addEventListener(e, sync));
    return () => { el.removeEventListener('focus', on); el.removeEventListener('blur', off); events.forEach(e => el.removeEventListener(e, sync)); };
  }, [field]);
  const model = useNextWordModel(focused && !hidden);
  const at = Math.min(caret, value.length);
  const suggestion = useMemo(() => model ? suggestNextWords(model, value.slice(0, at)) : { words: [], partial: '' }, [model, value, at]);
  const shownKey = useRef('');
  const key = suggestion.words.join('|');
  useEffect(() => { if (key && key !== shownKey.current) recordNextWord('shown'); shownKey.current = key; }, [key]);
  if (hidden || !focused || !suggestion.words.length) return null;
  const pick = (word: string) => {
    const el = field.current; const now = el?.selectionStart ?? at;
    const next = applyNextWord(value, Math.min(now, value.length), suggestion.partial, word);
    onChange(next.value); recordNextWord('used'); setCaret(next.caret);
    requestAnimationFrame(() => { const f = field.current; if (!f) return; f.focus({ preventScroll: true }); f.setSelectionRange(next.caret, next.caret); });
  };
  // 칸 위에 겹쳐 띄운다(자리를 차지하지 않음): 글자를 칠 때마다 칸이 아래로 밀리거나, 다른 단추를 누르는 순간 화면이 움직이지 않게
  if (below) return <div role="group" aria-label={label} data-next-word className={'mt-1 flex items-center gap-1.5 overflow-x-auto ' + className}>
    <NextWordLabel />
    {suggestion.words.map(word => <button key={word} type="button" onPointerDown={e => e.preventDefault()} onMouseDown={e => e.preventDefault()} onClick={() => pick(word)}
      className="shrink-0 min-h-8 max-w-[45%] truncate px-3 rounded-full border border-app-line bg-white text-sm text-app-ink hover:bg-app-soft active:bg-app-soft">{word}</button>)}
  </div>;
  return <div className="relative h-0 !m-0">
    <div role="group" aria-label={label} data-next-word className={'absolute bottom-1 left-0 right-0 z-20 flex items-center gap-1.5 overflow-x-auto rounded-xl bg-white/95 px-1 py-0.5 ' + className}>
      <NextWordLabel />
      {suggestion.words.map(word => <button key={word} type="button" onPointerDown={e => e.preventDefault()} onMouseDown={e => e.preventDefault()} onClick={() => pick(word)}
        className="shrink-0 min-h-8 max-w-[45%] truncate px-3 rounded-full border border-app-line bg-white text-sm text-app-ink hover:bg-app-soft active:bg-app-soft">{word}</button>)}
    </div>
  </div>;
}

/** 프리셋(분홍 네모)과 헷갈리지 않게 버튼 앞에 붙이는 작은 이름표 */
export function NextWordLabel() {
  return <span aria-hidden="true" className="shrink-0 text-xs text-app-muted">다음 말</span>;
}
