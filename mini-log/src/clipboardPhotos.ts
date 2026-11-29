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

// 끌어다 놓기: 사진 여러 장·폴더째로. 사진(이미지 파일)만 꺼내고, 폴더 안 폴더도 읽는다(최대 100개까지 살펴봄).
type Entry = { isFile: boolean; isDirectory: boolean; name: string; file?: (ok: (f: File) => void, no: (e: unknown) => void) => void; createReader?: () => { readEntries: (ok: (list: Entry[]) => void, no: (e: unknown) => void) => void } };
const isImage = (f: File) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(f.name);
/** 끌어 온 것에 파일이 있나(글자·링크 끌기는 무시) */
export const hasFiles = (dt: DataTransfer | null) => !!dt && [...dt.types].includes('Files');
/** 끌어다 놓은 것에서 사진 파일만(폴더는 안까지, 이름 순서) */
export async function imagesFromDrop(dt: DataTransfer): Promise<File[]> {
  const entries = [...dt.items].map(it => (it.kind === 'file' && typeof (it as DataTransferItem & { webkitGetAsEntry?: () => Entry | null }).webkitGetAsEntry === 'function' ? (it as DataTransferItem & { webkitGetAsEntry: () => Entry | null }).webkitGetAsEntry() : null));
  if (!entries.some(e => e?.isDirectory)) return [...dt.files].filter(isImage);
  const out: File[] = [];
  let seen = 0;
  const walk = async (e: Entry): Promise<void> => {
    if (++seen > 100) return;
    if (e.isFile && e.file) { const f = await new Promise<File | null>(ok => e.file!(ok, () => ok(null))); if (f && isImage(f)) out.push(f); return; }
    if (e.isDirectory && e.createReader) {
      const reader = e.createReader();
      const kids: Entry[] = [];
      for (;;) { const part = await new Promise<Entry[]>(ok => reader.readEntries(ok, () => ok([]))); if (!part.length) break; kids.push(...part); }
      for (const k of kids.sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true }))) await walk(k);
    }
  };
  for (const e of entries) if (e) await walk(e);
  return out;
}
