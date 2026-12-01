import { useEffect, useState } from 'react';
import { askConfirm } from './confirm';
import { showUndo } from './UndoToast';
import { api } from '../../shared/client/api';
import { Modal } from './Modal';
import { DRAW_STYLES, stylizeUrl, type DrawStyle } from './stylize';

// 사진 찾아오기(소유자 결정 2026-11-30): 사진이 더 필요하거나 글을 쓸 때, 무료 사진(CC)·네이버 이미지에서 찾아
// ① 그대로 넣기 ② 기기 안에서 그림체로 바꿔 넣기 ③ AI(Gemini)로 다시 그려 넣기. 출처는 사진 메모에 자동으로 남긴다.
// 네이버 이미지는 남의 사진일 수 있어 넣기 전에 한 번 안내한다(이 기기에서 한 번, 막지는 않음).
interface Found { id: string; title: string; image: string; thumb: string; page: string; credit: string; license: string; width: number; height: number; source: 'free' | 'naver' }
interface Res { source: 'free' | 'naver'; connected: boolean; results: Found[] }
export interface AddedPhoto { id: string; name: string; size: number; position: number; expires_at: number | null; note?: string; ai?: number }
const NAVER_OK = 'minilog-naver-photo-ok';
const thumbUrl = (u: string) => `/api/photo-search/thumb?u=${encodeURIComponent(u)}`;

// AI로 다시 그리기 설정(시안 2A+2B): 화풍·분위기·시간 버튼, '내 그림 설정' 저장(글 종류별 기본)
const AI_STYLE: [string, string][] = [['illust', '일러스트'], ['watercolor', '수채화'], ['photo', '실사풍'], ['pencil', '색연필']];
const AI_MOOD: [string, string][] = [['warm', '따뜻하게'], ['clean', '밝고 깔끔'], ['vintage', '빈티지']];
const AI_TIME: [string, string][] = [['morning', '아침'], ['day', '한낮'], ['sunset', '노을'], ['night', '밤']];
interface Draw { style: string; mood?: string; time?: string }
interface Preset extends Draw { name: string; post_type?: string }

export function PhotoFinder({ draftId, initialQuery, canAi, onAdded, onClose, postType = '' }: { draftId: string; initialQuery: string; canAi: boolean; onAdded: (p: AddedPhoto) => void; onClose: () => void; postType?: string }) {
  const [draw, setDraw] = useState<Draw>({ style: 'illust' });
  const [presets, setPresets] = useState<Preset[]>([]);
  const [presetName, setPresetName] = useState('');
  useEffect(() => {
    api<{ presets: Preset[] }>('/api/draw-presets').then(r => {
      setPresets(r.presets);
      const mine = r.presets.find(p => p.post_type && p.post_type === postType); // 글 종류별 기본 설정
      if (mine) setDraw({ style: mine.style, mood: mine.mood, time: mine.time });
    }).catch(() => {});
  }, [postType]);
  async function savePreset() {
    const name = presetName.trim().slice(0, 20);
    if (!name) return;
    const next = [...presets.filter(p => p.name !== name), { name, ...draw, ...(postType && postType !== 'none' ? { post_type: postType } : {}) }].slice(-12);
    try { const r = await api<{ presets: Preset[] }>('/api/draw-presets', { method: 'PUT', body: { presets: next } }); setPresets(r.presets); setPresetName(''); setMsg({ kind: 'info', text: `'${name}' 설정을 저장했어요.${postType && postType !== 'none' ? ' 이 글 종류에서는 다음부터 자동으로 골라져요.' : ''}` }); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '저장하지 못했어요.' }); }
  }
  async function removePreset(name: string) {
    const before = presets;
    try {
      const r = await api<{ presets: Preset[] }>('/api/draw-presets', { method: 'PUT', body: { presets: presets.filter(p => p.name !== name) } }); setPresets(r.presets);
      showUndo(`'${name}' 그림 설정을 지웠어요.`, async () => { const back = await api<{ presets: Preset[] }>('/api/draw-presets', { method: 'PUT', body: { presets: before } }); setPresets(back.presets); });
    } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '지우지 못했어요.' }); }
  }
  const [q, setQ] = useState(initialQuery);
  const [source, setSource] = useState<'free' | 'naver'>('free');
  const [res, setRes] = useState<Res | null>(null);
  const [pick, setPick] = useState<Found | null>(null);
  const [style, setStyle] = useState<DrawStyle>('illust');
  const [busy, setBusy] = useState<'' | 'search' | 'add' | 'draw' | 'ai'>('');
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);

  async function search(src = source) {
    if (!q.trim()) return;
    setBusy('search'); setMsg(null); setPick(null);
    try { setRes(await api<Res>(`/api/photo-search?q=${encodeURIComponent(q.trim())}&source=${src}`)); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '사진을 찾지 못했어요.' }); }
    finally { setBusy(''); }
  }
  const naverOk = async () => {
    if (pick?.source !== 'naver') return true;
    try { if (localStorage.getItem(NAVER_OK)) return true; } catch { /* 저장 못 해도 매번 묻는다 */ }
    const ok = await askConfirm('네이버 이미지는 다른 사람이 올린 사진일 수 있어요. 허락 없이 블로그에 그대로 쓰면 저작권 문제가 생길 수 있어요. 출처는 사진 메모에 남겨 둘게요. 그래도 넣을까요?');
    if (ok) { try { localStorage.setItem(NAVER_OK, '1'); } catch { /* 이번만 */ } }
    return ok;
  };
  const meta = () => ({ image: pick!.image, source: pick!.source, title: pick!.title, credit: pick!.credit, page: pick!.page });
  async function addAsIs() {
    if (!pick || !(await naverOk())) return;
    setBusy('add'); setMsg(null);
    try { const r = await api<{ photo: AddedPhoto }>(`/api/drafts/${draftId}/photos/import`, { body: meta() }); onAdded(r.photo); setMsg({ kind: 'info', text: '원고 사진에 넣었어요. 출처는 사진 메모에 남겼어요.' }); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '넣지 못했어요.' }); }
    finally { setBusy(''); }
  }
  async function addDrawn() {
    if (!pick) return;
    setBusy('draw'); setMsg(null);
    try {
      // 큰 사진은 썸네일 길로 못 받으면 미리보기 크기로 그린다
      const blob = await stylizeUrl(thumbUrl(pick.image), style).catch(() => stylizeUrl(thumbUrl(pick.thumb), style));
      const up = await fetch(`/api/drafts/${draftId}/photos`, { method: 'POST', body: blob, headers: { 'content-type': 'image/jpeg', 'x-file-name': encodeURIComponent(`drawn-${Date.now()}.jpg`), 'x-capture': '0' } });
      const r = await up.json().catch(() => ({})) as { photo?: AddedPhoto; error?: string };
      if (!up.ok || !r.photo) throw new Error(r.error || '넣지 못했어요.');
      const note = `그림체로 바꿈(${DRAW_STYLES.find(s => s[0] === style)![1]}, 참고: ${pick.source === 'naver' ? `${pick.page} 네이버 이미지 검색` : `${pick.title} — ${pick.credit}`})`.slice(0, 300);
      await api(`/api/photos/${r.photo.id}`, { method: 'PATCH', body: { note } });
      onAdded({ ...r.photo, note }); setMsg({ kind: 'info', text: '그림체로 바꿔 넣었어요.' });
    } catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '넣지 못했어요.' }); }
    finally { setBusy(''); }
  }
  async function addAi() {
    if (!pick) return;
    setBusy('ai'); setMsg(null);
    try { const r = await api<{ photo: AddedPhoto }>(`/api/drafts/${draftId}/photos/import`, { body: { ...meta(), redraw: 'ai', draw } }); onAdded(r.photo); setMsg({ kind: 'info', text: "AI로 다시 그려 넣었어요. 'AI로 만든 사진'으로 표시했어요." }); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '그리지 못했어요.' }); }
    finally { setBusy(''); }
  }

  return (
    <Modal title="사진 찾아오기" wide onClose={onClose}>
      <div className="finder stack" style={{ gap: 10 }}>
        <form className="kit-buttons" onSubmit={e => { e.preventDefault(); void search(); }}>
          <label htmlFor="finder-q" className="sr-only">찾을 말</label>
          <input id="finder-q" autoComplete="off" className="input" style={{ flex: '1 1 200px' }} value={q} maxLength={60} onChange={e => setQ(e.target.value)} placeholder="예: 소금빵, 오사카 거리" />
          <div className="seg" role="radiogroup" aria-label="사진 출처">
            {([['free', '무료 사진'], ['naver', '네이버 이미지']] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={source === k} onClick={() => { setSource(k); if (res) void search(k); }}>{l}</button>)}
          </div>
          <button type="submit" className="btn small primary" disabled={busy !== '' || !q.trim()}>{busy === 'search' ? '찾는 중…' : '찾기'}</button>
        </form>
        <p className="muted small" style={{ margin: 0 }}>{source === 'free' ? '출처를 밝히면 쓸 수 있는 사진(CC)만 찾아요. 넣으면 출처를 사진 메모에 남겨요.' : '네이버 이미지 검색(이 계정의 네이버 API 키). 남의 사진일 수 있어 넣기 전에 한 번 안내해요.'}</p>
        {res && !res.connected && <p className="small" role="status" style={{ margin: 0 }}>네이버 이미지 검색은 이 계정의 네이버 API 키가 필요해요. 글감 화면 '수요 예측'에서 '키 넣기'로 넣거나 무료 사진에서 찾아 주세요.</p>}
        {res && res.connected && res.results.length === 0 && <p className="muted small" role="status" style={{ margin: 0 }}>찾은 사진이 없어요. 다른 말로 찾아 보세요.</p>}
        {res && res.results.length > 0 && (
          <ul className="finder-grid" aria-label="찾은 사진">
            {res.results.map(f => (
              <li key={f.id}><button type="button" aria-pressed={pick?.id === f.id} onClick={() => setPick(f)} title={f.title}>
                <img src={thumbUrl(f.thumb)} alt={f.title} loading="lazy" />
              </button></li>
            ))}
          </ul>
        )}
        {pick && (
          <div className="finder-pick" role="group" aria-label="고른 사진">
            <span className="small"><b>{pick.title}</b> <span className="muted">· {pick.credit} · {pick.license}</span>{pick.page && <> · <a href={pick.page} target="_blank" rel="noopener noreferrer">원래 사진 보기</a></>}</span>
            <div className="kit-buttons">
              <button type="button" className="btn small primary" disabled={busy !== ''} onClick={() => { void addAsIs(); }}>{busy === 'add' ? '넣는 중…' : '그대로 넣기'}</button>
              <div className="seg" role="radiogroup" aria-label="그림체">
                {DRAW_STYLES.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={style === k} onClick={() => setStyle(k)}>{l}</button>)}
              </div>
              <button type="button" className="btn small" disabled={busy !== ''} onClick={() => { void addDrawn(); }}>{busy === 'draw' ? '그리는 중…' : '그림체로 바꿔 넣기'}</button>
              <button type="button" className="btn small" disabled={busy !== '' || !canAi} onClick={() => { void addAi(); }} title={canAi ? '' : 'Gemini 키가 있어야 해요'}>{busy === 'ai' ? 'AI가 그리는 중…' : 'AI로 다시 그려 넣기'}</button>
            </div>
            <span className="muted small">그림체로 바꾸기는 이 기기 안에서 해요. AI로 다시 그리면 'AI로 만든 사진'으로 표시돼요.</span>
            {canAi && (
              <div className="ai-draw" role="group" aria-label="AI로 다시 그리기 설정">
                {([['화풍', AI_STYLE, 'style'], ['분위기', AI_MOOD, 'mood'], ['시간', AI_TIME, 'time']] as const).map(([label, list, key]) => (
                  <div key={key} className="ai-draw-row" role="radiogroup" aria-label={`AI ${label}`}>
                    <span className="muted small">{label}</span>
                    {list.map(([k, l]) => { const on = draw[key] === k; return <button key={k} type="button" role="radio" aria-checked={on} className={`chip-btn${on ? ' on' : ''}`} onClick={() => setDraw(d => ({ ...d, [key]: key !== 'style' && on ? undefined : k }))}>{l}</button>; })}
                  </div>
                ))}
                <div className="ai-draw-row" role="group" aria-label="내 그림 설정">
                  <span className="muted small">내 설정</span>
                  {presets.map(p => <span key={p.name} className="preset"><button type="button" className="chip-btn" onClick={() => setDraw({ style: p.style, mood: p.mood, time: p.time })}>{p.name}</button><button type="button" className="link-btn small" aria-label={`${p.name} 설정 지우기`} onClick={() => { void removePreset(p.name); }}>×</button></span>)}
                  <label className="sr-only" htmlFor="preset-name">설정 이름</label>
                  <input id="preset-name" autoComplete="off" className="input small-input" style={{ width: 120 }} maxLength={20} value={presetName} onChange={e => setPresetName(e.target.value)} placeholder="예: 카페 글" />
                  <button type="button" className="btn small" disabled={!presetName.trim()} onClick={() => { void savePreset(); }}>지금 설정 저장</button>
                </div>
              </div>
            )}
          </div>
        )}
        {msg && <p className={msg.kind === 'error' ? 'error' : 'muted small'} role={msg.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{msg.text}</p>}
      </div>
    </Modal>
  );
}
