import { useState } from 'react';
import { api } from '../../shared/client/api';

// A1 추천 순서 띠: AI가 외관→실내→메뉴판→음식 순서를 제안하고, 사람이 '이 순서로 바꾸기'를 눌러야 바뀐다.
interface Pick { photo_id: string; kind: string | null }
const FLOW = ['외관', '실내', '메뉴판', '음식'];

export function PhotoOrder({ draftId, photos, canAi, onApply, onError }: {
  draftId: string; photos: { id: string }[]; canAi: boolean;
  onApply: (order: string[]) => Promise<void>; onError: (text: string) => void;
}) {
  const [pick, setPick] = useState<Pick[] | null>(null);
  const [busy, setBusy] = useState<'ask' | 'apply' | null>(null);
  if (photos.length < 2 || !canAi) return null;

  // 사진이 지워졌거나 새로 올라왔으면 추천을 지금 사진에 맞춘다(없는 사진은 빼고 새 사진은 뒤에)
  const now = new Set(photos.map(p => p.id));
  const list = pick ? [...pick.filter(p => now.has(p.photo_id)), ...photos.filter(p => !pick.some(x => x.photo_id === p.id)).map(p => ({ photo_id: p.id, kind: null }))] : null;
  const same = list?.every((p, i) => p.photo_id === photos[i].id);
  const flow = list ? FLOW.filter(k => list.some(p => p.kind === k)) : [];

  async function ask() {
    setBusy('ask');
    try { setPick((await api<{ order: Pick[] }>(`/api/drafts/${draftId}/photo-order`, { body: {} })).order); }
    catch (e) { onError(e instanceof Error ? e.message : '추천 순서를 받지 못했어요.'); }
    finally { setBusy(null); }
  }
  async function apply() {
    if (!list) return;
    setBusy('apply');
    try { await onApply(list.map(p => p.photo_id)); setPick(null); }
    finally { setBusy(null); }
  }

  if (!list) return (
    <div className="ai-row photo-order-ask">
      <button type="button" className="btn small ghost" onClick={() => { void ask(); }} disabled={busy !== null}>{busy === 'ask' ? '사진 보는 중…' : 'AI 추천 순서'}</button>
      <span className="muted small">외관 → 실내 → 메뉴판 → 음식 순서를 제안해요. 바꿀지는 직접 골라요.</span>
    </div>
  );
  return (
    <div className="photo-order" role="group" aria-label="추천 순서">
      <p className="small" style={{ margin: 0 }}><b>추천 순서</b> <span className="muted">{flow.length ? flow.join(' → ') : '칸을 못 나눴어요'}{photos.length > 8 ? ' · 앞 8장만 보고 나머지는 뒤에 그대로' : ''}</span></p>
      <ol className="photo-order-list">
        {list.map((p, i) => (
          <li key={p.photo_id}>
            <img src={`/api/photos/${p.photo_id}`} alt="" loading="lazy" />
            <span className="po-n" aria-hidden="true">{i + 1}</span>
            <span className={`po-kind${p.kind && p.kind !== '기타' ? '' : ' none'}`}>{p.kind ?? '그대로'}</span>
          </li>
        ))}
      </ol>
      <div className="ai-row">
        {same ? <span className="muted small" role="status">지금 순서가 추천과 같아요.</span>
          : <button type="button" className="btn small" onClick={() => { void apply(); }} disabled={busy !== null}>{busy === 'apply' ? '바꾸는 중…' : '이 순서로 바꾸기'}</button>}
        <button type="button" className="btn small ghost" onClick={() => setPick(null)} disabled={busy !== null}>{same ? '닫기' : '그대로 두기'}</button>
        <span className="muted small">본문의 [사진 n] 번호도 같이 맞춰요.</span>
      </div>
    </div>
  );
}
