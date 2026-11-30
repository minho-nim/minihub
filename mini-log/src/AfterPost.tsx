import { useEffect, useState } from 'react';
import { closingLines, linkList, storyText } from './publishKit';

// 올린 뒤 챙기기(시안 ③A): 게시 뒤 첫 1시간에 할 일을 한 장에. 글자만 만들어 주고, 보내기·답글은 사람이 한다.
const ITEMS = [
  { key: 'reply', label: '첫 댓글에 답글 달기', hint: '처음 1시간에 달린 댓글부터' },
  { key: 'story', label: '스토리 문구 복사', hint: '인스타·스레드 스토리에 붙여 넣기' },
  { key: 'links', label: '링크 목록 복사', hint: '글에 나온 순서대로' },
  { key: 'closing', label: '마무리 문구 고르기', hint: '글 끝에 붙여 넣기' },
] as const;
type Key = typeof ITEMS[number]['key'];
const storeKey = (id: string) => `minilog.after.${id}`;
function readDone(id: string): Key[] {
  try { const v = JSON.parse(localStorage.getItem(storeKey(id)) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

export function AfterPost({ draftId, title, body, url, publishedAt, postType }: { draftId: string; title: string; body: string; url: string; publishedAt: number; postType: string }) {
  const [done, setDone] = useState<Key[]>(() => readDone(draftId));
  const [copied, setCopied] = useState('');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(t); }, []);
  useEffect(() => { try { localStorage.setItem(storeKey(draftId), JSON.stringify(done)); } catch { /* 이번 화면만 */ } }, [draftId, done]);

  const mark = (k: Key, on = true) => setDone(list => (on ? [...new Set([...list, k])] : list.filter(x => x !== k)));
  async function copy(k: Key, text: string, label: string) {
    try { await navigator.clipboard.writeText(text); setCopied(label); mark(k); } catch { setCopied('복사하지 못했어요. 글자를 길게 눌러 직접 복사해 주세요.'); }
  }
  const mins = Math.max(0, Math.floor((now - publishedAt) / 60000));
  const within = mins < 60;
  const links = linkList(body, url);
  const closings = closingLines(title, postType);

  return (
    <section className="card after-post" aria-labelledby="after-title">
      <div className="after-head">
        <h3 id="after-title" style={{ margin: 0 }}>올린 뒤 챙기기</h3>
        <span className={`tag${within ? ' on' : ''}`}>{within ? `올린 지 ${mins}분 · 첫 1시간` : `올린 지 ${mins < 1440 ? `${Math.floor(mins / 60)}시간` : '하루'} 지남`}</span>
        <span className="muted small after-count">{done.length}/{ITEMS.length}</span>
      </div>
      <p className="muted small" style={{ margin: 0 }}>첫 1시간의 답글·공유가 글을 더 멀리 보내요. 앱은 대신 보내지 않아요.</p>
      <ul className="after-list">
        {ITEMS.map(it => (
          <li key={it.key} className={done.includes(it.key) ? 'done' : ''}>
            <label className="after-check"><input type="checkbox" checked={done.includes(it.key)} onChange={e => mark(it.key, e.target.checked)} /> <span><b>{it.label}</b> <span className="muted small">{it.hint}</span></span></label>
            {it.key === 'reply' && url && <a className="btn small" href={url} target="_blank" rel="noopener noreferrer">글 열기</a>}
            {it.key === 'story' && <button type="button" className="btn small" onClick={() => void copy('story', storyText(title, url), '스토리 문구를 복사했어요.')}>복사</button>}
            {it.key === 'links' && <button type="button" className="btn small" disabled={!links.length} onClick={() => void copy('links', links.join('\n'), `링크 ${links.length}개를 복사했어요.`)}>복사 {links.length}개</button>}
          </li>
        ))}
      </ul>
      <details className="after-closing">
        <summary className="small">마무리 문구 후보 3개</summary>
        <ul className="after-closing-list">
          {closings.map((c, i) => (
            <li key={i}><span className="small">{c}</span><button type="button" className="btn small" aria-label={`마무리 문구 ${i + 1} 복사`} onClick={() => void copy('closing', c, '마무리 문구를 복사했어요. 블로그 글 끝에 붙여 넣어 주세요.')}>복사</button></li>
          ))}
        </ul>
      </details>
      {copied && <p role="status" className="muted small" style={{ margin: 0 }}>{copied}</p>}
    </section>
  );
}
