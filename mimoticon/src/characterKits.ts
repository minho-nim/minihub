import { replyPoses } from './catalog';
import { isInkPart, isTunable, type Drawing, type Part } from './model';

type StockParts = Partial<Drawing['parts']>;

export const faceKits = [
  { label: '물결 조개귀', parts: { face: 34, ears: 20, marks: 19 } },
  { label: '솔잎 콩볼', parts: { face: 27, ears: 3, marks: 20 } },
  { label: '새벽 깃 부채', parts: { face: 26, ears: 3, marks: 21 } },
] as const satisfies readonly { label: string; parts: StockParts }[];

export const moodKits = [
  { label: '당황', parts: { eyes: 11, brows: 4, mouth: 1, cheeks: 2, pose: replyPoses.paperPanic, effect: 9 } },
  { label: '꼼꼼한 집중', parts: { eyes: 15, brows: 3, mouth: 3, cheeks: 2, pose: replyPoses.focusFold, effect: 0 } },
  { label: '안도', parts: { eyes: 16, brows: 3, mouth: 10, cheeks: 2, pose: replyPoses.bellyBow, effect: 0 } },
  { label: '감사', parts: { eyes: 10, brows: 3, mouth: 6, cheeks: 2, pose: replyPoses.shySend, effect: 0 } },
] as const satisfies readonly { label: string; parts: StockParts }[];

export function withKitParts(drawing: Drawing, replacements: StockParts): Drawing {
  const ink = { ...drawing.ink };
  const inkPlacement = { ...drawing.inkPlacement };
  const tuning = { ...drawing.tuning };
  for (const part of Object.keys(replacements) as Part[]) {
    if (isInkPart(part)) {
      delete ink[part];
      delete inkPlacement[part];
    }
    if (isTunable(part)) delete tuning[part];
  }
  return { ...drawing, parts: { ...drawing.parts, ...replacements }, ink, inkPlacement, tuning,
    outline: replacements.face === undefined ? drawing.outline : { forehead: 0, cheeks: 0, chin: 0 } };
}

export function hasKitParts(drawing: Drawing, replacements: StockParts): boolean {
  return (Object.keys(replacements) as Part[]).every(part =>
    drawing.parts[part] === replacements[part] && !(isInkPart(part) && drawing.ink?.[part]));
}
