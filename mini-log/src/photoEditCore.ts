import { drawTextLayer, type Layer, type FontKey, type TextBg, type Align } from './thumbDraw';
import { deco } from './textDeco';

// 사진 고치기 계산(그리기·검사). 화면(PhotoEdit.tsx)과 시험이 같이 쓴다.
// 고친 설정은 원본에 다시 적용하는 방식이라(원본 보관), 몇 번을 다시 고쳐도 화질이 떨어지지 않는다.

export type Ratio = 'free' | '1:1' | '4:5' | '3:4' | '9:16' | '4:3' | '16:9';
export const RATIOS: [Ratio, string][] = [['free', '원본'], ['1:1', '1:1'], ['4:5', '4:5'], ['3:4', '3:4'], ['9:16', '9:16'], ['4:3', '4:3'], ['16:9', '16:9']];
export type ToneKey = 'exposure' | 'contrast' | 'sat' | 'warmth' | 'highlights' | 'shadows' | 'fade' | 'vignette';
export type Tone = Record<ToneKey, number>;
export const TONES: { key: ToneKey; name: string; min: number }[] = [
  { key: 'exposure', name: '밝기', min: -100 }, { key: 'contrast', name: '대비', min: -100 }, { key: 'sat', name: '채도', min: -100 },
  { key: 'warmth', name: '따뜻함', min: -100 }, { key: 'highlights', name: '밝은 곳', min: -100 }, { key: 'shadows', name: '어두운 곳', min: -100 },
  { key: 'fade', name: '바랜 느낌', min: 0 }, { key: 'vignette', name: '비네팅', min: 0 },
];
export const NO_TONE: Tone = { exposure: 0, contrast: 0, sat: 0, warmth: 0, highlights: 0, shadows: 0, fade: 0, vignette: 0 };
export type FilterKey = 'none' | 'warm' | 'cafe' | 'food' | 'calm' | 'crisp' | 'film' | 'mono';
/** 필터 = 보정 값 묶음(세기 100% 기준). 직접 만진 보정 위에 더해진다 */
export const FILTERS: { key: FilterKey; name: string; tone: Partial<Tone> }[] = [
  { key: 'none', name: '원본', tone: {} },
  { key: 'warm', name: '따뜻하게', tone: { warmth: 28, exposure: 6, sat: 8 } },
  { key: 'cafe', name: '카페 밝게', tone: { exposure: 16, shadows: 22, highlights: -12, contrast: -6, fade: 6 } },
  { key: 'food', name: '음식 생생', tone: { sat: 26, contrast: 12, warmth: 12, shadows: 8 } },
  { key: 'calm', name: '차분하게', tone: { sat: -22, contrast: -10, fade: 20, warmth: -6 } },
  { key: 'crisp', name: '선명하게', tone: { contrast: 22, sat: 10, shadows: -6, highlights: -8 } },
  { key: 'film', name: '필름', tone: { fade: 26, warmth: 14, contrast: -6, sat: -12, vignette: 28 } },
  { key: 'mono', name: '흑백', tone: { sat: -100, contrast: 12 } },
];
export interface EditState {
  v: 2; rot: 0 | 90 | 180 | 270; angle: number; flip: boolean; ratio: Ratio; zoom: number; cx: number; cy: number;
  filter: FilterKey; strength: number; tone: Tone;
  /** 글자(썸네일과 같은 모양): x·y는 사진 안 비율, size는 폭 1080 기준 */
  texts: Layer[];
}
export const START: EditState = { v: 2, rot: 0, angle: 0, flip: false, ratio: 'free', zoom: 1, cx: 0.5, cy: 0.5, filter: 'none', strength: 100, tone: NO_TONE, texts: [] };
export const isStart = (s: EditState) => JSON.stringify(s) === JSON.stringify(START);

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f]/g, '').slice(0, max) : '');
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const FONTS = ['sans', 'hand', 'serif'] as const;
const BGS: TextBg[] = ['none', 'box', 'band', 'pill'];
const ALIGNS: Align[] = ['left', 'center', 'right'];
const COLOR = /^#[0-9A-Fa-f]{6}$/;

/** 저장된 설정(JSON 글) → 검사한 설정. 이상한 값은 기본으로 */
export function readEdit(raw: string | null | undefined): EditState {
  let v: Record<string, unknown> = {};
  try { const p = raw ? JSON.parse(raw) : null; if (p && typeof p === 'object' && !Array.isArray(p)) v = p; } catch { /* 기본 */ }
  const t = (v.tone && typeof v.tone === 'object' ? v.tone : {}) as Record<string, unknown>;
  const tone = Object.fromEntries(TONES.map(x => [x.key, Math.round(num(t[x.key], x.min, 100, 0))])) as Tone;
  const texts: Layer[] = (Array.isArray(v.texts) ? v.texts : []).slice(0, 12).flatMap((x: unknown) => {
    const l = (x ?? {}) as Record<string, unknown>;
    const text = str(l.text, 200);
    if (!text.trim()) return [];
    // 무료 글씨체 모음(kit:)·자막 꾸미기·기울기도 남긴다(전에는 다시 열면 빠졌음)
    const font = typeof l.font === 'string' && /^(my:[0-9a-f-]{36}|kit:[\w-]{1,40})$/.test(l.font) ? (l.font as FontKey) : pick(l.font, FONTS, 'sans');
    const out: Layer = { id: str(l.id, 20) || Math.random().toString(36).slice(2, 9), text, x: num(l.x, 0, 1, 0.5), y: num(l.y, 0, 1, 0.5), size: Math.round(num(l.size, 16, 400, 72)),
      color: typeof l.color === 'string' && COLOR.test(l.color) ? l.color : '#FFFFFF', bg: pick(l.bg, BGS, 'none'), font, bold: l.bold !== false, align: pick(l.align, ALIGNS, 'center') };
    if (typeof l.deco === 'string' && deco(l.deco)) out.deco = l.deco;
    if (typeof l.accentColor === 'string' && COLOR.test(l.accentColor)) out.accentColor = l.accentColor;
    const rot = Math.round(num(l.rot, -30, 30, 0));
    if (rot) out.rot = rot;
    return [out];
  });
  return {
    v: 2, rot: ([0, 90, 180, 270] as number[]).includes(v.rot as number) ? (v.rot as EditState['rot']) : 0,
    angle: num(v.angle, -45, 45, 0), flip: v.flip === true, ratio: pick(v.ratio, RATIOS.map(r => r[0]), 'free'), zoom: num(v.zoom, 1, 4, 1),
    cx: num(v.cx, 0, 1, 0.5), cy: num(v.cy, 0, 1, 0.5), filter: pick(v.filter, FILTERS.map(f => f.key), 'none'), strength: Math.round(num(v.strength, 0, 100, 100)), tone, texts,
  };
}

/** 여러 장에 적용: 고른 부분만 다른 사진 설정에 덮어쓴다 */
export type Part = 'tone' | 'crop' | 'text';
export function mergeEdit(target: EditState, from: EditState, parts: Part[]): EditState {
  let out = { ...target };
  if (parts.includes('tone')) out = { ...out, filter: from.filter, strength: from.strength, tone: { ...from.tone } };
  if (parts.includes('crop')) out = { ...out, rot: from.rot, angle: from.angle, flip: from.flip, ratio: from.ratio, zoom: from.zoom, cx: 0.5, cy: 0.5 };
  if (parts.includes('text')) out = { ...out, texts: from.texts.map(t => ({ ...t, id: Math.random().toString(36).slice(2, 9) })) };
  return out;
}

/** 필터를 더한 실제 보정 값 */
export function effectiveTone(s: EditState): Tone {
  const f = FILTERS.find(x => x.key === s.filter)?.tone ?? {};
  const k = s.strength / 100;
  return Object.fromEntries(TONES.map(x => [x.key, Math.max(x.min, Math.min(100, s.tone[x.key] + (f[x.key] ?? 0) * k))])) as Tone;
}

/** 자를 곳(90도 돌린 뒤 좌표). 기울이면 빈 모서리가 안 보이게 자동으로 조금 확대 */
export function cropGeom(w: number, h: number, s: Pick<EditState, 'rot' | 'angle' | 'ratio' | 'zoom' | 'cx' | 'cy'>) {
  const [W, H] = s.rot % 180 ? [h, w] : [w, h];
  let cw = W, ch = H;
  if (s.ratio !== 'free') {
    const [a, b] = s.ratio.split(':').map(Number);
    if (W / H > a / b) cw = H * a / b; else ch = W * b / a;
  }
  const t = Math.abs((s.angle * Math.PI) / 180), cos = Math.cos(t), sin = Math.sin(t);
  const fit = Math.max(1, (cw * cos + ch * sin) / W, (cw * sin + ch * cos) / H);
  cw /= fit * s.zoom; ch /= fit * s.zoom;
  const bw = cw * cos + ch * sin, bh = cw * sin + ch * cos;
  const cx = Math.min(W - bw / 2, Math.max(bw / 2, s.cx * W));
  const cy = Math.min(H - bh / 2, Math.max(bh / 2, s.cy * H));
  return { W, H, cw, ch, cx, cy, bw, bh };
}

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 보정 값을 픽셀에(아이폰 사파리는 canvas filter가 없어 직접 계산) */
export function applyTone(d: Uint8ClampedArray, w: number, h: number, t: Tone) {
  if (TONES.every(x => !t[x.key])) return;
  const ex = 2 ** (t.exposure / 100), c = 1 + t.contrast / 100, sat = 1 + t.sat / 100, warm = t.warmth * 0.3;
  const hi = t.highlights * 0.5, sh = t.shadows * 0.5, fade = t.fade / 100, vig = (t.vignette / 100) * 0.65;
  const mx = w / 2, my = h / 2, md = Math.hypot(mx, my) || 1;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      let r = d[i] * ex + warm, g = d[i + 1] * ex, b = d[i + 2] * ex - warm;
      r = (r - 128) * c + 128; g = (g - 128) * c + 128; b = (b - 128) * c + 128;
      if (hi || sh) {
        const L = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const add = hi * smooth(0.45, 1, L) + sh * (1 - smooth(0, 0.55, L));
        r += add; g += add; b += add;
      }
      if (sat !== 1) { const l = 0.299 * r + 0.587 * g + 0.114 * b; r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat; }
      if (fade) { r += fade * 45 * (1 - r / 255); g += fade * 45 * (1 - g / 255); b += fade * 45 * (1 - b / 255); }
      if (vig) { const k = 1 - vig * smooth(0.35, 1, Math.hypot(x - mx, y - my) / md); r *= k; g *= k; b *= k; }
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
  }
}

export interface RenderOpts { max: number; canvas?: HTMLCanvasElement; tone?: boolean; texts?: boolean }
/** 원본 → 고친 그림. 돌아온 값: 캔버스, 원본 px → 캔버스 px 배율, 글자 좌표 높이(폭 1080 기준), 글자마다 차지한 곳(폭 1080 기준) */
export function renderEdit(img: CanvasImageSource & { width: number; height: number }, s: EditState, o: RenderOpts) {
  const g = cropGeom(img.width, img.height, s);
  const k = Math.min(1, o.max / Math.max(g.cw, g.ch));
  const canvas = o.canvas ?? document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(g.cw * k)); canvas.height = Math.max(1, Math.round(g.ch * k));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(canvas.width / 2, canvas.height / 2); ctx.scale(k, k); ctx.rotate((s.angle * Math.PI) / 180); ctx.translate(-g.cx, -g.cy);
  ctx.translate(g.W / 2, g.H / 2); ctx.rotate((s.rot * Math.PI) / 180); if (s.flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -img.width / 2, -img.height / 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (o.tone !== false) {
    const t = effectiveTone(s);
    if (TONES.some(x => t[x.key])) {
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      applyTone(data.data, canvas.width, canvas.height, t);
      ctx.putImageData(data, 0, 0);
    }
  }
  const unit = canvas.width / 1080, H = canvas.height / unit;
  const boxes: { id: string; x: number; y: number; w: number; h: number }[] = [];
  if (o.texts !== false && s.texts.length) {
    ctx.setTransform(unit, 0, 0, unit, 0, 0);
    for (const l of s.texts) boxes.push({ id: l.id, ...drawTextLayer(ctx, l, H, 'photo') });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  return { canvas, k, H, boxes };
}
