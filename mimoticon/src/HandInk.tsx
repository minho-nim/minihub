import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { inkLimits, type InkPart, type InkPoint, type InkStroke } from './model';

const guides: Record<InkPart, ReactNode> = {
  face: <ellipse cx="50" cy="41" rx="27" ry="26" />,
  ears: <path d="M24 30Q12 14 23 11Q31 8 37 24M76 30Q88 14 77 11Q69 8 63 24" />,
  marks: <path d="M41 28h18m-9-6v12" />,
  nose: <path d="M45 49h10m-5-5v10" />,
  body: <ellipse cx="50" cy="76" rx="18" ry="15" />,
  brows: <path d="M33 35h12m10 0h12" />,
  eyes: <path d="M34 43h11m10 0h11" />,
  mouth: <path d="M42 54h16m-8-4v8" />,
  cheeks: <circle cx="33" cy="52" r="4" />,
  pose: <path d="M34 66 23 75m43-9 11 9M42 84l-3 9m19-9 3 9" />,
  effect: <path d="M83 19v18m-9-9h18" />,
  prop: <rect x="7" y="61" width="17" height="24" rx="3" />,
};

export function InkGuide({ part, guidesVisible }: { part: InkPart; guidesVisible: boolean }) {
  return (
    <g data-ink-guide="" aria-hidden="true" fill="none" stroke="#687073" strokeOpacity=".58"
      strokeWidth="1.1" strokeDasharray="2 2" pointerEvents="none">
      <path d="M50 8v85" strokeOpacity={guidesVisible ? .24 : .7} />
      {guidesVisible && <>
        <path d="M14 43h72" strokeOpacity=".24" />
        {guides[part]}
        {part === 'cheeks' && <circle cx="67" cy="52" r="4" />}
      </>}
    </g>
  );
}

export function prepareInk(stroke: InkStroke, smooth: boolean, symmetric: boolean): InkStroke[] {
  const points = smooth ? stroke.points.map((point, index, all): InkPoint => {
    if (index === 0 || index === all.length - 1) return point;
    const [x, y] = point;
    const [beforeX, beforeY] = all[index - 1];
    const [afterX, afterY] = all[index + 1];
    return [
      Math.round((beforeX + 2 * x + afterX) * 2.5) / 10,
      Math.round((beforeY + 2 * y + afterY) * 2.5) / 10,
    ];
  }) : stroke.points;
  const line = { ...stroke, points };
  if (!symmetric || points.every(([x]) => Math.abs(x - 50) < .4)) return [line];
  return [line, { ...line, points: points.map(([x, y]) => [Math.round((100 - x) * 10) / 10, y]) }];
}

export function InkLines({ strokes, edgeScale = 1 }: { strokes: InkStroke[]; edgeScale?: number }) {
  return strokes.map(({ points, color, width, fill }, index) => {
    if (points.length === 1) return <circle key={index} cx={points[0][0]} cy={points[0][1]} r={width / 2} fill={color} stroke="none" />;
    const Shape = fill ? 'polygon' : 'polyline';
    const lineWidth = fill ? width * edgeScale : width;
    return <Shape key={index} points={points.map(point => point.join(',')).join(' ')}
      fill={fill ?? 'none'} fillRule="evenodd" stroke={lineWidth > 0 ? color : 'none'} strokeWidth={lineWidth}
      strokeLinecap="round" strokeLinejoin="round" />;
  });
}

export function closedInkContains(stroke: InkStroke, [x, y]: InkPoint) {
  const { points, width } = stroke;
  if (points.length < 4) return false;
  let [ax, ay] = points[points.length - 1];
  const [firstX, firstY] = points[0];
  if (Math.hypot(firstX - ax, firstY - ay) > Math.max(2, width)) return false;
  let inside = false;
  for (const [bx, by] of points) {
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
    [ax, ay] = [bx, by];
  }
  return inside;
}

export function strokeHit(stroke: InkStroke, point: InkPoint) {
  const [x, y] = point;
  const radius = 2.4 + stroke.width / 2;
  return stroke.points.some(([ax, ay], index) => {
    const [bx, by] = stroke.points[index + 1] ?? [ax, ay];
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSquared = dx * dx + dy * dy;
    const along = lengthSquared ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lengthSquared)) : 0;
    return Math.hypot(x - ax - along * dx, y - ay - along * dy) <= radius;
  });
}

export type InkTool = 'pen' | 'erase' | 'fill' | 'unfill';

export function InkSurface({ part, color, width, tool, onStroke, children }: {
  part: InkPart; color: string; width: number; tool: InkTool; onStroke: (stroke: InkStroke) => void;
  children: (draft: InkStroke | undefined) => ReactNode;
}) {
  const active = useRef<{ pointer: number; stroke: InkStroke } | undefined>(undefined);
  const [draft, setDraft] = useState<InkStroke>();

  function position(event: PointerEvent<HTMLDivElement>): InkPoint | undefined {
    const layer = event.currentTarget.querySelector<SVGGElement>(`[data-layer="${part}"]`);
    const matrix = (layer?.querySelector<SVGGElement>('[data-ink-placement]') ?? layer)?.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const clamp = (value: number) => Math.round(Math.max(inkLimits.min, Math.min(inkLimits.max, value)) * 10) / 10;
    return [clamp(point.x), clamp(point.y)];
  }

  function append(event: PointerEvent<HTMLDivElement>) {
    const current = active.current;
    if (!current || event.pointerId !== current.pointer) return;
    const point = position(event);
    if (!point) return;
    const { stroke } = current;
    const last = stroke.points.at(-1)!;
    if (Math.hypot(point[0] - last[0], point[1] - last[1]) < .4) return;
    const points = stroke.points.length < inkLimits.points ? [...stroke.points, point] : [...stroke.points.slice(0, -1), point];
    current.stroke = { ...stroke, points };
    if (tool === 'pen') setDraft(current.stroke);
  }

  function finish(event: PointerEvent<HTMLDivElement>, save: boolean) {
    if (active.current?.pointer !== event.pointerId) return;
    if (save) append(event);
    const { stroke } = active.current;
    active.current = undefined;
    setDraft(undefined);
    if (save) onStroke(stroke);
  }

  return (
    <div className="ink-surface" data-ink-tool={tool} aria-label="손그림 캔버스" onPointerDown={event => {
      if (active.current || event.button !== 0) return;
      const point = position(event);
      if (!point) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const stroke = { points: [point], color, width };
      active.current = { pointer: event.pointerId, stroke };
      if (tool === 'pen') setDraft(stroke);
    }} onPointerMove={append} onPointerUp={event => finish(event, true)}
      onPointerCancel={event => finish(event, false)} onLostPointerCapture={event => finish(event, false)}>
      {children(tool === 'pen' ? draft : undefined)}
    </div>
  );
}
