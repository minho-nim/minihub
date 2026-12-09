import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import '@fontsource/caveat/latin-700.css';
import { tomongSvg } from '../../shared/ui/tomong';
import { Artwork, partFill, stockLineWidth } from './Artwork';
import { closedInkContains, InkSurface, prepareInk, strokeHit, type InkTool } from './HandInk';
import { InkPartShelf } from './InkPartShelf';
import { FourCutBoard } from './FourCutBoard';
import { faceKits, hasKitParts, moodKits, withKitParts } from './characterKits';
import { isDefaultTuning, pairSpacingRange, supportsPairSpacing, type DrawingPartTuning } from './model';
import { getGripSupport } from './propGrip';
import { InkMoveSurface, InkPlacementControls } from './InkPlacementEditor';
import { catalog, firstRefinedFace, foregroundPaws, leafBlanket, poseHeads, scenes as presets, starterShapes, starters } from './catalog';
import { blankDrawing, chatPromptLimit, comparisonSituations, conceptTemplates, contours, createRechargeDrawing, defaultPlacement, defaultTuning, edgeStyles, everydayReplyCount, framings, fromStarter, inkLimits, isInkPart, isTunable, newBlankProject, newEverydayReplyProject, newProject, newRechargeProject, newTemplateProject, propGrips, readLooks, readProjects, rechargeCutCount, rechargeReplies, rechargeTitle, shades, situationGroups, situations, tuneFields, type Contour, type Drawing, type EdgeStyle, type Framing, type InkPart, type InkPlacement, type InkStroke, type Part, type PartTuning, type Project, type PropGrip, type SavedInkPart, type Scene, type Situation, type TunablePart } from './model';
import { download, formats, png, reviewSubmission, submissionZip, type Platform, type SubmissionReview } from './export';
import { LoginSecurity } from './LoginSecurity';
import { APP_LINKS } from '../../shared/client/api';
import { sendActivity } from './activity';
import './style.css';
import './creator.css';

const oldStorageKey = 'mimoticon-projects';
const singlePngSize = 740;
const groups: Record<EditMode, Part[]> = {
  appearance: ['face', 'ears', 'marks', 'nose', 'body', 'hood', 'faceTrim', 'headCharm'],
  expression: ['brows', 'eyes', 'mouth', 'cheeks', 'pose', 'effect', 'prop'],
};
type EditMode = 'appearance' | 'expression';
type EditorPart = Part | 'color' | 'edgeStyle';
type CreatorTool = EditorPart | 'presets' | 'words' | 'scenePresets' | 'storyboard' | 'framing';
type PartEditor = { part: InkPart; view: 'ink' | 'shelf' | 'place' };
type EditorResume = { mode: EditMode; tool: CreatorTool | null; partMode?: PartEditor; showChat: boolean };
const appearanceTools: CreatorTool[] = ['face', 'ears', 'body', 'color', 'hood', 'edgeStyle', 'presets', 'marks', 'nose'];
const sceneTools: CreatorTool[] = ['storyboard', 'scenePresets', 'framing', 'pose', 'eyes', 'words', 'brows', 'mouth', 'cheeks', 'effect', 'prop', 'back'];

function readEditorResume(key: string): EditorResume | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as EditorResume | null;
    if (!saved || (saved.mode !== 'appearance' && saved.mode !== 'expression')) return;
    const tools = saved.mode === 'appearance' ? appearanceTools : sceneTools;
    if (saved.tool !== null && !tools.includes(saved.tool)) return;
    const partMode = saved.partMode;
    return { mode: saved.mode, tool: saved.tool, showChat: saved.showChat === true,
      partMode: partMode && isInkPart(partMode.part) && partMode.part === saved.tool &&
        (partMode.view === 'ink' || partMode.view === 'shelf' || partMode.view === 'place') ? partMode : undefined };
  } catch { return; }
}
const outlineNames: Record<Contour, string> = { forehead: '이마', cheeks: '볼', chin: '턱' };
const colorNames = ['볕 노랑', '크림색', '복숭아색', '민트색', '하늘색', '밤톨색', '버터색', '연보라색', '구운 캐러멜색', '살구 불씨색'];
const tuneLabels: Record<keyof PartTuning, string> = { x: '가로 위치', y: '세로 위치', scale: '크기' };
const poseMotion = [
  'rotate(-6deg)', 'translateY(-10%) scale(1.04)', 'scale(.94, 1.05)',
  'translateY(-6%) rotate(7deg)', 'rotate(-4deg) translateX(-3%)', 'translateY(-12%) scale(.96, 1.07)',
  'scale(.95, 1.04)', 'rotate(-7deg) translateY(-2%)',
  'translateY(5%) scale(.96)', 'translateX(7%) rotate(5deg)', 'translateY(-7%) rotate(-4deg)',
  'translateY(3%) scale(.98, .95)', 'rotate(6deg) translateY(3%)', 'translateY(-11%) rotate(-6deg)',
  'rotate(7deg) translateY(5%)', 'translateX(-7%) rotate(-5deg)', 'translateY(-8%) scale(.97, 1.06)',
  'rotate(-6deg) translateY(-4%)', 'rotate(-14deg) translateX(-5%)', 'translateX(-9%) rotate(-8deg)',
  'translateX(3%) scale(1.05)', 'translateX(3%) rotate(4deg)', 'translateY(5%) scale(1.02, .93)',
  'rotate(7deg) translateY(3%)', 'translateX(6%)', 'scale(1.08, .97)', 'translateX(12%) rotate(8deg)',
  'translateY(4%) scale(.96)', 'translateY(-3%) scale(1.04)',
  'rotate(-5deg) translateY(-5%)', 'translateY(4%) rotate(4deg)', 'rotate(-7deg) translateX(4%)',
  'translateY(-5%) scale(1.03)', 'rotate(8deg)', 'translateY(4%) scale(.98)', 'translateY(-9%) rotate(8deg)',
  'rotate(-5deg) translateY(-5%)', 'translateY(4%) rotate(4deg)', 'rotate(-7deg) translateX(4%)',
  'rotate(6deg) translateY(2%)', 'translateY(-8%) scale(1.05)',
  'rotate(-8deg) translateX(-3%)', 'scale(1.08, .94)', 'rotate(9deg) translateY(-7%)',
  'scale(1.09, .88) translateY(6%)', 'translateX(13%) rotate(9deg)', 'translateY(-13%) scale(1.07)',
  'translateY(3%) rotate(4deg)', 'translateY(5%) scale(1.06, .93)',
  'translate(5%, -11%) rotate(7deg)', 'scale(.95, 1.04)', 'scale(1.04, .96)',
  'translate(11%, -4%) rotate(8deg)', 'translateY(6%) scale(1.04, .91)', 'rotate(-12deg) translateX(-4%)',
];
const rechargeCover = createRechargeDrawing(3);
const blanketPresets = rechargeReplies.map(reply => ({ ...reply, label: reply.words, framing: 'framing' in reply ? reply.framing : undefined }));
const otherBlanketPresets = presets.filter(preset => !blanketPresets.some(reply => reply.label === preset.label));
const pages = { home: '내 작업', make: '만들기', set: '세트', export: '내보내기' };
type Page = keyof typeof pages;
const tomong = 'data:image/svg+xml,' + encodeURIComponent(tomongSvg('hub', 96, 'wave').replaceAll('#FFAA9C', '#F3CD75'));

const icons: Record<Page, string> = {
  home: 'M3 10l9-7 9 7M5 9v12h14V9M9 21v-7h6v7',
  make: 'M13.5 6.5l4 4M4 20l1-5L16 4a2.83 2.83 0 114 4L9 19l-5 1Z',
  set: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  export: 'M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4',
};

const projectFile = (projects: Project[]) => JSON.stringify({ version: 1, projects });
function toolLabel(tool: CreatorTool) {
  switch (tool) {
    case 'presets': return '기본 외형';
    case 'words': return '대사';
    case 'scenePresets': return '추천 장면';
    case 'framing': return '구도';
    case 'storyboard': return '컷 목록';
    case 'color': return '색';
    case 'edgeStyle': return '테두리';
    case 'face': return '얼굴형';
    default: return catalog[tool].label;
  }
}

function withAppearance(original: Drawing, appearance: Drawing): Drawing {
  const parts = { ...original.parts };
  const tuning = { ...original.tuning };
  const ink = { ...original.ink };
  const inkPlacement = { ...original.inkPlacement };
  for (const key of groups.appearance) {
    parts[key] = appearance.parts[key];
    if (isInkPart(key)) {
      delete ink[key];
      if (appearance.ink?.[key]) ink[key] = appearance.ink[key];
      delete inkPlacement[key];
      if (appearance.inkPlacement?.[key]) inkPlacement[key] = appearance.inkPlacement[key];
    }
    if (isTunable(key)) {
      delete tuning[key];
      if (appearance.tuning?.[key]) tuning[key] = appearance.tuning[key];
    }
  }
  return { ...original, parts, outline: appearance.outline, color: appearance.color, edgeStyle: appearance.edgeStyle, tuning, ink, inkPlacement };
}

function appearanceKey(drawing: Drawing) {
  return JSON.stringify([groups.appearance.map(key => [drawing.parts[key], isInkPart(key) ? [drawing.ink?.[key], drawing.inkPlacement?.[key]] : undefined]),
    drawing.edgeStyle ?? 'standard', drawing.outline.forehead,
    drawing.outline.cheeks, drawing.outline.chin, drawing.color,
    groups.appearance.filter(isTunable).map(key => {
      const tune: DrawingPartTuning = drawing.tuning?.[key] ?? defaultTuning;
      return [tune.x, tune.y, tune.scale, tune.sides?.left, tune.sides?.right, tune.spacing ?? 0];
    })]);
}

function withSavedInk(drawing: Drawing, { part, strokes, tuning, placement }: SavedInkPart): Drawing {
  const nextTuning = { ...drawing.tuning };
  const inkPlacement = { ...drawing.inkPlacement };
  delete inkPlacement[part];
  if (placement) inkPlacement[part] = placement;
  if (isTunable(part)) {
    if (tuning) nextTuning[part] = tuning;
    else delete nextTuning[part];
  }
  return { ...drawing, ink: { ...drawing.ink, [part]: strokes }, tuning: nextTuning, inkPlacement };
}

function withSituation(drawing: Drawing, situation: Situation): Drawing {
  const config = situations[situation];
  const parts = { ...drawing.parts };
  const ink = { ...drawing.ink };
  const inkPlacement = { ...drawing.inkPlacement };
  const options: Partial<Record<Part, number>> = config.parts;
  for (const part of groups.expression) {
    if (!isInkPart(part) || ink[part]?.length) continue;
    delete ink[part];
    delete inkPlacement[part];
    const neutral = drawing.parts.face >= firstRefinedFace && (part === 'brows' || part === 'cheeks')
      ? (part === 'brows' ? 3 : 2) : 0;
    parts[part] = options[part] ?? neutral;
  }
  return { ...drawing, words: config.words, parts, ink, inkPlacement };
}

function StarterPicker({ drawing, onSelect }: { drawing?: Drawing; onSelect: (index: number) => void }) {
  const [shape, setShape] = useState(-1);
  const indices = starterShapes[shape]?.indices ?? starters.map((_, index) => index);
  return <>
    <label className="field starter-filter">캐릭터 형태
      <select className="input" value={shape} onChange={event => setShape(Number(event.target.value))}>
        <option value={-1}>모든 형태</option>
        {starterShapes.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
      </select>
    </label>
    <div className={drawing ? 'look-list' : 'starter-list'}>
      {indices.map(index => {
        const look = fromStarter(index);
        return <button className={drawing ? 'look' : undefined} type="button" key={starters[index].label}
          aria-pressed={drawing ? appearanceKey(drawing) === appearanceKey(look) : undefined} onClick={() => onSelect(index)}>
          <span className={drawing ? undefined : 'starter-thumb'} aria-hidden="true"><Artwork drawing={look} /></span>
          <span>{starters[index].label}</span>
        </button>;
      })}
    </div>
  </>;
}

function SituationPicker({ drawing, label, used, onSelect }: {
  drawing: Drawing; label: string; used?: readonly Scene[]; onSelect: (situation: Situation) => void;
}) {
  const [group, setGroup] = useState(0);
  return (
    <div role="group" aria-label={label}>
      <label className="field situation-filter">채팅 상황
        <select className="input" value={group} onChange={event => setGroup(Number(event.target.value))}>
          {situationGroups.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
        </select>
      </label>
      <div className="situation-list">
        {situationGroups[group].items.map(situation => (
          <button type="button" className="situation-card" key={situation} onClick={() => onSelect(situation)}>
            <span aria-hidden="true"><Artwork drawing={withSituation(drawing, situation)} transparent hideWords /></span>
            <span>{situations[situation].label}</span>
            {used?.some(item => item.situation === situation) && <span className="situation-check" aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

function PartThumb({ part, index, color }: { part: Part; index: number; color: string }) {
  const meta = catalog[part];
  const option = meta.options[index];
  const { art } = option;
  if (!art) return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="12" cy="12" r="7" /><path d="m7 17 10-10" />
  </svg>;
  return <svg viewBox={'viewBox' in option ? option.viewBox : meta.viewBox} aria-hidden="true" stroke="currentColor" strokeWidth={stockLineWidth(part)}
    strokeLinecap="round" strokeLinejoin="round" fill={partFill(part, color)}>
    {art}{part === 'pose' && foregroundPaws[index]}
  </svg>;
}

function Options({ part, drawing, onChange }: { part: Part; drawing: Drawing; onChange: (index: number) => void }) {
  const meta = catalog[part];
  return (
    <div className="options" aria-label={meta.label}>
      {meta.options.map((option, index) => (
        <button key={option.label} type="button" className="option"
          aria-pressed={!(isInkPart(part) && drawing.ink?.[part]) && drawing.parts[part] === index}
          onClick={() => onChange(index)}>
          {part === 'pose' && (poseHeads[index] || drawing.propGrip) ? (
            <Artwork drawing={{ ...drawing, ink: { ...drawing.ink, pose: undefined },
              parts: { ...drawing.parts, pose: index }, words: '' }} transparent />
          ) : <PartThumb part={part} index={index} color={shades[drawing.color]} />}
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );
}

const hoodParts = ['hood', 'ears', 'faceTrim', 'headCharm'] as const;
function HoodPicker({ drawing, onChoose }: { drawing: Drawing; onChoose: (part: Part, index: number) => void }) {
  const [part, setPart] = useState<typeof hoodParts[number]>('hood');
  return <>
    <div className="outline-switch" role="group" aria-label="후드 부품">
      {hoodParts.map(key => <button key={key} type="button" aria-pressed={part === key}
        onClick={() => setPart(key)}>{catalog[key].label}</button>)}
    </div>
    {part === 'faceTrim' && drawing.ink?.face
      ? <p className="creator-muted">얼굴형 부품을 고르면 테두리를 둘러요.</p>
      : <Options part={part} drawing={drawing} onChange={index => onChoose(part, index)} />}
  </>;
}

function PartKitPicker({ drawing, kits, label, onChoose, preview, closeUp }: {
  drawing: Drawing;
  kits: readonly { label: string; parts: Partial<Drawing['parts']> }[];
  label: string;
  onChoose: (next: Drawing) => void;
  preview?: Drawing;
  closeUp?: boolean;
}) {
  return <div className="options scene-preset-grid" role="group" aria-label={label}>
    {kits.map(kit => {
      const candidate = withKitParts(drawing, kit.parts);
      return <button type="button" className="option" key={kit.label} aria-pressed={hasKitParts(preview ?? drawing, kit.parts)}
        onClick={() => onChoose(candidate)}>
        <span aria-hidden="true"><Artwork drawing={{ ...candidate, words: '' }} transparent closeUp={closeUp} /></span>
        {kit.label}
      </button>;
    })}
  </div>;
}

function ScenePresetPicker({ drawing, candidate, onPreview }: {
  drawing: Drawing; candidate?: Drawing; onPreview: (next: Drawing | null, situation?: Situation) => void;
}) {
  const isBlanket = drawing.parts.body === leafBlanket;
  function choices(items: readonly { label: string; parts: Partial<Drawing['parts']>; framing?: Framing }[]) {
    return (
      <div className="options scene-preset-grid">
        {items.map(({ label, parts, framing }) => {
          const next = { ...drawing, words: label, framing: framing ?? drawing.framing,
            parts: { ...drawing.parts, ...parts, back: drawing.parts.back } };
          const applied = drawing.words === label && next.framing === drawing.framing &&
            groups.expression.every(part => next.parts[part] === drawing.parts[part]);
          return <button key={label} className="option" type="button"
            aria-pressed={candidate ? candidate.words === label : applied} onClick={() => onPreview(applied ? null : next)}>
            <span aria-hidden="true"><Artwork drawing={{ ...next, words: '' }} transparent /></span>
            {label}
          </button>;
        })}
      </div>
    );
  }
  return (
    <>
      <details className="fold">
        <summary>감정 묶음 고르기</summary>
        <PartKitPicker drawing={drawing} kits={moodKits} label="감정 묶음" preview={candidate} onChoose={onPreview} />
      </details>
      {choices(isBlanket ? blanketPresets : presets)}
      {isBlanket && <details className="fold"><summary>다른 장면</summary>{choices(otherBlanketPresets)}</details>}
      <details className="fold">
        <summary>채팅 상황 더 보기</summary>
        <SituationPicker drawing={drawing} label="추천 장면의 채팅 상황"
          onSelect={situation => onPreview(withSituation(drawing, situation), situation)} />
      </details>
    </>
  );
}

function FramingPicker({ drawing, onChange }: { drawing: Drawing; onChange: (next: Drawing) => void }) {
  const current = drawing.framing ?? 'full';
  return (
    <>
      <div className="options framing-grid" role="group" aria-label="이 컷의 구도">
        {(Object.keys(framings) as Framing[]).map(framing => (
          <button className="option" key={framing} type="button" aria-pressed={current === framing}
            onClick={() => { if (current !== framing) onChange({ ...drawing, framing }); }}>
            <span aria-hidden="true"><Artwork drawing={{ ...drawing, framing, words: '' }} transparent /></span>
            {framings[framing]}
          </button>
        ))}
      </div>
      <button className="btn framing-mirror" type="button" aria-pressed={Boolean(drawing.mirrored)}
        onClick={() => onChange({ ...drawing, mirrored: !drawing.mirrored })}>좌우 반전</button>
    </>
  );
}

function FineTune({ part, value, paired, onChange }: {
  part: TunablePart; value: DrawingPartTuning; paired: boolean;
  onChange: (next: DrawingPartTuning) => void;
}) {
  return (
    <details className="fold fine-tune">
      <summary>{catalog[part].label} 위치·크기</summary>
      {(Object.keys(tuneFields) as Array<keyof PartTuning>).map(field => {
        const [min, max] = tuneFields[field];
        return <label className="tune-field" key={field}>
          <span>{tuneLabels[field]}</span>
          <input type="range" min={min} max={max} value={value[field]}
            onChange={event => onChange({ ...value, [field]: event.target.valueAsNumber })} />
          <output aria-hidden="true">{value[field]}{field === 'scale' ? '%' : ''}</output>
        </label>;
      })}
      {paired && <label className="tune-field">
        <span>좌우 간격</span>
        <input type="range" min={pairSpacingRange[0]} max={pairSpacingRange[1]} value={value.spacing ?? 0}
          onChange={event => onChange({ ...value, spacing: event.target.valueAsNumber || undefined, sides: undefined })} />
        <output aria-hidden="true">{value.spacing ?? 0}</output>
      </label>}
      <button type="button" className="btn" onClick={() => onChange(defaultTuning)}
        disabled={isDefaultTuning(value) && !value.spacing && !value.sides}>위치·크기 초기화</button>
    </details>
  );
}

export default function Editor({ user, name, logout }: { user: 'C' | 'D'; name: string; logout: () => void }) {
  const storageKey = oldStorageKey + '-' + user;
  const looksKey = 'mimoticon-looks-' + user;
  const [looks, setLooks] = useState(() => {
    try { return readLooks(localStorage.getItem(looksKey) ?? '[]'); } catch { return null; }
  });
  const [activityError, setActivityError] = useState(false);
  function report(event?: Parameters<typeof sendActivity>[1]) {
    void sendActivity(user, event).then(() => setActivityError(false), () => setActivityError(true));
  }
  useEffect(() => { report(); }, [user]);
  const [legacyAvailable, setLegacyAvailable] = useState(() => {
    try { return Boolean(localStorage.getItem(oldStorageKey)); } catch { return false; }
  });
  const [initial] = useState(() => {
    try { return { projects: readProjects(localStorage.getItem(storageKey) ?? projectFile([])), error: '' }; }
    catch { return { projects: [], error: '저장한 작업을 읽지 못했어요.' }; }
  });
  const [projects, setProjects] = useState(initial.projects);
  const [lastEditorId] = useState(() => {
    try { return localStorage.getItem(`${storageKey}-last-editor`) ?? ''; }
    catch { return ''; }
  });
  const [id, setId] = useState('');
  const [page, go] = useState<Page>('home');
  const [outlinePart, setOutlinePart] = useState<Contour | 'shape'>('shape');
  const [canvasZoom, setCanvasZoom] = useState(1);
  const [view, setView] = useState<'face' | 'full'>('full');
  const [playCount, setPlayCount] = useState(0);
  const [previewTone, setPreviewTone] = useState<'transparent' | 'light' | 'dark'>('transparent');
  const [mode, setMode] = useState<EditMode>('appearance');
  const [tool, setTool] = useState<CreatorTool | null>('face');
  const [partMode, setPartMode] = useState<PartEditor>();
  const [reviewBoard, setReviewBoard] = useState(false);
  const [compareBoard, setCompareBoard] = useState(false);
  const [referenceIndex, setReferenceIndex] = useState(0);
  const [reviewDark, setReviewDark] = useState(false);
  const [reviewHideWords, setReviewHideWords] = useState(false);
  const [unreviewedOnly, setUnreviewedOnly] = useState(false);
  const [inkGuide, setInkGuide] = useState(false);
  const [inkSolo, setInkSolo] = useState(false);
  const [inkColor, setInkColor] = useState('#2b2233');
  const [inkWidth, setInkWidth] = useState(2);
  const [inkSmooth, setInkSmooth] = useState(true);
  const [inkSymmetric, setInkSymmetric] = useState(false);
  const [inkTool, setInkTool] = useState<InkTool>('pen');
  const [fillColor, setFillColor] = useState('#ffd994');
  const [tryout, setTryout] = useState<{ project: Project; drawing: Drawing; showOriginal: boolean; situation?: Situation }>();
  const [showChat, setShowChat] = useState(false);
  const [undo, setUndo] = useState<Project[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState(initial.error);
  const [busy, setBusy] = useState(false);
  const [platform, setPlatform] = useState<Platform>('kakao');
  const [iconScene, chooseIcon] = useState('');
  const [checked, setChecked] = useState<{ scenes: Project['scenes']; platform: Platform; result?: SubmissionReview; error?: string }>();
  const [reviewAttempt, setReviewAttempt] = useState(0);
  const project = projects.find(item => item.id === id);
  const scene = project?.scenes.find(item => item.id === project.active);
  const drawing = scene?.drawing;
  const hasReplyAppearance = drawing && groups.appearance.some(part => {
    const strokes = isInkPart(part) ? drawing.ink?.[part] : undefined;
    return strokes ? strokes.length > 0 : Boolean(catalog[part].options[drawing.parts[part]].art);
  });
  const trial = page === 'make' && tool === 'scenePresets' && tryout?.project === project ? tryout : undefined;
  const renderedDrawing = trial && !trial.showOriginal ? trial.drawing : drawing;
  const lobbyProject = page === 'home' ? project ?? projects.find(item => item.id === lastEditorId) ?? projects.at(-1) : undefined;
  const lobbyDrawing = lobbyProject?.scenes.find(item => item.id === lobbyProject.active)?.drawing;
  const editing = page === 'make' && Boolean(project && drawing);
  const editorKey = project ? `${storageKey}-editor-${project.id}` : undefined;
  const partEditing = partMode?.part === tool && editing ? partMode : undefined;
  const inkPart = partEditing?.view === 'ink' ? partEditing.part : undefined;
  const shelfPart = partEditing?.view === 'shelf' ? partEditing.part : undefined;
  const placePart = partEditing?.view === 'place' && drawing?.ink?.[partEditing.part]?.length ? partEditing.part : undefined;
  const placement = placePart ? drawing?.inkPlacement?.[placePart] ?? defaultPlacement : defaultPlacement;
  const inkStrokes = inkPart ? drawing?.ink?.[inkPart] ?? [] : [];
  const character = useRef<HTMLDivElement>(null);
  const toolBelt = useRef<HTMLDivElement>(null);
  const lastPlay = useRef(0);
  const visualKey = renderedDrawing && JSON.stringify([scene?.id, renderedDrawing.parts, renderedDrawing.outline, renderedDrawing.color]);
  const pose = renderedDrawing?.parts.pose ?? 0;

  useEffect(() => {
    if (editing && editorKey) {
      try {
        localStorage.setItem(editorKey, JSON.stringify({ mode, tool, partMode, showChat }));
        localStorage.setItem(`${storageKey}-last-editor`, id);
      } catch { /* 편집 위치 저장에 실패해도 그림 편집은 계속할 수 있다. */ }
    }
  }, [editing, editorKey, mode, tool, partMode, showChat, id, storageKey]);

  useEffect(() => {
    const playing = lastPlay.current !== playCount;
    lastPlay.current = playCount;
    if (page !== 'make' || inkPart || !character.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = playing
      ? character.current.animate([{ transform: 'none' }, { transform: poseMotion[pose], offset: .48 }, { transform: 'none' }],
        { duration: 660, easing: 'cubic-bezier(.3, .05, .2, 1)' })
      : character.current.animate([{ opacity: .86, transform: 'translateY(3px) scale(.975)' }, { opacity: 1, transform: 'none' }],
        { duration: 220, easing: 'ease-out' });
    return () => animation.cancel();
  }, [page, playCount, pose, view, visualKey, inkPart]);

  function playPose() {
    setShowChat(false);
    setView('full');
    setCanvasZoom(1);
    setPlayCount(count => count + 1);
  }

  function closeTool() {
    toolBelt.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
    setTryout(undefined);
    setPartMode(undefined);
    setTool(null);
  }

  function store(next: Project[]) {
    try {
      localStorage.setItem(storageKey, projectFile(next));
      setProjects(next);
      setError('');
      return true;
    } catch {
      setError('이 브라우저에 저장할 공간이 부족하거나 저장이 차단됐어요.');
      return false;
    }
  }

  function update(next: Project) {
    return store(projects.map(item => item.id === next.id ? next : item));
  }

  function modify(next: Drawing, context: Pick<Scene, 'situation' | 'chatPrompt'> = {}) {
    if (!project || !scene) return false;
    const scenes = project.scenes.map(item => {
      if (mode === 'appearance') {
        return { ...item, drawing: withAppearance(item.drawing, next), reviewed: false };
      }
      return item.id === scene.id ? { ...item, ...context, drawing: next, reviewed: false } : item;
    });
    if (!update({ ...project, scenes })) return false;
    setUndo([...undo.slice(-39), project]);
    return true;
  }

  function changePlacement(next: InkPlacement) {
    if (drawing && placePart) modify({ ...drawing, inkPlacement: { ...drawing.inkPlacement, [placePart]: next } });
  }

  function beginInk(part: InkPart) {
    setPartMode({ part, view: 'ink' });
    setInkTool('pen');
    setView('full');
    setCanvasZoom(1);
    setShowChat(false);
  }

  function inkGesture(stroke: InkStroke) {
    if (!drawing || !inkPart) return;
    let next: InkStroke[];
    if (inkTool === 'fill' || inkTool === 'unfill') {
      const point = stroke.points[stroke.points.length - 1];
      let index = inkStrokes.length - 1;
      while (index >= 0 && !closedInkContains(inkStrokes[index], point)) index--;
      if (index < 0) {
        setNotice('닫힌 선 안쪽을 눌러 주세요.');
        return;
      }
      const fill = inkTool === 'fill' ? fillColor : undefined;
      if (inkStrokes[index].fill === fill) {
        setNotice('');
        return;
      }
      next = inkStrokes.map((line, position) => position === index ? { ...line, fill } : line);
    } else if (inkTool === 'erase') {
      next = inkStrokes.filter(line => !stroke.points.some(point => strokeHit(line, point)));
      if (inkStrokes.length === next.length) return;
    } else {
      next = [...inkStrokes, ...prepareInk(stroke, inkSmooth, inkSymmetric)];
      if (next.length > inkLimits.strokes) {
        setNotice('선을 더 그리려면 먼저 안 쓰는 선을 지워 주세요.');
        return;
      }
    }
    if (modify({ ...drawing, ink: { ...drawing.ink, [inkPart]: next } })) {
      setNotice('');
    }
  }

  function saveInkPart(part: InkPart, name: string) {
    const strokes = drawing?.ink?.[part];
    if (!project || !strokes?.length) return false;
    const savedInk = project.savedInk ?? [];
    const samePart = savedInk.filter(item => item.part === part);
    if (!name) {
      let number = samePart.length + 1;
      while (samePart.some(item => item.name === `${toolLabel(part)} ${number}`)) number++;
      name = `${toolLabel(part)} ${number}`;
    }
    if (samePart.some(item => item.name === name)) {
      setNotice('이 부위에 같은 이름이 있어요. 다른 이름을 써 주세요.');
      return false;
    }
    const entry = { id: crypto.randomUUID(), part, name, strokes, tuning: isTunable(part) ? drawing?.tuning?.[part] : undefined,
      placement: drawing?.inkPlacement?.[part] };
    if (!update({ ...project, savedInk: [...savedInk, entry] })) return false;
    setNotice('내 부품에 저장했어요.');
    return true;
  }

  function applyInkPart(item: SavedInkPart) {
    if (drawing && modify(withSavedInk(drawing, item))) {
      setNotice(mode === 'appearance' ? '모든 컷에 적용했어요.' : '이 컷에 적용했어요.');
    }
  }

  function renameInkPart(item: SavedInkPart, name: string) {
    if (!project || !name) return false;
    const savedInk = project.savedInk ?? [];
    if (savedInk.some(other => other.part === item.part && other.id !== item.id && other.name === name)) {
      setNotice('이 부위에 같은 이름이 있어요. 다른 이름을 써 주세요.');
      return false;
    }
    if (!update({ ...project, savedInk: savedInk.map(other => other.id === item.id ? { ...other, name } : other) })) return false;
    setNotice('부품 이름을 바꿨어요.');
    return true;
  }

  function batchInkPart(item: SavedInkPart, ids: string[]) {
    if (!project || mode !== 'expression') return false;
    const scenes = project.scenes.map(cut => ids.includes(cut.id)
      ? { ...cut, reviewed: false, drawing: withSavedInk(cut.drawing, item) } : cut);
    if (!update({ ...project, scenes })) return false;
    setUndo([...undo.slice(-39), project]);
    setNotice(`선택한 ${ids.length}컷에 적용했어요.`);
    return true;
  }

  function choosePart(part: Part, index: number) {
    if (!drawing) return;
    const ink = { ...drawing.ink };
    const inkPlacement = { ...drawing.inkPlacement };
    if (isInkPart(part)) {
      delete ink[part];
      delete inkPlacement[part];
    }
    modify({ ...drawing, ink, inkPlacement, parts: { ...drawing.parts, [part]: index },
      outline: part === 'face' ? { forehead: 0, cheeks: 0, chin: 0 } : drawing.outline });
  }

  function previewScene(next: Drawing | null, situation?: Situation) {
    setTryout(next && project ? { project, drawing: next, showOriginal: false, situation } : undefined);
    setNotice('');
    if (!next) return;
    setView('full');
    setCanvasZoom(1);
    setShowChat(false);
  }

  function saveLook() {
    if (!drawing || !looks) return;
    const next = [...looks, withAppearance(fromStarter(0), drawing)];
    try {
      localStorage.setItem(looksKey, JSON.stringify(next));
      setLooks(next);
      setError('');
      setNotice(`외형 ${next.length}을 저장했어요.`);
    } catch { setError('이 브라우저에 외형을 저장하지 못했어요.'); }
  }

  function applyLook(next: Drawing) {
    modify(next);
  }

  function mixAppearance() {
    if (!drawing) return;
    const parts = { ...drawing.parts };
    const ink = { ...drawing.ink };
    const inkPlacement = { ...drawing.inkPlacement };
    for (const key of groups.appearance) {
      parts[key] = Math.floor(Math.random() * catalog[key].options.length);
      if (isInkPart(key)) {
        delete ink[key];
        delete inkPlacement[key];
      }
    }
    modify({ ...drawing, parts, outline: { forehead: 0, cheeks: 0, chin: 0 }, tuning: undefined,
      color: Math.floor(Math.random() * shades.length), ink, inkPlacement });
  }

  function tunePart(part: TunablePart, value: DrawingPartTuning) {
    if (!drawing) return;
    const tuning = { ...drawing.tuning };
    if (isDefaultTuning(value) && !value.spacing && !value.sides) delete tuning[part];
    else tuning[part] = value;
    modify({ ...drawing, tuning });
  }

  function edit(next: EditMode, initialTool: CreatorTool | null = next === 'appearance' ? 'face' : 'eyes', handDrawn = project?.handDrawn) {
    setTryout(undefined);
    setPartMode(undefined);
    setMode(next);
    setTool(initialTool);
    if (page !== 'make') {
      setView('full');
      setCanvasZoom(1);
      setShowChat(false);
    }
    if (next === 'appearance') setOutlinePart('shape');
    if (handDrawn && isInkPart(initialTool)) beginInk(initialTool);
    setUndo([]);
    go('make');
  }

  function open(next: Project, startMode?: EditMode) {
    const resume = startMode ? undefined : readEditorResume(`${storageKey}-editor-${next.id}`);
    const nextMode = resume?.mode ?? startMode ?? 'appearance';
    setId(next.id);
    setReviewBoard(false);
    setCompareBoard(false);
    setReviewHideWords(false);
    setUnreviewedOnly(false);
    chooseIcon('');
    if (resume) {
      edit(nextMode, resume.tool, false);
      setPartMode(resume.partMode);
      setShowChat(resume.showChat);
    } else {
      edit(nextMode, nextMode === 'expression' ? 'storyboard' : 'face', Boolean(next.handDrawn));
    }
  }

  function startProject(starter?: number) {
    saveNewProject(newProject(starter), 'appearance');
  }

  function saveNewProject(next: Project, mode: EditMode) {
    if (store([...projects, next])) {
      open(next, mode);
      report({ id: next.id, kind: 'character', count: 1 });
    }
  }

  function startComparison() {
    const template = conceptTemplates[referenceIndex];
    const base = fromStarter(template.starter);
    const project = newProject(template.starter);
    const scenes = comparisonSituations.map(({ situation }, index) => ({
      id: index === 0 ? project.active : crypto.randomUUID(),
      drawing: withSituation(base, situation),
      situation,
    }));
    saveNewProject({ ...project, name: `${template.title} · 4컷`, scenes }, 'expression');
  }

  function startEverydayReplies() {
    if (!project || !drawing || !hasReplyAppearance) return;
    const next = newEverydayReplyProject(project, drawing);
    if (store([...projects, next])) {
      open(next, 'expression');
      setReviewBoard(true);
      go('set');
    }
  }

  function importLegacy() {
    try {
      const old = readProjects(localStorage.getItem(oldStorageKey) ?? projectFile([]));
      const existing = new Set(projects.map(item => item.id));
      if (store([...projects, ...old.filter(item => !existing.has(item.id))])) {
        setLegacyAvailable(false);
        setNotice('이전 작업을 이 계정에 복사했어요.');
      }
    } catch { setError('이전 작업을 읽지 못했어요.'); }
  }

  function selectScene(next: string) {
    if (project && next !== project.active && update({ ...project, active: next })) setUndo([]);
  }

  function insertScene(next: Scene, nextTool: CreatorTool = 'eyes') {
    if (!project || !scene) return;
    const index = project.scenes.indexOf(scene);
    const list = [...project.scenes];
    list.splice(index + 1, 0, next);
    if (update({ ...project, active: next.id, scenes: list })) {
      edit('expression', nextTool);
    }
  }

  function addScene() {
    if (scene) insertScene({ ...scene, id: crypto.randomUUID(), reviewed: undefined });
  }

  function addSituation(situation?: Situation) {
    if (!drawing || !project) return;
    const existing = situation && project.scenes.find(item => item.situation === situation);
    if (existing) {
      if (page === 'set') {
        if (project.active === existing.id || update({ ...project, active: existing.id })) edit('expression', 'words', false);
        return;
      }
      selectScene(existing.id);
      setTool('words');
      return;
    }
    const base = withAppearance(project.handDrawn ? blankDrawing() : fromStarter(0), drawing);
    insertScene({ id: crypto.randomUUID(), drawing: situation ? withSituation(base, situation) : base, situation },
      situation ? 'words' : 'eyes');
  }

  function moveScene(direction: number) {
    if (!project || !scene) return;
    const index = project.scenes.indexOf(scene);
    const indexTo = index + direction;
    if (indexTo < 0 || indexTo >= project.scenes.length) return;
    const list = [...project.scenes];
    [list[index], list[indexTo]] = [list[indexTo], list[index]];
    if (update({ ...project, scenes: list })) setUndo([]);
  }

  function dropScene() {
    if (!project || !scene || project.scenes.length < 2) return;
    const list = project.scenes.filter(item => item.id !== scene.id);
    const next = list[Math.min(project.scenes.indexOf(scene), list.length - 1)];
    if (update({ ...project, active: next.id, scenes: list })) setUndo([]);
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 20_000_000) throw new Error('20 MB 이하의 작업 파일을 골라 주세요.');
      const imported = readProjects(await file.text()).map(item => ({ ...item, id: crypto.randomUUID() }));
      if (store([...projects, ...imported])) setNotice(`작업 ${imported.length}개를 불러왔어요.`);
    } catch (reason) {
      setError(reason instanceof Error && !(reason instanceof SyntaxError) ? reason.message : '작업 파일을 읽지 못했어요.');
    }
  }

  async function exportFile(bundle: boolean) {
    if (!project || !drawing || busy) return;
    if (bundle && (missing !== 0 || !review || review.blank.length)) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const name = project.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim() || '미모티콘';
      const blob = bundle
        ? await submissionZip(project, platform, iconScene, review)
        : new Blob([await png(drawing, singlePngSize, singlePngSize)], { type: 'image/png' });
      download(blob, bundle ? `${name}-${formats[platform].label}.zip` : `${name}.png`);
      report({ id: crypto.randomUUID(), kind: 'export', count: bundle ? format.count : 1 });
      setNotice('내려받기를 시작했어요.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '파일을 준비하지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  const activeIndex = project && scene ? project.scenes.indexOf(scene) : 0;
  const format = formats[platform];
  const screen = useRef<HTMLElement>(null);
  const firstScreen = useRef(true);
  const sceneCount = project?.scenes.length ?? 0;
  const missing = format.count - sceneCount;
  const reviewScenes = project?.scenes;
  const currentCheck = checked?.scenes === reviewScenes && checked?.platform === platform ? checked : undefined;
  const review = currentCheck?.result;

  useEffect(() => {
    if (page !== 'export' || missing !== 0 || !reviewScenes) return;
    const controller = new AbortController();
    setChecked(undefined);
    void Promise.resolve().then(() => reviewSubmission(reviewScenes, platform, controller.signal)).then(result => {
      if (!controller.signal.aborted) setChecked({ scenes: reviewScenes, platform, result });
    }).catch(error => {
      if (!controller.signal.aborted) setChecked({ scenes: reviewScenes, platform,
        error: error instanceof Error ? error.message : '장면을 검사하지 못했어요.' });
    });
    return () => controller.abort();
  }, [page, missing, reviewScenes, platform, reviewAttempt]);

  function editReviewCut(index: number) {
    if (!project) return;
    const target = project.scenes[index - 1];
    if (!target || (target.id !== project.active && !update({ ...project, active: target.id }))) return;
    setNotice('');
    edit('expression', 'pose');
  }

  useEffect(() => {
    if (firstScreen.current) {
      firstScreen.current = false;
      return;
    }
    window.scrollTo(0, 0);
    screen.current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [page, mode, id]);

  const sceneNavigation = project && sceneCount > 1 && (
    <div className="scene-navigation" aria-label="미리보기 장면 이동">
      <button type="button" className="btn" aria-label="이전 장면" disabled={busy || activeIndex === 0}
        onClick={() => selectScene(project.scenes[activeIndex - 1].id)}>‹</button>
      <output aria-live="polite">{activeIndex + 1} / {sceneCount}장</output>
      <button type="button" className="btn" aria-label="다음 장면" disabled={busy || activeIndex === sceneCount - 1}
        onClick={() => selectScene(project.scenes[activeIndex + 1].id)}>›</button>
    </div>
  );

  return (
    <div className={editing ? 'app-shell app-shell--game app-shell--creator' : 'app-shell app-shell--game'}>
      {!editing && <header className="app-topbar">
        <div className="app-brand"><img src={tomong} alt="" /><span aria-label="미모티콘">mi<b>moticon</b></span></div>
        <nav className="app-nav" aria-label="작업 메뉴">
          {(Object.entries(pages) as [Page, string][]).filter(([key]) => key === 'home' || project).map(([key, label]) => (
            <button key={key} type="button" aria-current={page === key ? 'page' : undefined}
              onClick={() => { if (key === 'make') edit('appearance'); else go(key); setNotice(''); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icons[key]} /></svg>{label}
            </button>
          ))}
        </nav>
        <div className="actions"><a className="btn" href={APP_LINKS.hub}>미니허브</a><button className="btn logout" onClick={logout}>로그아웃</button></div>
      </header>}
      <main ref={screen}>
        {error && <p className="feedback error" role="alert">{error}</p>}
        {activityError && <div className="feedback actions"><span>미니허브에 활동을 보내지 못했어요.</span><button className="btn" onClick={() => report()}>다시 보내기</button></div>}
        {notice && !editing && <p className="feedback muted" role="status">{notice}</p>}
        {page === 'home' && (
          <section className="home">
            <header className="lobby-showcase">
              <div className="lobby-copy">
                <h1 tabIndex={-1}>내 작업</h1>
                <h2 className="muted small">{name}님, 반가워요</h2>
                {lobbyProject && <p>{lobbyProject.name || '이름 없는 캐릭터'}</p>}
                <div className="actions">
                  {lobbyProject && <button className="btn primary" onClick={() => open(lobbyProject)}>이어서 꾸미기</button>}
                  <button className={lobbyProject ? 'btn' : 'btn primary'} onClick={() => startProject()}>새 캐릭터 만들기</button>
                  <button className="btn" onClick={() => saveNewProject(newBlankProject(), 'appearance')}>빈 그림부터 그리기</button>
                </div>
              </div>
              <div className="lobby-character">
                <Artwork drawing={lobbyDrawing ?? fromStarter(0)} transparent />
              </div>
            </header>
            <section className="concept-library" aria-labelledby="concept-library-title">
              <h2 id="concept-library-title">기본 캐릭터 시안</h2>
              <details className="fold concept-comparison">
                <summary>대표 4컷 비교</summary>
                <label className="field starter-filter">비교할 캐릭터
                  <select className="input" value={referenceIndex} onChange={event => setReferenceIndex(Number(event.target.value))}>
                    {conceptTemplates.map(({ id, character }, index) => <option key={id} value={index}>{character}</option>)}
                  </select>
                </label>
                <FourCutBoard sample={situation => withSituation(fromStarter(conceptTemplates[referenceIndex].starter), situation)} />
                <button className="btn" type="button" onClick={startComparison}>이 외형으로 4컷 만들기</button>
              </details>
              <div className="concept-grid">
                {conceptTemplates.map(template => (
                  <section key={template.id} className="concept-pack" aria-labelledby={`concept-${template.id}`}>
                    <div>
                      <h3 id={`concept-${template.id}`}>{template.title}</h3>
                      <p className="concept-character">{template.character}</p>
                    </div>
                    <div className="concept-stickers" aria-label="대표 컷" role="group">
                      {template.covers.map(cover => <figure key={cover.words} aria-label={cover.words}>
                        <Artwork drawing={cover} transparent />
                      </figure>)}
                    </div>
                    <p className="concept-description">{template.summary}</p>
                    <button className="btn" onClick={() => saveNewProject(newTemplateProject(template), 'expression')}>
                      {template.subject} {template.cuts.length}컷 초안 만들기
                    </button>
                  </section>
                ))}
              </div>
            </section>
            <details className="fold concept-archive">
              <summary>이전 예제 보기</summary>
              <section className="recharge-pack" aria-labelledby="recharge-title">
                <div>
                  <h2 id="recharge-title">{rechargeTitle}</h2>
                  <button className="btn" onClick={() => saveNewProject(newRechargeProject(), 'expression')}>밤톨 {rechargeCutCount}컷 초안 만들기</button>
                </div>
                <Artwork drawing={rechargeCover} transparent />
              </section>
            </details>
            <div className="home-layout">
              <div className="project-area">
                {projects.length > 0 && <>
                  <h2 className="collection-title">내 캐릭터</h2>
                  <div className="project-list" aria-label="저장한 작업">
                    {projects.map(item => (
                      <button className="project" key={item.id} onClick={() => open(item)}>
                        <span className="project-art" aria-hidden="true"><Artwork drawing={item.scenes[0].drawing} transparent /></span>
                        <span className="project-caption">
                          <strong>{item.name || '이름 없는 캐릭터'}</strong><small>{item.scenes.length}장</small>
                        </span>
                      </button>
                    ))}
                  </div>
                </>}
              </div>
              <aside className="starter-panel" aria-label="기본 외형으로 시작">
                <h2>기본 외형으로 시작</h2>
                <StarterPicker onSelect={startProject} />
              </aside>
            </div>
            <div className="actions backup">
              <label className="btn import-label">작업 불러오기
                <input type="file" accept=".json,application/json" onChange={importFile} />
              </label>
              {projects.length > 0 && <button className="btn" onClick={() => download(
                new Blob([projectFile(projects)], { type: 'application/json' }), '미모티콘-작업.json',
              )}>작업 백업</button>}
              {legacyAvailable && <button className="btn" onClick={importLegacy}>이전 작업 가져오기</button>}
            </div>
            <LoginSecurity />
          </section>
        )}
        {project && drawing && renderedDrawing && editing && (
          <section className="creation-room" onKeyDown={event => {
            if (event.key === 'Escape' && tool) {
              event.preventDefault();
              if (trial) setTryout(undefined);
              else closeTool();
            }
          }}>
            <header className="creator-header">
              <button className="btn ghost" onClick={() => { setTryout(undefined); go(mode === 'appearance' ? 'home' : 'set'); setNotice(''); }}>
                <span aria-hidden="true">←</span> {mode === 'appearance' ? '내 작업' : '장면 세트'}
              </button>
              <h1 tabIndex={-1}>{mode === 'appearance' ? '캐릭터 만들기' : '채팅 콘티'}</h1>
              {mode === 'expression' ? (
                <button className="btn ghost creator-edit-look" onClick={() => edit('appearance', 'presets')}>외형 바꾸기</button>
              ) : <span className="creator-project">{project.name || '이름 없는 캐릭터'}</span>}
            </header>
            <div className="creator-workspace" data-library-open={tool === 'presets' || tool === 'storyboard'} data-inking={Boolean(inkPart)}>
              <div className="creator-preview" data-mode={mode} data-preview={showChat ? 'chat' : 'editor'}>
                {mode === 'expression' && <div className="chat-view-switch" role="group" aria-label="장면 보기">
                  <button type="button" className="btn" aria-pressed={!showChat} onClick={() => setShowChat(false)}>편집</button>
                  <button type="button" className="btn" aria-pressed={showChat} onClick={() => setShowChat(true)}>채팅</button>
                </div>}
                <figure className="stage live-stage">
                  <figcaption>
                    {mode === 'appearance' ? <span>모든 장면에 적용</span> : (
                      <div className="canvas-scene-controls">
                        <button type="button" className="btn pose-preview" disabled={Boolean(inkPart)} onClick={playPose}>
                          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 9 6-9 6Z" /></svg> 동작 미리보기
                        </button>
                        {sceneNavigation}
                      </div>
                    )}
                  </figcaption>
                  <div className="canvas-viewport">
                    <div className="artboard" data-view={view}>
                      <div className="canvas-image" style={{ scale: canvasZoom }}>
                        <div className="character-motion" ref={character}>
                          {inkPart ? <InkSurface key={scene?.id + inkPart} part={inkPart} color={inkColor} width={inkWidth}
                            tool={inkTool} onStroke={inkGesture}>
                            {draft => <Artwork drawing={drawing} transparent={mode === 'appearance'}
                              sketch={{ part: inkPart, guide: inkGuide, axis: inkSymmetric && inkTool === 'pen', solo: inkSolo,
                                draft: draft ? prepareInk(draft, inkSmooth, inkSymmetric) : undefined }} />}
                          </InkSurface> : placePart ? <InkMoveSurface key={scene?.id + placePart} part={placePart}
                            placement={placement} onApply={changePlacement}>
                            {preview => <Artwork drawing={preview
                              ? { ...drawing, inkPlacement: { ...drawing.inkPlacement, [placePart]: preview } } : drawing}
                              selectedInk={placePart} transparent={mode === 'appearance'} />}
                          </InkMoveSurface> : <Artwork drawing={renderedDrawing} transparent={mode === 'appearance'} closeUp={view === 'face'} />}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="canvas-footer">
                    {placePart ? <span className="ink-canvas-label">{toolLabel(placePart)} 배치</span>
                      : inkPart ? <span className="ink-canvas-label">{toolLabel(inkPart)} 손그림</span>
                      : trial ? <div className="view-toggle scene-compare" role="group" aria-label="장면 비교">
                      <button type="button" className="btn" aria-pressed={trial.showOriginal}
                        onClick={() => setTryout({ ...trial, showOriginal: true })}>원본 보기</button>
                      <button type="button" className="btn" aria-pressed={!trial.showOriginal}
                        onClick={() => setTryout({ ...trial, showOriginal: false })}>후보 보기</button>
                    </div> : <div className="view-toggle" role="group" aria-label="미리보기 범위">
                      <button type="button" className="btn" aria-pressed={view === 'face'} onClick={() => { setView('face'); setCanvasZoom(1); }}>얼굴 보기</button>
                      <button type="button" className="btn" aria-pressed={view === 'full'} onClick={() => { setView('full'); setCanvasZoom(1); }}>전신 보기</button>
                    </div>}
                    <div className="canvas-zoom" aria-label="캔버스 확대">
                      <button type="button" className="btn" aria-label="축소" disabled={canvasZoom <= .5}
                        onClick={() => setCanvasZoom(canvasZoom - .25)}>−</button>
                      <button type="button" className="btn" aria-label="원래 크기" onClick={() => setCanvasZoom(1)}>{canvasZoom * 100}%</button>
                      <button type="button" className="btn" aria-label="확대" disabled={canvasZoom >= 2}
                        onClick={() => setCanvasZoom(canvasZoom + .25)}>＋</button>
                    </div>
                  </div>
                </figure>
                {mode === 'expression' && <aside className="chat-preview" aria-labelledby="chat-preview-title">
                  <h2 id="chat-preview-title">채팅 미리보기</h2>
                  <div className="chat-example">
                    <p>{(trial?.situation && !trial.showOriginal ? situations[trial.situation].message : undefined) || scene?.chatPrompt?.trim()
                      || (scene?.situation ? situations[scene.situation].message : '오늘 어때요?')}</p>
                    <div className="chat-sticker" role="img" aria-label={renderedDrawing.words || '선택한 컷'}><Artwork drawing={renderedDrawing} transparent /></div>
                  </div>
                </aside>}
              </div>
              <aside id="creator-library-panel" className="creator-library" aria-label={mode === 'appearance' ? '외형 보관함' : '컷 목록'}>
                {mode === 'appearance' ? <>
                  <h2 id="creator-library-title" tabIndex={-1}>외형 보관함</h2>
                  <div className="look-shelf">
                    <StarterPicker drawing={drawing} onSelect={index => applyLook(fromStarter(index))} />
                    <button type="button" className="btn mix-look" onClick={mixAppearance}>부품 섞기</button>
                    <div className="saved-looks">
                      <h3>저장한 외형</h3>
                      {!looks && <p className="creator-muted">저장한 외형을 읽지 못했어요.</p>}
                      {looks?.length === 0 && <p className="creator-muted">아직 저장한 외형이 없어요.</p>}
                      {looks && looks.length > 0 && <div className="look-list">
                        {looks.map((look, index) => (
                          <button className="look" type="button" key={index}
                            aria-pressed={appearanceKey(drawing) === appearanceKey(look)} onClick={() => applyLook(look)}>
                            <span aria-hidden="true"><Artwork drawing={look} /></span>외형 {index + 1}
                          </button>
                        ))}
                      </div>}
                      <button type="button" className="btn save-look" onClick={saveLook}
                        disabled={!looks || looks.some(look => appearanceKey(drawing) === appearanceKey(look))}>
                        현재 외형 저장
                      </button>
                    </div>
                  </div>
                </> : <>
                  <div className="storyboard-header">
                    <h2 id="creator-library-title" tabIndex={-1}>만든 컷</h2>
                    <button type="button" className="btn" onClick={() => addSituation()}>빈 컷 추가</button>
                  </div>
                  {hasReplyAppearance && <button type="button" className="btn" onClick={startEverydayReplies}>
                    새 답장 세트 {everydayReplyCount}컷 만들기
                  </button>}
                  <details className="storyboard-situations">
                    <summary>상황으로 컷 시작</summary>
                    <SituationPicker drawing={withAppearance(fromStarter(0), drawing)} label="상황으로 컷 시작"
                      used={project.scenes} onSelect={addSituation} />
                  </details>
                  <div className="look-list storyboard-cuts">
                    {project.scenes.map((item, index) => (
                      <button className="look" type="button" key={item.id} aria-pressed={item.id === scene?.id}
                        onClick={() => selectScene(item.id)}>
                        <span aria-hidden="true"><Artwork drawing={item.drawing} /></span>
                        <span>{item.situation ? situations[item.situation].label : item.drawing.words || (index + 1) + '번째 장면'}</span>
                      </button>
                    ))}
                  </div>
                  {sceneCount > 1 && <div className="actions cut-order">
                    <button type="button" className="btn" aria-label="선택한 컷 앞으로" disabled={activeIndex === 0} onClick={() => moveScene(-1)}>앞으로</button>
                    <button type="button" className="btn" aria-label="선택한 컷 뒤로" disabled={activeIndex === sceneCount - 1} onClick={() => moveScene(1)}>뒤로</button>
                  </div>}
                </>}
              </aside>
              <section className="creator-dock" aria-label="꾸미기 도구">
                <h2 className="desktop-settings-title">{mode === 'appearance' ? '외형 설정' : '장면 설정'}</h2>
                {tool && tool !== 'presets' && tool !== 'storyboard' && <div className="tool-drawer" id="creator-tool-panel" role="region" aria-labelledby="creator-tool-title">
                  <div className="tool-drawer-header">
                    <h2 id="creator-tool-title" tabIndex={-1}>{toolLabel(tool)}</h2>
                    <button type="button" className="btn ghost drawer-close" onClick={closeTool} aria-label="선택창 닫기">×</button>
                  </div>
                  <div className="tool-drawer-content" key={tool}>
                    {isInkPart(tool) && <div className="ink-choice" role="group" aria-label="부품 만드는 방법">
                      <button type="button" className="btn" aria-pressed={!partEditing} onClick={() => setPartMode(undefined)}>부품 고르기</button>
                      <button type="button" className="btn" aria-pressed={Boolean(inkPart)} onClick={() => beginInk(tool)}>직접 그리기</button>
                      <button type="button" className="btn" aria-pressed={Boolean(shelfPart)}
                        onClick={() => setPartMode({ part: tool, view: 'shelf' })}>내 부품</button>
                      {!!drawing.ink?.[tool]?.length && <button type="button" className="btn" aria-pressed={Boolean(placePart)}
                        onClick={() => { setPartMode({ part: tool, view: 'place' }); setShowChat(false); setView('full'); }}>
                        부품 배치
                      </button>}
                    </div>}
                    {placePart ? <InkPlacementControls placement={placement} onApply={changePlacement} />
                      : shelfPart ? <InkPartShelf items={(project.savedInk ?? []).filter(item => item.part === shelfPart)}
                      strokes={drawing.ink?.[shelfPart] ?? []} tuning={isTunable(shelfPart) ? drawing.tuning?.[shelfPart] : undefined}
                      placement={drawing.inkPlacement?.[shelfPart]} scenes={mode === 'expression' ? project.scenes : undefined}
                      onSave={name => saveInkPart(shelfPart, name)} onApply={applyInkPart} onRename={renameInkPart} onBatch={batchInkPart} />
                      : inkPart ? <div className="ink-settings">
                      <div className="ink-choice" role="group" aria-label="그리기 도구">
                        <button type="button" className="btn" aria-pressed={inkTool === 'pen'} onClick={() => setInkTool('pen')}>펜</button>
                        <button type="button" className="btn" aria-pressed={inkTool === 'erase'} onClick={() => setInkTool('erase')}>지우개</button>
                        <button type="button" className="btn" aria-pressed={inkTool === 'fill'} onClick={() => setInkTool('fill')}>색 채우기</button>
                        <button type="button" className="btn" aria-pressed={inkTool === 'unfill'} onClick={() => setInkTool('unfill')}>채움 지우기</button>
                      </div>
                      {inkTool === 'fill' ? (
                        <label className="ink-color">채움색<input type="color" value={fillColor} onChange={event => setFillColor(event.target.value)} /></label>
                      ) : inkTool === 'pen' && (
                        <div className="ink-pen-settings">
                          <label className="ink-color">선 색<input type="color" value={inkColor} onChange={event => setInkColor(event.target.value)} /></label>
                          <label className="ink-width">굵기
                            <input type="range" min={inkLimits.minWidth} max={inkLimits.maxWidth} step=".1"
                              value={inkWidth} onChange={event => setInkWidth(event.target.valueAsNumber)} />
                          </label>
                        </div>
                      )}
                      <div className="ink-choice" role="group" aria-label="캔버스 보기">
                        <button type="button" className="btn" aria-pressed={inkGuide} onClick={() => setInkGuide(value => !value)}>회색 가이드</button>
                        <button type="button" className="btn" aria-pressed={inkSolo} onClick={() => setInkSolo(value => !value)}>부위만 보기</button>
                        {inkTool === 'pen' && <>
                          <button type="button" className="btn" aria-pressed={inkSmooth} onClick={() => setInkSmooth(value => !value)}>선 보정</button>
                          <button type="button" className="btn" aria-pressed={inkSymmetric} onClick={() => setInkSymmetric(value => !value)}>좌우 대칭</button>
                        </>}
                      </div>
                    </div> : tool === 'face' ? <div className="outline-tool">
                      <details className="fold">
                        <summary>얼굴 조합 고르기</summary>
                        <PartKitPicker drawing={drawing} kits={faceKits} label="얼굴 조합"
                          onChoose={next => { modify(next); setView('face'); setCanvasZoom(1); }} closeUp />
                      </details>
                      <div className="outline-switch" role="group" aria-label="윤곽 부위">
                        <button type="button" aria-pressed={outlinePart === 'shape'}
                          onClick={() => { setOutlinePart('shape'); setView('full'); setCanvasZoom(1); }}>기본 얼굴형</button>
                        {(Object.keys(contours) as Contour[]).map(area => (
                          <button key={area} type="button" aria-pressed={outlinePart === area}
                            onClick={() => setOutlinePart(area)}>{outlineNames[area]}</button>
                        ))}
                      </div>
                      {outlinePart === 'shape' ? (
                        <Options part="face" drawing={drawing} onChange={index => choosePart('face', index)} />
                      ) : <div className="options contour-options" aria-label={`${outlineNames[outlinePart]} 모양`}>
                        {contours[outlinePart].map((label, index) => (
                          <button className="option" key={label} aria-pressed={!drawing.ink?.face && drawing.outline[outlinePart] === index}
                            aria-label={`${outlineNames[outlinePart]}: ${label}`}
                            onClick={() => modify({ ...drawing, ink: { ...drawing.ink, face: undefined },
                              inkPlacement: { ...drawing.inkPlacement, face: undefined }, outline: { ...drawing.outline, [outlinePart]: index } })}>
                            <Artwork drawing={{ ...drawing, ink: undefined, outline: { ...drawing.outline, [outlinePart]: index } }} faceOnly />
                            {label}
                          </button>
                        ))}
                      </div>}
                    </div> : tool === 'hood' ? (
                      <HoodPicker drawing={drawing} onChoose={choosePart} />
                    ) : tool === 'color' ? (
                      <div className="palette" role="group" aria-label="캐릭터 색">
                        {shades.map((color, index) => <button aria-label={colorNames[index]} title={colorNames[index]}
                          aria-pressed={drawing.color === index} key={color} onClick={() => modify({ ...drawing, color: index })}><i style={{ background: color }} /></button>)}
                      </div>
                    ) : tool === 'edgeStyle' ? (
                      <>
                        <div className="options scene-preset-grid" role="group" aria-label="테두리 스타일">
                          {(Object.keys(edgeStyles) as EdgeStyle[]).map(edgeStyle => {
                            const active = (drawing.edgeStyle ?? 'standard') === edgeStyle;
                            return <button className="option" type="button" key={edgeStyle} aria-pressed={active}
                              onClick={() => {
                                if (!active && modify({ ...drawing, edgeStyle })) {
                                  setView('full');
                                  setCanvasZoom(1);
                                }
                              }}>
                              <span aria-hidden="true"><Artwork drawing={{ ...drawing, edgeStyle, words: '' }} transparent /></span>
                              {edgeStyles[edgeStyle]}
                            </button>;
                          })}
                        </div>
                      </>
                    ) : tool === 'words' ? (
                      <>
                        <label className="field dialogue-field">글자<input className="input" value={drawing.words}
                          maxLength={24} onFocus={() => { setView('full'); setCanvasZoom(1); }}
                          onChange={event => modify({ ...drawing, words: event.target.value })} /></label>
                        <label className="field dialogue-field">상대가 보낸 말
                          <input className="input" value={scene?.chatPrompt ?? (scene?.situation ? situations[scene.situation].message : '')}
                            maxLength={chatPromptLimit}
                            onChange={event => modify(drawing, { chatPrompt: event.target.value })} />
                          <small className="muted">채팅 미리보기에만 보여요.</small>
                        </label>
                        <div className="lettering-options" role="group" aria-label="글씨 모양">
                          <button type="button" className="btn" aria-pressed={drawing.lettering !== 'accent'}
                            onClick={() => modify({ ...drawing, lettering: 'hand' })}>손글씨</button>
                          <button type="button" className="btn" aria-pressed={drawing.lettering === 'accent'}
                            onClick={() => modify({ ...drawing, lettering: 'accent' })}>톡 강조</button>
                        </div>
                      </>
                    ) : tool === 'scenePresets' ? (
                      <ScenePresetPicker drawing={drawing} candidate={trial?.drawing} onPreview={previewScene} />
                    ) : tool === 'framing' ? (
                      <FramingPicker drawing={drawing} onChange={next => {
                        if (modify(next)) {
                          setView('full');
                          setCanvasZoom(1);
                        }
                      }} />
                    ) : <>
                      {tool === 'pose' && drawing.propGrip && <p className="creator-muted">
                        {getGripSupport(drawing) ? '연결한 소품이 이 동작의 손을 따라가요.' : '이 동작에는 손 위치가 없어서 소품을 화면에 놓았어요.'}
                      </p>}
                      <Options part={tool} drawing={drawing} onChange={index => choosePart(tool, index)} />
                      {tool === 'prop' && drawing.parts.prop !== 0 && <div className="prop-grip">
                        <h3>손에 소품 붙이기</h3>
                        <div className="actions" role="group" aria-label="소품 붙는 위치">
                          <button className="btn" type="button" aria-pressed={!drawing.propGrip}
                            onClick={() => modify({ ...drawing, propGrip: undefined })}>기본 위치</button>
                          {(Object.keys(propGrips) as PropGrip[]).map(grip => (
                            <button key={grip} className="btn" type="button" aria-pressed={drawing.propGrip === grip}
                              disabled={!getGripSupport(drawing)} onClick={() => modify({ ...drawing, propGrip: grip })}>
                              {propGrips[grip]}
                            </button>
                          ))}
                        </div>
                        {!getGripSupport(drawing) && <p className="creator-muted">이 동작에는 손에 붙일 수 없어요.</p>}
                      </div>}
                      {isTunable(tool) && <FineTune part={tool} value={drawing.tuning?.[tool] ?? defaultTuning}
                        paired={supportsPairSpacing(tool, drawing.parts[tool]) && (!isInkPart(tool) || !drawing.ink?.[tool])}
                        onChange={value => tunePart(tool, value)} />}
                      {tool === 'back' && <p className="creator-muted">제출용 ZIP에는 배경이 들어가지 않아요.</p>}
                    </>}
                  </div>
                </div>}
                <div className="tool-belt" ref={toolBelt} role="group" aria-label={mode === 'appearance' ? '외형 항목' : '장면 항목'}>
                  {(mode === 'appearance' ? appearanceTools : sceneTools).map(key => (
                    <button key={key} type="button" className={key === 'presets' || key === 'storyboard' ? 'tool-button mobile-library-button' : 'tool-button'} aria-expanded={tool === key}
                      aria-controls={tool === key ? (key === 'presets' || key === 'storyboard' ? 'creator-library-panel' : 'creator-tool-panel') : undefined} onClick={event => {
                        if (tool === key) closeTool();
                        else {
                          setTryout(undefined);
                          setPartMode(undefined);
                          setTool(key);
                          if (project.handDrawn && isInkPart(key)) beginInk(key);
                          if (event.detail === 0) requestAnimationFrame(() => {
                            screen.current?.querySelector<HTMLElement>(key === 'presets' || key === 'storyboard' ? '#creator-library-title' : '#creator-tool-title')?.focus({ preventScroll: true });
                          });
                        }
                      }}>
                      {key === 'color' ? <i className="tool-swatch" aria-hidden="true" style={{ background: shades[drawing.color] }} />
                        : key === 'presets' || key === 'scenePresets' || key === 'storyboard' || key === 'words' || key === 'framing' || key === 'edgeStyle' ? (
                          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                            {key === 'words' ? <path d="M4 5h16v11H10l-5 4v-4H4zM8 9h8m-8 3h6" />
                              : key === 'scenePresets' ? <path d="M10 3l1.8 5.2L17 10l-5.2 1.8L10 17l-1.8-5.2L3 10l5.2-1.8zM18 14v7m-3.5-3.5h7" />
                              : key === 'framing' ? <path d="M8 4H4v4m12-4h4v4m0 8v4h-4M4 16v4h4m4-12v8m-4-4h8" />
                              : key === 'edgeStyle' ? <path d="M12 3c5 0 9 4 9 9s-4 9-9 9-9-4-9-9 4-9 9-9zm0 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10z" />
                              : <path d="M7 4h13v13H7zM4 8v12h12M10 13l2-3 2 2 2-4 2 5z" />}
                          </svg>
                        ) : <PartThumb part={key} index={drawing.parts[key]} color={shades[drawing.color]} />}
                      {toolLabel(key)}
                    </button>
                  ))}
                </div>
              </section>
            </div>
            <footer className="creator-actions">
              <button className="btn" disabled={!trial && !undo.length} onClick={() => {
                if (trial) setTryout(undefined);
                else if (update({ ...undo[undo.length - 1], savedInk: project.savedInk })) {
                  setUndo(undo.slice(0, -1));
                  setNotice('');
                }
              }}>{trial ? '미리보기 취소' : '되돌리기'}</button>
              <p className="creator-save-status" role="status">{trial ? '미리보기 중' : notice || '이 브라우저에 자동 저장돼요'}</p>
              <button className="btn primary" onClick={() => {
                if (trial) {
                  const context = trial.situation ? { situation: trial.situation, chatPrompt: undefined } : undefined;
                  if (modify(trial.drawing, context)) {
                    setTryout(undefined);
                    setNotice('이 컷에 적용했어요.');
                  }
                } else {
                  setNotice('');
                  if (mode === 'appearance') edit('expression');
                  else go('set');
                }
              }}>
                {trial ? '이 컷에 적용' : mode === 'appearance' ? '외형 확정' : '세트 보기'} <span aria-hidden="true">→</span>
              </button>
            </footer>
          </section>
        )}
        {project && drawing && page === 'set' && (
          <section className="scene-room">
            <header className="screen-title">
              <div className="title-copy"><p className="muted small">{sceneCount}장</p><h1 tabIndex={-1}>장면 세트</h1></div>
              <button className="btn primary" onClick={() => go('export')}>제출 준비</button>
            </header>
            <div className="set-layout" data-review={reviewBoard || compareBoard}>
              {!reviewBoard && !compareBoard && <div className="scene-toolbar" aria-label="선택한 장면 도구">
                <figure className="scene-focus">
                  <figcaption className="panel-title">{activeIndex + 1}번째 장면</figcaption>
                  <Artwork drawing={drawing} />
                </figure>
                <div className="actions">
                  <button className="btn" onClick={() => edit('expression')}>선택한 장면 표정 편집</button>
                  <button className="btn" onClick={addScene}>장면 복제</button>
                  <details className="scene-more">
                    <summary className="btn">장면 관리</summary>
                    <div className="actions">
                      <button className="btn" onClick={() => edit('expression', 'back')}>배경 고르기 (선택)</button>
                      <button className="btn" disabled={activeIndex === 0} onClick={() => moveScene(-1)}>앞으로</button>
                      <button className="btn" disabled={activeIndex === sceneCount - 1} onClick={() => moveScene(1)}>뒤로</button>
                      <button className="btn" disabled={sceneCount < 2} onClick={dropScene}>장면 빼기</button>
                    </div>
                  </details>
                </div>
              </div>}
              <section className="set-board" aria-labelledby="set-board-title">
                <label className="field set-name">세트 이름<input className="input" value={project.name} maxLength={60}
                  onChange={event => update({ ...project, name: event.target.value })} /></label>
                <div className="scene-board-heading">
                  <h2 id="set-board-title">{compareBoard ? '대표 4컷 비교' : reviewBoard ? '채팅 크기 검수' : '장면 목록'}</h2>
                  <div className="actions">
                    {!reviewBoard && !compareBoard && hasReplyAppearance &&
                      <button type="button" className="btn" onClick={startEverydayReplies}>새 답장 세트 {everydayReplyCount}컷 만들기</button>}
                    <button className="btn" aria-pressed={compareBoard} onClick={() => {
                      setReviewBoard(false);
                      setCompareBoard(value => !value);
                    }}>
                      {compareBoard ? '장면 목록 보기' : '대표 4컷 비교'}
                    </button>
                    <button className="btn" aria-pressed={reviewBoard} onClick={() => {
                      setCompareBoard(false);
                      setReviewBoard(value => !value);
                    }}>
                      {reviewBoard ? '장면 목록 보기' : '채팅 크기 검수'}
                    </button>
                  </div>
                </div>
                {compareBoard ? <FourCutBoard scenes={project.scenes}
                  sample={situation => withSituation(withAppearance(project.handDrawn ? blankDrawing() : fromStarter(0), drawing), situation)}
                  onChoose={addSituation} />
                : reviewBoard ? <>
                  <div className="review-board-controls">
                    <p role="status">{project.scenes.filter(cut => cut.reviewed).length} / {sceneCount}컷 확인</p>
                    <button className="btn" aria-pressed={reviewDark} onClick={() => setReviewDark(value => !value)}>어두운 배경</button>
                    <button className="btn" aria-pressed={reviewHideWords}
                      onClick={() => setReviewHideWords(value => !value)}>글자 가리기</button>
                    <button className="btn" aria-pressed={unreviewedOnly}
                      onClick={() => setUnreviewedOnly(value => !value)}>미검수만</button>
                  </div>
                  <div className="chat-review-grid" data-dark={reviewDark}>
                    {project.scenes.map((cut, index) => (!unreviewedOnly || !cut.reviewed) && (
                      <div key={cut.id} className="chat-review-item">
                        <button className="chat-review-sticker" type="button" aria-label={`${index + 1}번 컷 편집`}
                          onClick={() => {
                            if (project.active === cut.id || update({ ...project, active: cut.id })) edit('expression');
                          }}>
                          <Artwork drawing={cut.drawing} transparent hideWords={reviewHideWords} />
                        </button>
                        <button className="btn" type="button" aria-label={`${index + 1}번 컷 검수 완료`} aria-pressed={Boolean(cut.reviewed)}
                          onClick={() => update({ ...project, scenes: project.scenes.map(item => item.id === cut.id
                            ? { ...item, reviewed: !item.reviewed } : item) })}>
                          {index + 1}번 {cut.reviewed ? '완료' : '확인'}
                        </button>
                      </div>
                    ))}
                  </div>
                  {unreviewedOnly && project.scenes.every(cut => cut.reviewed) && <p className="muted small">모든 컷을 확인했어요.</p>}
                </> : <div className="set-grid">
                  {project.scenes.map((item, index) => (
                    <button className="option scene-item" key={item.id} aria-pressed={item.id === project.active} onClick={() => selectScene(item.id)}>
                      <span className="scene-number">{String(index + 1).padStart(2, '0')}</span>
                      <span className="scene-art" aria-hidden="true"><Artwork drawing={item.drawing} /></span>
                      <span className="scene-name">{item.drawing.words || (item.situation ? situations[item.situation].label : '장면')}</span>
                    </button>
                  ))}
                </div>}
              </section>
            </div>
          </section>
        )}
        {project && drawing && page === 'export' && (
          <section>
            <header className="screen-title"><div className="title-copy"><p className="muted small">{project.name || '이름 없는 캐릭터'}</p><h1 tabIndex={-1}>내보내기</h1></div>
            </header>
            <div className="editor export-layout">
              <figure className="stage export-stage">
                <figcaption><strong>제출용 미리보기</strong><span>{activeIndex + 1}번째 장면</span></figcaption>
                <div className={`artboard ${platform === 'ogq' ? 'wide-art' : ''}`} data-tone={previewTone}>
                  <Artwork drawing={drawing} transparent />
                </div>
                <div className="preview-tone" role="group" aria-label="미리보기 배경">
                  {([['transparent', '투명'], ['light', '밝게'], ['dark', '어둡게']] as const).map(([value, label]) => (
                    <button key={value} type="button" aria-pressed={previewTone === value}
                      onClick={() => setPreviewTone(value)}>{label}</button>
                  ))}
                </div>
                {sceneNavigation}
              </figure>
              <section className="tools single-export">
                <div><h2 className="tool-heading">선택한 장면 저장</h2>
                  <p className="muted small">투명 PNG · {singlePngSize} × {singlePngSize}px</p>
                </div>
                <button className="btn" disabled={busy} onClick={() => void exportFile(false)}>한 장 PNG</button>
              </section>
              <section className="tools export-tools" aria-labelledby="export-title">
                <h2 id="export-title" className="tool-heading">제출용 파일</h2>
                <label className="field">제출할 곳<select className="input" value={platform} disabled={busy}
                  onChange={event => setPlatform(event.target.value as Platform)}>
                  <option value="kakao">카카오 · 멈춰있는 이모티콘</option>
                  <option value="ogq">네이버 OGQ · 정지형 스티커</option>
                </select></label>
                <div className="export-progress">
                  <p><strong>제출 장면</strong><span>{sceneCount} / {format.count}장</span></p>
                  <progress aria-label="제출에 필요한 장면" max={format.count} value={Math.min(sceneCount, format.count)} />
                  <p className="muted small">{missing > 0 ? `${missing}장을 더 만들면 ZIP을 받을 수 있어요.`
                    : missing < 0 ? `세트에서 ${-missing}장을 빼 주세요.` : '파일에 필요한 장수를 채웠어요.'}</p>
                </div>
                {missing === 0 && (
                  <section className="submission-review" aria-labelledby="submission-review-title">
                    <h3 id="submission-review-title">제출 전 점검</h3>
                    {!currentCheck && <p role="status">그림을 검사하고 있어요.</p>}
                    {currentCheck?.error && <>
                      <p role="alert">{currentCheck.error}</p>
                      <button className="btn" onClick={() => setReviewAttempt(count => count + 1)}>다시 검사</button>
                    </>}
                    {review && (review.blank.length ? <>
                      <p role="status">빈 컷이 {review.blank.length}장 있어요. 번호를 눌러 수정해 주세요.</p>
                      <div className="submission-review-cuts" role="group" aria-label="비어 있는 컷">
                        {review.blank.map(number => (
                          <button className="btn" key={number} onClick={() => editReviewCut(number)}>{number}번 컷 수정</button>
                        ))}
                      </div>
                    </> : <p role="status">모든 컷에 보이는 그림이 있어요.</p>)}
                    {!!review?.duplicates.length && <details className="fold">
                      <summary>같은 그림 {review.duplicates.length}장 확인</summary>
                      <div className="submission-review-cuts">
                        {review.duplicates.map(({ first, duplicate }) => (
                          <button className="btn" key={duplicate} onClick={() => editReviewCut(duplicate)}>{first}번과 같은 {duplicate}번 컷</button>
                        ))}
                      </div>
                    </details>}
                  </section>
                )}
                <dl className="file-rules">
                  <div><dt>장면 크기</dt><dd>{format.width} × {format.height}px</dd></div>
                  <div><dt>제출 형식</dt><dd>투명 PNG</dd></div>
                </dl>
                <label className="field">아이콘으로 쓸 장면<select className="input" value={iconScene} disabled={busy}
                  onChange={event => chooseIcon(event.target.value)}>
                  <option value="">첫 번째 장면</option>
                  {project.scenes.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {item.drawing.words || '장면'}</option>)}
                </select></label>
                {platform === 'ogq' && <p className="muted small">대표 이미지는 세트의 첫 번째 장면을 사용해요.</p>}
                {missing !== 0 && <button className="btn primary" onClick={() => go('set')}>세트로 돌아가기</button>}
                <button className={`btn ${missing === 0 ? 'primary' : ''}`} disabled={busy || missing !== 0 || !review || review.blank.length > 0}
                  onClick={() => void exportFile(true)}>{busy ? '파일 만드는 중…' : '제출용 ZIP 내려받기'}</button>
                <a className="official" href={platform === 'kakao' ? 'https://emoticonstudio.kakao.com/proposal/style' : 'https://ogqmarket.naver.com/creators/guides'}
                  target="_blank" rel="noopener noreferrer">공식 안내 열기</a>
              </section>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
