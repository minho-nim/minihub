import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';
import { useNameOf } from './names';

// 글씨체(소유자 결정 2026-11-30): 미니로그에서 올린 글씨체가 여기 등록되고, '같이 쓰기'면 다른 계정도 미니로그에서 고른다.
interface Font { id: string; name: string; size: number; created_at: number; owner: string; mine: boolean; shared: boolean }
export function FontsPanel() {
  const nameOf = useNameOf();
  const [fonts, setFonts] = useState<Font[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { api<{ fonts: Font[] }>('/api/fonts').then(d => setFonts(d.fonts)).catch(e => setError(e instanceof Error ? e.message : '불러오지 못했어요.')); }, []);
  async function toggle(f: Font) {
    setFonts(l => (l ?? []).map(x => x.id === f.id ? { ...x, shared: !f.shared } : x));
    try { setFonts((await api<{ fonts: Font[] }>('/api/fonts', { method: 'PUT', body: { id: f.id, shared: !f.shared } })).fonts); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : '바꾸지 못했어요.'); api<{ fonts: Font[] }>('/api/fonts').then(d => setFonts(d.fonts)).catch(() => {}); }
  }
  return (
    <section id="fonts" className="card" aria-labelledby="fonts-title">
      <h2 id="fonts-title" className="section-title">글씨체</h2>
      <p className="muted small" style={{ margin: 0 }}>미니로그 설정 &gt; 내 글씨체에서 올린 파일이에요. '같이 쓰기'면 다른 계정도 썸네일·카드뉴스·사진 글자에서 골라 써요.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {fonts && fonts.length === 0 && <p className="muted small" style={{ margin: 0 }}>아직 올린 글씨체가 없어요.</p>}
      {fonts && fonts.length > 0 && (
        <ul className="font-list">
          {fonts.map(f => (
            <li key={f.id}>
              <span><b>{f.name}</b> <span className="muted small">{nameOf(f.owner)} · {Math.round(f.size / 1024).toLocaleString('ko-KR')}KB</span></span>
              {f.mine
                ? <label className="switch-row small"><input type="checkbox" checked={f.shared} onChange={() => { void toggle(f); }} /> 같이 쓰기</label>
                : <span className="muted small">같이 쓰는 중</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
