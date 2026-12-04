import type { Layer } from './thumbDraw';

// 글자 꾸미기(자막 레시피): 캡컷 자막 레시피(오뜨) 사진의 값을 캔버스로 옮긴 틀. 글씨체·색·획·그림자·빛·배경을 한 번에 입힌다.
// 크기 숫자(획 굵기·그림자 거리)는 글자 크기에 대한 비율이라 글자를 키우거나 줄여도 모양이 같다.
// 사람은 '꾸미기'에서 고르고, AI 시안은 원고 분위기에 맞는 틀 이름을 골라 쓴다(그림은 앱이 그림, 그림 생성 없음).
export interface Deco {
  id: string; name: string; note: string;
  /** 쓸 글씨체(fontKit id)와 기본 색 */
  font: string; color: string; accentColor?: string;
  /** 바깥부터 안쪽 순서의 획(굵기는 글자 크기 비율) */
  strokes?: { color: string; w: number }[];
  /** 선명한 그림자(흐림 0): 거리는 글자 크기 비율, 오른쪽 아래로 */
  hard?: { color: string; d: number };
  /** 넓게 번지는 빛(글로우) */
  glow?: { color: string; blur: number };
  /** 위·아래 두 색으로 나눈 글자(복제→마스크 나누기) */
  split?: [string, string];
  /** 강조 단어 뒤 상자 색(포인트 배경) */
  accentBox?: string;
  /** 자간(글자 크기 비율, 음수면 좁게) */
  ls?: number;
}

export const DECOS: Deco[] = [
  { id: 'double', name: '이중획 타이틀', note: '한겨레결체 · 굵은 연보라 획 + 검은 테', font: 'hankyoreh', color: '#1C1C22', accentColor: '#1C1C22', strokes: [{ color: '#000000', w: 0.42 }, { color: '#EDB5FF', w: 0.3 }], ls: -0.04 },
  { id: 'point', name: '포인트 자막', note: '이랜드 초이스체 · 흰 글자 + 검은 획·빛, 강조 단어는 연두 상자', font: 'eland-b', color: '#FFFFFF', accentColor: '#1C1C22', strokes: [{ color: '#000000', w: 0.16 }], glow: { color: 'rgba(0,0,0,0.6)', blur: 0.5 }, accentBox: '#CBFFA5', ls: -0.02 },
  { id: 'gradient', name: '그라데이션 자막', note: '뒤틀림체 · 위 하늘색/아래 노랑, 회색 획', font: 'distort', color: '#DAF7FF', strokes: [{ color: '#808080', w: 0.1 }], split: ['#DAF7FF', '#FFF4C5'], ls: -0.02 },
  { id: 'cutout', name: '배경제거 응용', note: '페이퍼로지 · 흰 글자 + 검은 획 + 오른쪽 아래 그림자(사진 속 사람·제품을 글자 앞으로)', font: 'paperlogy', color: '#FFFFFF', strokes: [{ color: '#000000', w: 0.1 }], hard: { color: '#000000', d: 0.05 }, ls: -0.01 },
  { id: 'readable', name: '가독성 그림자', note: '프리젠테이션 · 연두 글자 + 검은 획 + 선명한 그림자', font: 'freesentation', color: '#81FF84', accentColor: '#FFFFFF', strokes: [{ color: '#000000', w: 0.18 }], hard: { color: '#000000', d: 0.08 }, ls: -0.01 },
  { id: 'pink', name: '포인트 컬러', note: '조선굴림체 · 진분홍 글자 + 검은 획, 강조 단어는 분홍 상자', font: 'chosun-gulim', color: '#FF3CCE', accentColor: '#FFFFFF', strokes: [{ color: '#000000', w: 0.16 }], accentBox: '#FF3CCE' },
  { id: 'clean', name: '클린 글로우', note: '넥슨 Lv.2 고딕 · 연노랑 글자에 은은한 검은 빛(획 없음)', font: 'nexon-lv2', color: '#FCFFB3', accentColor: '#FFFFFF', glow: { color: 'rgba(0,0,0,0.75)', blur: 0.6 } },
  { id: 'marker', name: '형광펜 밑줄', note: '프리텐다드 · 검은 글자, 강조 단어 아래 하늘색 형광펜', font: 'pretendard', color: '#1C1C22', accentColor: '#1C1C22', accentBox: 'marker:#8FD6F0', ls: -0.02 },
  { id: 'hand', name: '손글씨 메모', note: '꽃집막내딸 · 흰 글자 + 얇은 검은 획', font: 'flowershop', color: '#FFFFFF', strokes: [{ color: '#1C1C22', w: 0.1 }] },
  // 추천 기본 자막 + 색 조합(레시피 06)
  { id: 'c-pretendard', name: '프리텐다드 연두', note: '프리텐다드 · #c9ff7d 글자 + 검은 획', font: 'pretendard', color: '#C9FF7D', accentColor: '#FFFFFF', strokes: [{ color: '#000000', w: 0.14 }] },
  { id: 'c-daegu', name: '대구북성로 복숭아', note: '대구북성로 · #ff9c9c 글자 + 연한 획', font: 'daegu', color: '#FF9C9C', strokes: [{ color: '#F6FFE7', w: 0.16 }] },
  { id: 'c-sokcho', name: '속초바다 밤바다', note: '속초바다 바탕체 · 짙은 자주 글자 + 하늘색 획', font: 'sokcho', color: '#390F29', strokes: [{ color: '#DAF2FF', w: 0.16 }] },
  { id: 'c-neujoh', name: '느좋체 와인', note: '느좋체 · #b43470 글자 + 크림 획', font: 'neujoh', color: '#B43470', strokes: [{ color: '#FFF1CA', w: 0.16 }] },
  { id: 'c-dagyeong', name: '다경체 레몬', note: '온글잎 의청수 다경체 · 연노랑 글자 + 진갈색 획', font: 'dagyeong', color: '#FEFFD2', accentColor: '#D9FFCA', strokes: [{ color: '#3E392B', w: 0.14 }] },
  { id: 'c-gmarket', name: 'G마켓 산스 굵게', note: 'G마켓 산스 · 흰 글자 + 검은 획', font: 'gmarket', color: '#FFFFFF', strokes: [{ color: '#000000', w: 0.12 }] },
  { id: 'c-money', name: '머니그라피 둥글게', note: '머니그라피 라운디드 · 흰 글자 + 은은한 빛', font: 'moneygraphy', color: '#FFFFFF', glow: { color: 'rgba(0,0,0,0.55)', blur: 0.4 } },
  { id: 'c-jeju', name: '제주명조 감성', note: '제주명조 · 흰 글자 + 은은한 빛', font: 'jeju-myeongjo', color: '#FFFFFF', glow: { color: 'rgba(0,0,0,0.6)', blur: 0.4 } },
];
const BY_ID = new Map(DECOS.map(d => [d.id, d]));
export const deco = (id?: string) => (id ? BY_ID.get(id) : undefined);

/** 꾸미기를 고르면 글자에 입힐 값(글씨체·색). 바탕은 없앤다(획·그림자가 바탕 역할) */
export function decoPatch(id: string | null): Partial<Layer> {
  const d = id ? BY_ID.get(id) : undefined;
  if (!d) return { deco: undefined };
  return { deco: d.id, font: `kit:${d.font}`, accentFont: undefined, color: d.color, accentColor: d.accentColor, bold: false, bg: 'none' };
}

/** 한 조각(글자 일부)을 꾸미기대로 그린다. y는 가운데(textBaseline middle) */
export function drawDecoText(ctx: CanvasRenderingContext2D, d: Deco, t: string, x: number, y: number, size: number, w: number, accent: boolean, fillColor: string) {
  ctx.save();
  ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  if (accent && d.accentBox) {
    const marker = d.accentBox.startsWith('marker:');
    ctx.fillStyle = marker ? d.accentBox.slice(7) : d.accentBox;
    if (marker) { ctx.globalAlpha = 0.85; ctx.fillRect(x - size * 0.06, y + size * 0.02, w + size * 0.12, size * 0.4); ctx.globalAlpha = 1; }
    else ctx.fillRect(x - size * 0.14, y - size * 0.62, w + size * 0.28, size * 1.22);
  }
  if (d.glow) {
    ctx.shadowColor = d.glow.color; ctx.shadowBlur = size * d.glow.blur; ctx.fillStyle = fillColor;
    ctx.fillText(t, x, y); ctx.fillText(t, x, y);
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
  }
  const outline = (dx: number, dy: number, color?: string) => {
    for (const s of d.strokes ?? []) { ctx.lineWidth = size * s.w; ctx.strokeStyle = color ?? s.color; ctx.strokeText(t, x + dx, y + dy); }
  };
  if (d.hard) { const o = size * d.hard.d; outline(o, o, d.hard.color); ctx.fillStyle = d.hard.color; ctx.fillText(t, x + o, y + o); }
  outline(0, 0);
  if (d.split && !accent) {
    const g = ctx.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
    g.addColorStop(0, d.split[0]); g.addColorStop(0.5, d.split[0]); g.addColorStop(0.5, d.split[1]); g.addColorStop(1, d.split[1]);
    ctx.fillStyle = g;
  } else ctx.fillStyle = fillColor;
  ctx.fillText(t, x, y);
  ctx.restore();
}
