import { useId } from 'react';
import { catalog, foregroundPaws, leafBlanket, posedBlanket, poseBodies, poseBodyArt, poseEars, poseFaces, poseHeads, replyPoses } from './catalog';
import { InkGuide, InkLines } from './HandInk';
import { getPropGripOffset } from './propGrip';
import { isInkPart, isTunable, partSides, shades, supportsPairSpacing, tuneAnchors, type Drawing, type EdgeStyle, type Framing, type InkPart, type InkStroke, type Part, type PartTuning } from './model';

const layers: Part[] = ['pose', 'body', 'hood', 'ears', 'faceTrim', 'face', 'marks', 'brows', 'eyes', 'nose', 'mouth', 'cheeks', 'headCharm', 'effect', 'prop'];
const filled = new Set<Part>(['body', 'ears', 'face', 'pose']);
const portraitLayers = new Set<Part>(['hood', 'ears', 'faceTrim', 'face', 'marks', 'brows', 'eyes', 'nose', 'mouth', 'cheeks', 'headCharm']);
export const letteringFamily = 'Mimoticon Lettering';
export const partFill = (part: Part, color: string) => filled.has(part) ? color : 'none';
const outlineWeights: Partial<Record<Part, number>> = { face: 1.8, ears: 1.6, body: 1.7, pose: 1.6 };
export const stockLineWidth = (part: Part) => outlineWeights[part] ?? 1.65;
const edgeScales: Record<EdgeStyle, number> = { standard: 1, fine: .48, none: 0 };
const graphemes = new Intl.Segmenter('ko', { granularity: 'grapheme' });
const frameTransform: Record<Framing, string> = {
  full: '',
  close: 'translate(-21 -5) scale(1.42)',
  wide: 'translate(9 11) scale(.82)',
  lean: 'translate(5 -2) rotate(-13 50 64)',
};
const inkAnchors = { ...tuneAnchors, face: [50, 41], pose: [50, 72], effect: [83, 28], prop: [16, 75] } satisfies Record<InkPart, readonly [number, number]>;

function inkTransform(drawing: Drawing, part: InkPart) {
  const placement = drawing.inkPlacement?.[part];
  if (!placement) return undefined;
  const { x, y, angle, scale } = placement;
  const [ax, ay] = inkAnchors[part];
  return `translate(${x} ${y}) rotate(${angle} ${ax} ${ay}) translate(${ax} ${ay}) scale(${scale / 100}) translate(${-ax} ${-ay})`;
}

function StickerWords({ drawing }: { drawing: Drawing }) {
  const characters = [...graphemes.segment(drawing.words.trim())].map(({ segment }) => segment);
  if (!characters.length) return null;
  const width = (line: string[]) => line.reduce((sum, char) => sum + (/^[\x00-\x7f]$/.test(char) ? .56 : 1), 0);
  let lines = [characters];
  if (width(characters) > 11) {
    const middle = Math.ceil(characters.length / 2);
    const breakAt = [middle, middle - 1, middle + 1, middle - 2, middle + 2].find(i => characters[i] === ' ') ?? middle;
    lines = [characters.slice(0, breakAt), characters.slice(breakAt)];
  }
  const accent = drawing.lettering === 'accent';
  const size = Math.min(accent ? 16 : 14, 88 / Math.max(...lines.map(width)));
  return (
    <text x="50" textAnchor="middle" fontFamily={`"${letteringFamily}", system-ui, sans-serif`}
      fontSize={size} fill={accent ? '#A64037' : '#332436'} stroke="#FFFDF6" strokeWidth={accent ? 2.6 : 2}
      strokeLinejoin="round" paintOrder="stroke" data-lettering={accent ? 'accent' : 'hand'}>
      {lines.map((line, index) => <tspan key={index} x="50" y={96 - (lines.length - 1 - index) * size * .93}>{line.join('')}</tspan>)}
    </text>
  );
}

function facePath({ forehead, cheeks, chin }: Drawing['outline'], face: number) {
  const base = [
    [15, 75, 68, 60], [15, 77, 67, 64], [15, 76, 69, 57],
    [14, 74, 68, 61], [12, 77, 68, 62], [19, 79, 63, 64],
    [14, 82, 68, 67], [15, 79, 68, 62], [13, 75, 68, 61],
    [16, 80, 70, 66], [20, 82, 60, 67], [13, 82, 69, 59],
  ][face] ?? [15, 80, 70, 61];
  const top = base[0] + [0, -4, 3][forehead];
  const cheek = base[1] + [0, 5, -5][cheeks];
  const bottom = base[2] + [0, 1, -4, 4][chin];
  const jaw = base[3] + [0, 0, 6, -7][chin];
  if (face === 9) return `M50 ${top} Q40 ${top - 5} 26 ${top + 6} Q${100 - cheek} 31 ${100 - cheek} 45 Q${100 - jaw} 62 50 ${bottom} Q${jaw} 62 ${cheek} 45 Q${cheek} 31 74 ${top + 6} Q60 ${top - 5} 50 ${top}Z`;
  if (face === 10) return `M50 ${top} Q${cheek - 2} ${top} ${cheek} 41 Q${jaw + 5} ${bottom} 50 ${bottom} Q${95 - jaw} ${bottom} ${100 - cheek} 41 Q${102 - cheek} ${top} 50 ${top}Z`;
  if (face === 11) return `M46 ${top + 3} Q50 ${top - 1} 54 ${top + 3} L${cheek - 3} 34 Q${cheek + 3} 41 ${cheek - 3} 49 L${jaw} ${bottom - 5} Q50 ${bottom + 3} ${100 - jaw} ${bottom - 5} L${103 - cheek} 49 Q${97 - cheek} 41 ${103 - cheek} 34Z`;
  const brow = face === 2 ? 24 : 28;
  return [
    `M50 ${top}`,
    `C${50 + brow / 2} ${top} ${cheek - 2} 24 ${cheek} 43`,
    `C${cheek + 2} 60 ${jaw} ${bottom} 50 ${bottom}`,
    `C${100 - jaw} ${bottom} ${98 - cheek} 60 ${100 - cheek} 43`,
    `C${102 - cheek} 24 ${50 - brow / 2} ${top} 50 ${top}Z`,
  ].join(' ');
}

function partTransform(drawing: Drawing, layer: Part) {
  const part = layer === 'pose' ? 'body' : layer;
  if (!isTunable(part)) return undefined;
  const change = drawing.tuning?.[part];
  if (!change) return undefined;
  return tuningTransform(change, tuneAnchors[part]);
}

function tuningTransform(change: PartTuning, [x, y]: readonly [number, number]) {
  return `translate(${x + change.x} ${y + change.y}) scale(${change.scale / 100}) translate(${-x} ${-y})`;
}

const sideOffset: Partial<Record<Part, number>> = { ears: 24, eyes: 11, brows: 11, cheeks: 17 };

export function Artwork({ drawing, transparent = false, icon = false, faceOnly = false, closeUp = false, sketch, selectedInk, hideWords = false }: {
  drawing: Drawing; transparent?: boolean; icon?: boolean; faceOnly?: boolean; closeUp?: boolean;
  sketch?: { part: InkPart; guide: boolean; axis?: boolean; solo: boolean; draft?: InkStroke[] };
  selectedInk?: InkPart;
  hideWords?: boolean;
}) {
  const clipId = useId();
  const color = shades[drawing.color];
  const edgeStyle = sketch ? 'standard' : drawing.edgeStyle ?? 'standard';
  const edgeScale = edgeScales[edgeStyle];
  const edgeStroke = edgeScale === 0 ? 'none' : 'currentColor';
  const strokeWidth = (layer: Part) => stockLineWidth(layer) * (filled.has(layer) && edgeStyle === 'fine' ? edgeScale : 1);
  const custom = Object.values(drawing.outline).some(Boolean);
  const showWords = !icon && !faceOnly && Boolean(drawing.words.trim());
  const freeSpace = showWords && !closeUp;
  const fullBody = !icon && !faceOnly && !closeUp;
  const framing = fullBody && !sketch ? drawing.framing ?? 'full' : 'full';
  const mirrored = Boolean(fullBody && !sketch && drawing.mirrored);
  const pose = drawing.parts.pose;
  const handBody = Boolean(drawing.ink?.body || sketch?.part === 'body');
  const handPose = Boolean(drawing.ink?.pose || sketch?.part === 'pose');
  const paws = !handBody && !handPose ? foregroundPaws[pose] : undefined;
  const pawsOverProp = pose === replyPoses.letterLeap || pose === replyPoses.squeezeHug
    || (pose === replyPoses.cup && drawing.parts.prop === 12);
  const reactToPose = fullBody && !handPose;
  const faceOption = (reactToPose ? poseFaces[pose]?.[drawing.parts.face] : undefined) ?? drawing.parts.face;
  const stockFace = custom ? <path d={facePath(drawing.outline, drawing.parts.face)} /> : catalog.face.options[faceOption].art;
  const trim = catalog.faceTrim.options[drawing.parts.faceTrim];
  const earOption = (reactToPose ? poseEars[pose]?.[drawing.parts.ears] : undefined) ?? drawing.parts.ears;
  const headPosition = fullBody && !handPose ? poseHeads[pose] : undefined;
  const blanket = fullBody && !handBody && !handPose && !sketch?.solo && drawing.parts.body === leafBlanket ? posedBlanket[pose] : undefined;
  const bodyPosition = fullBody && !handBody && !handPose && !blanket ? poseBodies[pose] : undefined;
  const bodyArt = reactToPose ? poseBodyArt[pose]?.[drawing.parts.body] : undefined;
  const propOffset = !sketch || (sketch.part !== 'prop' && sketch.part !== 'pose') ? getPropGripOffset(drawing) : undefined;
  const camera = framing === 'close' && !handPose && pose === replyPoses.peek
    ? 'translate(-23 -24) scale(1.46)' : frameTransform[framing];
  const layout = [freeSpace ? 'translate(5 0) scale(0.9)' : '', camera,
    mirrored ? 'translate(100 0) scale(-1 1)' : ''].filter(Boolean).join(' ') || undefined;
  const visibleLayers = sketch?.solo ? [sketch.part] : faceOnly ? ['face'] as const
    : closeUp ? layers.filter(layer => portraitLayers.has(layer)) : layers;
  const sideClip = (side: typeof partSides[number]) => `${clipId}-${side}`;
  const hasPairTuning = visibleLayers.some(layer => {
    const tune = isTunable(layer) ? drawing.tuning?.[layer] : undefined;
    return tune?.spacing || tune?.sides;
  });
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={faceOnly ? '13 7 74 68' : icon ? '12 2 76 76' : closeUp ? '9 -1 82 82' : '0 0 100 100'}
      role="img" aria-label="캐릭터 미리보기" color={fullBody && poseHeads[pose] ? '#493229' : '#2B2233'}>
      {!faceOnly && !closeUp && !transparent && !sketch?.solo &&
        <g data-layer="back" stroke="currentColor" strokeWidth={stockLineWidth('back')} strokeLinecap="round" strokeLinejoin="round" fill="none">
          {catalog.back.options[drawing.parts.back].art}
        </g>}
      {framing === 'close' && <defs><clipPath id={clipId}><rect width="100" height={showWords ? 84 : 97} /></clipPath></defs>}
      {hasPairTuning && <defs>
        <clipPath id={sideClip('left')}><rect x="-100" y="-100" width="150" height="300" /></clipPath>
        <clipPath id={sideClip('right')}><rect x="50" y="-100" width="150" height="300" /></clipPath>
      </defs>}
      <g data-framing={framing} data-mirrored={mirrored} data-edge-style={edgeStyle}
        clipPath={framing === 'close' ? `url(#${clipId})` : undefined}>
        {visibleLayers.map(layer => {
          const position = layer === 'body' ? bodyPosition : layer === 'prop' && propOffset
            ? `translate(${propOffset.join(' ')})` : portraitLayers.has(layer) ? headPosition : undefined;
          const transform = [layout, position, partTransform(drawing, layer)].filter(Boolean).join(' ') || undefined;
          const strokes = isInkPart(layer) ? drawing.ink?.[layer] : undefined;
          const editing = sketch?.part === layer ? sketch : undefined;
          const outlined = filled.has(layer);
          const index = layer === 'face' ? faceOption : layer === 'ears' ? earOption : drawing.parts[layer];
          const art = catalog[layer].options[index].art;
          const pair = isTunable(layer) && supportsPairSpacing(layer, index) ? drawing.tuning?.[layer] : undefined;
          return (
            <g key={layer} data-layer={layer} transform={transform} stroke={outlined ? edgeStroke : 'currentColor'}
              strokeWidth={strokeWidth(layer)}
              strokeLinecap="round" strokeLinejoin="round" fill={partFill(layer, color)}>
              {isInkPart(layer) && (editing || strokes) ? (Boolean(strokes?.length) || (editing && drawing.inkPlacement?.[layer])) && <g data-ink-placement="" transform={inkTransform(drawing, layer)}>
                <InkLines strokes={strokes ?? []} edgeScale={outlined ? edgeScale : 1} />
                {selectedInk === layer && strokes?.length ? <SelectionBox strokes={strokes} /> : null}
              </g>
                : layer === 'body' && (blanket || bodyArt) ? blanket?.behind ?? bodyArt
                : layer === 'face' ? stockFace
                : layer === 'faceTrim' ? trim.width > 0 && !drawing.ink?.face &&
                  <g stroke={trim.color} strokeWidth={trim.width} strokeDasharray={'dash' in trim ? trim.dash : undefined}>{stockFace}</g>
                : (pair?.spacing || pair?.sides) && isTunable(layer) ? partSides.map(side => {
                  const direction = side === 'left' ? -1 : 1;
                  const legacy = pair.sides?.[side];
                  const transform = legacy ? tuningTransform(legacy,
                    [50 + direction * (sideOffset[layer] ?? 0), tuneAnchors[layer][1]])
                    : `translate(${direction * (pair.spacing ?? 0)} 0)`;
                  return <g key={side} data-part-side={side} transform={transform}>
                    <g clipPath={`url(#${sideClip(side)})`}>{art}</g>
                  </g>;
                }) : art}
              {layer === 'body' && !pawsOverProp && !blanket?.front && paws &&
                <g strokeWidth={strokeWidth('pose')}>{paws}</g>}
            </g>
          );
        })}
        {pawsOverProp && paws && visibleLayers.some(layer => layer === 'body') &&
          <g data-layer="gripping-paws" stroke={edgeStroke} strokeWidth={strokeWidth('pose')}
            strokeLinecap="round" strokeLinejoin="round" fill={color}
            transform={[layout, partTransform(drawing, 'body')].filter(Boolean).join(' ') || undefined}>
            {paws}
          </g>}
        {blanket?.front && <g data-layer="blanket-front" stroke={edgeStroke} strokeWidth={strokeWidth('body')}
          strokeLinecap="round" strokeLinejoin="round" fill={color}
          transform={[layout, partTransform(drawing, 'body')].filter(Boolean).join(' ') || undefined}>
          {blanket.front}
        </g>}
        {sketch && <g transform={[layout, portraitLayers.has(sketch.part) ? headPosition : undefined,
          partTransform(drawing, sketch.part), inkTransform(drawing, sketch.part)].filter(Boolean).join(' ') || undefined}>
          {(sketch.guide || sketch.axis) && <InkGuide part={sketch.part} guidesVisible={sketch.guide} />}
          {sketch.draft && <InkLines strokes={sketch.draft} />}
        </g>}
      </g>
      {showWords && !hideWords && !sketch?.solo && <StickerWords drawing={drawing} />}
    </svg>
  );
}

function SelectionBox({ strokes }: { strokes: InkStroke[] }) {
  const points = strokes.flatMap(stroke => stroke.points);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return <rect data-ink-selection="" x={x - 5} y={y - 5} width={Math.max(...xs) - x + 10}
    height={Math.max(...ys) - y + 10} rx="2" fill="transparent" stroke="#526149"
    strokeWidth="1" strokeDasharray="2 2" vectorEffect="non-scaling-stroke" pointerEvents="all" />;
}
