import { useState } from 'react';
import { InkLines } from './HandInk';
import { inkPartNameLimit, type InkPlacement, type InkStroke, type PartTuning, type SavedInkPart, type Scene } from './model';

function viewBox(strokes: InkStroke[]) {
  const points = strokes.flatMap(stroke => stroke.points);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const width = Math.max(...xs) - Math.min(...xs);
  const height = Math.max(...ys) - Math.min(...ys);
  const padding = Math.max(5, ...strokes.map(stroke => stroke.width));
  return [Math.min(...xs) - padding, Math.min(...ys) - padding, width + 2 * padding, height + 2 * padding].join(' ');
}

export function InkPartShelf({ items, strokes, tuning, placement, scenes, onSave, onApply, onRename, onBatch }: {
  items: SavedInkPart[];
  strokes: InkStroke[];
  tuning?: PartTuning;
  placement?: InkPlacement;
  scenes?: Scene[];
  onSave: (name: string) => boolean;
  onApply: (item: SavedInkPart) => void;
  onRename: (item: SavedInkPart, name: string) => boolean;
  onBatch: (item: SavedInkPart, ids: string[]) => boolean;
}) {
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState('');
  const [batch, setBatch] = useState(false);
  const [cutIds, setCutIds] = useState<string[]>([]);
  const current = JSON.stringify([strokes, tuning, placement]);
  const selected = items.find(item => item.id === selectedId) ?? items[0];
  return (
    <div className="ink-shelf">
      {items.length ? (
        <div className="options scene-preset-grid" role="group" aria-label="저장한 손그림 부품">
          {items.map(item => (
            <button type="button" className="option" key={item.id} aria-pressed={JSON.stringify([item.strokes, item.tuning, item.placement]) === current}
              onClick={() => {
                setSelectedId(item.id);
                setRenaming(false);
                setBatch(false);
                setCutIds([]);
                onApply(item);
              }}>
              <span aria-hidden="true"><svg viewBox={viewBox(item.strokes)}><InkLines strokes={item.strokes} /></svg></span>
              {item.name}
            </button>
          ))}
        </div>
      ) : <p className="creator-muted">이 부위에 저장한 손그림이 아직 없어요.</p>}
      {selected && <details className="fold ink-shelf-manage">
        <summary>저장한 부품 관리</summary>
        <label className="field">관리할 부품
          <select className="input" value={selected.id} onChange={event => {
            setSelectedId(event.target.value);
            setRenaming(false);
            setBatch(false);
            setCutIds([]);
          }}>
            {items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <div className="actions ink-shelf-actions">
          <button className="btn" type="button" aria-expanded={renaming} onClick={() => {
            setNewName(selected.name);
            setRenaming(!renaming);
          }}>이름 바꾸기</button>
          {scenes && scenes.length > 1 && <button className="btn" type="button" aria-expanded={batch}
            onClick={() => setBatch(!batch)}>여러 컷에 적용</button>}
        </div>
        {renaming && <form className="ink-shelf-form" onSubmit={event => {
          event.preventDefault();
          if (onRename(selected, newName.trim())) setRenaming(false);
        }}>
          <label className="field">새 부품 이름
            <input className="input" value={newName} required maxLength={inkPartNameLimit} onChange={event => setNewName(event.target.value)} />
          </label>
          <button className="btn" type="submit" disabled={!newName.trim()}>이름 저장</button>
        </form>}
        {batch && scenes && <fieldset className="ink-batch">
          <legend>‘{selected.name}’을 적용할 컷</legend>
          {scenes.map(({ id, drawing }, index) => (
            <label key={id}><input type="checkbox" checked={cutIds.includes(id)}
              onChange={event => setCutIds(event.target.checked ? [...cutIds, id] : cutIds.filter(value => value !== id))} />
              {index + 1}번 컷{drawing.words ? ` · ${drawing.words}` : ''}
            </label>
          ))}
          <button className="btn" type="button" disabled={!cutIds.length} onClick={() => {
            if (onBatch(selected, cutIds)) {
              setBatch(false);
              setCutIds([]);
            }
          }}>선택한 {cutIds.length}컷에 적용</button>
        </fieldset>}
      </details>}
      {strokes.length > 0 && (items.length === 0 || adding ? (
        <form className="ink-shelf-form" onSubmit={event => {
          event.preventDefault();
          if (onSave(name.trim())) {
            setName('');
            setAdding(false);
          }
        }}>
          <label className="field">부품 이름
            <input className="input" value={name} maxLength={inkPartNameLimit} onChange={event => setName(event.target.value)} />
          </label>
          <button className="btn" type="submit">부품 저장</button>
        </form>
      ) : <button className="btn" type="button" onClick={() => setAdding(true)}>새 부품 저장</button>)}
    </div>
  );
}
