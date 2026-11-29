import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';

// 올린 곳마다 숫자 넣기(소유자 결정 2026-11-30: 글별 채널 성과판). 인스타·스레드·X는 앱이 숫자를 가져오지 않으니
// 그 앱의 인사이트에서 보고 사람이 적는다. '올렸어요'를 누른 곳만 칸이 생긴다. 블로그 숫자는 블로그 화면 기록을 쓴다.
export type Stat = { views: number | null; likes: number | null; comments: number | null; saves: number | null; stats_on: string | null };
const CH: Record<string, string> = { instagram: '인스타', threads: '스레드', x: 'X' };
const FIELDS: [keyof Omit<Stat, 'stats_on'>, string][] = [['views', '조회·도달'], ['likes', '좋아요'], ['comments', '댓글'], ['saves', '저장·공유']];

export function ChannelStats({ draftId, onMessage }: { draftId: string; onMessage: (m: { kind: 'info' | 'error'; text: string }) => void }) {
  const [stats, setStats] = useState<Record<string, Stat> | null>(null);
  const [form, setForm] = useState<Record<string, Record<string, string>>>({});
  const [busy, setBusy] = useState('');
  const load = (s: Record<string, Stat>) => {
    setStats(s);
    setForm(Object.fromEntries(Object.entries(s).map(([ch, v]) => [ch, Object.fromEntries(FIELDS.map(([k]) => [k, v[k] === null ? '' : String(v[k])]))])));
  };
  useEffect(() => {
    let alive = true;
    api<{ stats?: Record<string, Stat> }>(`/api/drafts/${draftId}/shares`).then(r => { if (alive) load(r.stats ?? {}); }).catch(() => { if (alive) setStats({}); });
    return () => { alive = false; };
  }, [draftId]);

  async function save(ch: string) {
    setBusy(ch);
    try {
      const r = await api<{ stats: Record<string, Stat> }>(`/api/drafts/${draftId}/shares`, { method: 'PATCH', body: { channel: ch, ...form[ch] } });
      load(r.stats);
      onMessage({ kind: 'info', text: `${CH[ch]} 숫자를 저장했어요. '내 글 → 채널 성과'에서 다른 글과 비교해 볼 수 있어요.` });
    } catch (e) { onMessage({ kind: 'error', text: e instanceof Error ? e.message : '저장하지 못했어요.' }); }
    finally { setBusy(''); }
  }

  const channels = Object.keys(stats ?? {}).filter(ch => ch in CH);
  if (!stats || !channels.length) return null;
  return (
    <div className="channel-stats" role="group" aria-label="올린 곳 숫자">
      <p className="small" style={{ margin: 0 }}><b>올린 곳 숫자</b> <span className="muted">그 앱의 인사이트에서 보고 적어요(앱이 가져오지 않아요)</span></p>
      {channels.map(ch => (
        <form key={ch} className="cs-row" onSubmit={e => { e.preventDefault(); void save(ch); }} aria-label={`${CH[ch]} 숫자`}>
          <b className="cs-ch">{CH[ch]}</b>
          {FIELDS.map(([k, label]) => (
            <label key={k} className="cs-field"><span className="small muted">{label}</span>
              <input className="input" inputMode="numeric" aria-label={`${CH[ch]} ${label}`} value={form[ch]?.[k] ?? ''} maxLength={13}
                onChange={e => setForm(f => ({ ...f, [ch]: { ...f[ch], [k]: e.target.value.replace(/[^\d,]/g, '') } }))} />
            </label>
          ))}
          <button type="submit" className="btn small" disabled={busy === ch}>{busy === ch ? '저장 중…' : '저장'}</button>
          {stats[ch].stats_on && <span className="small muted cs-on">{stats[ch].stats_on!.slice(5).replace('-', '/')} 기준</span>}
        </form>
      ))}
    </div>
  );
}

/** 글별 채널 성과(내 글 화면): 블로그 + 올린 곳 숫자를 글 한 줄로. 반응 = 좋아요+댓글+저장·공유 */
export interface PerfRow { draftId: string; title: string; blog: { views: number | null; likes: number | null; comments: number | null; url: string } | null; ch: Record<string, Stat>; views: number; reactions: number }
export function perfRows(
  drafts: { id: string; title: string }[],
  posts: { draft_id: string | null; url: string; views: number | null; likes: number | null; comments: number | null }[],
  shares: ({ draft_id: string; channel: string } & Partial<Stat>)[],
): PerfRow[] {
  const byDraft = new Map<string, PerfRow>();
  const row = (id: string) => {
    let r = byDraft.get(id);
    if (!r) { const d = drafts.find(x => x.id === id); if (!d) return null; r = { draftId: id, title: d.title.trim() || '제목 없는 원고', blog: null, ch: {}, views: 0, reactions: 0 }; byDraft.set(id, r); }
    return r;
  };
  const n = (v: number | null | undefined) => (typeof v === 'number' ? v : 0);
  for (const p of posts) { if (!p.draft_id) continue; const r = row(p.draft_id); if (!r) continue; r.blog = { views: p.views, likes: p.likes, comments: p.comments, url: p.url }; r.views += n(p.views); r.reactions += n(p.likes) + n(p.comments); }
  for (const s of shares) {
    const r = row(s.draft_id); if (!r) continue;
    r.ch[s.channel] = { views: s.views ?? null, likes: s.likes ?? null, comments: s.comments ?? null, saves: s.saves ?? null, stats_on: s.stats_on ?? null };
    r.views += n(s.views); r.reactions += n(s.likes) + n(s.comments) + n(s.saves);
  }
  return [...byDraft.values()].sort((a, b) => b.reactions - a.reactions || b.views - a.views);
}
