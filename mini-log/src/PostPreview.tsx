import { useState } from 'react';
import { hashtagLine } from './publishKit';

// 올리기 미리보기: 블로그에 올라간 모습처럼 보여 주고, 제목·문단·사진·해시태그를 눌러 바로 복사한다.
// 글쓰기 화면에서 위에서부터 '눌러 복사 → 붙여 넣기'를 반복하면 사진 위치까지 그대로 옮겨진다.
interface PreviewPhoto { id: string; name: string }
type Part = { kind: 'text'; text: string; from?: number; to?: number } | { kind: 'photo'; n: number };

/** 본문을 [사진 n] 표시 기준으로 문단 덩어리와 사진 자리로 나눈다. */
export function splitBody(body: string): Part[] {
  const parts: Part[] = [];
  let last = 0;
  // from·to: 다듬은 문단이 본문의 어디인지(올리기 미리보기에서 그 문단만 고쳐 넣을 때 쓴다)
  const push = (a: number, b: number) => { const raw = body.slice(a, b), text = raw.trim(); if (text) { const from = a + raw.indexOf(text); parts.push({ kind: 'text', text, from, to: from + text.length }); } };
  for (const m of body.matchAll(/\[사진\s*(\d+)\]/g)) {
    push(last, m.index ?? 0);
    parts.push({ kind: 'photo', n: Number(m[1]) });
    last = (m.index ?? 0) + m[0].length;
  }
  push(last, body.length);
  return parts;
}

/** 사진을 PNG로 바꿔 클립보드에 넣는다(브라우저 클립보드는 PNG만 받음). */
/** 복사해 붙이는 사진의 가로(px): 휴대폰 블로그 앱이 올리는 크기와 비슷하게 */
export const COPY_WIDTH = 960;
async function copyImage(id: string) {
  const png = (async () => {
    const response = await fetch(`/api/photos/${id}`, { credentials: 'same-origin' });
    if (!response.ok) throw new Error('사진을 받지 못했어요.');
    const bitmap = await createImageBitmap(await response.blob());
    // 소유자 요청(2026-11-29): 붙여 넣을 때 사진 크기를 휴대폰 기본 크기로 고정(가로 960px, 작으면 그대로)
    const k = Math.min(1, COPY_WIDTH / bitmap.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * k); canvas.height = Math.round(bitmap.height * k);
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('사진을 바꾸지 못했어요.'))), 'image/png'));
  })();
  // Safari는 클릭 직후에 ClipboardItem을 만들어야 해서 Promise를 그대로 넘긴다
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
}

/** 숫자 뒤 '을/를': 끝자리 읽는 소리에 받침이 있으면 을(1·3·6·7·8·0), 없으면 를(2·4·5·9). */
export const eulReul = (n: number) => ('2459'.includes(String(n).slice(-1)) ? '를' : '을');

const CopyIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></svg>
);
const CheckIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
);

export function PostPreview({ title, body, hashtags, photos, onMessage, onEdit }: {
  title: string; body: string; hashtags: string[]; photos: PreviewPhoto[];
  onMessage: (message: { kind: 'error' | 'info'; text: string }) => void;
  /** 2026-12-18 소유자 '올리기가 최종인데 여기서 수정도 되게': 있으면 제목·문단 옆 '고치기'로 그 자리에서 고친다 */
  onEdit?: (patch: { title?: string; body?: string }) => void;
}) {
  const [done, setDone] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ key: string; value: string } | null>(null);
  const fix = (key: string, label: string, value: string, save: (v: string) => void, view: React.ReactNode) => {
    if (editing?.key === key) return (
      <div className="pv-edit">
        <label className="sr-only" htmlFor={`pv-edit-${key}`}>고칠 내용</label>
        <textarea id={`pv-edit-${key}`} className="textarea" rows={key === 'title' ? 2 : Math.min(12, Math.max(3, Math.ceil(editing.value.length / 40)))} value={editing.value} autoFocus
          onChange={e => setEditing({ key, value: e.target.value })} onKeyDown={e => { if (e.key === 'Escape') setEditing(null); }} />
        <div className="pv-edit-row">
          <button type="button" className="btn small ghost" onClick={() => setEditing(null)}>취소</button>
          <button type="button" className="btn small primary" disabled={!editing.value.trim()} onClick={() => { save(editing.value.trim()); setEditing(null); onMessage({ kind: 'info', text: `${label}을 고쳤어요. 원고에도 저장돼요.` }); }}>고친 대로 넣기</button>
        </div>
      </div>
    );
    return (
      <div className="pv-fixable">
        {view}
        {onEdit && <button type="button" className="pv-fix btn small ghost" onClick={() => setEditing({ key, value })}>{/* aria-label을 쓰면 편집 칸 '제목'·'본문' 라벨 찾기와 겹쳐 숨은 글자로 */}<span className="sr-only">{label} </span>고치기</button>}
      </div>
    );
  };
  const parts = splitBody(body);

  async function run(key: string, label: string, action: () => Promise<void>) {
    try {
      await action();
      setDone(key);
      window.setTimeout(() => setDone(d => (d === key ? null : d)), 1600);
      onMessage({ kind: 'info', text: `${label} 복사했어요. 글쓰기 화면에 붙여 넣으세요.` });
    } catch (error) {
      onMessage({ kind: 'error', text: error instanceof Error && error.message.includes('사진') ? error.message : `${label} 복사하지 못했어요. 직접 선택해 복사해 주세요.` });
    }
  }
  const text = (key: string, label: string, value: string) => run(key, label, () => navigator.clipboard.writeText(value));

  const block = (key: string, label: string, onCopy: () => void, children: React.ReactNode, className = '') => (
    <button type="button" className={`pv-block ${className}${done === key ? ' copied' : ''}`} onClick={onCopy}>
      {/* 이름표(aria-label) 대신 숨은 글자로: 편집 칸 '제목'·'본문' 라벨과 겹치지 않게 */}
      <span className="sr-only">{label} 복사: </span>
      {children}
      <span className="pv-icon">{done === key ? <CheckIcon /> : <CopyIcon />}</span>
    </button>
  );

  return (
    <div className="post-preview" aria-label="올릴 글 미리보기">
      <p className="pv-help muted small">누르면 바로 복사돼요. 위에서부터 하나씩 눌러 글쓰기 화면에 붙여 넣으면 사진 위치까지 그대로예요.{onEdit ? ' 고칠 곳은 옆 \'고치기\'로 여기서 바로 고쳐요.' : ''}</p>
      {title.trim() ? fix('title', '제목', title.trim(), v => onEdit?.({ title: v }), block('title', '제목', () => { void text('title', '제목을', title.trim()); }, <h3 className="pv-title">{title.trim()}</h3>)) : <p className="pv-empty muted">제목이 없어요</p>}
      <div className="pv-body">
        {parts.length === 0 && <p className="pv-empty muted">본문이 없어요</p>}
        {parts.map((part, i) => {
          if (part.kind === 'text') {
            const n = parts.slice(0, i + 1).filter(p => p.kind === 'text').length;
            return <div key={`t${i}`}>{fix(`t${i}`, `문단 ${n}`, part.text, v => onEdit?.({ body: body.slice(0, part.from ?? 0) + v + body.slice(part.to ?? body.length) }),
              block(`t${i}`, `문단 ${n}`, () => { void text(`t${i}`, `문단 ${n}${eulReul(n)}`, part.text); }, <p className="pv-text">{part.text}</p>))}</div>;
          }
          const photo = photos[part.n - 1];
          if (!photo) return <p key={`p${i}`} className="pv-missing small">📷 사진 {part.n} — 올린 사진이 없어요</p>;
          return <div key={`p${i}`}>{block(`p${i}`, `사진 ${part.n}`, () => { void run(`p${i}`, `사진 ${part.n}${eulReul(part.n)}`, () => copyImage(photo.id)); }, <img src={`/api/photos/${photo.id}`} alt={`사진 ${part.n}`} loading="lazy" />, 'pv-photo')}</div>;
        })}
      </div>
      {hashtags.length > 0 && block('tags', '해시태그', () => { void text('tags', '해시태그를', hashtagLine(hashtags)); }, <p className="pv-tags">{hashtagLine(hashtags)}</p>)}
    </div>
  );
}
