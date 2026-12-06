import { catalog, starters } from './catalog';

export type Part = keyof typeof catalog;
export const parts = Object.keys(catalog) as Part[];
export const shades = ['#F8DF9D', '#FFF1DB', '#F5AFAD', '#CBE8D6', '#C7DDF1'];
export const contours = {
  forehead: ['기본', '봉긋한 이마', '납작한 이마'],
  cheeks: ['기본', '통통한 볼', '좁은 볼'],
  chin: ['기본', '둥근 턱', '짧고 납작한 턱', '뾰족한 턱'],
} as const;
export type Contour = keyof typeof contours;
export type Drawing = {
  parts: Record<Part, number>;
  outline: Record<Contour, number>;
  color: number;
  words: string;
};
export type Scene = { id: string; drawing: Drawing };
export type Project = { id: string; name: string; active: string; scenes: Scene[] };

const zeroParts = Object.fromEntries(parts.map(part => [part, 0])) as Drawing['parts'];

export function fromStarter(index: number): Drawing {
  const starter = starters[index];
  return { parts: { ...zeroParts, ...starter.parts }, outline: { forehead: 0, cheeks: 0, chin: 0 },
    color: [0, 1, 3][index], words: '' };
}

export function newProject(): Project {
  const scene = { id: crypto.randomUUID(), drawing: fromStarter(0) };
  return { id: crypto.randomUUID(), name: '내 캐릭터', active: scene.id, scenes: [scene] };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const validIndex = (value: unknown, size: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < size;

function isDrawing(value: unknown): value is Drawing {
  if (!isRecord(value) || !isRecord(value.parts) || !isRecord(value.outline)) return false;
  const selected = value.parts;
  const outline = value.outline;
  return parts.every(key => validIndex(selected[key], catalog[key].options.length))
    && (Object.keys(contours) as Contour[]).every(key => validIndex(outline[key], contours[key].length))
    && validIndex(value.color, shades.length) && typeof value.words === 'string' && value.words.length <= 24;
}

export function readProjects(raw: string): Project[] {
  const file: unknown = JSON.parse(raw);
  if (!isRecord(file) || file.version !== 1 || !Array.isArray(file.projects)) throw new Error('미모티콘 작업 파일을 골라 주세요.');
  const ids = new Set<string>();
  return file.projects.map((item: unknown) => {
    if (!isRecord(item) || typeof item.id !== 'string' || ids.has(item.id) ||
        typeof item.name !== 'string' || item.name.length > 60 || typeof item.active !== 'string' || !Array.isArray(item.scenes)) {
      throw new Error('작업 파일의 내용을 읽지 못했어요.');
    }
    ids.add(item.id);
    const sceneIds = new Set<string>();
    const scenes = item.scenes.map((scene: unknown): Scene => {
      if (!isRecord(scene) || typeof scene.id !== 'string' || sceneIds.has(scene.id) || !isDrawing(scene.drawing)) {
        throw new Error('작업 파일에 읽을 수 없는 장면이 있어요.');
      }
      sceneIds.add(scene.id);
      return { id: scene.id, drawing: scene.drawing };
    });
    if (!sceneIds.has(item.active)) throw new Error('작업 파일에 열린 장면이 없어요.');
    return { id: item.id, name: item.name, active: item.active, scenes };
  });
}
