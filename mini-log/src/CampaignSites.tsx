import { useState } from 'react';
import { CAMPAIGN_SITES, siteLink } from './campaignSites';

// 체험단 사이트 100곳: 미니로그가 새 공고를 받아오는 곳은 표시만, 나머지는 '링크 연결하기'로 그 사이트를 연다(신청은 그 사이트에서).
export function CampaignSites() {
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const word = q.trim();
  const list = CAMPAIGN_SITES.filter(s => !word || s.name.includes(word) || s.note.includes(word));
  const shown = all || word ? list : list.slice(0, 12);
  const found = CAMPAIGN_SITES.filter(s => s.url).length;
  return (
    <details className="sites">
      <summary className="small"><b>체험단 사이트 {CAMPAIGN_SITES.length}곳</b> <span className="muted">주소 확인 {found}곳 · 특징 보고 바로 열기</span></summary>
      <input className="input" aria-label="사이트 이름이나 특징으로 찾기" placeholder="예) 숏폼, 배송형, 맛집" maxLength={20} value={q} onChange={e => setQ(e.target.value)} />
      <ul className="site-list">
        {shown.map(s => (
          <li key={s.name}>
            <div className="site-text">
              <b>{s.name}</b>{s.feed && <span className="chip small">새 공고 받아옴</span>}
              <span className="muted small">{s.note}</span>
            </div>
            <a className={`btn small${s.url ? '' : ' ghost'}`} href={siteLink(s)} target="_blank" rel="noopener noreferrer" aria-label={`${s.name} ${s.url ? '링크 연결하기' : '네이버에서 찾기'}`}>{s.url ? '링크 연결하기' : '네이버에서 찾기'}</a>
          </li>
        ))}
        {!shown.length && <li className="muted small">찾는 사이트가 없어요.</li>}
      </ul>
      {!word && !all && list.length > shown.length && <button type="button" className="btn ghost small" onClick={() => setAll(true)}>{list.length - shown.length}곳 더 보기</button>}
      <p className="muted small" style={{ margin: 0 }}>주소는 네이버 검색의 사이트 정보로 확인했어요. 확인 못 한 곳은 네이버 검색으로 열어요.</p>
    </details>
  );
}
