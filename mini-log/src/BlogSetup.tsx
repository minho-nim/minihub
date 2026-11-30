import { useEffect, useState } from 'react';
import { api } from '../../shared/client/api';
import { fontFamily, listFonts, loadFont, uploadFont, type MyFont } from './myFonts';

// S3 세팅 점검: 네이버 블로그 기본 세팅 7가지(+템플릿)를 체크하고, 내 글 데이터로 대표글·서체·소개글을 추천한다.
// 네이버 설정은 앱이 바꾸지 않는다. 사람이 네이버에서 하고 여기서 체크만 한다. 아래에는 내 글씨체 올리기.
type Key = 'age' | 'name' | 'intro' | 'prologue' | 'perpage' | 'pinned' | 'font' | 'template';
interface Setup { checks: Key[]; pinned: { title: string; url: string; views: number }[]; font: { font: string; align: string; size: string; line: string; why: string; share: number }; template: string; top_type: string }
const ITEMS: { key: Key; title: string; where: string; how: string }[] = [
  { key: 'age', title: "연령 정보로 검색·추천 허용", where: '관리 → 기본 설정 → 블로그 정보', how: "'연령 정보로 검색 및 추천 허용'에 체크해요." },
  { key: 'name', title: '블로그명은 별명+주제, 별명은 2~4자', where: '관리 → 기본 설정 → 블로그 정보', how: '예) 블로그명 "아람의 국내여행 노트", 별명 "아람". 내 블로그 주제는 제일 많이 쓰는 분야로. 숫자·특수문자는 빼요.' },
  { key: 'intro', title: '소개글 두 줄 + 협업 메일', where: '관리 → 기본 설정 → 블로그 정보 → 소개글', how: '무슨 글을 올리는지 한두 줄, 맨 마지막 줄에 협업 문의 메일.' },
  { key: 'prologue', title: 'PC는 프롤로그를 이미지 강조로', where: '관리 → 메뉴·글·동영상 관리 → 상단메뉴 설정', how: '프롤로그를 켜고 대표 메뉴로. 맛집·여행처럼 사진이 많으면 "이미지 강조".' },
  { key: 'perpage', title: '페이지당 글 1개', where: '관리 → 메뉴·글·동영상 관리 → 블로그', how: "'페이지당 글'을 1개로. 끝까지 읽고 나가는 사람이 늘어요." },
  { key: 'pinned', title: '대표글 걸기', where: '블로그 앱 → 내 블로그 → 홈편집 → 하단 +', how: "'인기글/대표글'을 더하고 '대표글 관리'에서 먼저 보여 줄 글을 골라요." },
  { key: 'font', title: '기본 서체 고정', where: '관리 → 기본 설정 → 기본 서체 설정', how: '한 번 정하면 새 글마다 그대로 적용돼요.' },
  { key: 'template', title: '내 템플릿 저장', where: '글쓰기 → 오른쪽 위 템플릿 → 내 템플릿 → 현재 글 추가', how: '자주 쓰는 틀을 붙여 넣고 템플릿으로 저장해요.' },
];

export function BlogSetup({ canAi }: { canAi: boolean }) {
  const [data, setData] = useState<Setup | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [intros, setIntros] = useState<string[] | null>(null);
  const [mail, setMail] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { api<Setup>('/api/setup').then(setData).catch(e => setError(e instanceof Error ? e.message : '세팅 점검을 불러오지 못했어요.')); }, []);

  async function toggle(key: Key) {
    if (!data) return;
    const before = data.checks;
    const checks = before.includes(key) ? before.filter(k => k !== key) : [...before, key];
    setData({ ...data, checks });
    try { await api('/api/setup', { method: 'PUT', body: { checks } }); }
    catch { setData(d => d && { ...d, checks: before }); setError('체크를 저장하지 못했어요. 다시 눌러 주세요.'); }
  }
  async function copy(text: string, done: string) {
    try { await navigator.clipboard.writeText(text); setMsg(done); } catch { setMsg('복사하지 못했어요. 글자를 길게 눌러 직접 복사해 주세요.'); }
  }
  async function askIntro() {
    setBusy('intro'); setError('');
    try { setIntros((await api<{ intros: string[] }>('/api/setup/intro', { body: {} })).intros); }
    catch (e) { setError(e instanceof Error ? e.message : '소개글을 만들지 못했어요.'); }
    finally { setBusy(null); }
  }
  const mailLine = /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[a-z]{2,}$/i.test(mail.trim()) ? `\n협업 문의: ${mail.trim()}` : '';

  if (error && !data) return <p className="error" role="alert">{error}</p>;
  if (!data) return <p className="muted small" role="status">세팅 점검을 불러오는 중…</p>;
  const done = data.checks.length;
  return (
    <div className="stack">
      <section className="card step setup" aria-labelledby="setup-title">
        <h2 id="setup-title" className="step-title">블로그 세팅 점검<span className="step-sub">{done}/{ITEMS.length}</span></h2>
        <p className="muted small" style={{ margin: 0 }}>네이버에서 직접 바꾸고 여기서 체크해요. 미니로그가 네이버 설정을 바꾸지는 않아요.</p>
        <div className="setup-bar" aria-hidden="true"><span style={{ width: `${(done / ITEMS.length) * 100}%` }} /></div>
        {error && <p className="error small" role="alert" style={{ margin: 0 }}>{error}</p>}
        {msg && <p className="muted small" role="status" style={{ margin: 0 }}>{msg}</p>}
        <ol className="setup-list">
          {ITEMS.map(it => (
            <li key={it.key} className={data.checks.includes(it.key) ? 'done' : ''}>
              <label className="setup-check"><input type="checkbox" checked={data.checks.includes(it.key)} onChange={() => { void toggle(it.key); }} /><b>{it.title}</b></label>
              <span className="muted small">{it.where}</span>
              <span className="small">{it.how}</span>
              {it.key === 'intro' && (
                <div className="setup-help">
                  <div className="ai-row">
                    <label className="small" htmlFor="setup-mail">협업 메일</label>
                    <input id="setup-mail" className="input" type="email" inputMode="email" autoComplete="email" maxLength={120} placeholder="협업 문의 받을 메일" value={mail} onChange={e => setMail(e.target.value)} style={{ flex: '1 1 200px' }} />
                    {canAi && <button type="button" className="btn small" onClick={() => { void askIntro(); }} disabled={busy !== null}>{busy === 'intro' ? '만드는 중…' : 'AI 소개글 3안'}</button>}
                  </div>
                  <span className="muted small">메일 주소는 AI에 보내지 않고 이 화면에서 마지막 줄로만 붙여요.</span>
                  {intros && <ul className="setup-intros">{intros.map(t => (
                    <li key={t}><span className="pre">{t}{mailLine}</span><button type="button" className="btn small ghost" onClick={() => { void copy(t + mailLine, '소개글을 복사했어요. 네이버 소개글 칸에 붙여 넣으세요.'); }}>복사</button></li>
                  ))}</ul>}
                </div>
              )}
              {it.key === 'pinned' && (
                <div className="setup-help">
                  {data.pinned.length ? <><span className="small"><b>추천 대표글</b>(조회수 높은 순)</span><ol className="setup-pins">{data.pinned.map(p => (
                    <li key={p.title}>{p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer">{p.title}</a> : p.title}<span className="muted small"> · 조회 {p.views.toLocaleString('ko-KR')}</span></li>
                  ))}</ol></> : <span className="muted small">'글·통계'에서 조회수를 기록하면 대표글을 추천해 드려요.</span>}
                </div>
              )}
              {it.key === 'font' && (
                <div className="setup-help"><span className="small"><b>추천: {data.font.font} + {data.font.align}</b> · 크기 {data.font.size} · 줄 간격 {data.font.line}</span>
                  <span className="muted small">{data.font.share ? `내 원고 ${data.font.share}%가 ${data.font.why}라서요.` : `${data.font.why} 기준이에요. 글이 쌓이면 내 글 종류로 다시 추천해요.`} 맛집·여행 후기는 마루부리+가운데, 정보·전문 글은 나눔고딕+왼쪽이 읽기 편해요.</span></div>
              )}
              {it.key === 'template' && (
                <div className="setup-help">
                  <span className="small"><b>{data.top_type || '맛집'} 틀</b>(가장 많이 쓴 글 종류의 뼈대)</span>
                  <pre className="setup-template">{data.template}</pre>
                  <button type="button" className="btn small" style={{ justifySelf: 'start' }} onClick={() => { void copy(data.template, '템플릿 틀을 복사했어요. 네이버 글쓰기에 붙여 넣고 내 템플릿으로 저장하세요.'); }}>틀 복사</button>
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>
      <MyFontsCard />
    </div>
  );
}

/** 글씨체 파일 만들기·받기(무료). 한글은 글자가 많아(2,350자 이상) 손글씨 한글 전체를 무료로 만들긴 어렵고, 무료 도구는 영어·숫자 위주 */
const FONT_MAKERS: { name: string; url: string; note: string }[] = [
  { name: 'FontCrafter', url: 'https://arcade.pirillo.com/fontcrafter.html', note: '손글씨 스캔 → TTF·OTF·WOFF2, 무료·가입 없음(영어·숫자 위주)' },
  { name: 'Calligraphr', url: 'https://www.calligraphr.com/', note: '양식에 써서 올리면 TTF·OTF, 무료는 글자 수 제한' },
  { name: 'Glyphr Studio', url: 'https://www.glyphrstudio.com/', note: '웹에서 글자를 직접 그리는 무료 편집기' },
  { name: 'FontForge', url: 'https://fontforge.org/', note: '무료 글씨체 편집 프로그램(한글 합치기·고치기)' },
  { name: '눈누', url: 'https://noonnu.cc/', note: '상업용 무료 한글 글씨체 모음(라이선스 확인)' },
];

/** 내 글씨체 올리기: 썸네일·카드뉴스·사진 글자에 쓸 수 있다(내 것 3개까지). 올리면 미니허브에 등록되고 다른 계정도 같이 쓴다 */
export function MyFontsCard() {
  const [fonts, setFonts] = useState<MyFont[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  const [ready, setReady] = useState<Record<string, boolean>>({});
  useEffect(() => { void listFonts().then(setFonts); }, []);
  useEffect(() => { for (const f of fonts ?? []) void loadFont(f.id).then(ok => setReady(r => ({ ...r, [f.id]: ok }))); }, [fonts]);
  async function add(file: File | undefined) {
    if (!file) return;
    setBusy(true); setMsg(null);
    try { const f = await uploadFont(file); setFonts(l => [...(l ?? []), f]); setMsg({ kind: 'info', text: `'${f.name}' 글씨체를 올렸어요. 썸네일·사진 글자에서 고를 수 있고, 미니허브에 등록돼 다른 계정도 써요.` }); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '글씨체를 올리지 못했어요.' }); }
    finally { setBusy(false); }
  }
  const mine = (fonts ?? []).filter(f => f.mine !== false);
  async function share(f: MyFont) {
    const shared = f.shared === false;
    setFonts(l => (l ?? []).map(x => x.id === f.id ? { ...x, shared } : x));
    try { await api(`/api/fonts/${f.id}`, { method: 'PATCH', body: { shared } }); setMsg({ kind: 'info', text: shared ? `'${f.name}'을 다른 계정도 쓸 수 있어요.` : `'${f.name}'은 이제 나만 써요.` }); }
    catch (e) { setFonts(l => (l ?? []).map(x => x.id === f.id ? { ...x, shared: !shared } : x)); setMsg({ kind: 'error', text: e instanceof Error ? e.message : '바꾸지 못했어요.' }); }
  }
  async function remove(f: MyFont) {
    try { await api(`/api/fonts/${f.id}`, { method: 'DELETE' }); setFonts(l => (l ?? []).filter(x => x.id !== f.id)); setMsg({ kind: 'info', text: `'${f.name}'을 지웠어요.` }); }
    catch (e) { setMsg({ kind: 'error', text: e instanceof Error ? e.message : '지우지 못했어요.' }); }
  }
  return (
    <section className="card step" aria-labelledby="myfont-title">
      <h2 id="myfont-title" className="step-title">내 글씨체<span className="step-sub">{mine.length}/3</span></h2>
      <p className="muted small" style={{ margin: 0 }}>TTF·OTF·WOFF 파일을 올리면 썸네일·카드뉴스·사진 글자에 쓸 수 있어요(8MB까지). 올린 글씨체는 미니허브에 등록되고 다른 계정도 같이 써요('나만 쓰기'로 바꿀 수 있어요).</p>
      <details className="font-makers">
        <summary className="small"><b>글씨체 파일 만들기·받기(무료)</b></summary>
        <ul className="small">{FONT_MAKERS.map(m => <li key={m.url}><a href={m.url} target="_blank" rel="noopener noreferrer">{m.name}</a> <span className="muted">· {m.note}</span></li>)}</ul>
        <p className="muted small" style={{ margin: 0 }}>한글은 글자가 많아(자주 쓰는 글자만 2,350자) 손글씨 한글 전체를 무료로 만들기는 어려워요. 무료 도구는 영어·숫자 위주이고, 한글은 눈누 같은 곳의 무료 글씨체를 쓰는 게 쉬워요.</p>
      </details>
      {fonts && fonts.length > 0 && (
        <ul className="myfont-list">
          {fonts.map(f => (
            <li key={f.id}>
              <span className="myfont-sample" style={{ fontFamily: ready[f.id] ? `"${fontFamily(f.id)}", sans-serif` : undefined }}>가나다 소금빵 123</span>
              <span className="small"><b>{f.name}</b><span className="muted"> · {f.mine === false ? `${f.owner ?? '다른 계정'}이 같이 쓰게 한 글씨체` : `${Math.round(f.size / 1024).toLocaleString('ko-KR')}KB`}{ready[f.id] === false ? ' · 이 브라우저에서 못 읽는 파일' : ''}</span></span>
              {f.mine !== false && <>
                <label className="myfont-share small"><input type="checkbox" checked={f.shared !== false} onChange={() => { void share(f); }} /> 같이 쓰기</label>
                <button type="button" className="btn small ghost" onClick={() => { void remove(f); }} aria-label={`글씨체 ${f.name} 지우기`}>지우기</button>
              </>}
            </li>
          ))}
        </ul>
      )}
      {mine.length < 3 && (
        <label className={`dropzone pick${busy ? ' busy' : ''}`}>
          <input type="file" accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2" className="sr-only" disabled={busy} onChange={e => { void add(e.target.files?.[0]); e.target.value = ''; }} />
          <span>{busy ? '올리는 중…' : <><b>글씨체 파일 올리기</b> · TTF·OTF·WOFF</>}</span>
        </label>
      )}
      {msg && <p className={msg.kind === 'error' ? 'error small' : 'muted small'} role={msg.kind === 'error' ? 'alert' : 'status'} style={{ margin: 0 }}>{msg.text}</p>}
    </section>
  );
}
