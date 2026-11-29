import { TEMPLATES, W, fill, fitCutBox, fitLayer, height, toBox, uid, type Layer, type Ratio, type Rect, type ThumbState, type ThumbText } from './thumbDraw';

// AI 시안: AI는 원고에서 글자만 짠다(제목·강조 단어·설명·가게 이름). 배치는 디자인 공식으로 앱이 정한다.
// 공식(참고: '외워 두면 쓰는 디자인 공식'): ① 크기·굵기로 순서 만들기(제목+사진 가장 크게, 설명 작게, 가게 이름 가장 작게)
// ② 색은 핵심 단어 하나에만 ③ 여백을 넉넉히, 요소는 가운데나 한쪽 줄에 맞춘다. 사진은 내 사진 그대로(오려낸 모양이 있으면 그것).
export interface Draft { name: string; s: Partial<ThumbState> }
/** 오려낸 제품 정보(있으면): 테두리와 원본 크기 */
export type CutInfo = { bbox: Rect; w: number; h: number } | null;

type T = Omit<Layer, 'id'>;
const L = (l: T): Layer => ({ id: uid(), ...l });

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
  return drafts;
}
