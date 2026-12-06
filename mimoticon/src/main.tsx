import { useState, type ChangeEvent } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/caveat/latin-700.css';
import '../../shared/ui/base.css';
import { tomongSvg } from '../../shared/ui/tomong';
import { Artwork } from './Artwork';
import { catalog, scenes as presets, starters } from './catalog';
import { contours, fromStarter, newProject, readProjects, shades, type Contour, type Drawing, type Part, type Project } from './model';
import { download, formats, png, submissionZip, type Platform } from './export';
import './style.css';

const storageKey = 'mimoticon-projects';
const groups: Record<string, Part[]> = {
  외형: ['face', 'ears', 'marks', 'body'],
  표정: ['brows', 'eyes', 'nose', 'mouth', 'cheeks'],
  장면: ['pose', 'effect', 'prop', 'back'],
};
const outlineNames: Record<Contour, string> = { forehead: '이마', cheeks: '볼', chin: '턱' };
const pages = { home: '내 작업', make: '만들기', set: '세트', export: '내보내기' };
type Page = keyof typeof pages;
const tomong = 'data:image/svg+xml,' + encodeURIComponent(tomongSvg('hub', 96, 'wave').replaceAll('#FFAA9C', '#F3CD75'));
const projectFile = (projects: Project[]) => JSON.stringify({ version: 1, projects });

function Options({ part, drawing, onChange }: { part: Part; drawing: Drawing; onChange: (index: number) => void }) {
  const meta = catalog[part];
  return (
    <div className="options" aria-label={meta.label}>
      {meta.options.map((option, index) => (
        <button key={option.label} type="button" className="option" aria-pressed={drawing.parts[part] === index}
          onClick={() => onChange(index)}>
          <svg viewBox={meta.viewBox} aria-hidden="true" stroke="currentColor" strokeWidth="2.4"
            strokeLinecap="round" strokeLinejoin="round" fill={['face', 'ears', 'body'].includes(part) ? shades[drawing.color] : 'none'}>
            {option.art}
          </svg>
          <span>{option.label}</span>
        </button>
      ))}
    </div>
  );
}

function App() {
  const [initial] = useState(() => {
    try { return { projects: readProjects(localStorage.getItem(storageKey) ?? projectFile([])), error: '' }; }
    catch { return { projects: [], error: '저장한 작업을 읽지 못했어요.' }; }
  });
  const [projects, setProjects] = useState(initial.projects);
  const [id, setId] = useState('');
  const [page, go] = useState<Page>('home');
  const [group, setGroup] = useState('외형');
  const [part, setPart] = useState<Part>('face');
  const [undo, setUndo] = useState<Drawing[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState(initial.error);
  const [busy, setBusy] = useState(false);
  const [platform, setPlatform] = useState<Platform>('kakao');
  const [iconScene, chooseIcon] = useState('');
  const project = projects.find(item => item.id === id);
  const scene = project?.scenes.find(item => item.id === project.active);
  const drawing = scene?.drawing;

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

  function modify(next: Drawing, track = true) {
    if (!project || !scene || !drawing) return;
    if (update({ ...project, scenes: project.scenes.map(item => item.id === scene.id ? { ...item, drawing: next } : item) }) && track) {
      setUndo([...undo.slice(-39), drawing]);
    }
  }

  function open(next: Project) {
    setId(next.id);
    setUndo([]);
    chooseIcon('');
    setGroup('외형');
    setPart('face');
    go('make');
  }

  function selectScene(next: string) {
    if (project && update({ ...project, active: next })) setUndo([]);
  }

  function addScene() {
    if (!project || !scene) return;
    const next = { id: crypto.randomUUID(), drawing: scene.drawing };
    const index = project.scenes.indexOf(scene);
    const list = [...project.scenes];
    list.splice(index + 1, 0, next);
    if (update({ ...project, active: next.id, scenes: list })) {
      setUndo([]);
      go('make');
    }
  }

  function moveScene(direction: number) {
    if (!project || !scene) return;
    const index = project.scenes.indexOf(scene);
    const indexTo = index + direction;
    if (indexTo < 0 || indexTo >= project.scenes.length) return;
    const list = [...project.scenes];
    [list[index], list[indexTo]] = [list[indexTo], list[index]];
    update({ ...project, scenes: list });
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
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const name = project.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim() || '미모티콘';
      const blob = bundle
        ? await submissionZip(project, platform, iconScene)
        : new Blob([await png(drawing, 740, 740)], { type: 'image/png' });
      download(blob, bundle ? `${name}-${formats[platform].label}.zip` : `${name}.png`);
      setNotice('내려받기를 시작했어요.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '파일을 준비하지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  const activeIndex = project && scene ? project.scenes.indexOf(scene) : 0;
  const format = formats[platform];

  return (
    <div className="app-shell">
      <header className="app-brand"><img src={tomong} alt="" /><span aria-label="미모티콘">mi<b>moticon</b></span></header>
      <nav className="app-nav" aria-label="작업 메뉴">
        {(Object.entries(pages) as [Page, string][]).map(([key, label]) => (
          <button key={key} type="button" aria-current={page === key ? 'page' : undefined}
            disabled={key !== 'home' && !project} onClick={() => { go(key); setNotice(''); }}>{label}</button>
        ))}
      </nav>
      <main>
        {error && <p className="feedback error" role="alert">{error}</p>}
        {notice && <p className="feedback muted" role="status">{notice}</p>}
        {page === 'home' && (
          <section className="home">
            <div className="home-intro">
              <img src={tomong} alt="" />
              <h1>내 캐릭터</h1>
              <p>부품을 골라 나만의 이모티콘을 만들어요.</p>
              <button className="btn primary" onClick={() => {
                const next = newProject();
                if (store([...projects, next])) open(next);
              }}>새 캐릭터 만들기</button>
            </div>
            <div className="project-list">
              {projects.map(item => (
                <button className="project" key={item.id} onClick={() => open(item)}>
                  <Artwork drawing={item.scenes[0].drawing} />
                  <span><strong>{item.name || '이름 없는 캐릭터'}</strong><br /><small>{item.scenes.length}장</small></span>
                </button>
              ))}
            </div>
            <div className="actions backup">
              {projects.length > 0 && <button className="btn" onClick={() => download(
                new Blob([projectFile(projects)], { type: 'application/json' }), '미모티콘-작업.json',
              )}>작업 백업</button>}
              <label className="btn import-label">작업 불러오기<input type="file" accept=".json,application/json" onChange={importFile} /></label>
            </div>
          </section>
        )}
        {project && drawing && page === 'make' && (
          <section>
            <header className="screen-title">
              <div><p className="muted small">{activeIndex + 1}번째 장면</p><h1>캐릭터 만들기</h1></div>
              <div className="actions">
                <button className="btn" disabled={!undo.length} onClick={() => {
                  modify(undo[undo.length - 1], false); setUndo(undo.slice(0, -1));
                }}>되돌리기</button>
                <button className="btn primary" onClick={() => go('set')}>세트 보기</button>
              </div>
            </header>
            <div className="editor">
              <figure className="stage"><div className="artboard"><Artwork drawing={drawing} /></div><figcaption>미리보기</figcaption></figure>
              <div className="tools">
                <div className="tool-groups" aria-label="편집 범위">
                  {Object.keys(groups).map(label => <button key={label} aria-pressed={group === label}
                    onClick={() => { setGroup(label); setPart(groups[label][0]); }}>{label}</button>)}
                </div>
                <div className="part-tabs" aria-label="부품 종류">
                  {groups[group].map(key => <button key={key} aria-pressed={part === key}
                    onClick={() => setPart(key)}>{catalog[key].label}</button>)}
                </div>
                <Options part={part} drawing={drawing} onChange={index => modify({ ...drawing, parts: { ...drawing.parts, [part]: index } })} />
                {part === 'face' && (
                  <details className="fold">
                    <summary>윤곽 자세히</summary>
                    <div className="contours">
                      {(Object.keys(contours) as Contour[]).map(key => (
                        <label className="field" key={key}>{outlineNames[key]}
                          <select className="input" aria-label={outlineNames[key]} value={drawing.outline[key]} onChange={event => modify({
                            ...drawing, outline: { ...drawing.outline, [key]: Number(event.target.value) },
                          })}>
                            {contours[key].map((label, index) => <option key={label} value={index}>{label}</option>)}
                          </select>
                        </label>
                      ))}
                    </div>
                  </details>
                )}
                {group === '외형' && <div className="palette" aria-label="캐릭터 색">
                  <span>색</span>
                  {shades.map((color, index) => <button aria-label={['볕 노랑', '크림색', '복숭아색', '민트색', '하늘색'][index]}
                    aria-pressed={drawing.color === index} key={color} onClick={() => modify({ ...drawing, color: index })}><i style={{ background: color }} /></button>)}
                </div>}
                {group === '장면' && <label className="field">글자<input className="input" value={drawing.words}
                  maxLength={24} onChange={event => modify({ ...drawing, words: event.target.value })} /></label>}
                <details className="fold"><summary>기본 캐릭터 고르기</summary><div className="options">
                  {starters.map((starter, index) => <button key={starter.label} className="option" onClick={() => modify(fromStarter(index))}>
                    <Artwork drawing={fromStarter(index)} />{starter.label}
                  </button>)}
                </div></details>
                <details className="fold"><summary>추천 장면 고르기</summary><div className="options">
                  {presets.map(preset => {
                    const next = { ...drawing, words: preset.label, parts: { ...drawing.parts, ...preset.parts } };
                    return <button key={preset.label} className="option" onClick={() => modify(next)}><Artwork drawing={next} />{preset.label}</button>;
                  })}
                </div></details>
              </div>
            </div>
            <p className="muted small local-note">변경 내용은 이 브라우저에 저장돼요.</p>
          </section>
        )}
        {project && drawing && page === 'set' && (
          <section>
            <header className="screen-title"><h1>장면 세트</h1><button className="btn primary" onClick={addScene}>장면 복제</button></header>
            <label className="field set-name">세트 이름<input className="input" value={project.name} maxLength={60}
              onChange={event => update({ ...project, name: event.target.value })} /></label>
            <div className="set-grid">
              {project.scenes.map((item, index) => (
                <button className="option" key={item.id} aria-pressed={item.id === project.active} onClick={() => selectScene(item.id)}>
                  <Artwork drawing={item.drawing} /><span>{index + 1}. {item.drawing.words || '장면'}</span>
                </button>
              ))}
            </div>
            <div className="actions set-actions">
              <button className="btn" onClick={() => go('make')}>선택한 장면 편집</button>
              <button className="btn" disabled={activeIndex === 0} onClick={() => moveScene(-1)}>앞으로</button>
              <button className="btn" disabled={activeIndex === project.scenes.length - 1} onClick={() => moveScene(1)}>뒤로</button>
              <button className="btn" disabled={project.scenes.length < 2} onClick={dropScene}>장면 빼기</button>
              <button className="btn" onClick={() => go('export')}>내보내기</button>
            </div>
          </section>
        )}
        {project && drawing && page === 'export' && (
          <section>
            <header className="screen-title"><h1>내보내기</h1>
              <button className="btn" disabled={busy} onClick={() => void exportFile(false)}>한 장 PNG</button>
            </header>
            <div className="editor">
              <figure className="stage"><div className={`artboard ${platform === 'ogq' ? 'wide-art' : ''}`}><Artwork drawing={drawing} transparent /></div><figcaption>제출용 미리보기</figcaption></figure>
              <div className="tools export-tools">
                <label className="field">제출할 곳<select className="input" value={platform} disabled={busy}
                  onChange={event => setPlatform(event.target.value as Platform)}>
                  <option value="kakao">카카오 · 멈춰있는 이모티콘</option>
                  <option value="ogq">네이버 OGQ · 정지형 스티커</option>
                </select></label>
                <p><strong>{project.scenes.length} / {format.count}장</strong> · {format.width} × {format.height}px</p>
                <label className="field">아이콘으로 쓸 장면<select className="input" value={iconScene} disabled={busy}
                  onChange={event => chooseIcon(event.target.value)}>
                  <option value="">첫 번째 장면</option>
                  {project.scenes.map((item, index) => <option key={item.id} value={item.id}>{index + 1}. {item.drawing.words || '장면'}</option>)}
                </select></label>
                {platform === 'ogq' && <p className="muted small">대표 이미지는 세트의 첫 번째 장면을 사용해요.</p>}
                <button className="btn primary" disabled={busy || project.scenes.length !== format.count}
                  onClick={() => void exportFile(true)}>{busy ? '파일 만드는 중…' : '제출용 ZIP 내려받기'}</button>
                <p className="muted small">제출용 PNG에는 투명 배경을 적용해요. 압축을 풀어 공식 사이트에 제출해요.</p>
                <a className="official" href={platform === 'kakao' ? 'https://emoticonstudio.kakao.com/guide/image/still' : 'https://ogqmarket.naver.com/creators/guides'}
                  target="_blank" rel="noopener noreferrer">공식 안내 열기</a>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
