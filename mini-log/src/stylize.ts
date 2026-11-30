// 기기 안에서 사진을 그림체로 바꾸기(소유자 결정 2026-11-30, 사진 찾아오기 '다시 그리기' 중 기기 안 방식). AI·외부 전송 없음.
// 캔버스 filter는 아이폰 사파리에서 안 되므로 픽셀을 직접 계산한다(사진 고치기와 같은 방식).
export type DrawStyle = 'illust' | 'sketch' | 'watercolor';
export const DRAW_STYLES: [DrawStyle, string][] = [['illust', '일러스트'], ['sketch', '스케치'], ['watercolor', '수채화']];

/** 가로·세로로 r칸씩 평균(빠른 상자 흐림) */
function boxBlur(src: Float32Array, w: number, h: number, r: number) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    let acc = 0; for (let x = -r; x <= r; x++) acc += src[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) { tmp[y * w + x] = acc / (2 * r + 1); acc += src[y * w + Math.min(w - 1, x + r + 1)] - src[y * w + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0; for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) { out[y * w + x] = acc / (2 * r + 1); acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; }
  }
  return out;
}

/** ImageData를 그림체로 바꾼다(제자리) */
export function stylizePixels(img: ImageData, style: DrawStyle) {
  const { width: w, height: h, data } = img, n = w * h;
  const gray = new Float32Array(n);
  for (let i = 0; i < n; i++) gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  if (style === 'sketch') {
    // 연필 스케치: 흐린 반전과 색 닷지
    const inv = new Float32Array(n); for (let i = 0; i < n; i++) inv[i] = 255 - gray[i];
    const blur = boxBlur(inv, w, h, Math.max(2, Math.round(Math.min(w, h) / 120)));
    for (let i = 0; i < n; i++) { const v = Math.min(255, (gray[i] * 255) / Math.max(1, 255 - blur[i])); const t = 0.92 * v + 8; data[i * 4] = t; data[i * 4 + 1] = t; data[i * 4 + 2] = t - 4; }
    return img;
  }
  // 윤곽선(밝기 차이)
  const edge = new Float32Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; edge[i] = Math.abs(gray[i + 1] - gray[i - 1]) + Math.abs(gray[i + w] - gray[i - w]); }
  if (style === 'illust') {
    // 일러스트: 색 단계 줄이기 + 채도 올리기 + 진한 윤곽
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 3; c++) { const v = data[i * 4 + c]; const s = gray[i] + (v - gray[i]) * 1.35; data[i * 4 + c] = Math.round(Math.min(255, Math.max(0, s)) / 51) * 51; }
      if (edge[i] > 60) for (let c = 0; c < 3; c++) data[i * 4 + c] *= 0.35;
    }
    return img;
  }
  // 수채화: 채널마다 흐림 + 단계 + 종이 색 + 옅은 윤곽
  const r = Math.max(2, Math.round(Math.min(w, h) / 160));
  for (let c = 0; c < 3; c++) {
    const ch = new Float32Array(n); for (let i = 0; i < n; i++) ch[i] = data[i * 4 + c];
    const b = boxBlur(ch, w, h, r);
    for (let i = 0; i < n; i++) { const v = Math.round(b[i] / 32) * 32; data[i * 4 + c] = Math.min(255, v * 0.88 + (c === 2 ? 22 : 30)); }
  }
  for (let i = 0; i < n; i++) if (edge[i] > 70) for (let c = 0; c < 3; c++) data[i * 4 + c] *= 0.75;
  return img;
}

/** 그림 주소(같은 출처) → 그림체로 바꾼 JPEG(긴 변 1280px까지) */
export async function stylizeUrl(url: string, style: DrawStyle): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('사진을 불러오지 못했어요.');
  const bitmap = await createImageBitmap(await res.blob());
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale)), h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!; ctx.drawImage(bitmap, 0, 0, w, h);
  ctx.putImageData(stylizePixels(ctx.getImageData(0, 0, w, h), style), 0, 0);
  return new Promise((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error('그림을 만들지 못했어요.'))), 'image/jpeg', 0.9));
}
