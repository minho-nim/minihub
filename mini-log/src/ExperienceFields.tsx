import { useEffect, useRef, useState } from 'react';
import { emptyOutline } from './PhotoNotes';

// 경험 적기: 글 종류의 항목마다 칸을 따로 두고, 누르기만 하면 들어가는 빠른 칩을 둔다(소유자 요청 2026-11-29: 큰 글상자 하나 말고).
// 저장은 지금처럼 '항목: 내용' 줄 글 하나로 한다(AI 초안·비어 있는 항목 안내·가게 정보 넣기가 그대로 동작).
// '한 번에 쓰기'를 누르면 예전처럼 큰 칸 하나(고른 방식은 이 기기에 기억).

/** 항목 이름에 따라 빠른 칩(사실이 아니라 느낌·조건 위주, 고르면 칸 끝에 붙는다) */
const CHIPS: [RegExp, string[]][] = [
  [/좋은 점/, ['맛있어요', '양이 넉넉해요', '친절해요', '분위기 좋아요', '가성비 좋아요', '재방문 의사 있어요']],
  [/아쉬운/, ['조금 짰어요', '웨이팅이 길었어요', '자리가 좁아요', '가격이 조금 있어요', '주차가 어려워요']],
  [/공정위/, ['업체로부터 제품(서비스)을 무상으로 제공받아 작성한 후기입니다']],
  [/정보|주차|예약/, ['주차 가능', '주차 어려움', '예약 필수', '예약 없이 가능', '역에서 가까워요', '포장 가능']],
  [/웨이팅|시간대|날짜|언제|누구와/, ['평일 점심', '평일 저녁', '주말', '웨이팅 없음', '혼자', '친구와', '가족과', '연인과']],
  [/맛|식감|발림|향/, ['담백해요', '진해요', '달아요', '매콤해요', '바삭해요', '촉촉해요', '향이 은은해요']],
  [/분위기|좌석|인테리어|공간/, ['조용해요', '넓어요', '아늑해요', '사진 찍기 좋아요', '콘센트 있어요']],
  [/추천|다시 갈지/, ['또 갈래요', '데이트로 추천', '가족 모임 추천', '혼밥 추천', '선물용 추천']],
];
const chipsFor = (label: string) => [...new Set(CHIPS.filter(([re]) => re.test(label)).flatMap(([, c]) => c))].slice(0, 10);

const LABEL = /^([^:\n]{2,30}):[ \t]?(.*)$/;
/** '항목: 내용' 글 → 항목별 내용 + 그 밖의 글 */
export function splitExperience(text: string, outline: string[]) {
  const values: Record<string, string> = Object.fromEntries(outline.map(l => [l, '']));
  const extra: string[] = [];
  let cur: string | null = null;
  for (const line of text.split('\n')) {
    const m = line.match(LABEL);
    if (m && m[1].trim() in values) { cur = m[1].trim(); values[cur] = m[2]; continue; }
    if (cur && line.trim()) values[cur] += `\n${line}`;
    else if (line.trim()) { cur = null; extra.push(line); }
  }
  return { values, extra: extra.join('\n') };
}
export function joinExperience(outline: string[], values: Record<string, string>, extra: string) {
  return [...outline.map(l => `${l}: ${values[l] ?? ''}`), ...(extra.trim() ? [extra] : [])].join('\n');
}

const MODE = 'minilog.experience.mode';
const SHOW_MODE_SWITCH = false;
/** 협찬 카드에서 가져올 것(이 원고와 연결된 협찬) */
export type SponsorSeed = { brand: string; provided: string; keywords: string[] };
const FAIR = '업체로부터 제품(서비스)을 무상으로 제공받아 작성한 후기입니다';
/** 비어 있는 항목만 협찬 카드 내용으로 */
export function seedFromSponsor(outline: string[], values: Record<string, string>, s: SponsorSeed) {
  const next = { ...values };
  for (const l of outline) {
    if ((next[l] ?? '').trim()) continue;
    if (/업체|제공/.test(l) && s.brand) next[l] = [s.brand, s.provided].filter(Boolean).join(' · ');
    else if (/키워드/.test(l) && s.keywords.length) next[l] = s.keywords.join(', ');
    else if (/공정위/.test(l)) next[l] = FAIR;
  }
  return next;
}
export function ExperienceFields({ outline, value, onChange, sponsor = null }: { outline: string[]; value: string; onChange: (v: string) => void; sponsor?: SponsorSeed | null }) {
  // 소유자 결정(2026-11-29): '칸마다'만 쓰고 '한 번에 쓰기' 버튼은 화면에서 뺌(코드는 남김, SHOW_MODE_SWITCH)
  const [mode, setMode] = useState<'cards' | 'text'>(() => { if (!SHOW_MODE_SWITCH) return 'cards'; try { return localStorage.getItem(MODE) === 'text' ? 'text' : 'cards'; } catch { return 'cards'; } });
  const pick = (m: 'cards' | 'text') => { setMode(m); try { localStorage.setItem(MODE, m); } catch { /* 기억 못 해도 된다 */ } };
  const cards = outline.length > 0 && mode === 'cards';
  const { values, extra } = splitExperience(value, outline);
  const set = (label: string, v: string) => onChange(joinExperience(outline, { ...values, [label]: v }, extra));
  const toggleChip = (label: string, chip: string) => {
    const cur = values[label] ?? '';
    const parts = cur.split(/,\s*/).map(s => s.trim()).filter(Boolean);
    set(label, parts.includes(chip) ? parts.filter(p => p !== chip).join(', ') : [...parts, chip].join(', '));
  };
  const filled = outline.filter(l => (values[l] ?? '').trim()).length;

  return (
    <div className="exp-fields">
      <div className="exp-head">
        <span className="small muted">직접 겪은 내용만 적어요(언제·어디서·무엇·어땠는지). AI는 여기 적힌 것만 써요.</span>
        {SHOW_MODE_SWITCH && outline.length > 0 && (
          <div className="seg-mini" role="group" aria-label="경험 적는 방식">
            <button type="button" aria-pressed={mode === 'cards'} onClick={() => pick('cards')}>칸마다</button>
            <button type="button" aria-pressed={mode === 'text'} onClick={() => pick('text')}>한 번에 쓰기</button>
          </div>
        )}
      </div>
      {cards ? (
        <>
          {sponsor && (() => { const seeded = seedFromSponsor(outline, values, sponsor); const changed = outline.some(l => seeded[l] !== values[l]); return changed ? (
            <div className="exp-seed">
              <span className="small">연결된 협찬 <b>{sponsor.brand}</b>의 업체·제공 내용·가이드 키워드·공정위 문구를 빈 칸에 넣을 수 있어요.</span>
              <button type="button" className="btn small primary" onClick={() => onChange(joinExperience(outline, seeded, extra))}>협찬 카드 내용 넣기</button>
            </div>
          ) : null; })()}
          <p className="small muted exp-progress" aria-live="polite">{filled}/{outline.length} 항목 채움{filled < outline.length ? ' · 비운 항목은 AI가 [작성자 확인 필요]로 남겨요' : ''}</p>
          <ol className="exp-list" aria-label="경험 항목">
            {outline.map((label, i) => {
              const v = values[label] ?? '';
              const chips = chipsFor(label);
              return (
                <li key={label} className={v.trim() ? 'exp-item done' : 'exp-item'}>
                  <label className="exp-label" htmlFor={`exp-${i}`}>
                    <span className="exp-check" aria-hidden="true">{v.trim() ? '✓' : i + 1}</span>{label}
                  </label>
                  <AutoText id={`exp-${i}`} label={label} value={v} onChange={t => set(label, t)} placeholder={chips.length ? '직접 적거나 아래에서 골라요' : '직접 적어요'} />
                  {chips.length > 0 && (
                    <div className="exp-chips" role="group" aria-label={`${label} 빠르게 고르기`}>
                      {chips.map(c => <button key={c} type="button" className="chip-btn small" aria-pressed={v.split(/,\s*/).includes(c)} onClick={() => toggleChip(label, c)}>{c}</button>)}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {extra && <p className="small muted" style={{ margin: 0 }}>항목 밖에 적은 글도 그대로 들어가요: {extra.length > 40 ? `${extra.slice(0, 40)}…` : extra}</p>}
        </>
      ) : (
        <>
          <textarea id="experience" aria-label="직접 겪은 내용만 적어요(언제·어디서·무엇·어땠는지). AI는 여기 적힌 것만 써요." className="textarea experience-input" rows={8} placeholder={'예) 12월 14일 점심, 친구랑 둘이 갔어요. 소금빵·라테 주문.\n소금빵 겉은 바삭, 속은 촉촉. 2층 창가 자리가 조용했어요.'} value={value} maxLength={5000} onChange={e => onChange(e.target.value)} />
          {emptyOutline(value).length > 0 && <p className="muted small" data-empty-outline style={{ margin: 0 }}>아직 비어 있는 항목: {emptyOutline(value).join(' · ')} — 비워 두면 AI가 [작성자 확인 필요]로 남겨요.</p>}
        </>
      )}
    </div>
  );
}

/** 내용만큼 자라는 칸(한 줄부터) */
function AutoText({ id, label, value, onChange, placeholder }: { id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  // 접힌 칸 안에서 처음 그려지면 높이를 0으로 재서 둘째 줄부터 잘렸다 → 폭·보임이 바뀔 때도 다시 잰다
  const fit = () => { const el = ref.current; if (el && el.offsetParent !== null) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; } };
  useEffect(fit, [value]);
  useEffect(() => { const el = ref.current; if (!el || typeof ResizeObserver === 'undefined') return; const ro = new ResizeObserver(() => fit()); ro.observe(el); return () => ro.disconnect(); }, []);
  return <textarea ref={ref} id={id} aria-label={label} className="input exp-input" rows={1} value={value} maxLength={800} placeholder={placeholder} onChange={e => onChange(e.target.value)} />;
}
