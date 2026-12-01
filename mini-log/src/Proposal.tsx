import { PdfFontPick } from './PdfFontPick';
import { useEffect, useMemo, useState } from 'react';
import { Skeleton } from './Skeleton';
import { api, formatNumber } from '../../shared/client/api';
import { firstTimeHelp } from './StuckHelp';
import { Tomong } from './Tomong';
import { blogInfo } from './Blog';
import { statsAge, bullets, defaultDm, defaultMail, EMPTY_PITCH, instagramDmHref, mailtoHref, priceLine, matchPosts, pickAngle, anglesFor, openingOf, ANGLES, type Angle, type PortfolioPost, type PortfolioCase, type Pitch, type ProposalForm, type ProposalStats } from './proposalKit';

// 협찬 제안(먼저 연락하기): ① 어디에 제안할지 ② 메시지(기본 글 → 고치기 → AI 다듬기 → 메일 앱·인스타) ③ 제안서 PDF.
// 내 소개(제안서 내용)는 한 번 써 두면 되니 접어 두고, 업체마다 바뀌는 것만 앞에 둔다.
type Field = { key: keyof ProposalForm; label: string; rows?: number; placeholder: string };
const FIELDS: Field[] = [
  { key: 'blog_name', label: '블로그 이름', placeholder: '예: 토몽이의 동네 기록' },
  { key: 'topic', label: '주제', placeholder: '예: 서울 카페·디저트, 주말 나들이' },
  { key: 'intro', label: '한 줄 소개', placeholder: '예: 직접 가 보고 솔직하게 쓰는 동네 카페 기록' },
  { key: 'about', label: '블로그 소개', rows: 3, placeholder: '어떤 글을 어떻게 쓰는지 2~3문장' },
  { key: 'audience', label: '주요 독자층', rows: 2, placeholder: '예: 서울에 사는 20~30대, 주말 데이트 장소를 찾는 분' },
  { key: 'strengths', label: '협찬하면 좋은 점', rows: 3, placeholder: '한 줄에 하나씩' },
  { key: 'offers', label: '가능한 협찬 방식', rows: 3, placeholder: '한 줄에 하나씩(예: 체험단 방문 후기, 제품 리뷰, 원고 의뢰)' },
  { key: 'cases', label: '진행 사례', rows: 2, placeholder: '한 줄에 하나씩(예: ○○카페 신메뉴 체험)' },
];
const TIPS = [
  '업체가 얻는 것(독자·숫자·대표 글)을 내 소개보다 먼저',
  "'협업 요청드립니다' 대신 왜 이 업체인지 한 줄",
  '방식·일정·비용을 빠짐없이(묻고 답하다 늦어지지 않게)',
  '답장하는 방법을 분명히, 같은 글을 여러 곳에 복사해 보내지 않기',
];

export function ProposalView({ name, onBack }: { name: string; onBack: () => void }) {
  useEffect(() => { firstTimeHelp('proposal'); }, []);
  const [base, setBase] = useState<ProposalForm | null>(null);
  // 이번 제안용(업체 맞춤): 기본 양식을 복사해 고치고, 저장하지 않는다
  const [custom, setCustom] = useState<ProposalForm | null>(null);
  const form = custom ?? base;
  const setForm = (next: ProposalForm | ((f: ProposalForm | null) => ProposalForm | null)) => (custom ? setCustom : setBase)(next as never);
  const [stats, setStats] = useState<ProposalStats | null>(null);
  // 업체마다 다르게: 보여 줄 내 글(업체와 비슷한 글 먼저), 메일 시작 방식(최근 제안에 쓴 방식은 피함)
  const [posts, setPosts] = useState<PortfolioPost[]>([]);
  const [cases, setCases] = useState<PortfolioCase[]>([]);
  const [recent, setRecent] = useState<{ brand: string; angle: string; opening: string }[]>([]);
  const [picks, setPicks] = useState<string[]>([]);
  const [picksTouched, setPicksTouched] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [angleSel, setAngleSel] = useState<'auto' | Angle>('auto');
  const [dirty, setDirty] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [busy, setBusy] = useState<'save' | 'draft' | 'mail' | null>(null);
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [pitch, setPitch] = useState<Pitch>(EMPTY_PITCH);
  const [mail, setMail] = useState({ to: '', ig: '', subject: '', body: '' });
  const [channel, setChannel] = useState<'mail' | 'dm'>('mail');
  const [mailTouched, setMailTouched] = useState(false);
  const [preview, setPreview] = useState<'message' | 'doc'>('message');
  const fail = (e: unknown, text: string) => setMessage({ kind: 'error', text: e instanceof Error ? e.message : text });

  useEffect(() => {
    api<{ form: ProposalForm; stats: ProposalStats; posts?: PortfolioPost[]; cases?: PortfolioCase[]; recent?: { brand: string; angle: string; opening: string }[] }>('/api/proposal').then(d => {
      setBase(d.form); setStats(d.stats); setPosts(d.posts ?? []); setCases(d.cases ?? []); setRecent(d.recent ?? []);
      if (!d.form.blog_name.trim()) setProfileOpen(true); // 처음이면 내 소개부터 펼쳐 둔다
    }).catch(e => fail(e, '불러오지 못했어요.'));
  }, []);

  const set = (patch: Partial<ProposalForm>) => { setForm(f => f && { ...f, ...patch }); if (!custom) setDirty(true); };
  const setP = (patch: Partial<Pitch>) => setPitch(p => ({ ...p, ...patch }));

  async function save() {
    if (!base) return;
    setBusy('save'); setMessage(null);
    try { const r = await api<{ form: ProposalForm }>('/api/proposal', { method: 'PUT', body: base }); setBase(r.form); setDirty(false); setMessage({ kind: 'info', text: '내 소개를 저장했어요.' }); }
    catch (e) { fail(e, '저장하지 못했어요.'); }
    finally { setBusy(null); }
  }

  async function aiDraft() {
    if (!form) return;
    if (dirty && !custom) await save();
    setBusy('draft'); setMessage(null);
    try {
      const { draft } = await api<{ draft: Partial<ProposalForm> }>('/api/proposal/draft', { body: {} });
      setForm(f => f && { ...f, ...draft }); setDirty(true);
      setMessage({ kind: 'info', text: 'AI 초안을 넣었어요. 사실과 다른 곳은 고친 뒤 "저장"을 눌러 주세요.' });
    } catch (e) { fail(e, 'AI 초안을 만들지 못했어요.'); }
    finally { setBusy(null); }
  }

  // 업체와 비슷한 내 글: 업체·제품·이유·주제 낱말이 겹치는 글 먼저. 직접 고르기 전에는 위 3편을 자동으로
  const ranked = useMemo(() => matchPosts(posts, `${pitch.brand} ${pitch.product} ${pitch.reason} ${form?.topic ?? ''}`), [posts, pitch.brand, pitch.product, pitch.reason, form?.topic]);
  // 자동 고르기: 업체와 겹치는 글만(최대 3편). 겹치는 글이 없으면 조회수 높은 2편(관계없는 글을 억지로 넣지 않게)
  useEffect(() => {
    if (picksTouched) return;
    const hit = ranked.filter(r => r.score > 0).slice(0, 3);
    setPicks((hit.length ? hit : ranked.slice(0, 2)).map(r => r.post.key));
  }, [ranked, picksTouched]);
  const pickedPosts = picks.map(k => posts.find(p => p.key === k)).filter((p): p is PortfolioPost => !!p);
  const togglePick = (key: string) => { setPicksTouched(true); setPicks(cur => (cur.includes(key) ? cur.filter(k => k !== key) : cur.length >= 6 ? cur : [...cur, key])); };
  const angles = form && stats ? anglesFor(form, stats, pickedPosts) : ['reason' as Angle];
  const angle: Angle = angleSel !== 'auto' && angles.includes(angleSel) ? angleSel : pickAngle(angles, recent.filter(r => r.brand.trim() !== pitch.brand.trim()).map(r => r.angle));

  // 업체 정보를 바꾸면, 아직 손대지 않은 메시지는 기본 글을 다시 채운다
  const draftText = useMemo(() => {
    if (!form || !stats) return null;
    const p = { brand: pitch.brand.trim(), product: pitch.product.trim(), reason: pitch.reason.trim(), schedule: pitch.schedule.trim() };
    return channel === 'dm' ? { subject: '', body: defaultDm(form, stats, name, p) } : defaultMail(form, stats, name, p, { angle, posts: pickedPosts });
  }, [form, stats, name, pitch, channel, angle, picks]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (draftText && !mailTouched) setMail(m => ({ ...m, subject: draftText.subject, body: draftText.body })); }, [draftText, mailTouched]);
  function switchChannel(next: 'mail' | 'dm') { if (next === channel) return; setChannel(next); setMailTouched(false); }

  async function polish() {
    setBusy('mail'); setMessage(null);
    try {
      const r = await api<{ subject: string; body: string }>('/api/proposal/mail', { body: { brand: pitch.brand, product: pitch.product, subject: mail.subject, body: mail.body, kind: channel } });
      setMail(m => ({ ...m, ...r })); setMailTouched(true);
      setMessage({ kind: 'info', text: `AI가 ${channel === 'dm' ? 'DM' : '메일'}을 다듬었어요. 확인하고 고친 뒤 보내세요.` });
    } catch (e) { fail(e, '메일을 다듬지 못했어요.'); }
    finally { setBusy(null); }
  }

  // 보낸 뒤 협찬 기록에 '제안함(답장 기다림)'으로 남긴다. 같은 업체의 제안 중 기록이 있으면 그걸 고친다.
  const [logged, setLogged] = useState(false);
  async function logPitch() {
    const brand = pitch.brand.trim();
    if (!brand) return;
    setBusy('save'); setMessage(null);
    try {
      const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
      const log = { on: today, via: channel, reply: 'waiting' as const, angle: channel === 'mail' ? angle : 'dm', opening: openingOf(mail.body) };
      const { campaigns } = await api<{ campaigns: { id: string; kind: string; brand: string; status: string }[] }>('/api/campaigns');
      const same = campaigns.find(c => c.kind === 'sponsor' && c.brand.trim() === brand && c.status === 'proposed');
      if (same) await api(`/api/campaigns/${same.id}`, { method: 'PUT', body: { pitch: log } });
      else await api('/api/campaigns', { body: { kind: 'sponsor', brand, title: pitch.product.trim(), status: 'proposed', memo: pitch.reason.trim(), pitch: log } });
      setLogged(true);
      setMessage({ kind: 'info', text: `협찬 기록에 '${brand} 제안함(답장 기다림)'으로 남겼어요. 답장이 오면 협찬 화면에서 바꿔 주세요.` });
    } catch (e) { fail(e, '기록하지 못했어요.'); }
    finally { setBusy(null); }
  }
  useEffect(() => { setLogged(false); }, [pitch.brand, channel]);

  async function copyMail() {
    try { await navigator.clipboard.writeText(channel === 'dm' ? mail.body : `${mail.subject}\n\n${mail.body}`); setMessage({ kind: 'info', text: channel === 'dm' ? 'DM을 복사했어요. 인스타 대화창에 붙여 넣으세요.' : '제목과 본문을 복사했어요.' }); }
    catch { setMessage({ kind: 'error', text: '복사하지 못했어요. 본문을 직접 선택해 복사해 주세요.' }); }
  }

  const validTo = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(mail.to.trim());
  const igHref = instagramDmHref(mail.ig);
  const price = form ? priceLine(form) : '';
  // 보내기 전 확인: 답이 잘 오는 글의 조건
  const checks = form ? [
    { ok: !!pitch.brand.trim(), label: '업체 이름' },
    { ok: !!pitch.reason.trim(), label: '왜 이 업체인지' },
    { ok: !!(stats?.avg_views || stats?.posts_per_month), label: '숫자(조회수·글 수)' },
    { ok: bullets(form.offers).length > 0 || !!pitch.schedule.trim(), label: '방식·일정' },
    { ok: !!form.contact_email.trim(), label: '답장 받을 곳' },
  ] : [];
  const done = checks.filter(c => c.ok).length;

  return (
    <article className="stack proposal" aria-labelledby="prop-title">
      <div className="editor-head no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="btn ghost back" style={{ display: 'inline-flex' }} onClick={onBack}>← 협찬</button>
          <h1 id="prop-title" style={{ margin: 0, fontSize: '1.375rem', letterSpacing: '-0.02em' }}>협찬 제안하기</h1>
        </div>
      </div>
      {message && <p className={`no-print ${message.kind === 'error' ? 'error' : 'muted small'}`} role={message.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{message.text}</p>}
      {!form && !message && <Skeleton rows={3} />}

      {form && stats && (
        <div className="pitch-layout">
          <div className="stack no-print" style={{ minWidth: 0 }}>
            <section className="card step" aria-labelledby="p-who">
              <h2 id="p-who" className="step-title"><span className="n">1</span>어디에 제안할까요?</h2>
              <div className="form-grid">
                <PitchTargets onPick={t => setP({ brand: t.name, ...(pitch.reason.trim() ? {} : { reason: t.reason }) })} />
                <div className="field"><label htmlFor="m-brand">업체 이름</label><input id="m-brand" className="input" value={pitch.brand} maxLength={60} placeholder="예: ○○카페" onChange={e => setP({ brand: e.target.value })} /></div>
                <div className="field"><label htmlFor="m-product">제안할 제품·서비스(선택)</label><input id="m-product" className="input" value={pitch.product} maxLength={100} placeholder="예: 겨울 신메뉴" onChange={e => setP({ product: e.target.value })} /></div>
              </div>
              <div className="field">
                <label htmlFor="m-reason">왜 이 업체인가요? <span className="muted small">답장을 가르는 한 줄</span></label>
                <input id="m-reason" className="input" value={pitch.reason} maxLength={150} placeholder="예: 3년째 다니는 단골이라 메뉴와 분위기를 잘 알아요" onChange={e => setP({ reason: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="m-schedule">가능한 일정(선택)</label>
                <input id="m-schedule" className="input" value={pitch.schedule} maxLength={80} placeholder="예: 12월 둘째 주 방문, 2주 안에 게시" onChange={e => setP({ schedule: e.target.value })} />
              </div>
              {posts.length > 0 && (
                <div className="field pick-posts">
                  <p className="pick-head"><b className="small">보여 줄 내 글 {picks.length}/6</b> <span className="muted small">업체와 비슷한 글 먼저 · 메일과 제안서에 들어가요</span></p>
                  <ul aria-label="보여 줄 내 글">
                    {(showAll ? ranked : ranked.slice(0, 6)).map(({ post, score }) => (
                      <li key={post.key}>
                        <label className={picks.includes(post.key) ? 'on' : ''}>
                          <input type="checkbox" checked={picks.includes(post.key)} onChange={() => togglePick(post.key)} disabled={!picks.includes(post.key) && picks.length >= 6} />
                          {post.cover ? <img src={`/api/photos/${post.cover}`} alt="" loading="lazy" /> : <span className="pp-blank" aria-hidden="true" />}
                          <span className="pp-text"><b>{post.title}</b><span className="muted small">{[post.published_on?.slice(0, 10), post.views !== null ? `조회 ${formatNumber(post.views)}` : '', score > 0 ? '비슷해요' : ''].filter(Boolean).join(' · ')}</span></span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  {ranked.length > 6 && <button type="button" className="btn ghost small" onClick={() => setShowAll(v => !v)}>{showAll ? '접기' : `글 ${ranked.length}개 모두 보기`}</button>}
                </div>
              )}
            </section>

            <section className="card step" aria-labelledby="p-mail">
              <div className="row-between">
                <h2 id="p-mail" className="step-title"><span className="n">2</span>메시지</h2>
                <div className="style-tabs" role="tablist" aria-label="보낼 곳">
                  <button role="tab" aria-selected={channel === 'mail'} onClick={() => switchChannel('mail')}>메일</button>
                  <button role="tab" aria-selected={channel === 'dm'} onClick={() => switchChannel('dm')}>인스타 DM</button>
                </div>
              </div>
              <div className="pitch-meter" role="group" aria-label={`보내기 전 확인 ${done}/${checks.length}`}>
                <div className="pitch-meter-bar" aria-hidden="true"><span style={{ width: `${(done / Math.max(1, checks.length)) * 100}%` }} /></div>
                <ul className="chips">{checks.map(c => <li key={c.label} className={`chip${c.ok ? ' ok' : ' warn'}`}>{c.ok ? '✓' : '·'} {c.label}</li>)}</ul>
              </div>
              {channel === 'mail' && (
                <div className="field angle-pick">
                  <label htmlFor="m-angle">메일 시작 방식</label>
                  <select id="m-angle" className="input" value={angleSel} onChange={e => { setAngleSel(e.target.value as 'auto' | Angle); setMailTouched(false); }}>
                    <option value="auto">자동: {ANGLES[angle]}(최근 제안과 다르게)</option>
                    {angles.map(a => <option key={a} value={a}>{ANGLES[a]}</option>)}
                  </select>
                </div>
              )}
              {channel === 'mail'
                ? <div className="field"><label htmlFor="m-to">업체 이메일</label><input id="m-to" className="input" type="email" value={mail.to} placeholder="partner@example.com" onChange={e => setMail(m => ({ ...m, to: e.target.value }))} /></div>
                : <div className="field"><label htmlFor="m-ig">업체 인스타 아이디</label><input id="m-ig" className="input" value={mail.ig} placeholder="@cafe_example 또는 인스타 주소" autoCapitalize="none" spellCheck={false} onChange={e => setMail(m => ({ ...m, ig: e.target.value }))} /></div>}
              {channel === 'mail' && <div className="field"><label htmlFor="m-subject">제목</label><input id="m-subject" className="input" value={mail.subject} onChange={e => { setMail(m => ({ ...m, subject: e.target.value })); setMailTouched(true); }} /></div>}
              <div className="field"><label htmlFor="m-body">{channel === 'dm' ? 'DM 내용' : '본문'}<span className="muted small"> · {mail.body.length}자</span></label><textarea id="m-body" className="textarea" rows={channel === 'dm' ? 8 : 14} value={mail.body} onChange={e => { setMail(m => ({ ...m, body: e.target.value })); setMailTouched(true); }} /></div>
              <div className="ai-row">
                <button className="btn" onClick={() => { void polish(); }} disabled={busy !== null || !pitch.brand.trim() || !mail.body.trim()}>{busy === 'mail' ? '다듬는 중…' : 'AI로 다듬기'}</button>
                {mailTouched && <button className="btn ghost small" onClick={() => setMailTouched(false)}>기본 글로 되돌리기</button>}
                <button className={channel === 'dm' ? 'btn primary' : 'btn'} onClick={() => { void copyMail(); }} disabled={!mail.body.trim()}>{channel === 'dm' ? 'DM 복사' : '복사'}</button>
                {channel === 'mail' && (validTo
                  ? <a className="btn primary" href={mailtoHref(mail.to, mail.subject, mail.body)}>메일 앱 열기</a>
                  : <button className="btn primary" disabled>메일 앱 열기</button>)}
                {channel === 'dm' && (igHref
                  ? <a className="btn" href={igHref} target="_blank" rel="noopener noreferrer">인스타 DM 열기 ↗</a>
                  : <button className="btn" disabled>인스타 DM 열기 ↗</button>)}
              </div>
              <div className="ai-row">
                <button className="btn ghost small" onClick={() => { void logPitch(); }} disabled={busy !== null || !pitch.brand.trim() || logged}>{logged ? '기록함 ✓' : '보낸 걸로 기록'}</button>
                <span className="muted small">보낸 날·답장 여부를 협찬 기록에 남겨요</span>
              </div>
              <details className="pitch-tips">
                <summary className="muted small">ⓘ 답장이 잘 오는 제안 글</summary>
                <ul className="small">{TIPS.map(t => <li key={t}>{t}</li>)}</ul>
                <p className="muted small" style={{ margin: 0 }}>{channel === 'mail' ? '메일 앱에서 제안서 PDF를 직접 첨부해 주세요(브라우저는 파일을 자동으로 붙일 수 없어요).' : '인스타는 앱이 대신 보낼 수 없어요. 복사 → DM 열기 → 붙여 넣기. 제안서는 답장이 오면 메일로 보내세요.'}</p>
              </details>
            </section>

            <section className="card step" aria-labelledby="p-form">
              <button type="button" className="profile-toggle" aria-expanded={profileOpen} aria-controls="p-form-body" onClick={() => setProfileOpen(v => !v)}>
                <h2 id="p-form" className="step-title" style={{ margin: 0 }}><span className="n">3</span>{custom ? '이번 제안용 소개' : '내 소개(제안서에 들어가요)'}{dirty && !custom && <span className="step-sub">저장 안 됨</span>}</h2>
                <span className="muted small">{profileOpen ? '접기 ▲' : form.blog_name ? `${form.blog_name} · 고치기 ▼` : '처음 한 번만 ▼'}</span>
              </button>
              {profileOpen && (
                <div id="p-form-body" className="stack" style={{ gap: 10 }}>
                  {custom ? (
                    <div className="custom-banner" role="status">
                      <span>이 업체에 맞춰 고치는 중이에요. <b>기본 소개는 그대로</b> 남아요.</span>
                      <button className="btn small" onClick={() => setCustom(null)}>기본 양식으로 돌아가기</button>
                    </div>
                  ) : null}
                  <div className="ai-row">
                    <button className="btn primary small" onClick={() => { void aiDraft(); }} disabled={busy !== null}>{busy === 'draft' ? '쓰는 중…' : 'AI로 초안 쓰기'}</button>
                    {!custom && <button className="btn small" onClick={() => { void save(); }} disabled={busy !== null || !dirty}>{busy === 'save' ? '저장 중…' : '저장'}</button>}
                    {!custom && <button className="btn ghost small" onClick={() => base && setCustom({ ...base })} disabled={busy !== null}>이번 제안용으로 고치기</button>}
                    {busy === 'draft' && <span className="ai-busy" role="status"><Tomong kind="minilog" size={28} bounce /><span className="hand">토몽이가 쓰고 있어요</span></span>}
                  </div>
                  <div className="prop-fields">
                    {FIELDS.map(f => (
                      <div className="field" key={f.key}>
                        <label htmlFor={`p-${f.key}`}>{f.label}</label>
                        {f.rows
                          ? <textarea id={`p-${f.key}`} className="textarea" rows={f.rows} value={form[f.key] as string} placeholder={f.placeholder} onChange={e => set({ [f.key]: e.target.value })} />
                          : <input id={`p-${f.key}`} className="input" value={form[f.key] as string} placeholder={f.placeholder} onChange={e => set({ [f.key]: e.target.value })} />}
                      </div>
                    ))}
                    <div className="field">
                      <label className="check"><input type="checkbox" checked={form.show_price} onChange={e => set({ show_price: e.target.checked })} /> 단가 넣기(제안서·메일)</label>
                      <input id="p-price" aria-label="단가" className="input" value={form.price} disabled={!form.show_price} placeholder="예: 원고료 10만 원부터, 체험단은 제품 제공만" onChange={e => set({ price: e.target.value })} />
                    </div>
                    <div className="field">
                      <label htmlFor="p-contact_email">연락받을 이메일</label>
                      <input id="p-contact_email" className="input" type="email" autoComplete="email" value={form.contact_email} placeholder="name@example.com" onChange={e => set({ contact_email: e.target.value })} />
                    </div>
                    <div className="field">
                      <label htmlFor="p-contact_extra">다른 연락처(선택)</label>
                      <input id="p-contact_extra" className="input" value={form.contact_extra} placeholder="예: 인스타그램 @tomong" onChange={e => set({ contact_extra: e.target.value })} />
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>

          <section className="pitch-preview stack" aria-labelledby="p-preview">
            <div className="row-between no-print">
              <h2 id="p-preview" className="step-title" style={{ margin: 0 }}>미리보기</h2>
              <div className="style-tabs" role="tablist" aria-label="미리보기">
                <button role="tab" aria-selected={preview === 'message'} onClick={() => setPreview('message')}>{channel === 'dm' ? 'DM' : '메일'}</button>
                <button role="tab" aria-selected={preview === 'doc'} onClick={() => setPreview('doc')}>제안서 PDF</button>
              </div>
            </div>
            {preview === 'message' && (
              <div className={`card mail-preview no-print${channel === 'dm' ? ' dm' : ''}`} aria-label="받는 사람이 보는 모습">
                {channel === 'mail' && <p className="mp-meta"><b>받는 사람</b> {mail.to || '업체 이메일'}<br /><b>제목</b> {mail.subject}</p>}
                <p className="mp-body">{mail.body}</p>
              </div>
            )}
            <div className={preview === 'doc' ? 'stack' : 'print-only'} style={{ gap: 8 }}>
              {(() => {
                // 숫자는 열 때마다 최근 기록으로 다시 계산한다. 조회수 기록이 30일 넘게 묵었으면 새로 올리라고 알린다
                const age = statsAge(stats.stats_on);
                return age !== null && age > 30
                  ? <p className="error small no-print" role="status" style={{ margin: 0 }}>조회수 기록이 {age}일 전 것이에요. 블로그 화면에서 통계 캡처를 새로 올리면 제안서 숫자도 바로 바뀌어요.</p>
                  : null;
              })()}
              <div className="row-between no-print">
                <p className="muted small" style={{ margin: 0 }}>인쇄 창에서 <b>"PDF로 저장"</b>을 고르세요(A4, 글 카드가 많으면 두 장).</p>
                <button className="btn primary small" onClick={() => window.print()}>PDF 만들기</button>
              </div>
              <PdfFontPick />
              <div className="card proposal-doc">
                <header className="pd-head">
                  <p className="pd-kicker">{pitch.brand.trim() ? `${pitch.brand.trim()} 협찬 제안서` : '협찬 제안서'}{form.topic ? ` · ${form.topic}` : ''}</p>
                  <h3 className="pd-name">{form.blog_name || '블로그 이름'}</h3>
                  {form.intro && <p className="pd-intro">{form.intro}</p>}
                  <p className="pd-links">{stats.blogs.map(b => blogInfo(b).home.replace('https://', '')).join(' · ')}</p>
                </header>
                {pitch.brand.trim() && (pitch.product.trim() || pitch.reason.trim()) && (
                  <div className="pd-pitch"><b>{pitch.brand.trim()}{pitch.product.trim() ? ` · ${pitch.product.trim()}` : ''}</b>{pitch.reason.trim() && <span>{pitch.reason.trim()}</span>}{pitch.schedule.trim() && <span className="muted">일정: {pitch.schedule.trim()}</span>}</div>
                )}
                <div className="pd-nums">
                  <div><b>{stats.avg_views === null ? '—' : formatNumber(stats.avg_views)}</b><span>글 평균 조회수</span></div>
                  <div><b>{stats.posts_per_month}</b><span>한 달 평균 글</span></div>
                  <div><b>{formatNumber(stats.sponsor_done)}</b><span>진행한 협찬</span></div>
                </div>
                {form.about && <div className="pd-sec"><h4>블로그 소개</h4><p>{form.about}</p></div>}
                {form.audience && <div className="pd-sec"><h4>주요 독자층</h4><p>{form.audience}</p></div>}
                {form.strengths && <div className="pd-sec"><h4>협찬하면 좋은 점</h4><ul>{bullets(form.strengths).map(l => <li key={l}>{l}</li>)}</ul></div>}
                {pickedPosts.length > 0 ? (
                  <div className="pd-sec"><h4>{pitch.brand.trim() ? '이런 글을 썼어요' : '대표 글'}</h4>
                    <ul className="pd-posts">{pickedPosts.map(p => (
                      <li key={p.key}>
                        {p.cover ? <img src={`/api/photos/${p.cover}`} alt="" /> : null}
                        <div><b>{p.title}</b>
                          {p.summary && <span className="pd-sum">{p.summary.length > 70 ? `${p.summary.slice(0, 70)}…` : p.summary}</span>}
                          <span className="muted">{[p.published_on?.slice(0, 10).replace(/-/g, '.'), p.views !== null ? `조회 ${formatNumber(p.views)}` : '', p.likes ? `공감 ${formatNumber(p.likes)}` : ''].filter(Boolean).join(' · ')}</span>
                          <span className="pd-url">{p.url.replace(/^https:\/\//, '')}</span>
                        </div>
                      </li>
                    ))}</ul>
                  </div>
                ) : stats.top.length > 0 && <div className="pd-sec"><h4>대표 글</h4><ol>{stats.top.map(t => <li key={t.url}>{t.title} <span className="muted">· 조회 {formatNumber(t.views)}</span></li>)}</ol></div>}
                {form.offers && <div className="pd-sec"><h4>협찬 방식</h4><ul>{bullets(form.offers).map(l => <li key={l}>{l}</li>)}</ul></div>}
                {(form.cases || cases.length > 0) && <div className="pd-sec"><h4>진행 사례</h4><ul>
                  {cases.slice(0, 5).map(c => <li key={`${c.brand}-${c.title}`}><b>{c.brand}</b>{c.title ? ` · ${c.title}` : ''}{c.views ? <span className="muted"> · 조회 {formatNumber(c.views)}</span> : null}{c.url ? <span className="pd-url"> {c.url.replace(/^https:\/\//, '')}</span> : null}</li>)}
                  {bullets(form.cases).filter(l => !cases.some(c => l.includes(c.brand))).map(l => <li key={l}>{l}</li>)}
                </ul></div>}
                {price && <div className="pd-sec"><h4>진행 비용</h4><p>{price}</p></div>}
                <footer className="pd-foot">{name}{form.contact_email ? ` · ${form.contact_email}` : ''}{form.contact_extra ? ` · ${form.contact_extra}` : ''}</footer>
                <p className="pd-note">조회수는 블로그 통계 기록(글 {stats.with_stats}개{stats.stats_on ? `, ${stats.stats_on.replace(/-/g, '.')} 기준` : ''})이에요.</p>
              </div>
            </div>
          </section>
        </div>
      )}
    </article>
  );
}

/** 제안할 곳 후보: 내 기록에서 찾는다(지어내지 않음) — 협찬 없이 글로 쓴 가게, 예전에 함께한 업체(두 달 넘게 지남) */
type Target = { name: string; why: string; reason: string };
const PLACE_LINE = /^(가게 이름|카페 이름|업체|가게|매장|장소|전시 이름)[^:\n]{0,12}:\s*(.+)$/m;
export function pitchTargets(drafts: { id: string; title: string; status: string; experience: string }[], camps: { brand: string; status: string; paid_on?: string | null; draft_id?: string | null }[], today: string): Target[] {
  const out: Target[] = [];
  const seen = new Set(camps.filter(c => c.status !== 'paid').map(c => c.brand.trim()));
  const sponsored = new Set(camps.map(c => c.draft_id).filter(Boolean));
  for (const d of drafts) {
    if (sponsored.has(d.id) || (d.status !== 'published' && d.status !== 'approved')) continue;
    const m = d.experience.match(PLACE_LINE);
    const name = m?.[2].split(/[·,(/]/)[0].trim().slice(0, 40);
    if (!name || name.length < 2 || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, why: `내 글 ‘${(d.title.trim() || '제목 없는 글').slice(0, 20)}’`, reason: `직접 다녀와 블로그에 후기를 쓴 곳이에요(‘${(d.title.trim() || '후기').slice(0, 30)}’)` });
  }
  const twoMonths = new Date(Date.parse(`${today}T00:00:00Z`) - 60 * 86400000).toISOString().slice(0, 10);
  for (const c of camps) {
    const name = c.brand.trim();
    if (c.status !== 'paid' || !c.paid_on || c.paid_on > twoMonths || !name || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, why: `${c.paid_on.slice(0, 7)} 함께함`, reason: '예전에 함께 진행했고 반응이 좋아 다시 제안드려요' });
  }
  return out.slice(0, 8);
}
function PitchTargets({ onPick }: { onPick: (t: Target) => void }) {
  const [list, setList] = useState<Target[] | null>(null);
  useEffect(() => {
    const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    Promise.all([
      api<{ drafts: { id: string; title: string; status: string; experience: string }[] }>('/api/drafts'),
      api<{ campaigns: { brand: string; status: string; paid_on?: string | null; draft_id?: string | null }[] }>('/api/campaigns'),
    ]).then(([d, c]) => setList(pitchTargets(d.drafts, c.campaigns, today))).catch(() => setList([]));
  }, []);
  if (!list || !list.length) return list ? <p className="muted small" style={{ margin: 0 }}>후보가 아직 없어요. 협찬 없이 다녀온 곳을 글로 쓰면 여기에 제안 후보로 떠요.</p> : null;
  return (
    <div className="pitch-targets" role="group" aria-label="제안할 곳 후보">
      <span className="small muted">내 기록에서 찾은 후보 · 누르면 채워져요</span>
      <div className="chips-row">
        {list.map(t => <button key={t.name} type="button" className="chip-btn" onClick={() => onPick(t)}><b>{t.name}</b> <span className="muted small">{t.why}</span></button>)}
      </div>
    </div>
  );
}
