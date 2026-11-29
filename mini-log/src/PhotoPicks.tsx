import { useState } from 'react';
import { api } from '../../shared/client/api';

// ⑨ 글에 어울리는 사진: 소제목마다 내 사진 1장과 썸네일 1장을 AI가 추천한다(내 사진 안에서만, 바꾸는 건 사람이).
interface Picks { thumb: { photo_id: string | null; why: string }; sections: { heading: string; photo_id: string | null; why: string }[] }

export function PhotoPicks({ draftId, photos, canAi, onThumb, onError }: {
  draftId: string; photos: { id: string }[]; canAi: boolean; onThumb: (photoId: string) => void; onError: (text: string) => void;
}) {
  const [picks, setPicks] = useState<Picks | null>(null);
  const [busy, setBusy] = useState(false);
  if (!canAi || photos.length === 0) return null;
  const num = (id: string | null) => (id ? photos.findIndex(p => p.id === id) + 1 : 0);
  async function ask() {
    setBusy(true);
    try { setPicks(await api<Picks>(`/api/drafts/${draftId}/photo-picks`, { body: {} })); }
    catch (e) { onError(e instanceof Error ? e.message : '사진 추천을 받지 못했어요.'); }
    finally { setBusy(false); }
  }
  return (
    <div className="photo-picks">
      <div className="ai-row">
        <button type="button" className="btn small ghost" onClick={() => { void ask(); }} disabled={busy}>{busy ? '사진 보는 중…' : picks ? '다시 추천' : '소제목별 사진·썸네일 추천'}</button>
        {!picks && <span className="muted small">내 사진 중에서만 골라요(인터넷 사진·AI 그림 없음).</span>}
      </div>
      {picks && (
        <ul className="pick-list" aria-label="사진 추천">
          <li className="pick-thumb">
            {picks.thumb.photo_id ? <img src={`/api/photos/${picks.thumb.photo_id}`} alt="" loading="lazy" /> : <span className="pick-none" aria-hidden="true" />}
            <span className="pick-main"><b>썸네일</b><span className="muted small">{picks.thumb.photo_id ? `사진 ${num(picks.thumb.photo_id)} · ${picks.thumb.why}` : '어울리는 사진을 못 골랐어요'}</span></span>
            {picks.thumb.photo_id && <button type="button" className="btn small" onClick={() => onThumb(picks.thumb.photo_id!)}>이 사진으로 썸네일 만들기</button>}
          </li>
          {picks.sections.map(s => (
            <li key={s.heading}>
              {s.photo_id ? <img src={`/api/photos/${s.photo_id}`} alt="" loading="lazy" /> : <span className="pick-none" aria-hidden="true" />}
              <span className="pick-main"><b>■ {s.heading}</b><span className="muted small">{s.photo_id ? `사진 ${num(s.photo_id)}${s.why ? ` · ${s.why}` : ''}` : '어울리는 사진 없음'}</span></span>
            </li>
          ))}
          {picks.sections.length === 0 && <li className="muted small">본문에 ■ 소제목을 넣으면 소제목마다 사진도 골라 드려요.</li>}
        </ul>
      )}
    </div>
  );
}
