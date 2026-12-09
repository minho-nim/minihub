import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { zipSync } from 'fflate';
import { Artwork, letteringFamily } from './Artwork';
import letteringUrl from './fonts/single-day.woff?url';
import type { Drawing, Project } from './model';

export const formats = {
  kakao: { label: '카카오', count: 32, width: 360, height: 360, maxBytes: 150_000 },
  ogq: { label: '네이버 OGQ', count: 24, width: 740, height: 640, maxBytes: 1_000_000 },
} as const;
export type Platform = keyof typeof formats;
let letteringSource: Promise<string> | undefined;

function exportLettering() {
  letteringSource ??= (async () => {
    const response = await fetch(letteringUrl);
    if (!response.ok) throw new Error('글씨를 불러오지 못했어요.');
    const font = await response.blob();
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('글씨를 준비하지 못했어요.'));
      reader.readAsDataURL(font);
    });
  })().catch(error => {
    letteringSource = undefined;
    throw error;
  });
  return letteringSource;
}

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function withDensity(buffer: ArrayBuffer) {
  const png = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const chunk = new Uint8Array(21);
  const fields = new DataView(chunk.buffer);
  fields.setUint32(0, 9);
  chunk.set([112, 72, 89, 115], 4); // pHYs
  fields.setUint32(8, 2835);
  fields.setUint32(12, 2835); // 72 dpi를 가장 가까운 정수 픽셀/미터로 기록
  chunk[16] = 1;
  fields.setUint32(17, crc32(chunk.subarray(4, 17)));
  const chunks = [png.subarray(0, 8)];
  for (let offset = 8; offset < png.length;) {
    const end = offset + view.getUint32(offset) + 12;
    const type = view.getUint32(offset + 4);
    if (type !== 0x70485973) chunks.push(png.subarray(offset, end));
    if (type === 0x49484452) chunks.push(chunk);
    offset = end;
  }
  const output = new Uint8Array(chunks.reduce((size, next) => size + next.length, 0));
  let position = 0;
  for (const next of chunks) {
    output.set(next, position);
    position += next.length;
  }
  return output;
}

async function renderCanvas(drawing: Drawing, width: number, height: number, submission: boolean, icon: boolean) {
  const font = !icon && drawing.words.trim() ? await exportLettering() : undefined;
  const holder = document.createElement('div');
  const root = createRoot(holder);
  let source: string;
  try {
    flushSync(() => root.render(<Artwork drawing={drawing} transparent={submission} icon={icon} />));
    const svg = holder.querySelector('svg');
    if (!svg) throw new Error('그림을 준비하지 못했어요.');
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    if (font) {
      const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
      style.textContent = `@font-face{font-family:"${letteringFamily}";src:url("${font}") format("woff")}`;
      svg.prepend(style);
    }
    source = new XMLSerializer().serializeToString(svg);
  } finally {
    root.unmount();
  }
  const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('이 브라우저에서 그림을 내려받을 수 없어요.');
    context.drawImage(image, 0, 0, width, height);
    return { canvas, context };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function encodePng(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
    result => result ? resolve(result) : reject(new Error('PNG 파일을 만들지 못했어요.')), 'image/png',
  ));
  return withDensity(await blob.arrayBuffer());
}

export async function png(drawing: Drawing, width: number, height: number, submission = false, icon = false) {
  const { canvas } = await renderCanvas(drawing, width, height, submission, icon);
  return encodePng(canvas);
}

export type SubmissionReview = {
  files: Record<string, Uint8Array>;
  blank: number[];
  duplicates: { first: number; duplicate: number }[];
};

export async function reviewSubmission(scenes: Project['scenes'], platform: Platform, signal?: AbortSignal): Promise<SubmissionReview> {
  const { width, height, maxBytes } = formats[platform];
  const result: SubmissionReview = { files: {}, blank: [], duplicates: [] };
  const seen = new Map<number, { number: number; file: Uint8Array }[]>();
  for (const [index, scene] of scenes.entries()) {
    signal?.throwIfAborted();
    const number = index + 1;
    const { canvas, context } = await renderCanvas(scene.drawing, width, height, true, false);
    const pixels = context.getImageData(0, 0, width, height).data;
    let visible = false;
    for (let alpha = 3; alpha < pixels.length; alpha += 4) {
      if (pixels[alpha] === 0) continue;
      visible = true;
      break;
    }
    if (!visible) {
      result.blank.push(number);
      continue;
    }
    const file = await encodePng(canvas);
    if (file.length > maxBytes) throw new Error(`${number}번 장면의 용량이 ${maxBytes / 1000}KB를 넘어요.`);
    result.files[`${number}.png`] = file;
    const hash = crc32(file);
    const matches = seen.get(hash) ?? [];
    const match = matches.find(previous => previous.file.length === file.length && previous.file.every((value, offset) => value === file[offset]));
    if (match) result.duplicates.push({ first: match.number, duplicate: number });
    else seen.set(hash, [...matches, { number, file }]);
  }
  return result;
}

export async function submissionZip(project: Project, platform: Platform, iconScene: string, checked?: SubmissionReview) {
  const format = formats[platform];
  if (project.scenes.length !== format.count) throw new Error(`장면을 정확히 ${format.count}장 준비해 주세요.`);
  const review = checked ?? await reviewSubmission(project.scenes, platform);
  if (review.blank.length) throw new Error('빈 컷을 채운 뒤 다시 내려받아 주세요.');
  const files = { ...review.files };
  const save = async (filename: string, drawing: Drawing, width: number, height: number, max: number, icon = false) => {
    const file = await png(drawing, width, height, true, icon);
    if (file.length > max) throw new Error(`${filename} 용량이 ${max / 1000} KB를 넘어요.`);
    files[filename] = file;
  };
  const icon = project.scenes.find(scene => scene.id === iconScene) ?? project.scenes[0];
  if (platform === 'kakao') await save('icon.png', icon.drawing, 78, 78, 16_000, true);
  else {
    await save('main.png', project.scenes[0].drawing, 240, 240, format.maxBytes);
    await save('tab.png', icon.drawing, 96, 74, format.maxBytes, true);
  }
  return new Blob([new Uint8Array(zipSync(files, { level: 0 }))], { type: 'application/zip' });
}
