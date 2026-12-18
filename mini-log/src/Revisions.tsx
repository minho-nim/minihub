import { reveal } from './reveal';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../shared/client/api';

// F3(2026-12-06 소유자 "둘 다 있는 게 좋다"): 업체 수정 요청은 협찬 기록 한 곳에 저장하고 두 곳에서 본다.
// 원고 옆: 체크 목록(누르면 본문에서 그 부분을 찾아 골라 줌). 협찬 카드: 회차별 기록 + '고친 내용 복사'.
// 보내기는 하지 않는다(복사만, 사람이 직접 보냄).
export interface Revision { id: string; round: number; text: string; done: boolean; from: 'manual' | 'mail'; at: number }
export interface RevisionSet { campaign_id: string; brand: string; draft_id: string | null; revisions: Revision[] }

const path = (campaignId: string) => `/api/campaigns/${campaignId}/revisions`;

/** 요청 글에서 본문을 찾을 말: 따옴표 안 글 → 긴 낱말 순 */
export function findInBody(body: string, request: string): { start: number; end: number } | null {
  const quoted = [...request.matchAll(/['"‘’“”「」]([^'"‘’“”「」]{2,40})['"‘’“”「」]/g)].map(m => m[1].trim());
  const words = request.replace(/['"‘’“”「」]/g, ' ').split(/[\s,.·!?()]+/)
    .map(w => w.replace(/(을|를|이|가|은|는|에|에서|으로|로|도|만|의|과|와)$/, ''))
    .filter(w => w.length >= 2 && !/^(수정|부탁|요청|바꿔|바꿔주세요|넣어|넣어주세요|빼주세요|빼|주세요|해주세요|추가|삭제|문구|내용|부분|본문)/.test(w))
    .sort((a, b) => b.length - a.length);
  for (const q of [...quoted, ...words]) {
    const i = body.indexOf(q);
    if (i >= 0) return { start: i, end: i + q.length };
  }
  return null;
}

/** 원고 옆 체크 목록. 이 원고에 연결된 협찬의 수정 요청만 */
export function RevisionChecklist({ draftId, body }: { draftId: string; body: string }) {
  const [sets, setSets] = useState<RevisionSet[] | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    let alive = true;
    api<{ items: RevisionSet[] }>(`/api/campaigns/revisions?draft=${draftId}`).then(d => { if (alive) setSets(d.items); }).catch(() => { if (alive) setSets([]); });
    return () => { alive = false; };
  }, [draftId]);
  if (!sets?.length) return null;
  async function toggle(set: RevisionSet, r: Revision) {
    const d = await api<{ revisions: Revision[] }>(path(set.campaign_id), { method: 'PATCH', body: { id: r.id, done: !r.done } }).catch(() => null);
    if (d) setSets(list => list?.map(s => (s.campaign_id === set.campaign_id ? { ...s, revisions: d.revisions } : s)) ?? null);
  }
  function jump(r: Revision) {
    const ta = document.getElementById('body') as HTMLTextAreaElement | null;
    const at = ta ? findInBody(ta.value || body, r.text) : null;
    if (!ta || !at) { setNote(`본문에서 '${r.text.slice(0, 20)}'에 맞는 곳을 못 찾았어요. 직접 찾아 고쳐 주세요.`); return; }
    setNote('');
    reveal(ta, () => { ta.focus({ preventScroll: true }); ta.setSelectionRange(at.start, at.end); }); // 점검 단계에서 접힌 본문도 연다
    ta.focus();
    ta.setSelectionRange(at.start, at.end);
    // 고른 곳이 보이게: 앞 글자 줄 수로 대강 내린다
    const lines = ta.value.slice(0, at.start).split('\n').length;
    const lh = parseFloat(getComputedStyle(ta).lineHeight) || 24;
    ta.scrollTop = Math.max(0, (lines - 3) * lh);
    ta.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  return (
    <section className="card rev-check" aria-label="업체 수정 요청">
      {sets.map(set => {
        const last = Math.max(...set.revisions.map(r => r.round));
        const now = set.revisions.filter(r => r.round === last);
        const left = now.filter(r => !r.done).length;
        return (
          <div key={set.campaign_id} className="rev-set">
            <b className="small">{set.brand} 수정 요청 {last}차 · {left ? `${left}개 남음` : '다 고침'}</b>
            <ul className="rev-list">
              {now.map(r => (
                <li key={r.id} className={r.done ? 'done' : ''}>
                  <input type="checkbox" checked={r.done} onChange={() => { void toggle(set, r); }} aria-label={`'${r.text}' 고침`} />
                  <button type="button" className="rev-text" onClick={() => jump(r)} title="본문에서 찾기">{r.text}</button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <p className="muted small" style={{ margin: 0 }} role="status">{note || '요청을 누르면 본문에서 그 부분을 찾아 골라 줘요.'}</p>
    </section>
  );
}

/** 협찬 카드 안 회차별 기록(접기) + 담기 + 고친 내용 복사 */
export function RevisionHistory({ campaignId, brand, initial, onChange }: { campaignId: string; brand: string; initial: Revision[]; onChange: (list: Revision[]) => void }) {
  const [text, setText] = useState('');
  const [newRound, setNewRound] = useState(false);
  const [msg, setMsg] = useState('');
  const list = initial;
  const rounds = [...new Set(list.map(r => r.round))].sort((a, b) => a - b);
  const last = rounds.at(-1) ?? 0;
  async function add(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      const d = await api<{ revisions: Revision[] }>(path(campaignId), { body: { text, new_round: newRound } });
      onChange(d.revisions); setText(''); setNewRound(false); setMsg('');
    } catch (err) { setMsg(err instanceof Error ? err.message : '담지 못했어요.'); }
  }
  async function remove(r: Revision) {
    const d = await api<{ revisions: Revision[] }>(`${path(campaignId)}?item=${r.id}`, { method: 'DELETE' }).catch(() => null);
    if (d) onChange(d.revisions);
  }
  async function copy() {
    const done = list.filter(r => r.round === last && r.done);
    const lines = (done.length ? done : list.filter(r => r.round === last)).map(r => `- ${r.text}`);
    const out = `안녕하세요, ${brand} 담당자님. ${last}차 수정 요청 주신 부분 반영했어요.\n${lines.join('\n')}\n확인 부탁드려요.`;
    try { await navigator.clipboard.writeText(out); setMsg('고친 내용을 복사했어요. 메일이나 메시지에 붙여 넣어 직접 보내 주세요.'); }
    catch { setMsg('복사하지 못했어요. 다시 눌러 주세요.'); }
  }
  return (
    <details className="rev-history">
      <summary className="small">수정 요청{list.length ? ` ${last}차 · ${list.filter(r => r.round === last && !r.done).length ? `${list.filter(r => r.round === last && !r.done).length}개 남음` : '다 고침'}` : ' 담기'}</summary>
      {rounds.map(n => (
        <div key={n} className="rev-round">
          <span className="small muted">{n}차</span>
          <ul className="rev-list">
            {list.filter(r => r.round === n).map(r => (
              <li key={r.id} className={r.done ? 'done' : ''}>
                <span className="small">{r.done ? '✓ ' : ''}{r.text}{r.from === 'mail' ? <span className="muted"> · 메일</span> : null}</span>
                <button type="button" className="btn ghost small" aria-label={`'${r.text}' 지우기`} onClick={() => { void remove(r); }}>지우기</button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <form className="rev-add" onSubmit={e => { void add(e); }}>
        <label className="sr-only" htmlFor={`rev-${campaignId}`}>수정 요청 적기</label>
        <textarea id={`rev-${campaignId}`} className="textarea" rows={2} maxLength={3000} value={text} onChange={e => setText(e.target.value)} placeholder="업체가 고쳐 달라고 한 것(한 줄에 하나)" />
        <div className="rev-actions">
          {last > 0 && <label className="small"><input type="checkbox" checked={newRound} onChange={e => setNewRound(e.target.checked)} /> {last + 1}차로</label>}
          <button className="btn small" type="submit" disabled={!text.trim()}>담기</button>
          {last > 0 && <button className="btn ghost small" type="button" onClick={() => { void copy(); }}>고친 내용 복사</button>}
        </div>
      </form>
      {msg && <p className="muted small" role="status" style={{ margin: 0 }}>{msg}</p>}
    </details>
  );
}
