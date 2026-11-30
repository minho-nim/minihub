import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';

// 시안 ⑤A: 편집기 1·2단계에 접힌 칸 두 개. 처음에는 접혀 있어 화면이 복잡해지지 않게 한다.
// 촬영 체크리스트(기기에만 저장) · 상위 글 참고(계정의 네이버 키로 블로그 검색 API만, 긁지 않음).
export const SHOTS = [
  { key: 'whole', label: '전체 모습', hint: '처음 받았을 때·가게 밖 한 장' },
  { key: 'hand', label: '꺼내는 손', hint: '손이 나오면 크기가 보여요' },
  { key: 'use', label: '쓰는 모습', hint: '먹는·바르는·입는 순간' },
  { key: 'close', label: '가까운 모습', hint: '질감·글씨·성분표' },
] as const;
type Shot = typeof SHOTS[number]['key'];
const shotKey = (id: string) => `minilog.shots.${id}`;

export function ShootChecklist({ draftId }: { draftId: string }) {
  const [done, setDone] = useState<Shot[]>(() => { try { const v = JSON.parse(localStorage.getItem(shotKey(draftId)) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } });
  useEffect(() => { try { localStorage.setItem(shotKey(draftId), JSON.stringify(done)); } catch { /* 이번 화면만 */ } }, [draftId, done]);
  return (
    <details className="prep-box shoot-check">
      <summary className="small">촬영 체크리스트 <span className="muted">{done.length}/{SHOTS.length}</span></summary>
      <ul className="prep-list">
        {SHOTS.map(s => (
          <li key={s.key}><label><input type="checkbox" checked={done.includes(s.key)} onChange={e => setDone(l => (e.target.checked ? [...new Set([...l, s.key])] : l.filter(x => x !== s.key)))} /> <b>{s.label}</b> <span className="muted small">{s.hint}</span></label></li>
        ))}
      </ul>
    </details>
  );
}

interface Stats { count: number; avgTitle: number; words: { word: string; n: number }[]; posts: { title: string; link: string; blogger: string; date: string }[] }

export function TopPosts({ topic, titleLen }: { topic: string; titleLen: number }) {
  // 직접 고치기 전에는 지금 제목에서 뽑은 말을 따라간다(편집기를 연 뒤 제목을 써도 비지 않게)
  const [typed, setQ] = useState<string | null>(null);
  const q = typed ?? topic;
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ connected: boolean; stats: Stats | null } | null>(null);
  const [err, setErr] = useState('');
  async function find() {
    const word = q.trim();
    if (!word) { setErr('찾을 말을 적어 주세요.'); return; }
    setBusy(true); setErr('');
    try { setRes(await api<{ connected: boolean; stats: Stats | null }>(`/api/top-posts?q=${encodeURIComponent(word)}`)); }
    catch (e) { setErr(e instanceof Error ? e.message : '불러오지 못했어요.'); }
    finally { setBusy(false); }
  }
  const s = res?.stats;
  return (
    <details className="prep-box top-posts">
      <summary className="small">상위 글 참고(네이버 블로그 검색)</summary>
      <div className="prep-row">
        <input className="input" value={q} maxLength={40} aria-label="상위 글 찾을 말" placeholder="예: 성수 카페" onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void find(); } }} />
        <button type="button" className="btn small" disabled={busy} onClick={() => void find()}>{busy ? '찾는 중…' : '보기'}</button>
      </div>
      {err && <p role="alert" className="error small" style={{ margin: 0 }}>{err}</p>}
      {res && !res.connected && <p className="muted small" style={{ margin: 0 }}>네이버 API 키를 설정에 넣으면 볼 수 있어요(검색량 그래프와 같은 키).</p>}
      {s && (s.count === 0 ? <p className="muted small" style={{ margin: 0 }}>찾은 글이 없어요.</p> : (
        <div className="top-sum">
          <p className="small" style={{ margin: 0 }}>상위 {s.count}개 제목 평균 <b>{s.avgTitle}자</b>{titleLen > 0 && <span className="muted"> · 내 제목 {titleLen}자</span>}</p>
          {s.words.length > 0 && <p className="small" style={{ margin: 0 }}>자주 나온 말: {s.words.map(w => <span key={w.word} className="tag">{w.word} {w.n}</span>)}</p>}
          <ol className="top-list small">{s.posts.slice(0, 5).map((p, i) => <li key={i}>{p.link ? <a href={p.link} target="_blank" rel="noopener noreferrer">{p.title}</a> : p.title}{p.date && <span className="muted"> · {p.date.slice(5)}</span>}</li>)}</ol>
          <p className="muted small" style={{ margin: 0 }}>참고만 해요. 제목·문장을 그대로 따라 쓰지 마세요.</p>
        </div>
      ))}
    </details>
  );
}
