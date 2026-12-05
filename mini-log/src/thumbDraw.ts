import { fontFamily } from './myFonts';
import { kitFamily } from './fontKit';
import { deco as findDeco, drawDecoText } from './textDeco';

// 썸네일 그리기(미리보기·시안·내보내기 공용). 사진은 내 사진 그대로 쓰고(그림 생성 없음), 글자는 캔버스에 직접 그린다.
// 강조 규칙: 제목은 크고 굵게, 설명은 작게, 가게 이름은 가장 작게. 색·글씨체는 핵심 단어 하나(강조 단어)에만.
/** 글씨체: 기본·손글씨·명조, 또는 내가 올린 글씨체('my:글씨체 id') */
export type FontKey = 'sans' | 'hand' | 'serif' | `my:${string}` | `kit:${string}`;
export type Align = 'left' | 'center' | 'right';
/** 글자 바탕. bubble(말풍선)은 화면 버튼에서 뺐고(소유자 결정 2026-11-29) 이미 들어간 글자만 그린다 */
export type TextBg = 'none' | 'band' | 'box' | 'bubble' | 'pill' | 'chip';
export interface Layer {
  id: string; text: string; x: number; y: number; size: number; color: string; bg: TextBg; font: FontKey; bold: boolean;
  /** 강조 단어(글자 안의 한 부분): 색·글씨체를 따로. 모눈 노트에서는 형광펜 밑줄 */
  accent?: string; accentColor?: string; accentFont?: FontKey;
  /** x가 글자의 왼쪽·가운데·오른쪽 중 어디인지(기본 가운데) */
  align?: Align;
  /** 글자 꾸미기(자막 레시피) id: 획·그림자·빛·배경을 한 번에(textDeco.ts) */
  deco?: string;
  /** 기울기(도, -30~30). 0이나 없으면 똑바로 */
  rot?: number;
  /** 글자색 자동: 글자 밑 사진이 밝으면 진한 글자, 어두우면 흰 글자(옮기면 다시 맞춤, 색을 직접 고르면 꺼짐) */
  auto?: boolean;
  /** 투명자막(글자 속 사진, 2026-12-05): 글자 모양 안에만 사진이 보인다(바탕이 'knock'일 때) */
  knock?: boolean;
}
export type Ratio = '1:1' | '4:5' | '4:3' | '9:16';
/** 바탕: photo(사진 꽉 채움) · grid(모눈 노트, 사진은 상자) · poster(단색, 사진은 상자) · note(손글씨 종이 + 토몽이, 화면에서 뺀 틀)
 *  · knock(투명자막: 바깥은 검정·흰색·흐린 사진, 굵은 글자 안에만 사진) */
export type Paper = 'photo' | 'grid' | 'note' | 'poster' | 'knock';
/** 투명자막 바깥 */
export type KnockBg = 'black' | 'white' | 'blur';
export const KNOCK_BGS: [KnockBg, string][] = [['black', '검정'], ['white', '흰색'], ['blur', '흐린 사진']];
/** 투명자막 기본 글씨체(굵어서 사진이 잘 보임) */
export const KNOCK_FONT: FontKey = 'kit:black-han';
/** 사진 상자(단색·모눈 바탕): 가운데 cx·cy와 너비 w는 캔버스 폭·높이에 대한 비율 */
export interface PhotoBox { cx: number; cy: number; w: number; h: number }
/** zoom 1~3, ox·oy -1~1: 사진을 상자에 꽉 채운 뒤 남는 만큼 어디를 보여 줄지(0이 가운데) */
export interface ThumbState {
  photoId: string | null; ratio: Ratio; dim: number; zoom: number; ox: number; oy: number; guide: boolean; layers: Layer[]; paper?: Paper;
  /** 단색·모눈 바탕에서 사진 자리(없으면 바탕마다 기본 자리) */
  box?: PhotoBox;
  /** 배경을 지운 모양(오려낸 제품)으로 그릴지. 상자는 사진 비율이고 사진을 자르지 않는다 */
  cut?: boolean;
  /** 오려낸 제품 밑 그림자 */
  shadow?: boolean;
  /** 사진을 몇 번째 글자 앞에 그릴지(0이면 모든 글자 뒤, 사진 꽉 바탕은 늘 맨 뒤) */
  photoAt?: number;
  /** 단색 바탕 색 */
  bgColor?: string;
  /** 사진 꽉 바탕에서 아래쪽만 점점 어둡게(글자가 아래에 있을 때) */
  fade?: boolean;
  /** 투명자막 바깥(바탕이 knock일 때) */
  knockBg?: KnockBg;
}
export type Rect = { x: number; y: number; w: number; h: number };
export type Hit = Rect & { id: string };
/** 그릴 사진: 원본과(있으면) 오려낸 모양. bbox는 오려낸 제품이 차지한 곳(원본 px) */
export interface PhotoSrc { img: CanvasImageSource; w: number; h: number; cut?: { img: CanvasImageSource; bbox: Rect } | null }

export const RATIOS: [Ratio, string][] = [['1:1', '1:1 블로그·인스타'], ['4:5', '4:5 인스타 세로'], ['4:3', '4:3 가로'], ['9:16', '9:16 릴스 커버']];
export const COLORS = ['#FFFFFF', '#2B2233', '#E37D12', '#F2493E', '#FFE07A', '#7C8CE0', '#2F7FC4'];
export const PAPER_COLORS = ['#FFFFFF', '#FFF6EC', '#F3F1EC', '#FDE8EF', '#E8F1FB', '#1C1C22'];
export const PHOTO = 'photo';
export const W = 1080;
export const height = (ratio: Ratio) => (ratio === '1:1' ? 1080 : ratio === '4:5' ? 1350 : ratio === '9:16' ? 1920 : 810);
export const uid = () => Math.random().toString(36).slice(2, 9);
const FONT = { sans: '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif', hand: '"Nanum Pen Script", "Gaegu", cursive',
  serif: 'Georgia, "Noto Serif KR", "Nanum Myeongjo", AppleMyungjo, Batang, serif' };
export const fontCss = (f: FontKey) => (f === 'sans' || f === 'hand' || f === 'serif' ? FONT[f] : f.startsWith('kit:') ? `"${kitFamily(f.slice(4))}", ${FONT.sans}` : `"${fontFamily(f.slice(3))}", ${FONT.sans}`);
/** 무료 글씨체 모음(kit:)은 한 굵기만 있어 굵게를 흉내 내지 않는다 */
const weight = (l: Layer, f: FontKey) => (f.startsWith('kit:') ? 400 : l.bold ? 800 : 500);
/** AI·사람이 정한 썸네일 글자(틀에 넣는 재료). 릴스 커버처럼 글씨가 여러 개일 때:
 *  kicker 작은 머리말(지역·종류), info 정보 한 줄(가격·위치·시간), tags 짧은 태그 2~4개, list 목록 3개까지, question 질문 한 줄, number 크게 보일 숫자(원고에 있는 것) */
export interface ThumbText { title: string; accent: string; sub: string; brand: string; tip: string; bubble: string; kicker?: string; info?: string; tags?: string[]; list?: string[]; question?: string; number?: string;
  /** 글자 꾸미기(자막 레시피) id: AI가 원고 분위기로 고른 것 */
  deco?: string }
/** 강조 단어가 없으면 제목에서 가장 긴 낱말을 고른다 */
const guessAccent = (title: string) => (title.match(/[가-힣A-Za-z0-9]{2,}/g) ?? []).sort((a, b) => b.length - a.length)[0] ?? '';
export const fill = (title: string, t?: Partial<ThumbText>): ThumbText => {
  const head = (t?.title || title).trim();
  return { title: head, accent: t?.accent ?? guessAccent(head), sub: t?.sub ?? '솔직 후기', brand: t?.brand ?? '', tip: t?.tip ?? '', bubble: t?.bubble ?? '또 가고 싶어요!' };
};

/** 바탕마다 사진 상자 기본 자리 */
export const PAPER_BOX: Record<'grid' | 'poster', PhotoBox> = { grid: { cx: 0.5, cy: 0.54, w: 0.84, h: 0.4 }, poster: { cx: 0.5, cy: 0.54, w: 0.8, h: 0.48 } };

/** hidden: 화면에서 뺀 틀(코드는 남김, 소유자 결정 2026-11-29: 토몽이 말풍선 빼기) */
export const TEMPLATES: { name: string; hidden?: boolean; make: (title: string, t?: Partial<ThumbText>) => Pick<ThumbState, 'dim' | 'layers' | 'paper'> & { knockBg?: KnockBg } }[] = [
  { name: '아래 띠', make: title => ({ dim: 0, paper: 'photo', layers: [{ id: uid(), text: title, x: 0.5, y: 0.86, size: 64, color: '#FFFFFF', bg: 'band', font: 'sans', bold: true }] }) },
  { name: '가운데 큰 글씨', make: title => ({ dim: 0.35, paper: 'photo', layers: [
    { id: uid(), text: title, x: 0.5, y: 0.5, size: 92, color: '#FFFFFF', bg: 'none', font: 'sans', bold: true },
    { id: uid(), text: '솔직 후기', x: 0.5, y: 0.66, size: 56, color: '#FFE07A', bg: 'none', font: 'hand', bold: false },
  ] }) },
  { name: 'T1 강조 3단', make: (title, t) => { const v = fill(title, t); return { dim: 0.45, paper: 'photo', layers: [
    ...(v.brand ? [{ id: uid(), text: v.brand, x: 0.5, y: 0.09, size: 30, color: '#FFFFFF', bg: 'none' as const, font: 'sans' as const, bold: false }] : []),
    { id: uid(), text: v.title, x: 0.5, y: 0.47, size: 108, color: '#FFFFFF', bg: 'none', font: 'sans', bold: true, accent: v.accent, accentColor: '#FFE07A', accentFont: 'hand' },
    { id: uid(), text: v.sub, x: 0.5, y: 0.72, size: 44, color: '#FFFFFF', bg: 'none', font: 'sans', bold: false },
  ] }; } },
  { name: 'T2 모눈 노트', make: (title, t) => { const v = fill(title, t); return { dim: 0, paper: 'grid', layers: [
    { id: uid(), text: '01', x: 0.13, y: 0.1, size: 72, color: '#8A93A0', bg: 'none', font: 'sans', bold: false },
    { id: uid(), text: v.title.replace(/\n/g, ' '), x: 0.5, y: 0.23, size: 92, color: '#1C1C22', bg: 'none', font: 'sans', bold: true, accent: v.accent, accentColor: '#1C1C22', accentFont: 'sans' },
    { id: uid(), text: v.tip || v.sub, x: 0.5, y: 0.85, size: 64, color: '#2F7FC4', bg: 'none', font: 'hand', bold: false },
    ...(v.brand ? [{ id: uid(), text: v.brand, x: 0.18, y: 0.95, size: 28, color: '#9AA2AE', bg: 'none' as const, font: 'sans' as const, bold: true }] : []),
  ] }; } },
  // T4 포스터(참고: 흰 바탕 디자인 공식): 위 작은 라벨 → 크고 굵은 명조 제목이 사진에 살짝 겹침 → 큰 사진 → 작은 설명 → 가장 작은 가게 이름
  { name: 'T4 포스터', make: (title, t) => { const v = fill(title, t); return { dim: 0, paper: 'poster', layers: [
    { id: uid(), text: '솔직 후기', x: 0.5, y: 0.07, size: 26, color: '#1C1C22', bg: 'pill', font: 'serif', bold: false },
    { id: uid(), text: v.title, x: 0.5, y: 0.25, size: 112, color: '#1C1C22', bg: 'none', font: 'serif', bold: true },
    { id: uid(), text: v.sub, x: 0.5, y: 0.86, size: 30, color: '#3A3A40', bg: 'none', font: 'serif', bold: false },
    ...(v.brand ? [{ id: uid(), text: v.brand, x: 0.5, y: 0.93, size: 24, color: '#1C1C22', bg: 'none' as const, font: 'serif' as const, bold: true }] : []),
  ] }; } },
  // 투명자막(2026-12-05 소유자 승인 시안): 위 작은 글 → 크고 굵은 글자 안에 사진. 기본 검정 바깥·가운데
  { name: '글자 속 사진', make: (title, t) => { const v = fill(title, t); return { dim: 0, paper: 'knock', knockBg: 'black', layers: [
    { id: uid(), text: v.kicker || v.brand || '솔직 후기', x: 0.5, y: 0.3, size: 40, color: '#FFFFFF', bg: 'none', font: 'sans', bold: true },
    { id: uid(), text: v.title, x: 0.5, y: 0.52, size: 220, color: '#FFFFFF', bg: 'none', font: KNOCK_FONT, bold: false, knock: true },
  ] }; } },
  { name: 'T3 토몽이 말풍선', hidden: true, make: (title, t) => { const v = fill(title, t); return { dim: 0, paper: 'note', layers: [
    { id: uid(), text: v.title, x: 0.5, y: 0.16, size: 104, color: '#1C1C22', bg: 'none', font: 'hand', bold: false, accent: v.accent, accentColor: '#E37D12', accentFont: 'hand' },
    { id: uid(), text: v.tip || v.sub, x: 0.5, y: 0.36, size: 58, color: '#1C1C22', bg: 'none', font: 'hand', bold: false },
    { id: uid(), text: v.bubble, x: 0.32, y: 0.68, size: 56, color: '#1C1C22', bg: 'bubble', font: 'hand', bold: false },
  ] }; } },
];

/* ---------- 자리 계산 ---------- */

/** 사진이 상자 안에 있는 바탕(단색·모눈) */
export const framed = (s: ThumbState) => s.paper === 'grid' || s.paper === 'poster';
/** 사진 상자(px). 사진 꽉 바탕은 캔버스 전체 */
export function boxPx(s: ThumbState): Rect {
  const H = height(s.ratio);
  if (!framed(s)) return { x: 0, y: 0, w: W, h: H };
  const b = s.box ?? PAPER_BOX[s.paper as 'grid' | 'poster'];
  return { x: (b.cx - b.w / 2) * W, y: (b.cy - b.h / 2) * H, w: b.w * W, h: b.h * H };
}
export const toBox = (r: Rect, H: number): PhotoBox => ({ cx: (r.x + r.w / 2) / W, cy: (r.y + r.h / 2) / H, w: r.w / W, h: r.h / H });
/** 글자 뒤 사물: 사진 꽉 바탕인데 오려낸 모양을 쓰면, 오려낸 제품을 글자 위에 한 번 더 그린다 */
export const behind = (s: ThumbState, p: PhotoSrc | null) => s.paper !== 'note' && !framed(s) && !!s.cut && !!p?.cut;
/** 오려낸 모양으로 그릴지(단색·모눈 바탕이고 오려낸 모양이 있을 때만) */
export const showCut = (s: ThumbState, p: PhotoSrc | null): p is PhotoSrc & { cut: NonNullable<PhotoSrc['cut']> } => framed(s) && !!s.cut && !!p?.cut;
/** 사진(원본 전체)이 캔버스에 그려지는 곳. 오려낸 모양은 상자 안에 다 들어가게, 아니면 상자를 꽉 채우게(확대·옮김 반영) */
export function imageRect(s: ThumbState, p: PhotoSrc): Rect {
  const b = boxPx(s);
  if (showCut(s, p)) {
    const k = Math.min(b.w / p.w, b.h / p.h);
    return { x: b.x + (b.w - p.w * k) / 2, y: b.y + (b.h - p.h * k) / 2, w: p.w * k, h: p.h * k };
  }
  const k = Math.max(b.w / p.w, b.h / p.h) * s.zoom;
  const dw = p.w * k, dh = p.h * k;
  return { x: b.x + (b.w - dw) / 2 - (s.ox * (dw - b.w)) / 2, y: b.y + (b.h - dh) / 2 - (s.oy * (dh - b.h)) / 2, w: dw, h: dh };
}
/** 사진을 누를 수 있는 곳: 오려낸 제품이 보이는 곳, 아니면 상자 */
export function photoRect(s: ThumbState, p: PhotoSrc | null): Rect {
  if (p && showCut(s, p)) {
    const r = imageRect(s, p), b = p.cut.bbox;
    return { x: r.x + (b.x / p.w) * r.w, y: r.y + (b.y / p.h) * r.h, w: (b.w / p.w) * r.w, h: (b.h / p.h) * r.h };
  }
  return boxPx(s);
}
/** 오려낸 제품(bbox, 원본 px)이 target 안에 꽉 차고 가운데 오게 하는 상자(사진 비율) */
export function fitCutBox(target: Rect, bbox: Rect, iw: number, ih: number, H: number): PhotoBox {
  const k = Math.min(target.w / Math.max(1, bbox.w), target.h / Math.max(1, bbox.h));
  const x = target.x + target.w / 2 - (bbox.x + bbox.w / 2) * k, y = target.y + target.h / 2 - (bbox.y + bbox.h / 2) * k;
  return toBox({ x, y, w: iw * k, h: ih * k }, H);
}
/** 그리는 순서(뒤 → 앞). 사진 꽉 바탕은 사진이 늘 맨 뒤, 노트 바탕은 사진 없음 */
export function drawOrder(s: ThumbState): (Layer | typeof PHOTO)[] {
  const out: (Layer | typeof PHOTO)[] = [...s.layers];
  if (s.paper === 'note') return out;
  out.splice(framed(s) ? Math.max(0, Math.min(s.layers.length, s.photoAt ?? 0)) : 0, 0, PHOTO);
  return out;
}
/** 순서 바꾸기: 고른 것(글자 id 또는 사진)을 한 칸 앞(+1)·뒤(-1)로 */
export function reorder(s: ThumbState, id: string, dir: 1 | -1): ThumbState {
  const order = drawOrder(s);
  const i = order.findIndex(o => (o === PHOTO ? PHOTO : o.id) === id), j = i + dir;
  if (i < 0 || j < 0 || j >= order.length || (!framed(s) && (order[j] === PHOTO || order[i] === PHOTO))) return s;
  [order[i], order[j]] = [order[j], order[i]];
  return { ...s, layers: order.filter((o): o is Layer => o !== PHOTO), photoAt: Math.max(0, order.indexOf(PHOTO)) };
}

/* ---------- 글자 ---------- */

const measureCtx = () => {
  const c = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  return c;
};
let mctx: CanvasRenderingContext2D | null = null;
type Seg = { t: string; acc: boolean; w: number };
/** 글자 한 덩이의 줄·조각 너비 */
function layout(ctx: CanvasRenderingContext2D, l: Layer) {
  const lines = (l.text || ' ').split('\n');
  const base = `${weight(l, l.font)} ${l.size}px ${fontCss(l.font)}`;
  const dc = findDeco(l.deco);
  ctx.letterSpacing = dc?.ls ? `${Math.round(dc.ls * l.size)}px` : '0px';
  const accFont = l.accent ? `${weight(l, l.accentFont ?? l.font)} ${Math.round(l.size * ((l.accentFont ?? l.font) === 'hand' && l.font !== 'hand' ? 1.18 : 1))}px ${fontCss(l.accentFont ?? l.font)}` : base;
  // 한 줄을 [앞, 강조, 뒤]로 나눠 너비를 잰다(강조 단어가 없으면 통째로)
  const split: Seg[][] = lines.map(t => {
    const i = l.accent ? t.indexOf(l.accent) : -1;
    const segs = i < 0 ? [{ t, acc: false }] : [{ t: t.slice(0, i), acc: false }, { t: l.accent!, acc: true }, { t: t.slice(i + l.accent!.length), acc: false }];
    return segs.filter(g => g.t).map(g => { ctx.font = g.acc ? accFont : base; return { ...g, w: ctx.measureText(g.t).width }; });
  });
  const lineH = l.size * 1.25;
  const w = Math.max(...split.map(g => g.reduce((n, x) => n + x.w, 0)), 1);
  return { split, base, accFont, lineH, w, h: lineH * lines.length, pad: l.size * 0.35 };
}
/** 글자가 maxW(px)보다 넓으면 들어가게 크기를 줄인다(시안·틀용) */
export function fitLayer(l: Layer, maxW: number): Layer {
  mctx ??= measureCtx();
  if (!mctx) return l;
  const { w } = layout(mctx, l);
  return w <= maxW ? l : { ...l, size: Math.max(16, Math.floor((l.size * maxW) / w)) };
}
/** 글자가 차지한 곳(가운데·왼쪽·오른쪽 맞춤 반영) */
function textBox(l: Layer, H: number, m: { w: number; h: number; pad: number }): Rect & { left: number } {
  const cx = l.x * W, cy = l.y * H;
  const left = l.align === 'left' ? cx : l.align === 'right' ? cx - m.w : cx - m.w / 2;
  return { left, x: left - m.pad, y: cy - m.h / 2 - m.pad, w: m.w + m.pad * 2, h: m.h + m.pad * 2 };
}

/* ---------- 그리기 ---------- */

/** 토몽이(손그림 캐릭터): 노트 바탕 오른쪽 아래 */
function drawTomong(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.lineWidth = r * 0.06; ctx.strokeStyle = '#1C1C22'; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.95, r * 0.65, r * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFD9A8';
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + side * r * 0.42, cy - r * 0.55); ctx.lineTo(cx + side * r * 0.55, cy - r * 0.98); ctx.lineTo(cx + side * r * 0.12, cy - r * 0.72); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.05, r * 0.66, r * 0.78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1C1C22';
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + side * r * 0.22, cy - r * 0.05, r * 0.08, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#F2A08A';
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + side * r * 0.36, cy + r * 0.15, r * 0.1, r * 0.06, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(cx - r * 0.12, cy + r * 0.2); ctx.quadraticCurveTo(cx, cy + r * 0.34, cx + r * 0.12, cy + r * 0.2); ctx.stroke();
  ctx.restore();
}

export interface DrawOpts {
  /** 고른 것(글자 id 또는 'photo'): 점선과 모서리 손잡이 */
  selected?: string | null;
  /** 내보내기(점선·손잡이·목록 영역 표시 없음) */
  export?: boolean;
  /** 배경 지우는 중: 지운 곳을 흐리게 보여 준다 */
  editing?: boolean;
  /** 가운데 맞춤선 */
  guides?: { v: boolean; h: boolean } | null;
  /** 붓 동그라미 */
  brush?: { x: number; y: number; r: number } | null;
  /** 화면 1px이 캔버스 몇 칸인지(손잡이 크기) */
  unit?: number;
}

/** 글자 한 덩이 그리기(썸네일·사진 고치기 공용). 좌표는 폭 1080 기준, H는 그 기준의 높이. 차지한 곳을 돌려준다 */
export function drawTextLayer(ctx: CanvasRenderingContext2D, l: Layer, H: number, paper: Paper = 'photo'): Rect {
    const m = layout(ctx, l);
    const box = textBox(l, H, m);
    const cy = l.y * H, bx = box.left + m.w / 2, pad = m.pad;
    const rot = l.rot ? (l.rot * Math.PI) / 180 : 0;
    if (rot) { const ox = box.x + box.w / 2, oy = box.y + box.h / 2; ctx.save(); ctx.translate(ox, oy); ctx.rotate(rot); ctx.translate(-ox, -oy); }
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    if (l.bg === 'band') { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, cy - m.h / 2 - pad, W, m.h + pad * 2); }
    if (l.bg === 'box') {
      ctx.fillStyle = l.color === '#FFFFFF' || l.color === '#FFE07A' ? 'rgba(43,34,51,0.85)' : 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.roundRect(bx - m.w / 2 - pad, cy - m.h / 2 - pad * 0.7, m.w + pad * 2, m.h + pad * 1.4, Math.min(24, pad)); ctx.fill();
    }
    if (l.bg === 'chip') { // 꽉 찬 흰 알약(해시태그 칩)
      ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.beginPath(); ctx.roundRect(box.left - pad * 1.2, cy - m.h / 2 - pad * 0.55, m.w + pad * 2.4, m.h + pad * 1.1, (m.h + pad * 1.1) / 2); ctx.fill(); ctx.restore();
    }
    if (l.bg === 'pill') {
      ctx.save(); ctx.lineWidth = Math.max(2, l.size * 0.08); ctx.strokeStyle = l.color;
      ctx.beginPath(); ctx.roundRect(bx - m.w / 2 - pad * 1.4, cy - m.h / 2 - pad * 0.6, m.w + pad * 2.8, m.h + pad * 1.2, (m.h + pad * 1.2) / 2); ctx.stroke(); ctx.restore();
    }
    if (l.bg === 'bubble') {
      const rx = m.w / 2 + pad * 1.6, ry = m.h / 2 + pad * 1.3;
      ctx.save(); ctx.lineWidth = Math.max(5, l.size * 0.1); ctx.strokeStyle = '#1C1C22'; ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.moveTo(bx + rx * 0.82, cy - ry * 0.15); ctx.lineTo(bx + rx + l.size * 0.7, cy); ctx.lineTo(bx + rx * 0.8, cy + ry * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(bx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    const dc = findDeco(l.deco);
    // 진한 글자는 밝은 그림자(사진 위 진한 글자가 뭉개지지 않게)
    if (l.bg === 'none' && paper === 'photo' && !dc) { ctx.shadowColor = isDarkColor(l.color) ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.45)'; ctx.shadowBlur = l.size * 0.25; }
    m.split.forEach((segs, i) => {
      const total = segs.reduce((n, x) => n + x.w, 0);
      let x = l.align === 'left' ? box.left : l.align === 'right' ? box.left + m.w - total : bx - total / 2;
      const y = cy - m.h / 2 + m.lineH * (i + 0.5);
      for (const g of segs) {
        if (g.acc && paper === 'grid') { ctx.save(); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#8FD6F0'; ctx.fillRect(x - 4, y + l.size * 0.02, g.w + 8, l.size * 0.42); ctx.restore(); }
        ctx.font = g.acc ? m.accFont : m.base;
        if (dc) drawDecoText(ctx, dc, g.t, x, y, l.size, g.w, g.acc, g.acc ? (l.accentColor ?? l.color) : l.color);
        else { ctx.fillStyle = g.acc ? (l.accentColor ?? l.color) : l.color; ctx.fillText(g.t, x, y); }
        x += g.w;
      }
    });
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.letterSpacing = '0px';
    if (rot) ctx.restore();
    return turned(box, l.rot);
  }
/** 기울인 글자가 차지하는 곳(돌린 네모를 감싸는 네모) */
function turned(b: Rect, deg?: number): Rect {
  if (!deg) return { x: b.x, y: b.y, w: b.w, h: b.h };
  const a = (deg * Math.PI) / 180, c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a));
  const w = b.w * c + b.h * sn, h = b.w * sn + b.h * c;
  return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
}
/** 글자가 차지하는 곳(그리지 않고 재기, px). 자리 찾기(thumbSpot)가 쓴다 */
export function layerRect(l: Layer, H: number): Rect | null {
  mctx ??= measureCtx();
  if (!mctx) return null;
  const m = layout(mctx, l);
  mctx.letterSpacing = '0px';
  return turned(textBox(l, H, m), l.rot);
}
/** 진한 색인지(밝기 0.45 아래) */
export function isDarkColor(hex: string): boolean {
  const n = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!n) return false;
  const v = parseInt(n[1], 16);
  return ((v >> 16) * 0.299 + ((v >> 8) & 255) * 0.587 + (v & 255) * 0.114) / 255 < 0.45;
}

/** 투명자막 글자: 다른 캔버스에 글자 모양을 그리고 그 모양 안에만 사진을 채워 얹는다(사진 확대·옮기기는 그대로 따른다) */
function drawKnockLayer(ctx: CanvasRenderingContext2D, l: Layer, H: number, s: ThumbState, p: PhotoSrc): Rect {
  const off = document.createElement('canvas');
  off.width = W; off.height = H;
  const o = off.getContext('2d');
  if (!o) return drawTextLayer(ctx, l, H, 'knock');
  const rect = drawTextLayer(o, { ...l, color: '#000000', accentColor: '#000000', bg: 'none', deco: undefined }, H, 'knock');
  o.globalCompositeOperation = 'source-in';
  const r = imageRect(s, p);
  o.drawImage(p.img, r.x, r.y, r.w, r.h);
  if (s.dim > 0) { o.fillStyle = `rgba(0,0,0,${s.dim})`; o.fillRect(0, 0, W, H); }
  ctx.drawImage(off, 0, 0);
  return rect;
}

/** 그리기. 누를 수 있는 것(글자·사진)의 자리를 그린 순서대로 돌려준다 */
export function drawThumb(ctx: CanvasRenderingContext2D, p: PhotoSrc | null, s: ThumbState, o: DrawOpts = {}): Hit[] {
  const H = height(s.ratio);
  const paper = s.paper ?? 'photo';
  const hits: Hit[] = [];
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (paper === 'grid') {
    ctx.fillStyle = '#F7FBFF'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#DDE8F2'; ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 54) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 54) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  } else if (paper === 'poster') {
    ctx.fillStyle = s.bgColor ?? '#FFFFFF'; ctx.fillRect(0, 0, W, H);
  } else if (paper === 'note') {
    ctx.fillStyle = '#FFFDF8'; ctx.fillRect(0, 0, W, H);
    drawTomong(ctx, W * 0.78, H * 0.74, W * 0.17);
  } else if (paper === 'knock') {
    const bg = s.knockBg ?? 'black';
    ctx.fillStyle = bg === 'white' ? '#FFFFFF' : '#111111'; ctx.fillRect(0, 0, W, H);
    if (bg === 'blur' && p) {
      const r = imageRect(s, p);
      // 흐림을 못 하는 브라우저(예전 사파리)는 어둡게만 된다
      ctx.save(); ctx.filter = 'blur(28px)'; ctx.drawImage(p.img, r.x - W * 0.05, r.y - H * 0.05, r.w * 1.1, r.h * 1.1); ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, W, H);
    }
  } else {
    ctx.fillStyle = '#E8E2DD'; ctx.fillRect(0, 0, W, H);
  }
  const dark = paper === 'photo' || (paper === 'knock' && s.knockBg !== 'white') || (paper === 'poster' && (s.bgColor ?? '#FFFFFF').toUpperCase() === '#1C1C22');

  const drawPhoto = () => {
    const b = boxPx(s);
    if (p && showCut(s, p)) {
      const r = imageRect(s, p);
      if (o.editing) { ctx.save(); ctx.globalAlpha = 0.28; ctx.drawImage(p.img, r.x, r.y, r.w, r.h); ctx.restore(); }
      ctx.save();
      if (s.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.28)'; ctx.shadowBlur = Math.max(12, r.w * 0.04); ctx.shadowOffsetY = Math.max(6, r.h * 0.025); }
      ctx.drawImage(p.cut.img, r.x, r.y, r.w, r.h);
      ctx.restore();
    } else if (framed(s)) {
      const radius = paper === 'grid' ? 28 : 18;
      ctx.save(); ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, radius); ctx.clip(); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(b.x, b.y, b.w, b.h);
      if (p) { const r = imageRect(s, p); ctx.drawImage(p.img, r.x, r.y, r.w, r.h); }
      if (s.dim > 0) { ctx.fillStyle = `rgba(0,0,0,${s.dim})`; ctx.fillRect(b.x, b.y, b.w, b.h); }
      ctx.restore();
      if (paper === 'grid') { ctx.lineWidth = 6; ctx.strokeStyle = '#1C1C22'; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, radius); ctx.stroke(); }
    } else if (paper === 'knock') {
      // 사진은 글자 안에만(아래 drawText). 여기서는 누를 자리만
    } else {
      if (p) { const r = imageRect(s, p); ctx.drawImage(p.img, r.x, r.y, r.w, r.h); }
      if (s.dim > 0) { ctx.fillStyle = `rgba(0,0,0,${s.dim})`; ctx.fillRect(0, 0, W, H); }
      if (s.fade) { const g = ctx.createLinearGradient(0, H * 0.4, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.82)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    }
    hits.push({ id: PHOTO, ...photoRect(s, p) });
  };

  const drawText = (l: Layer) => {
    if (paper === 'knock' && l.knock && p) { hits.push({ id: l.id, ...drawKnockLayer(ctx, l, H, s, p) }); return; }
    hits.push({ id: l.id, ...drawTextLayer(ctx, l, H, paper) });
  };

  // 글자 뒤 사물(사진 꽉 바탕 + 오려낸 모양): 사진은 맨 뒤, 오려낸 제품만 글자 위에 한 번 더 그려 글자가 뒤로 들어간 것처럼
  const order: (Layer | typeof PHOTO | 'front')[] = drawOrder(s);
  if (p && behind(s, p)) order.splice(1 + Math.max(0, Math.min(s.layers.length, s.photoAt ?? s.layers.length)), 0, 'front');
  for (const item of order) {
    if (item === PHOTO) drawPhoto();
    else if (item === 'front') { if (p?.cut) { const r = imageRect(s, p); ctx.save(); if (s.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 24; } ctx.drawImage(p.cut.img, r.x, r.y, r.w, r.h); ctx.restore(); } }
    else drawText(item);
  }

  if (!o.export) {
    const u = o.unit ?? 2.6;
    // 가운데 맞춤선
    if (o.guides?.v || o.guides?.h) {
      ctx.save(); ctx.strokeStyle = '#E6007E'; ctx.lineWidth = Math.max(2, u * 1.5);
      if (o.guides.v) { ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke(); }
      if (o.guides.h) { ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke(); }
      ctx.restore();
    }
    const sel = hits.find(h => h.id === o.selected);
    if (sel && !(sel.id === PHOTO && !framed(s))) {
      ctx.save();
      ctx.setLineDash([12, 8]); ctx.strokeStyle = dark ? '#FFFFFF' : '#E37D12'; ctx.lineWidth = Math.max(3, u * 1.5); ctx.strokeRect(sel.x, sel.y, sel.w, sel.h); ctx.setLineDash([]);
      if (!o.editing) for (const [x, y] of corners(sel)) {
        ctx.beginPath(); ctx.arc(x, y, Math.max(10, u * 7), 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.lineWidth = Math.max(3, u * 1.5); ctx.strokeStyle = '#E37D12'; ctx.stroke();
      }
      ctx.restore();
    }
    if (o.brush) { ctx.save(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = Math.max(2, u * 1.2); ctx.beginPath(); ctx.arc(o.brush.x, o.brush.y, o.brush.r, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = '#1C1C22'; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.restore(); }
    // 목록 미리보기 영역: 블로그 목록·인스타 격자는 가운데 정사각형만 보여 준다(미리보기에서만)
    if (s.guide && s.ratio === '9:16') {
      // 릴스 커버: 위(메뉴)·아래(아이디·설명·버튼)는 가려질 수 있고, 프로필 격자에는 가운데 3:4만 보인다
      ctx.save();
      ctx.fillStyle = 'rgba(230,0,126,0.16)'; ctx.fillRect(0, 0, W, H * 0.12); ctx.fillRect(0, H * 0.78, W, H * 0.22);
      const gh = W * 4 / 3, gy = (H - gh) / 2;
      ctx.setLineDash([16, 10]); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4; ctx.strokeRect(2, gy + 2, W - 4, gh - 4);
      ctx.font = `700 30px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      const tag = (label: string, x: number, y: number) => { const tw = ctx.measureText(label).width; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x, y, tw + 20, 44); ctx.fillStyle = '#fff'; ctx.fillText(label, x + 10, y + 7); };
      tag('위: 메뉴에 가려질 수 있어요', 14, 14); tag('프로필 격자(3:4)에 보이는 곳', 14, gy + 14); tag('아래: 아이디·설명에 가려져요', 14, H * 0.78 + 14);
      ctx.restore();
    } else if (s.guide && s.ratio !== '1:1') {
      const side = Math.min(W, H), gx = (W - side) / 2, gy = (H - side) / 2;
      ctx.save(); ctx.setLineDash([16, 10]); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4; ctx.strokeRect(gx + 2, gy + 2, side - 4, side - 4);
      ctx.font = `700 28px ${FONT.sans}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = 'rgba(0,0,0,0.55)';
      const label = '목록·격자에 보이는 곳'; const tw = ctx.measureText(label).width;
      ctx.fillRect(gx + 12, gy + 12, tw + 20, 40); ctx.fillStyle = '#fff'; ctx.fillText(label, gx + 22, gy + 18); ctx.restore();
    }
  }
  ctx.restore();
  return hits;
}
/** 네 모서리(왼위·오위·오아래·왼아래) */
export const corners = (r: Rect): [number, number][] => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]];

/* ---------- 저장해 둔 작업 읽기(이 기기 localStorage, 모양을 다시 검사) ---------- */

const HEX = /^#[0-9A-Fa-f]{6}$/;
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const font = (v: unknown): FontKey | undefined => (v === 'sans' || v === 'hand' || v === 'serif' || (typeof v === 'string' && /^(my|kit):[\w-]{1,40}$/.test(v)) ? v as FontKey : undefined);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
export function cleanState(raw: unknown, photoIds: string[]): ThumbState | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  const ratio = RATIOS.some(([r]) => r === v.ratio) ? v.ratio as Ratio : null;
  if (!ratio || !Array.isArray(v.layers)) return null;
  const paper: Paper = v.paper === 'grid' || v.paper === 'poster' || v.paper === 'note' || v.paper === 'knock' ? v.paper : 'photo';
  const layers: Layer[] = (v.layers as unknown[]).slice(0, 12).flatMap(x => {
    if (!x || typeof x !== 'object') return [];
    const l = x as Record<string, unknown>;
    const bg = ['none', 'band', 'box', 'bubble', 'pill', 'chip'].includes(l.bg as string) ? l.bg as TextBg : 'none';
    const out: Layer = { id: str(l.id, 20) || uid(), text: str(l.text, 60), x: num(l.x, -0.5, 1.5, 0.5), y: num(l.y, -0.5, 1.5, 0.5), size: num(l.size, 16, 260, 60),
      color: HEX.test(l.color as string) ? l.color as string : '#1C1C22', bg, font: font(l.font) ?? 'sans', bold: l.bold === true };
    if (typeof l.accent === 'string' && l.accent) out.accent = str(l.accent, 20);
    if (HEX.test(l.accentColor as string)) out.accentColor = l.accentColor as string;
    if (font(l.accentFont)) out.accentFont = font(l.accentFont);
    if (l.align === 'left' || l.align === 'right') out.align = l.align;
    // 다시 열어도 꾸미기·기울기·글자색 자동이 남게(전에는 빠졌음)
    if (typeof l.deco === 'string' && findDeco(l.deco)) out.deco = l.deco;
    const rot = Math.round(num(l.rot, -30, 30, 0));
    if (rot) out.rot = rot;
    if (l.auto === true) out.auto = true;
    if (l.knock === true) out.knock = true;
    return [out];
  });
  const b = v.box as Record<string, unknown> | undefined;
  const box = b && typeof b === 'object' ? { cx: num(b.cx, -1, 2, 0.5), cy: num(b.cy, -1, 2, 0.5), w: num(b.w, 0.04, 4, 0.8), h: num(b.h, 0.04, 4, 0.48) } : undefined;
  return {
    photoId: typeof v.photoId === 'string' && photoIds.includes(v.photoId) ? v.photoId : photoIds[0] ?? null,
    ratio, paper, layers, box, dim: num(v.dim, 0, 0.7, 0), zoom: num(v.zoom, 1, 3, 1), ox: num(v.ox, -1, 1, 0), oy: num(v.oy, -1, 1, 0), guide: v.guide !== false,
    cut: v.cut === true, shadow: v.shadow === true, fade: v.fade === true, photoAt: Math.round(num(v.photoAt, 0, 12, 0)), knockBg: KNOCK_BGS.some(([k]) => k === v.knockBg) ? v.knockBg as KnockBg : undefined, bgColor: HEX.test(v.bgColor as string) ? v.bgColor as string : undefined,
  };
}
