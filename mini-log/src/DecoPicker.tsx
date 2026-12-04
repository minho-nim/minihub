import { useEffect, useRef, useState } from 'react';
import { KIT, kitFamily, loadKit } from './fontKit';
import { DECOS, drawDecoText, type Deco } from './textDeco';

// 글자 꾸미기 고르기(썸네일·사진 고치기 공용). 펼칠 때만 글씨체를 불러와 작은 견본을 그린다(앱 첫 화면 무게는 그대로).
export function DecoPicker({ value, onPick, font, onFont }: { value?: string; onPick: (id: string | null) => void; font?: string; onFont?: (key: `kit:${string}`) => void }) {
  const [open, setOpen] = useState(!!value);
  // 꾸미기가 들어간 글자(AI 시안 등)를 고르면 펼쳐서 보여 준다
  useEffect(() => { if (value) setOpen(true); }, [value]);
  return (
    <details className="deco-pick" open={open} onToggle={e => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="small">글자 꾸미기 <span className="muted">(자막 레시피 {DECOS.length}가지 · 무료 글씨체 {KIT.length}개)</span></summary>
      {open && <>
        <div className="deco-grid" role="group" aria-label="글자 꾸미기">
          <button type="button" className="deco-item" aria-pressed={!value} onClick={() => onPick(null)}><span className="deco-none">꾸미기 없음</span></button>
          {DECOS.map(d => <Swatch key={d.id} d={d} on={value === d.id} onPick={() => onPick(d.id)} />)}
        </div>
        {onFont && (
          <label className="small deco-font">무료 글씨체 모음
            <select className="input" value={font?.startsWith('kit:') ? font.slice(4) : ''} onChange={e => { if (e.target.value) onFont(`kit:${e.target.value}`); }}>
              <option value="">글씨체 고르기</option>
              {KIT.map(f => <option key={f.id} value={f.id}>{f.name} · {f.kind}</option>)}
            </select>
          </label>
        )}
        <p className="muted small" style={{ margin: 0 }}>캡컷 자막 레시피(오뜨)의 글씨체와 색·획·그림자 값을 옮겼어요. 글씨체는 모두 상업용 무료예요.</p>
      </>}
    </details>
  );
}

function Swatch({ d, on, onPick }: { d: Deco; on: boolean; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const font = KIT.find(f => f.id === d.font);
  useEffect(() => {
    let alive = true;
    const draw = () => {
      const c = ref.current?.getContext('2d');
      if (!c || !alive) return;
      const W = 300, H = 120, size = 54;
      c.clearRect(0, 0, W, H);
      const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#9FB4C7'); g.addColorStop(1, '#6E7F8F');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.font = `400 ${size}px "${kitFamily(d.font)}", sans-serif`; c.textBaseline = 'middle';
      c.letterSpacing = d.ls ? `${Math.round(d.ls * size)}px` : '0px';
      const a = '오늘 ', b = '기록';
      const wa = c.measureText(a).width, wb = c.measureText(b).width;
      const x = (W - wa - wb) / 2;
      drawDecoText(c, d, a, x, H / 2, size, wa, false, d.color);
      drawDecoText(c, d, b, x + wa, H / 2, size, wb, true, d.accentColor ?? d.color);
    };
    draw();
    void loadKit(d.font).then(draw);
    return () => { alive = false; };
  }, [d]);
  return (
    <button type="button" className="deco-item" aria-pressed={on} onClick={onPick} title={d.note}>
      <canvas ref={ref} width={300} height={120} aria-hidden="true" />
      <span className="small"><b>{d.name}</b><br /><span className="muted">{font?.name ?? ''}</span></span>
    </button>
  );
}
