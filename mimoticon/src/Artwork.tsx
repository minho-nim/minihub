import { catalog } from './catalog';
import { shades, type Drawing, type Part } from './model';

const layers: Part[] = ['back', 'pose', 'body', 'ears', 'face', 'marks', 'brows', 'eyes', 'nose', 'mouth', 'cheeks', 'effect', 'prop'];
const filled = new Set<Part>(['body', 'ears', 'face']);

function facePath({ forehead, cheeks, chin }: Drawing['outline'], face: number) {
  const base = [
    [15, 75, 68, 60], [15, 77, 67, 64], [15, 76, 69, 57],
    [14, 74, 68, 61], [12, 77, 68, 62], [19, 79, 63, 64],
    [14, 82, 68, 67], [15, 79, 68, 62], [13, 75, 68, 61],
  ][face];
  const top = base[0] + [0, -4, 3][forehead];
  const cheek = base[1] + [0, 5, -5][cheeks];
  const bottom = base[2] + [0, 1, -4, 4][chin];
  const jaw = base[3] + [0, 0, 6, -7][chin];
  const brow = face === 2 ? 24 : 28;
  return [
    `M50 ${top}`,
    `C${50 + brow / 2} ${top} ${cheek - 2} 24 ${cheek} 43`,
    `C${cheek + 2} 60 ${jaw} ${bottom} 50 ${bottom}`,
    `C${100 - jaw} ${bottom} ${98 - cheek} 60 ${100 - cheek} 43`,
    `C${102 - cheek} 24 ${50 - brow / 2} ${top} 50 ${top}Z`,
  ].join(' ');
}

export function Artwork({ drawing, transparent = false, icon = false, faceOnly = false }: {
  drawing: Drawing; transparent?: boolean; icon?: boolean; faceOnly?: boolean;
}) {
  const color = shades[drawing.color];
  const custom = Object.values(drawing.outline).some(Boolean);
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={faceOnly ? '13 7 74 68' : icon ? '12 2 76 76' : '0 0 100 100'}
      role="img" aria-label="캐릭터 미리보기" color="#2B2233">
      {(faceOnly ? ['face'] as const : layers.filter(layer => !(transparent && layer === 'back'))).map(layer => (
        <g key={layer} data-layer={layer} stroke="currentColor" strokeWidth="2.4"
          strokeLinecap="round" strokeLinejoin="round" fill={filled.has(layer) ? color : 'none'}>
          {layer === 'face' && custom
            ? <path d={facePath(drawing.outline, drawing.parts.face)} />
            : catalog[layer].options[drawing.parts[layer]].art}
        </g>
      ))}
      {!icon && !faceOnly && drawing.words && (
        <text x="50" y="98" textAnchor="middle" dominantBaseline="auto"
          fontFamily="system-ui, sans-serif" fontWeight="800" fontSize={Math.min(8, 90 / drawing.words.length)}
          fill="#2B2233" stroke="white" strokeWidth="1.15" paintOrder="stroke">
          {drawing.words}
        </text>
      )}
    </svg>
  );
}
