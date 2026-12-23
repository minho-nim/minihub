// 사진 줄이기(원고 사진·가이드 캡처 공용)
type Source = { image: CanvasImageSource; width: number; height: number; done: () => void };

const MAX_SIDE = 1600;

// 1) createImageBitmap(EXIF 회전 반영). 아이폰 사파리는 이 옵션이나 아주 큰 사진(4,800만 화소)에서 실패할 때가 있다.
async function fromBitmap(file: Blob): Promise<Source> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  return { image: bitmap, width: bitmap.width, height: bitmap.height, done: () => bitmap.close() };
}

// 2) <img>로 열기: 사파리는 HEIC·큰 JPG도 여기서는 열고, 회전(EXIF)도 기본으로 반영한다.
function fromImage(file: Blob): Promise<Source> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = 'async';
  return new Promise<Source>((resolve, reject) => {
    img.onload = () => {
      if (!img.naturalWidth || !img.naturalHeight) { URL.revokeObjectURL(url); reject(new Error('empty')); return; }
      resolve({ image: img, width: img.naturalWidth, height: img.naturalHeight, done: () => URL.revokeObjectURL(url) });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
    img.src = url;
  });
}

/** 올리기 전에 브라우저에서 긴 변을 1600px로 줄이고 JPG로 바꾼다(저장 공간·AI 토큰 절약, 위치 정보 등 메타데이터도 빠짐). */
export async function shrinkPhoto(file: File): Promise<Blob> {
  let source: Source;
  try { source = await fromBitmap(file); }
  catch {
    try { source = await fromImage(file); }
    catch { throw new Error(`${file.name}: 이 사진 형식은 열 수 없어요(JPG·PNG로 바꿔 올려 주세요).`); }
  }
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(source.width, source.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('사진을 처리하지 못했어요.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source.image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    canvas.width = canvas.height = 0; // 사파리는 다 쓴 캔버스 메모리를 바로 돌려주지 않아 여러 장째에서 막힌다
    if (!blob) throw new Error('사진을 처리하지 못했어요. 사진이 너무 크면 한 장씩 올려 주세요.');
    return blob;
  } finally { source.done(); }
}
