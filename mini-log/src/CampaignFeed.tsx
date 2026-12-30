import { useEffect, useState } from 'react';
import { Skeleton } from './Skeleton';
import { api } from '../../shared/client/api';
import { matchFeed, type FeedItem } from '../functions/_campaignFeed';
import { excludedBy, type Excludes } from './campaignRules';

// 새 공고: 디너의여왕 공개 목록·미블 첫 화면(방법 1, 6시간마다)과 내 체험단 알림 메일에서 뽑은 공고(방법 2)를 내 지역·분야로 거른다.
// '관심에 담기'를 누르면 협찬 '관심' 카드가 된다(신청은 그 사이트에서 직접). 사진은 보안 설정상 불러오지 않는다.
interface Feed { items: FeedItem[]; fetched_at: number | null; stale: boolean; error?: string }
const kstDay = (n: number) => new Date(Date.now() + 9 * 3600000 + n * 86400000).toISOString().slice(0, 10);

export function CampaignFeed({ region, topic, savedUrls, onAdded, excludes }: { region: string; topic: string; savedUrls: string[]; onAdded: (c: unknown) => void; excludes?: Excludes }) {
  const [feed, setFeed] = useState<Feed | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  useEffect(() => { api<Feed>('/api/campaigns/feed').then(setFeed).catch(e => setError(e instanceof Error ? e.message : '새 공고를 불러오지 못했어요.')); }, []);

  async function add(it: FeedItem) {
    setBusy(it.id);
    try {
      const { campaign } = await api<{ campaign: unknown }>('/api/campaigns', { body: {
        brand: it.brand, title: it.title.slice(0, 100), provided: it.provided, status: 'interested', source_url: it.url,
        apply_by: it.days_left !== null ? kstDay(it.days_left) : null, memo: `${it.from ?? '디너의여왕'} 공고${it.region ? ` · ${it.region}` : ''}${it.tags.length ? ` · ${it.tags.join('·')}` : ''}`,
      } });
      onAdded(campaign);
    } catch (e) { setError(e instanceof Error ? e.message : '담지 못했어요.'); }
    finally { setBusy(null); }
  }

  if (error && !feed) return <p className="error small" role="alert" style={{ margin: 0 }}>{error}</p>;
  if (!feed) return <Skeleton rows={3} label="새 공고를 불러오는 중…" />;
  const matched = matchFeed(feed.items, region, topic);
  // 제외 품목(시안 3AB): 빼지 않고 흐리게 + 이유, 목록 맨 뒤로
  const why = (it: FeedItem) => excludes ? excludedBy(`${it.title} ${it.brand} ${it.provided} ${it.tags.join(' ')}`, excludes) : null;
  const ranked = (all ? feed.items : matched).map(it => ({ it, hit: why(it) }));
  const list = [...ranked.filter(x => !x.hit), ...ranked.filter(x => x.hit)].slice(0, 30);
  const hidden = ranked.filter(x => x.hit).length;
  const when = feed.fetched_at ? new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(feed.fetched_at) : '';
  return (
    <section className="feed" aria-labelledby="feed-title">
      <div className="row-between">
        <h3 id="feed-title" className="small" style={{ margin: 0 }}>새 공고 <span className="muted">디너의여왕·미블·스토리앤미디어·리뷰플레이스·알림 메일 · {all ? `전체 ${feed.items.length}개` : `내 조건 ${matched.length}개 / ${feed.items.length}개`}{when ? ` · ${when} 기준` : ''}{hidden ? ` · 제외 품목 ${hidden}개는 흐리게` : ''}</span></h3>
        {(region || topic) && <button type="button" className="btn ghost small" onClick={() => setAll(v => !v)}>{all ? '내 조건만' : '전체 보기'}</button>}
      </div>
      {feed.error && <p className="muted small" role="status" style={{ margin: 0 }}>{feed.error}</p>}
      {error && <p className="error small" role="alert" style={{ margin: 0 }}>{error}</p>}
      {list.length === 0
        ? <p className="muted small" style={{ margin: 0 }}>{feed.items.length ? '내 지역·분야에 맞는 공고가 지금은 없어요. 조건을 바꾸거나 전체 보기를 눌러 보세요.' : '불러온 공고가 없어요.'}</p>
        : (
          <ul className="feed-list">
            {list.map(({ it, hit }) => {
              const saved = !!it.url && savedUrls.includes(it.url);
              return (
                <li key={it.id} className={hit ? 'excluded' : undefined}>
                  <div className="feed-main">
                    <b>{it.brand}</b>
                    {hit && <span className="small excluded-why">{hit.label} 제외 품목이라 흐리게 · '{hit.word}'</span>}
                    <span className="muted small">{[it.from ?? '디너의여왕', it.region, ...it.tags].filter(Boolean).join(' · ')}</span>
                    {it.provided && <span className="small">{it.provided}</span>}
                  </div>
                  <div className="feed-meta small">
                    {it.days_left !== null && <span className={`dday${it.days_left <= 1 ? ' late' : ''}`}>{it.days_left === 0 ? '오늘 마감' : `D-${it.days_left}`}</span>}
                    {it.applied !== null && it.quota !== null && <span className="muted">신청 {it.applied}/{it.quota}</span>}
                  </div>
                  <div className="feed-act">
                    {/^https:\/\//.test(it.url) && <a className="btn small ghost" href={it.url} target="_blank" rel="noopener noreferrer">사이트에서 보기</a>}
                    {saved ? <span className="chip">담김</span> : <button type="button" className="btn small" onClick={() => { void add(it); }} disabled={busy !== null}>{busy === it.id ? '담는 중…' : '관심에 담기'}</button>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      <details className="feed-about">
        <summary className="small muted">공고는 어디서 가져오나요?</summary>
        <p className="muted small" style={{ margin: '4px 0 0' }}>디너의여왕·스토리앤미디어·미블·리뷰플레이스 공고를 6시간마다 읽고, 연결한 메일의 체험단 알림(레뷰·리뷰노트 등)에서도 뽑아요. 지역·분야를 정하면 아침 알림에도 떠요. 신청은 그 사이트에서 직접 해요.</p>
      </details>
    </section>
  );
}
