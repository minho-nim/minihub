import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';
import { TEMPLATES, type PhotoSrc, type ThumbState, type ThumbText } from './thumbDraw';
import { makeDrafts, pickMyFont, withMyFont, type MyDraftFont } from './thumbDrafts';
import { listFonts } from './myFonts';
import { DraftCard } from './ThumbDraftCard';
import { fitDrafts } from './thumbSpot';

// 준비된 썸네일(시안 1A · 2026-12-04 소유자 요청 "사람 손 덜 타게"): 제목과 사진이 생기면 썸네일을 열지 않아도 시안 8장을 미리 만들어 두고,
// 추천 1장(원고 분위기로 고른 '자막 레시피')을 앞에 보여 준다. 누르면 편집기가 그 시안으로 열린다(저장·내보내기는 사람이 한다).
/** 추천 순서: 자막 레시피(8번째) → 1·2번째. 올린 글씨체가 있으면 '내 글씨체' 시안(9번째)을 두 번째에 */
const ORDER = [7, 0, 1];
const ORDER_MINE = [7, 8, 0];

export function ThumbReady({ draftId, title, photoId, canAi, onUse }: { draftId: string; title: string; photoId: string; canAi: boolean; onUse: (preset: { text: Partial<ThumbText> | null; pick: number; font?: MyDraftFont | null }) => void }) {
  const key = title.replace(/\s+/g, ' ').trim();
  const [ready, setReady] = useState<{ key: string; text: Partial<ThumbText> | null } | null>(null);
  const [src, setSrc] = useState<PhotoSrc | null>(null);
  const [more, setMore] = useState(false);
  const [font, setFont] = useState<MyDraftFont | null>(null);
  useEffect(() => { let alive = true; void listFonts().then(f => { if (alive) setFont(pickMyFont(f)); }); return () => { alive = false; }; }, []);
  // 제목을 고치는 중에는 기다렸다가(2초) 한 번만 부른다. 같은 제목이면 서버가 저장해 둔 글자를 돌려준다
  useEffect(() => {
    if (!key) return;
    let alive = true;
    const t = window.setTimeout(() => {
      api<{ text: Partial<ThumbText> | null }>(`/api/drafts/${draftId}/thumb-auto`, { body: { ai: canAi } })
        .then(r => { if (alive) setReady({ key, text: r.text }); })
        .catch(() => { if (alive) setReady({ key, text: null }); });
    }, 2000);
    return () => { alive = false; window.clearTimeout(t); };
  }, [draftId, key, canAi]);
  useEffect(() => {
    const el = new Image();
    let alive = true;
    el.onload = () => { if (alive) setSrc({ img: el, w: el.naturalWidth, h: el.naturalHeight, cut: null }); };
    el.src = `/api/photos/${photoId}`;
    return () => { alive = false; };
  }, [photoId]);
  if (!ready || ready.key !== key) return <p className="muted small" role="status" style={{ margin: 0 }}>썸네일 시안을 준비하는 중…</p>;
  const base: ThumbState = { photoId, ratio: '1:1', zoom: 1, ox: 0, oy: 0, guide: false, ...TEMPLATES[0].make(key) };
  // 시안 B: 사진 꽉 시안의 글자는 사진의 빈 곳으로(편집기도 같은 계산이라 누르면 같은 자리로 열린다)
  const list = fitDrafts(withMyFont(makeDrafts(key, ready.text, '1:1', null), font), base, src);
  const order = font ? ORDER_MINE : ORDER;
  const shown = (more ? [...order, ...list.map((_, i) => i).filter(i => !order.includes(i))] : order).filter(i => list[i]);
  return (
    <div className="thumb-ready" role="group" aria-label="준비된 썸네일">
      <p className="small" style={{ margin: 0 }}><b>준비된 썸네일</b> <span className="badge auto">자동으로 만듦</span> <span className="muted">{ready.text ? '원고 분위기로 AI가 글자와 꾸미기를 골랐어요' : '제목으로 만들었어요'}</span></p>
      <div className="thumb-drafts">
        {shown.map((i, n) => <DraftCard key={i} draft={list[i]} index={i} base={base} src={src} onPick={() => onUse({ text: ready.text, pick: i, font })} recommended={n === 0} />)}
      </div>
      <div className="kit-buttons">
        <button type="button" className="btn small primary" onClick={() => onUse({ text: ready.text, pick: order[0], font })}>추천 시안 이대로 쓰기</button>
        {!more && <button type="button" className="btn small ghost" onClick={() => setMore(true)}>{list.length - order.length}장 더 보기</button>}
      </div>
    </div>
  );
}
