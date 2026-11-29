// 복사한 사진 붙여넣기: PC는 Ctrl+V(붙여넣기 이벤트), 휴대폰은 버튼(클립보드 읽기, 브라우저가 '붙여넣기' 확인을 띄움).
// 그림 파일만 꺼낸다(글자는 그대로 글 칸에 붙는다).
const ext = (type: string) => (type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : type === 'image/gif' ? 'gif' : 'jpg');
const named = (blob: Blob, i: number) => new File([blob], `붙여넣은 사진 ${i + 1}.${ext(blob.type)}`, { type: blob.type || 'image/png' });

/** 붙여넣기 이벤트에서 그림 파일만 */
export function imagesFromPaste(e: ClipboardEvent): File[] {
  const items = [...(e.clipboardData?.items ?? [])].filter(it => it.kind === 'file' && it.type.startsWith('image/'));
  return items.map((it, i) => { const f = it.getAsFile(); return f && (f.name && f.name !== 'image.png' ? f : named(f, i)); }).filter((f): f is File => !!f);
}
/** 이 브라우저가 버튼으로 클립보드 그림을 읽을 수 있나 */
export const canReadClipboard = () => typeof navigator !== 'undefined' && typeof navigator.clipboard?.read === 'function';
/** 버튼으로 클립보드의 그림 읽기. 그림이 없으면 빈 목록, 허락하지 않으면 오류 */
export async function readClipboardImages(): Promise<File[]> {
  const out: File[] = [];
  for (const item of await navigator.clipboard.read()) {
    const type = item.types.find(t => t.startsWith('image/'));
    if (type) out.push(named(await item.getType(type), out.length));
  }
  return out;
}
