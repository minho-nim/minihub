import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { defaultPlacement, placementFields, type InkPart, type InkPlacement } from './model';

const fieldLabels = { x: '가로 위치', y: '세로 위치', scale: '크기', angle: '회전' } as const;

export function InkPlacementControls({ placement, onApply }: {
  placement: InkPlacement; onApply: (next: InkPlacement) => void;
}) {
  return (
    <div className="ink-placement-controls">
      <p className="creator-muted">캔버스에서 부품을 끌어 옮겨요.</p>
      {(Object.keys(placementFields) as (keyof InkPlacement)[]).map(field => {
        const [min, max] = placementFields[field];
        return <label className="tune-field" key={field}>
          <span>{fieldLabels[field]}</span>
          <input type="range" min={min} max={max} value={placement[field]}
            onChange={event => onApply({ ...placement, [field]: event.target.valueAsNumber })} />
          <output aria-hidden="true">{placement[field]}{field === 'scale' ? '%' : field === 'angle' ? '°' : ''}</output>
        </label>;
      })}
      <button type="button" className="btn" disabled={Object.keys(defaultPlacement).every(key =>
        placement[key as keyof InkPlacement] === defaultPlacement[key as keyof InkPlacement])}
        onClick={() => onApply(defaultPlacement)}>배치 초기화</button>
    </div>
  );
}

export function InkMoveSurface({ part, placement, onApply, children }: {
  part: InkPart; placement: InkPlacement; onApply: (next: InkPlacement) => void;
  children: (preview: InkPlacement | undefined) => ReactNode;
}) {
  const drag = useRef<{ pointer: number; inverse: DOMMatrix; start: DOMPoint; origin: InkPlacement } | undefined>(undefined);
  const [preview, setPreview] = useState<InkPlacement>();

  function moved(event: PointerEvent) {
    const active = drag.current;
    if (!active || active.pointer !== event.pointerId) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(active.inverse);
    return { ...active.origin,
      x: Math.max(-50, Math.min(50, Math.round(active.origin.x + point.x - active.start.x))),
      y: Math.max(-50, Math.min(50, Math.round(active.origin.y + point.y - active.start.y))),
    };
  }

  function finish(event: PointerEvent, save: boolean) {
    const next = moved(event);
    if (!next || !drag.current) return;
    const { origin } = drag.current;
    drag.current = undefined;
    setPreview(undefined);
    if (save && (next.x !== origin.x || next.y !== origin.y)) onApply(next);
  }

  return (
    <div className="ink-surface ink-move-surface" aria-label="부품 배치 캔버스" onPointerDown={event => {
      if (drag.current || event.button !== 0 || !(event.target instanceof Element) || !event.target.closest('[data-ink-selection]')) return;
      const matrix = event.currentTarget.querySelector<SVGGElement>(`[data-layer="${part}"]`)?.getScreenCTM();
      if (!matrix) return;
      const inverse = matrix.inverse();
      drag.current = { pointer: event.pointerId, inverse, origin: placement,
        start: new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse) };
      event.currentTarget.setPointerCapture(event.pointerId);
    }} onPointerMove={event => {
      const next = moved(event);
      if (next) setPreview(next);
    }} onPointerUp={event => finish(event, true)} onPointerCancel={event => finish(event, false)}
      onLostPointerCapture={event => finish(event, false)}>
      {children(preview)}
    </div>
  );
}
