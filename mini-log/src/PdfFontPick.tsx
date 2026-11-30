import { useEffect, useState } from 'react';
import { fontFamily, listFonts, loadFont, type MyFont } from './myFonts';

// PDF 제목 글씨체(월간 보고·제안서): 내 글씨체(같이 쓰는 것 포함)를 고르면 PDF 큰 제목에 쓴다. 이 기기에 기억.
const KEY = 'minilog.pdfFont';
const read = () => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } };
const apply = (family: string | null) => {
  if (family) document.documentElement.style.setProperty('--pdf-title-font', `"${family}", ${getComputedStyle(document.body).fontFamily}`); // 없는 글자는 앱 기본 글씨로
  else document.documentElement.style.removeProperty('--pdf-title-font');
};

export function PdfFontPick() {
  const [fonts, setFonts] = useState<MyFont[]>([]);
  const [font, setFont] = useState(read);
  const [failed, setFailed] = useState(false);
  useEffect(() => { void listFonts().then(setFonts); }, []);
  useEffect(() => {
    let alive = true;
    try { if (font) localStorage.setItem(KEY, font); else localStorage.removeItem(KEY); } catch { /* 기억만 못 함 */ }
    if (!font) { apply(null); setFailed(false); return; }
    void loadFont(font).then(ok => { if (!alive) return; setFailed(!ok); apply(ok ? fontFamily(font) : null); });
    return () => { alive = false; };
  }, [font]);
  useEffect(() => () => apply(null), []);
  if (!fonts.length) return null;
  const known = fonts.some(f => f.id === font);
  return (
    <div className="pdf-font no-print" role="radiogroup" aria-label="PDF 제목 글씨체">
      <span className="small muted">제목 글씨체</span>
      <button type="button" role="radio" className="chip-btn" aria-pressed={!font || !known} aria-checked={!font || !known} onClick={() => setFont('')}>기본</button>
      {fonts.map(f => <button key={f.id} type="button" role="radio" className="chip-btn" aria-pressed={font === f.id} aria-checked={font === f.id} onClick={() => setFont(f.id)}>{f.name}</button>)}
      {failed && <span className="error small">이 글씨체를 못 읽어 기본 글씨로 보여요.</span>}
    </div>
  );
}
