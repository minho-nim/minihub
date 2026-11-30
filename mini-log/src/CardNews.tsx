import { useEffect, useRef, useState } from 'react';
import { fontFamily, listFonts, loadFont, type MyFont } from './myFonts';
import { cardSlides } from './publishKit';
import { autoMask, cutFor, fitsImage, loadMask, saveMask } from './thumbCutout';

/** 오려낸 사진(배경 투명) + 제품이 차지한 곳(원본 px) */
export type Cut = { img: CanvasImageSource; bbox: { x: number; y: number; w: number; h: number } };

// 카드뉴스(4:5, 1080×1350): 원고에서 장마다 글을 뽑아 두고 고쳐 쓴 뒤 JPG로 받는다. 브라우저에서만 그린다(서버 저장·AI 비용 없음).
// 모양 3가지(소유자 참고 2026-11-29, 인스타 게시물):
//  · 블로그형: 흰 바탕에 사진 1~2장 + 아래 가운데 작은 글. 첫 장은 사진 꽉 + 아래 어둡게 + 태그 칩 + 큰 제목
//  · 여행형: 사진 꽉 + 반투명 회색 말풍선 글 + 왼쪽 아래 번호 이름표 + (골랐으면) 오른쪽 아래 작은 사진. 첫 장은 흰 상자 제목
//  · 글 카드: 사진 없이 글만(밝게·어둡게)
const W = 1080, H = 1350;
const BASE_FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
/** 카드 글씨체: 기본, 또는 내 글씨체(같이 쓰는 것 포함). 화면에서 고르면 바뀐다 */
let FONT = BASE_FONT;
export const setCardFont = (family: string | null) => { FONT = family ? `"${family}", ${BASE_FONT}` : BASE_FONT; };
const THEMES = [{ name: '밝게', bg: '#FFF7EE', fg: '#2B2420', accent: '#E86A4A' }, { name: '어둡게', bg: '#2B2420', fg: '#FFF7EE', accent: '#F2B66D' }] as const;
export type CardStyle = 'blog' | 'trip' | 'text';
const STYLES: [CardStyle, string][] = [['blog', '블로그형(사진+아래 글)'], ['trip', '여행형(사진 위 말풍선)'], ['text', '글 카드']];
type Img = HTMLImageElement | null;

/** 띄어쓰기 단위로 줄을 나누고, 한 낱말이 너무 길면 글자 단위로 자른다 */
export function wrap(measure: (t: string) => number, text: string, max: number) {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/(\s+)/).filter(Boolean)) {
      if (measure(line + word) <= max) { line += word; continue; }
      if (line.trim()) out.push(line.trimEnd());
      line = /^\s+$/.test(word) ? '' : word;
      while (measure(line) > max && line.length > 1) { // 긴 낱말은 글자 단위로
        let cut = line.length - 1;
        while (cut > 1 && measure(line.slice(0, cut)) > max) cut--;
        out.push(line.slice(0, cut)); line = line.slice(cut);
      }
    }
    out.push(line.trimEnd());
  }
  return out;
}

/** 사진을 상자에 꽉 채워(가운데 기준 자르기) 둥근 모서리로 그린다 */
function photoIn(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, r = 0) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
  ctx.save();
  if (r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.clip(); }
  else { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}
/** 둥근 상자 + 글(여러 줄). align: 상자의 x가 왼쪽 끝인지 오른쪽 끝인지 */
function labelBox(ctx: CanvasRenderingContext2D, lines: string[], x: number, y: number, o: { size: number; bg: string; fg: string; weight?: number; pad?: number; r?: number; right?: boolean }) {
  if (!lines.length) return 0;
  const pad = o.pad ?? o.size * 0.55, lh = o.size * 1.3;
  ctx.font = `${o.weight ?? 800} ${o.size}px ${FONT}`;
  const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + pad * 2, h = lh * lines.length + pad * 1.2;
  const left = o.right ? x - w : x;
  ctx.fillStyle = o.bg; ctx.beginPath(); ctx.roundRect(left, y, w, h, o.r ?? 18); ctx.fill();
  ctx.fillStyle = o.fg; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, left + pad, y + pad * 0.6 + lh * (i + 0.5)));
  return h;
}

export function drawCard(ctx: CanvasRenderingContext2D, text: string, index: number, total: number, theme: (typeof THEMES)[number], photo: Img) {
  ctx.fillStyle = theme.bg; ctx.fillRect(0, 0, W, H);
  const cover = index === 0;
  if (cover && photo) { // 표지: 사진을 꽉 채우고 아래를 어둡게
    photoIn(ctx, photo, 0, 0, W, H);
    const g = ctx.createLinearGradient(0, H * 0.35, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.75)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  const fg = cover && photo ? '#FFFFFF' : theme.fg;
  ctx.fillStyle = theme.accent; ctx.font = `700 40px ${FONT}`; ctx.textBaseline = 'top';
  ctx.fillText(`${index + 1} / ${total}`, 90, 90);
  ctx.fillStyle = fg;
  // 첫 줄(제목)은 크게, 나머지는 작게 — 각자 자기 글자 크기로 줄을 나눈다
  const [head, ...rest] = (text || ' ').split('\n');
  const big = `800 ${cover ? 104 : 84}px ${FONT}`;
  const small = `500 60px ${FONT}`;
  ctx.font = big;
  const heads = wrap(t => ctx.measureText(t).width, head, W - 180).slice(0, cover || !rest.join('').trim() ? 6 : 3);
  ctx.font = small;
  const bodies = cover ? [] : wrap(t => ctx.measureText(t).width, rest.join('\n'), W - 180).filter((l, i, a) => l || (i > 0 && i < a.length - 1)).slice(0, 9);
  const hl = cover ? 130 : 108, bl = 86, gap = bodies.length ? 30 : 0;
  const height = heads.length * hl + gap + bodies.length * bl;
  let y = cover ? H - 160 - height : (H - height) / 2;
  ctx.font = big; for (const l of heads) { ctx.fillText(l, 90, y); y += hl; }
  y += gap;
  ctx.font = small; for (const l of bodies) { ctx.fillText(l, 90, y); y += bl; }
}

/** 블로그형: 첫 장은 사진 꽉 + 아래 어둡게 + 태그 칩 + 큰 제목, 다음 장은 흰 바탕에 사진 1~2장 + 아래 가운데 글 */
export function drawBlogCard(ctx: CanvasRenderingContext2D, text: string, index: number, photos: Img[], tags: string[]) {
  const [a, b] = photos;
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  if (index === 0) {
    ctx.fillStyle = '#2B2420'; ctx.fillRect(0, 0, W, H);
    if (a) photoIn(ctx, a, 0, 0, W, H);
    const g = ctx.createLinearGradient(0, H * 0.4, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.85)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.font = `800 92px ${FONT}`;
    const lines = wrap(t => ctx.measureText(t).width, (text || ' ').split('\n').join(' '), W - 170).slice(0, 3);
    let y = H - 120 - (lines.length - 1) * 112;
    // 태그 칩(최대 3개)을 제목 위 왼쪽 줄에
    let x = 85;
    ctx.font = `700 32px ${FONT}`;
    for (const t of tags.slice(0, 3)) {
      const label = `#${t}`, w = ctx.measureText(label).width + 40;
      if (x + w > W - 85) break;
      ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.roundRect(x, y - 92 - 70, w, 54, 27); ctx.fill();
      ctx.fillStyle = '#1C1C22'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + 20, y - 92 - 43); ctx.textBaseline = 'alphabetic';
      x += w + 14;
    }
    ctx.fillStyle = '#FFFFFF'; ctx.font = `800 92px ${FONT}`;
    for (const l of lines) { ctx.fillText(l, 85, y); y += 112; }
    return;
  }
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
  let bottom = 120;
  if (a && b) { photoIn(ctx, a, 70, 130, 455, 640); photoIn(ctx, b, 555, 180, 455, 640); bottom = 820; }
  else if (a) { photoIn(ctx, a, 150, 110, 780, 780); bottom = 890; }
  ctx.fillStyle = '#2B2420'; ctx.textAlign = 'center'; ctx.font = `500 40px ${FONT}`;
  const lines = wrap(t => ctx.measureText(t).width, text || ' ', W - 220).slice(0, a ? 7 : 16);
  let y = a ? bottom + 110 : (H - lines.length * 62) / 2 + 40;
  for (const l of lines) { ctx.fillText(l, W / 2, y); y += 62; }
  ctx.textAlign = 'left';
}

/** 여행형: 사진 꽉 + 반투명 말풍선 글 + 왼쪽 아래 번호 이름표 + 오른쪽 아래 작은 사진. 첫 장은 흰 상자 제목 */
export function drawTripCard(ctx: CanvasRenderingContext2D, text: string, index: number, photos: Img[], cuts: (Cut | null)[] = []) {
  const [a, b] = photos;
  ctx.fillStyle = '#1C1C22'; ctx.fillRect(0, 0, W, H);
  if (a) photoIn(ctx, a, 0, 0, W, H);
  ctx.textAlign = 'left';
  const gray = 'rgba(232,232,234,0.9)';
  if (index === 0) {
    ctx.font = `800 60px ${FONT}`;
    const lines = wrap(t => ctx.measureText(t).width, (text || ' ').split('\n').join(' '), W - 220).slice(0, 3);
    // 콜라주: 오려낸 음식들을 정해 둔 자리에 흩어 놓는다(살짝 기울이고 그림자). 오려낸 게 없으면 둘째 사진을 작게
    const live = cuts.filter((c): c is Cut => !!c);
    if (live.length) COLLAGE.slice(0, live.length).forEach((slot, i) => drawCut(ctx, live[i], slot));
    else if (b) photoIn(ctx, b, 70, H - 500, 340, 420, 26);
    labelBox(ctx, lines, W - 70, 120, { size: 60, bg: '#FFFFFF', fg: '#111111', right: true, r: 4, pad: 22 });
    return;
  }
  const [head, ...rest] = (text || ' ').split('\n');
  ctx.font = `800 44px ${FONT}`;
  const body = rest.join('\n').trim();
  // 말풍선: 문단마다 하나(최대 2개), 위 왼쪽 → 그 아래 오른쪽
  const paras = body.split(/\n\s*\n|\n/).map(p => p.trim()).filter(Boolean);
  const chunks = paras.length > 2 ? [paras.slice(0, Math.ceil(paras.length / 2)).join(' '), paras.slice(Math.ceil(paras.length / 2)).join(' ')] : paras;
  let y = 110;
  chunks.forEach((c, i) => {
    const lines = wrap(t => ctx.measureText(t).width, c, W - 330).slice(0, 4);
    const h = labelBox(ctx, lines, i % 2 ? W - 70 : 70, y, { size: 44, bg: gray, fg: '#1C1C22', right: i % 2 === 1 });
    y += h + 50;
  });
  if (b) photoIn(ctx, b, W - 70 - 360, H - 110 - 480, 360, 480, 28);
  const name = head.trim() ? (/^\d+[.)]/.test(head.trim()) ? head.trim() : `${index}. ${head.trim()}`) : '';
  ctx.font = `800 56px ${FONT}`;
  const nameLines = name ? wrap(t => ctx.measureText(t).width, name, b ? 560 : W - 260).slice(0, 2) : [];
  if (nameLines.length) labelBox(ctx, nameLines, 70, H - 110 - (56 * 1.3 * nameLines.length + 56 * 0.55 * 1.2), { size: 56, bg: gray, fg: '#1C1C22', r: 14 });
}

/** 콜라주 자리(가운데 x·y, 가장 긴 변 크기, 기울기°): 오른쪽 위 → 오른쪽 가운데 → 아래 왼쪽 → 아래 가운데 → 아래 오른쪽 */
export const COLLAGE: { x: number; y: number; size: number; rot: number }[] = [
  { x: 780, y: 470, size: 430, rot: -8 }, { x: 880, y: 830, size: 380, rot: 6 }, { x: 230, y: 1130, size: 400, rot: 5 },
  { x: 560, y: 1150, size: 360, rot: -4 }, { x: 870, y: 1180, size: 360, rot: 8 },
];
/** 오려낸 제품 부분(bbox)만 자리에 맞춰 그린다 */
function drawCut(ctx: CanvasRenderingContext2D, c: Cut, slot: (typeof COLLAGE)[number]) {
  const k = slot.size / Math.max(c.bbox.w, c.bbox.h, 1);
  const w = c.bbox.w * k, h = c.bbox.h * k;
  ctx.save();
  ctx.translate(slot.x, slot.y); ctx.rotate((slot.rot * Math.PI) / 180);
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 12;
  ctx.drawImage(c.img, c.bbox.x, c.bbox.y, c.bbox.w, c.bbox.h, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** 장마다 쓸 사진 정하기(기본): 첫 장은 1번 사진, 다음 장은 2번부터 차례로 하나씩(모자라면 처음부터 다시) */
export function defaultPicks(count: number, photoIds: string[]): string[][] {
  if (!photoIds.length) return Array.from({ length: count }, () => []);
  return Array.from({ length: count }, (_, i) => (i === count - 1 && count > 2 ? [] : [photoIds[i % photoIds.length]]));
}

export function CardNews({ title, body, photoIds, tags = [], onMessage }: { title: string; body: string; photoIds: string[]; tags?: string[]; onMessage: (m: { kind: 'error' | 'info'; text: string }) => void }) {
  const [slides, setSlides] = useState(() => cardSlides(title, body));
  const [style, setStyle] = useState<CardStyle>(photoIds.length ? 'blog' : 'text');
  const [theme, setTheme] = useState(0);
  const [fonts, setFonts] = useState<MyFont[]>([]);
  const [font, setFont] = useState('');
  const [fontTick, setFontTick] = useState(0);
  useEffect(() => { void listFonts().then(setFonts); return () => setCardFont(null); }, []);
  useEffect(() => {
    let alive = true;
    if (!font) { setCardFont(null); setFontTick(t => t + 1); return; }
    void loadFont(font).then(ok => { if (!alive) return; setCardFont(ok ? fontFamily(font) : null); setFontTick(t => t + 1); if (!ok) onMessage({ kind: 'error', text: '내 글씨체를 불러오지 못해 기본 글씨로 보여요.' }); });
    return () => { alive = false; };
  }, [font]); // eslint-disable-line react-hooks/exhaustive-deps
  const [picks, setPicks] = useState<string[][]>(() => defaultPicks(slides.length, photoIds));
  const [imgs, setImgs] = useState<Record<string, HTMLImageElement>>({});
  // 여행형 첫 장 콜라주: 사진마다 오려낸 모양(썸네일 편집기와 같은 기기 저장소를 같이 씀)
  const [cuts, setCuts] = useState<Record<string, Cut>>({});
  const [cutting, setCutting] = useState('');
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const key = photoIds.join(',');
  useEffect(() => {
    let alive = true;
    setPicks(p => (p.some(x => x.some(id => !photoIds.includes(id))) || !p.flat().length ? defaultPicks(slides.length, photoIds) : p));
    for (const id of photoIds) {
      if (imgs[id]) continue;
      const el = new Image(); el.onload = () => { if (alive) setImgs(m => ({ ...m, [id]: el })); }; el.src = `/api/photos/${id}`;
    }
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const draw = () => slides.forEach((t, i) => {
      const c = canvases.current[i]?.getContext('2d'); if (!c) return;
      const ph = (picks[i] ?? []).map(id => imgs[id] ?? null);
      if (style === 'blog') drawBlogCard(c, t, i, ph, tags);
      else if (style === 'trip') drawTripCard(c, t, i, ph, i === 0 ? (picks[0] ?? []).slice(1).map(id => cuts[id] ?? null) : []);
      else drawCard(c, t, i, slides.length, THEMES[theme], i === 0 ? ph[0] ?? null : null);
    });
    draw(); void document.fonts?.ready.then(draw);
  }, [slides, theme, style, picks, imgs, tags, cuts, fontTick]);

  /** 장마다 사진 고르기: 누르면 넣고 다시 누르면 빼기(최대 2장, 고른 순서대로 큰 사진 → 둘째 사진). 여행형 첫 장은 배경 + 콜라주 5장까지 */
  const maxPick = (i: number) => (style === 'trip' && i === 0 ? 6 : 2);
  const togglePhoto = (i: number, id: string) => setPicks(p => p.map((x, k) => (k !== i ? x : x.includes(id) ? x.filter(v => v !== id) : [...x, id].slice(-maxPick(i)))));

  /** 첫 장 콜라주: 배경(첫 사진) 말고 고른 사진에서 음식·제품만 오려 낸다(이 기기 안에서, 한 번 오리면 기억) */
  async function makeCollage() {
    const ids = (picks[0] ?? []).slice(1).filter(id => !cuts[id]);
    if (!ids.length) { onMessage({ kind: 'info', text: (picks[0] ?? []).length < 2 ? '첫 장에 사진을 2장 이상 골라 주세요(첫 사진은 배경, 나머지를 오려요).' : '이미 오려 두었어요.' }); return; }
    try {
      for (const [n, id] of ids.entries()) {
        const img = imgs[id]; if (!img) continue;
        setCutting(`사진 ${n + 1}/${ids.length} 오리는 중…`);
        const w = img.naturalWidth, h = img.naturalHeight;
        let m = await loadMask(id);
        if (!m || !fitsImage(m, w, h)) { m = await autoMask(img, w, h); await saveMask(id, m); }
        const c = cutFor(img, w, h, m);
        setCuts(cur => ({ ...cur, [id]: { img: c.img, bbox: c.bbox } }));
      }
      onMessage({ kind: 'info', text: '음식·제품만 오려서 첫 장에 붙였어요. 마음에 안 들면 썸네일 편집기의 지우개·되살리기로 다듬은 뒤 카드뉴스를 다시 열면 반영돼요.' });
    } catch { onMessage({ kind: 'error', text: '오려 내지 못했어요. 사진을 다시 골라 주세요.' }); }
    finally { setCutting(''); }
  }

  async function download() {
    const day = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10).replace(/-/g, '');
    for (const [i, c] of canvases.current.entries()) {
      if (!c) continue;
      const blob = await new Promise<Blob | null>(r => c.toBlob(r, 'image/jpeg', 0.92));
      if (!blob) continue;
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = `minilog_card_${day}_${String(i + 1).padStart(2, '0')}.jpg`;
      document.body.append(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
    onMessage({ kind: 'info', text: `카드 ${slides.length}장을 받았어요. 인스타에 올릴 때 번호 순서대로 고르세요.` });
  }

  const hint = style === 'trip'
    ? '첫 줄은 왼쪽 아래 번호 이름표(가게·장소), 둘째 줄부터는 사진 위 말풍선이에요. 사진을 2장 고르면 둘째 사진이 오른쪽 아래에 작게 들어가요. 첫 장에 사진을 여러 장 고르고 \'첫 장 음식 콜라주\'를 누르면 첫 사진을 배경으로 나머지에서 음식만 오려 붙여요.'
    : style === 'blog' ? '첫 장은 사진 위 태그·큰 제목, 다음 장은 사진 아래 가운데 글이에요. 사진을 2장 고르면 나란히 들어가요.'
    : '장마다 글을 고칠 수 있어요(첫 줄은 크게, 둘째 줄부터 작게).';
  return (
    <div className="card-news">
      <div className="style-tabs" role="group" aria-label="카드 모양">
        {STYLES.map(([k, n]) => <button key={k} type="button" aria-pressed={style === k} onClick={() => setStyle(k)}>{n}</button>)}
      </div>
      {fonts.length > 0 && (
        <div className="seg" role="radiogroup" aria-label="카드 글씨체">
          <button type="button" role="radio" aria-checked={!font} onClick={() => setFont('')}>기본 글씨</button>
          {fonts.map(f => <button key={f.id} type="button" role="radio" aria-checked={font === f.id} onClick={() => setFont(f.id)}>{f.name}</button>)}
        </div>
      )}
      <div className="publish-row" style={{ alignItems: 'center' }}>
        <span className="small muted" style={{ flex: '1 1 200px' }}>{hint}</span>
        {style === 'text' && (
          <div role="group" aria-label="카드 색" style={{ display: 'flex', gap: 4 }}>
            {THEMES.map((t, i) => <button key={t.name} type="button" className={`btn small${theme === i ? ' primary' : ''}`} aria-pressed={theme === i} onClick={() => setTheme(i)}>{t.name}</button>)}
          </div>
        )}
        {style === 'trip' && photoIds.length > 1 && (
          <button type="button" className="btn small" onClick={() => { void makeCollage(); }} disabled={!!cutting}>{cutting || '첫 장 음식 콜라주'}</button>
        )}
        <button type="button" className="btn small" onClick={() => { const s = cardSlides(title, body); setSlides(s); setPicks(defaultPicks(s.length, photoIds)); }}>원고에서 다시 뽑기</button>
        <button type="button" className="btn primary small" onClick={() => { void download(); }}>카드 {slides.length}장 받기</button>
      </div>
      <ol className="card-slides">
        {slides.map((t, i) => (
          <li key={i}>
            <canvas ref={el => { canvases.current[i] = el; }} width={W} height={H} className="card-canvas" role="img" aria-label={`카드 ${i + 1}: ${t.replace(/\n/g, ' ')}`} />
            {style !== 'text' && photoIds.length > 0 && (
              <div className="card-pick" role="group" aria-label={`카드 ${i + 1} 사진`}>
                {photoIds.map((id, k) => {
                  const at = (picks[i] ?? []).indexOf(id);
                  return (
                    <button key={id} type="button" aria-pressed={at >= 0} aria-label={`카드 ${i + 1}에 사진 ${k + 1}${at >= 0 ? `(${at + 1}번째)` : ''}`} onClick={() => togglePhoto(i, id)}>
                      <img src={`/api/photos/${id}`} alt="" loading="lazy" />{at >= 0 && <span>{at + 1}</span>}
                    </button>
                  );
                })}
              </div>
            )}
            <label className="sr-only" htmlFor={`card-${i}`}>카드 {i + 1} 글</label>
            <textarea id={`card-${i}`} className="textarea" rows={3} maxLength={160} value={t} onChange={e => setSlides(s => s.map((x, k) => (k === i ? e.target.value : x)))} />
          </li>
        ))}
      </ol>
    </div>
  );
}
