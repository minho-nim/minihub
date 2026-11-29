// 올리기 팝업의 '실제 게시물 모양' 미리보기(소유자 결정 2026-11-29, 5-B). 글자는 React 글자로만 그린다(HTML로 넣지 않음).
// 인스타: 위 머리줄·사진·아이콘 줄·첫 125자 + '더 보기'. 스레드·X: 동그란 프로필·이름·글(줄바꿈 그대로).

const tagged = (text: string) => text.split(/(#[^\s#]+)/g).map((p, i) => (p.startsWith('#') ? <span key={i} className="pm-tag">{p}</span> : p));

export function InstaMock({ name, text, photoId }: { name: string; text: string; photoId: string | null }) {
  const cut = text.length > 125;
  return (
    <figure className="post-mock ig" aria-label="인스타 게시물 미리보기">
      <div className="pm-head"><span className="pm-avatar" aria-hidden="true" /><b>{name}</b><span className="pm-more" aria-hidden="true">···</span></div>
      <div className="pm-photo">{photoId ? <img src={`/api/photos/${photoId}`} alt="" /> : <span className="muted small">첫 사진이 여기에 보여요</span>}</div>
      <div className="pm-icons" aria-hidden="true"><span>♡</span><span>◯</span><span>↗</span><span className="pm-save">⌑</span></div>
      <figcaption className="pm-cap"><b>{name}</b> {tagged(cut ? text.slice(0, 125) : text)}{cut && <span className="muted">… 더 보기</span>}</figcaption>
    </figure>
  );
}

export function ThreadMock({ where, name, text }: { where: 'threads' | 'x'; name: string; text: string }) {
  return (
    <figure className={`post-mock tx ${where}`} aria-label={`${where === 'x' ? 'X' : '스레드'} 게시물 미리보기`}>
      <span className="pm-avatar" aria-hidden="true" />
      <div className="pm-main">
        <div className="pm-name"><b>{name}</b><span className="muted small">{where === 'x' ? '@me · 방금' : '방금'}</span></div>
        <p className="pm-text">{tagged(text || ' ')}</p>
        <div className="pm-icons" aria-hidden="true"><span>♡</span><span>◯</span><span>⟲</span><span>↗</span></div>
      </div>
    </figure>
  );
}
