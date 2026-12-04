import { deco, decoPatch } from './textDeco';
import { TEMPLATES, W, fill, fitCutBox, fitLayer, height, toBox, uid, type Align, type Layer, type Ratio, type Rect, type ThumbState, type ThumbText } from './thumbDraw';

// AI 시안: AI는 원고에서 글자만 짠다(제목·강조 단어·설명·가게 이름). 배치는 디자인 공식으로 앱이 정한다.
// 공식(참고: '외워 두면 쓰는 디자인 공식'): ① 크기·굵기로 순서 만들기(제목+사진 가장 크게, 설명 작게, 가게 이름 가장 작게)
// ② 색은 핵심 단어 하나에만 ③ 여백을 넉넉히, 요소는 가운데나 한쪽 줄에 맞춘다. 사진은 내 사진 그대로(오려낸 모양이 있으면 그것).
export interface Draft { name: string; s: Partial<ThumbState> }
/** 오려낸 제품 정보(있으면): 테두리와 원본 크기 */
export type CutInfo = { bbox: Rect; w: number; h: number } | null;

type T = Omit<Layer, 'id'>;
const L = (l: T): Layer => ({ id: uid(), ...l });
/** 자막 레시피 꾸미기: AI가 고른 것, 없으면 제목으로 정해진 하나(같은 제목이면 늘 같은 틀) */
const MAIN_DECOS = ['double', 'point', 'readable', 'pink', 'clean', 'cutout'];
function pickDeco(title: string, text: Partial<ThumbText> | null) {
  if (text?.deco && deco(text.deco)) return text.deco;
  let h = 0; for (const ch of title) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return MAIN_DECOS[h % MAIN_DECOS.length];
}
/** 꾸미기를 입힌 글자(글씨체·색은 꾸미기 값) */
const D = (id: string, l: Omit<T, 'font' | 'color' | 'bold' | 'bg'> & Partial<T>): Layer => ({ ...L({ font: 'sans', color: '#FFFFFF', bold: false, bg: 'none', ...l }), ...decoPatch(id) });

/** 올린 글씨체 중 시안에 쓸 것: 내가 올린 것 중 가장 최근, 없으면 같이 쓰는 글씨체 중 가장 최근 */
export function pickMyFont(fonts: { id: string; name: string; created_at: number; mine?: boolean }[]): MyDraftFont | null {
  const sorted = [...fonts].sort((a, b) => Number(b.mine !== false) - Number(a.mine !== false) || b.created_at - a.created_at);
  return sorted[0] ? { id: sorted[0].id, name: sorted[0].name } : null;
}
export type MyDraftFont = { id: string; name: string };
/** 내 글씨체 시안 1장(2026-12-04 소유자 요청): 자막 레시피 시안(8번째)의 모양은 그대로, 모든 글자를 올린 글씨체로 바꿔 맨 뒤에 더한다 */
export function withMyFont(list: Draft[], font: MyDraftFont | null | undefined): Draft[] {
  const base = list[7] ?? list[0];
  if (!font || !base?.s.layers) return list;
  const key = `my:${font.id}` as const;
  return [...list, { name: `내 글씨체 · ${font.name}`, s: { ...base.s, layers: base.s.layers.map(l => ({ ...l, font: key, accentFont: l.accentFont ? key : l.accentFont })) } }];
}
export function makeDrafts(title: string, text: Partial<ThumbText> | null, ratio: Ratio, cut: CutInfo): Draft[] {
  const v = fill(title, text ?? undefined);
  const H = height(ratio);
  const k = Math.min(1, H / 1080); // 4:3처럼 낮은 비율은 글자를 조금 작게
  const sz = (n: number) => Math.round(n * k);
  const fit = (ls: Layer[]) => ls.map(l => fitLayer(l, W * (l.align && l.align !== 'center' ? 0.86 : 0.9)));
  const oneLine = v.title.replace(/\n/g, ' ');
  const lines = v.title.split('\n').length;
  /** 제목 윗줄이 top(비율)에 오도록 가운데 y, 아랫줄 끝(비율) */
  const titleAt = (top: number, size: number) => { const h = (size * 1.25 * lines) / H; return { y: top + h / 2, bottom: top + h }; };
  // 사진 자리: 오려낸 제품이면 제품이 target에 꽉 차게, 아니면 target이 사진 상자(둥근 네모)
  const place = (x0: number, y0: number, x1: number, y1: number, front: boolean, count: number): Partial<ThumbState> => {
    const r = { x: x0 * W, y: y0 * H, w: (x1 - x0) * W, h: (y1 - y0) * H };
    return cut
      ? { cut: true, box: fitCutBox(r, cut.bbox, cut.w, cut.h, H), photoAt: front ? count : 0, zoom: 1, ox: 0, oy: 0 }
      : { cut: false, box: toBox(r, H), photoAt: 0, zoom: 1, ox: 0, oy: 0 };
  };
  const drafts: Draft[] = [];

  // 1) 포스터 명조: 작은 라벨 → 큰 명조 제목(제품이 아래를 살짝 덮음) → 큰 제품 → 작은 설명 → 가장 작은 가게 이름
  {
    const t = titleAt(0.125, sz(124));
    const layers = fit([
      L({ text: '솔직 후기', x: 0.5, y: 0.065, size: sz(28), color: '#1C1C22', bg: 'pill', font: 'serif', bold: false }),
      L({ text: v.title, x: 0.5, y: t.y, size: sz(124), color: '#1C1C22', bg: 'none', font: 'serif', bold: true }),
      L({ text: v.sub, x: 0.5, y: 0.865, size: sz(32), color: '#3A3A40', bg: 'none', font: 'serif', bold: false }),
      ...(v.brand ? [L({ text: v.brand, x: 0.5, y: 0.93, size: sz(24), color: '#1C1C22', bg: 'none', font: 'serif', bold: true })] : []),
    ]);
    drafts.push({ name: '포스터 명조', s: { paper: 'poster', bgColor: '#FFFFFF', dim: 0, shadow: false, layers, ...(cut ? place(0.1, t.bottom - 0.05, 0.9, 0.83, true, 2) : place(0.12, t.bottom + 0.02, 0.88, 0.83, false, 0)) } });
  }
  // 2) 크게·굵게: 왼쪽 줄 맞춤, 아주 큰 고딕 제목 + 핵심 단어만 주황, 제품은 오른쪽 아래 크게
  {
    const layers = fit([
      ...(v.brand ? [L({ text: v.brand, x: 0.07, y: 0.08, size: sz(28), color: '#8A7F76', bg: 'none', font: 'sans', bold: true, align: 'left' })] : []),
      L({ text: v.title, x: 0.07, y: titleAt(0.13, sz(128)).y, size: sz(128), color: '#1C1C22', bg: 'none', font: 'sans', bold: true, accent: v.accent || undefined, accentColor: '#E37D12', accentFont: 'sans', align: 'left' }),
      L({ text: v.sub, x: 0.07, y: titleAt(0.13, sz(128)).bottom + 0.05, size: sz(36), color: '#3A3A40', bg: 'none', font: 'sans', bold: false, align: 'left' }),
    ]);
    drafts.push({ name: '크게·굵게', s: { paper: 'poster', bgColor: '#FFF6EC', dim: 0, shadow: true, layers, ...place(cut ? 0.28 : 0.3, titleAt(0.13, sz(128)).bottom + 0.1, cut ? 0.97 : 0.94, cut ? 0.97 : 0.94, true, layers.length) } });
  }
  // 3) 어두운 바탕 색 강조: 흰 제목에 핵심 단어만 노랑
  {
    const t = titleAt(0.07, sz(110));
    const layers = fit([
      L({ text: v.title, x: 0.5, y: t.y, size: sz(110), color: '#FFFFFF', bg: 'none', font: 'sans', bold: true, accent: v.accent || undefined, accentColor: '#FFE07A', accentFont: 'sans' }),
      L({ text: v.sub, x: 0.5, y: 0.91, size: sz(34), color: '#C9C9D1', bg: 'none', font: 'sans', bold: false }),
    ]);
    drafts.push({ name: '어두운 바탕', s: { paper: 'poster', bgColor: '#1C1C22', dim: 0, shadow: false, layers, ...place(0.12, t.bottom + 0.04, 0.88, 0.85, false, 0) } });
  }
  // 4) 사진 꽉 채우기: 사진 위 큰 흰 제목(핵심 단어 손글씨 노랑) + 아래 띠 설명
  {
    const layers = fit([
      ...(v.brand ? [L({ text: v.brand, x: 0.5, y: 0.09, size: sz(30), color: '#FFFFFF', bg: 'none', font: 'sans', bold: true })] : []),
      L({ text: v.title, x: 0.5, y: 0.47, size: sz(104), color: '#FFFFFF', bg: 'none', font: 'sans', bold: true, accent: v.accent || undefined, accentColor: '#FFE07A', accentFont: 'hand' }),
      L({ text: v.sub, x: 0.5, y: 0.87, size: sz(42), color: '#FFFFFF', bg: 'band', font: 'sans', bold: false }),
    ]);
    drafts.push({ name: '사진 꽉 채우기', s: { paper: 'photo', dim: 0.35, layers, cut: false, photoAt: 0, zoom: 1, ox: 0, oy: 0 } });
  }
  // 5) 모눈 노트(T2)
  {
    const t2 = TEMPLATES.find(t => t.name === 'T2 모눈 노트')!.make(title, { ...v, title: oneLine });
    drafts.push({ name: '모눈 노트', s: { ...t2, layers: fit(t2.layers), cut: false, box: undefined, photoAt: 0, zoom: 1, ox: 0, oy: 0 } });
  }
  // 6) 라벨 + 아래 제목: 위에 테두리 라벨, 가운데 제품, 아래 큰 제목(핵심 단어 빨강)
  {
    const layers = fit([
      L({ text: v.brand || '오늘의 추천', x: 0.5, y: 0.075, size: sz(28), color: '#1C1C22', bg: 'pill', font: 'sans', bold: true }),
      L({ text: oneLine, x: 0.5, y: 0.75, size: sz(100), color: '#1C1C22', bg: 'none', font: 'sans', bold: true, accent: v.accent || undefined, accentColor: '#F2493E', accentFont: 'sans' }),
      L({ text: v.sub, x: 0.5, y: 0.885, size: sz(32), color: '#55555C', bg: 'none', font: 'sans', bold: false }),
    ]);
    drafts.push({ name: '라벨·아래 제목', s: { paper: 'poster', bgColor: '#F3F1EC', dim: 0, shadow: true, layers, ...place(0.14, 0.14, 0.86, 0.65, false, 0) } });
  }
  // 7) 사진 + 태그 칩 + 큰 제목(소유자 참고 2026-11-29: 인스타 게시물 첫 장): 사진 꽉, 아래만 어둡게, 왼쪽 줄에 흰 태그 칩 → 큰 흰 제목
  {
    const tags = (text?.tags?.length ? text.tags : [text?.kicker, v.brand].filter((x): x is string => !!x)).slice(0, 3);
    const t = titleAt(0.8 - (sz(96) * 1.25 * lines) / H, sz(96));
    let x = 0.075;
    const chips = tags.map(tag => { const l = L({ text: `#${tag.replace(/\s+/g, '')}`, x, y: t.y - (sz(96) * 1.25 * lines) / H / 2 - 0.05, size: sz(30), color: '#1C1C22', bg: 'chip', font: 'sans', bold: true, align: 'left' }); x += (tag.length + 1.6) * sz(30) / W + 0.04; return l; });
    const layers = fit([
      ...chips.filter(c => c.x < 0.8),
      L({ text: v.title, x: 0.075, y: t.y, size: sz(96), color: '#FFFFFF', bg: 'none', font: 'sans', bold: true, align: 'left' }),
    ]);
    drafts.push({ name: '사진·태그·큰 제목', s: { paper: 'photo', dim: 0, fade: true, layers, cut: false, photoAt: 0, zoom: 1, ox: 0, oy: 0 } });
  }
  // 자막 레시피: 사진을 꽉 채우고 AI가 고른 꾸미기(캡컷 자막 레시피 글씨체·획·그림자)로 제목을 얹는다
  {
    const id = pickDeco(title, text);
    const t = titleAt(0.36, sz(120));
    const layers = fit([
      D(id, { text: v.title, x: 0.5, y: t.y, size: sz(120), accent: v.accent || undefined }),
      ...(v.sub ? [D(id === 'marker' ? 'clean' : id, { text: v.sub, x: 0.5, y: Math.min(0.9, t.bottom + 0.08), size: sz(44) })] : []),
    ]);
    drafts.push({ name: `자막 레시피 · ${deco(id)?.name ?? ''}`, s: { paper: 'photo', dim: 0.12, shadow: false, layers, cut: false, photoAt: 0, zoom: 1, ox: 0, oy: 0 } });
  }
  return drafts;
}

/**
 * 릴스 커버 시안(9:16, 소유자 요청 2026-11-29: 글씨가 하나가 아닐 때가 많다 → 요즘 릴스 커버 유행 형식).
 * 안전 영역: 위 12%(메뉴)·아래 22%(아이디·설명·버튼)는 비우고, 중요한 글자는 프로필 격자(가운데 3:4) 안에 둔다.
 * 형식: 훅 3단 · 숫자 강조 · 글자 뒤 사물(오려낸 제품이 있을 때) · 자막바 · 스티커 태그 · 목록 · 질문. 글자는 AI가 원고에서 뽑은 것만.
 */
export function makeReelsDrafts(title: string, text: Partial<ThumbText> | null, cut: CutInfo): Draft[] {
  const v = fill(title, text ?? undefined);
  const ratio: Ratio = '9:16';
  const fit = (ls: Layer[]) => ls.map(l => fitLayer(l, W * (l.align && l.align !== 'center' ? 0.84 : 0.88)));
  const oneLine = v.title.replace(/\n/g, ' ');
  const kicker = text?.kicker || v.brand || '솔직 후기';
  const info = text?.info || v.sub;
  const tags = (text?.tags?.length ? text.tags : [v.sub, v.tip].filter(Boolean)).slice(0, 4);
  const list = (text?.list?.length ? text.list : tags).slice(0, 3);
  const full = { paper: 'photo' as const, ratio, cut: false, photoAt: 0, zoom: 1, ox: 0, oy: 0, guide: true };
  const drafts: Draft[] = [];

  // 1) 훅 3단: 작은 머리말 → 큰 제목(핵심 단어만 노랑) → 정보 띠
  drafts.push({ name: '릴스 훅 3단', s: { ...full, dim: 0.38, layers: fit([
    L({ text: kicker, x: 0.5, y: 0.19, size: 44, color: '#FFFFFF', bg: 'pill', font: 'sans', bold: true }),
    L({ text: v.title, x: 0.5, y: 0.41, size: 132, color: '#FFFFFF', bg: 'none', font: 'sans', bold: true, accent: v.accent || undefined, accentColor: '#FFE07A', accentFont: 'sans' }),
    ...(info ? [L({ text: info, x: 0.5, y: 0.64, size: 48, color: '#FFFFFF', bg: 'band', font: 'sans', bold: false })] : []),
  ]) } });
  // 2) 숫자 강조: 원고에 있는 숫자(없으면 핵심 단어)를 아주 크게
  const big = text?.number || v.accent || oneLine.split(' ')[0];
  drafts.push({ name: '릴스 숫자 강조', s: { ...full, dim: 0.45, layers: fit([
    L({ text: kicker, x: 0.5, y: 0.2, size: 46, color: '#FFFFFF', bg: 'none', font: 'sans', bold: true }),
    L({ text: big, x: 0.5, y: 0.37, size: 250, color: '#FFE07A', bg: 'none', font: 'sans', bold: true }),
    L({ text: oneLine, x: 0.5, y: 0.53, size: 78, color: '#FFFFFF', bg: 'none', font: 'sans', bold: true }),
    ...(v.sub && v.sub !== big ? [L({ text: v.sub, x: 0.5, y: 0.62, size: 44, color: '#FFFFFF', bg: 'none', font: 'sans', bold: false })] : []),
  ]) } });
  // 3) 글자 뒤 사물: 큰 제목 위에 오려낸 제품을 한 번 더 그려 글자가 뒤로 들어간 것처럼(오려낸 모양이 없으면 큰 제목만)
  {
    const head = v.title.split('\n')[0];
    const layers = fit([
      L({ text: head, x: 0.5, y: 0.33, size: 230, color: '#FFFFFF', bg: 'none', font: 'sans', bold: true }),
      L({ text: v.title.split('\n')[1] || v.sub, x: 0.5, y: 0.68, size: 56, color: '#FFFFFF', bg: 'box', font: 'sans', bold: true }),
    ]);
    drafts.push({ name: cut ? '릴스 글자 뒤 사물' : '릴스 큰 제목', s: { ...full, dim: 0.2, shadow: !!cut, layers, ...(cut ? { cut: true, photoAt: 1 } : {}) } });
  }
  // 4) 자막바: 가운데보다 조금 아래, 반투명 상자 두 줄
  drafts.push({ name: '릴스 자막바', s: { ...full, dim: 0, layers: fit([
    L({ text: kicker, x: 0.5, y: 0.2, size: 40, color: '#1C1C22', bg: 'box', font: 'sans', bold: true }),
    L({ text: v.title, x: 0.5, y: 0.58, size: 76, color: '#FFFFFF', bg: 'box', font: 'sans', bold: true, accent: v.accent || undefined, accentColor: '#FFE07A', accentFont: 'sans' }),
    ...(info ? [L({ text: info, x: 0.5, y: 0.7, size: 42, color: '#1C1C22', bg: 'box', font: 'sans', bold: false })] : []),
  ]) } });
  // 5) 스티커 태그: 왼쪽 큰 제목 + 태그 스티커 여러 개(색을 번갈아)
  {
    const spots: [number, number, Align][] = [[0.08, 0.52, 'left'], [0.92, 0.58, 'right'], [0.1, 0.64, 'left'], [0.9, 0.7, 'right']];
    drafts.push({ name: '릴스 스티커 태그', s: { ...full, dim: 0.25, layers: fit([
      L({ text: v.title, x: 0.08, y: 0.3, size: 118, color: '#FFFFFF', bg: 'none', font: 'sans', bold: true, align: 'left', accent: v.accent || undefined, accentColor: '#FFE07A', accentFont: 'sans' }),
      ...tags.map((t, i) => L({ text: `#${t}`, x: spots[i][0], y: spots[i][1], size: 50, color: i % 2 ? '#1C1C22' : '#FFFFFF', bg: 'box', font: 'sans', bold: true, align: spots[i][2] })),
    ]) } });
  }
  // 6) 목록: 밝은 바탕, 제목 → 번호 목록 → 사진
  drafts.push({ name: '릴스 목록', s: { paper: 'poster', ratio, bgColor: '#FFF6EC', dim: 0, shadow: true, guide: true, zoom: 1, ox: 0, oy: 0, cut: false, photoAt: 0,
    box: toBox({ x: 0.1 * W, y: 0.52 * 1920, w: 0.8 * W, h: 0.24 * 1920 }, 1920),
    layers: fit([
      L({ text: kicker, x: 0.5, y: 0.17, size: 40, color: '#1C1C22', bg: 'pill', font: 'sans', bold: true }),
      L({ text: v.title, x: 0.5, y: 0.27, size: 104, color: '#1C1C22', bg: 'none', font: 'sans', bold: true, accent: v.accent || undefined, accentColor: '#E37D12', accentFont: 'sans' }),
      ...list.map((t, i) => L({ text: `${i + 1}  ${t}`, x: 0.12, y: 0.37 + i * 0.045, size: 60, color: '#1C1C22', bg: 'none', font: 'sans', bold: i === 0, align: 'left' })),
    ]) } });
  // 7) 질문: 궁금하게 만드는 질문 크게 + 손글씨 한 줄 답
  drafts.push({ name: '릴스 질문', s: { ...full, dim: 0.5, layers: fit([
    L({ text: kicker, x: 0.5, y: 0.2, size: 42, color: '#FFFFFF', bg: 'pill', font: 'sans', bold: true }),
    L({ text: text?.question || `${oneLine}?`.replace(/\?\?$/, '?'), x: 0.5, y: 0.42, size: 112, color: '#FFFFFF', bg: 'none', font: 'sans', bold: true }),
    L({ text: v.tip || v.sub, x: 0.5, y: 0.56, size: 68, color: '#FFE07A', bg: 'none', font: 'hand', bold: false }),
  ]) } });
  // 릴스 자막 레시피: 머리말 + 큰 제목 + 정보 한 줄을 AI가 고른 꾸미기로
  {
    const id = pickDeco(title, text);
    drafts.push({ name: `릴스 자막 레시피 · ${deco(id)?.name ?? ''}`, s: { ...full, dim: 0.1, layers: fit([
      D('point', { text: kicker, x: 0.5, y: 0.22, size: 48, accent: kicker }),
      D(id, { text: v.title, x: 0.5, y: 0.42, size: 128, accent: v.accent || undefined }),
      ...(info ? [D(id === 'marker' ? 'clean' : id, { text: info, x: 0.5, y: 0.6, size: 50 })] : []),
    ]) } });
  }
  return drafts;
}
