import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_LINKS, type ApiOutcome } from '../../shared/client/api';
import { focusSettings, type GroupKey } from './Settings';

// 막혔을 때 안내 팝업(시안 3A, 소유자 결정 2026-12-01). 평소엔 아무것도 안 뜬다. 뜨는 때:
//  ① 같은 일(같은 주소·방법)이 두 번 연속 실패  ② 연결·키가 없어 그 기능을 못 쓸 때(첫 실패에 바로)  ③ 단계가 있는 큰 기능을 처음 열 때(한 번만)
// 같은 안내는 닫은 뒤 10분 안엔 다시 안 뜨고, '오늘은 다시 보지 않기'를 고르면 그날은 안 뜬다. 고치기는 사람이 한다(앱이 대신 바꾸지 않음).
type Action = { label: string; settings?: GroupKey; href?: string } | null;
interface Guide { id: string; title: string; why: string; steps: string[]; action: Action; immediate?: boolean }
interface Rule { test: (o: ApiOutcome) => boolean; guide: (o: ApiOutcome) => Guide }

const HUB_SETTINGS = `${APP_LINKS.hub}/#settings`;
const RULES: Rule[] = [
  { test: o => o.code === 'no_key', guide: () => ({ id: 'ai-no-key', immediate: true, title: 'AI를 쓰려면 Gemini 키가 필요해요', why: '이 계정에 Gemini 키가 아직 연결되지 않았어요.',
    steps: ['허브 › 설정 › 내 것 바꾸기 › Gemini 키 안내를 열어요', 'Cloudflare 비밀값에 키를 넣고 다시 배포해요', '그동안 원고는 직접 써도 그대로 저장돼요'], action: { label: '허브 설정 열기', href: HUB_SETTINGS } }) },
  { test: o => o.code === 'invalid_key', guide: () => ({ id: 'ai-bad-key', immediate: true, title: 'Gemini 키가 맞지 않아요', why: '키가 틀렸거나 구글에서 사용이 막혔어요.',
    steps: ['허브 › 설정 › 계정 비교에서 Gemini 키 상태를 봐요', 'Google AI Studio에서 키를 새로 받아 Cloudflare 비밀값을 바꿔요', '다시 배포한 뒤 다시 해 봐요'], action: { label: '허브 설정 열기', href: HUB_SETTINGS } }) },
  { test: o => o.code === 'quota_exceeded' || o.code === 'rate_limited', guide: o => ({ id: 'ai-limit', title: 'AI 사용 한도에 걸렸어요', why: o.message,
    steps: [o.code === 'rate_limited' ? '1분쯤 쉬었다가 다시 해 봐요' : '오늘 한도는 내일 다시 차요', '허브 › AI 사용량에서 오늘 쓴 양을 볼 수 있어요', '급하면 원고를 직접 고쳐 저장해 두세요'], action: { label: 'AI 사용량 보기', href: `${APP_LINKS.hub}/#usage` } }) },
  { test: o => ['overloaded', 'upstream_error', 'timeout', 'bad_response', 'bad_request', 'blocked'].includes(o.code ?? ''), guide: o => ({ id: `ai-${o.code}`, title: 'AI가 두 번 연속 답하지 못했어요', why: o.message,
    steps: o.code === 'blocked' ? ['내용에서 민감한 말(의료 효과·과장 표현)을 줄여요', '경험 칸을 조금 바꿔 다시 해 봐요'] : ['1~2분 뒤에 다시 해 봐요(구글 쪽 문제일 때가 많아요)', '계속되면 경험 칸을 줄여서 해 봐요'], action: null }) },
  { test: o => /\/api\/(mail|connections)/.test(o.path) && /로그인|비밀번호/.test(o.message), guide: () => ({ id: 'mail-login', immediate: true, title: '메일에 들어가지 못했어요', why: '메일 로그인 정보(앱 비밀번호)가 맞지 않거나 바뀌었어요.',
    steps: ['네이버·Gmail에서 앱 비밀번호를 새로 만들어요(로그인 비밀번호가 아니에요)', '설정 › 연결에서 그 메일을 다시 연결해요'], action: { label: '설정 › 연결 열기', settings: 'connect' } }) },
  { test: o => /네이버 API 키/.test(o.message), guide: () => ({ id: 'naver-key', immediate: true, title: '네이버 API 키를 확인해 주세요', why: '키가 맞지 않거나 그 기능(검색량·블로그 검색·이미지 검색) 사용 신청이 안 됐어요.',
    steps: ['네이버 클라우드 › NAVER API HUB에서 쓰려는 기능을 신청해요', '설정 › 연결 › 네이버 API에 Client ID·Secret을 다시 넣어요'], action: { label: '설정 › 연결 열기', settings: 'connect' } }) },
  { test: o => /쿠팡|Access Key|Secret Key/.test(o.message) && /\/api\/coupang/.test(o.path), guide: () => ({ id: 'coupang-key', immediate: true, title: '쿠팡 파트너스 키를 확인해 주세요', why: '키가 맞지 않거나 아직 넣지 않았어요.',
    steps: ['쿠팡 파트너스 › 추가 기능 › 파트너스 API에서 키를 복사해요', '설정 › 연결 › 쿠팡 파트너스에 그대로 붙여 넣어요'], action: { label: '설정 › 연결 열기', settings: 'connect' } }) },
  { test: o => o.status === 0, guide: () => ({ id: 'offline', title: '인터넷이 끊긴 것 같아요', why: '두 번 연속 서버에 닿지 못했어요.',
    steps: ['와이파이·데이터를 확인해요', '쓰던 원고는 연결되면 다시 저장돼요(창을 닫지 마세요)'], action: null }) },
  { test: o => /\/photos/.test(o.path), guide: o => ({ id: 'photo', title: '사진을 두 번 연속 올리지 못했어요', why: o.message,
    steps: ['한 원고에 사진은 20장까지예요', '아주 큰 사진은 휴대폰에서 한 번 줄여 올려요', '잠시 뒤 다시 해 봐요'], action: null }) },
];
const fallback = (o: ApiOutcome): Guide => ({ id: `fail:${o.message.slice(0, 40)}`, title: '같은 일이 두 번 연속 막혔어요', why: o.message, steps: ['잠시 뒤 다시 해 봐요', '계속되면 화면을 새로고침해요(쓰던 글은 저장돼 있어요)'], action: null });

/** 단계가 있는 큰 기능을 처음 열 때(한 번만) */
const FIRST: Record<string, Guide> = {
  onego: { id: 'first:onego', title: '한 번에 만들기는 이렇게 써요', why: '원고 하나로 여러 곳에 올릴 글을 한꺼번에 만들어요.', steps: ['올릴 곳을 고르고 \'한 번에 만들기\'', '곳마다 읽어 보고 \'검토 완료\'를 눌러요', '복사하거나 그 앱을 열어 직접 올려요(앱이 대신 올리지 않아요)'], action: null },
  proposal: { id: 'first:proposal', title: '제안서는 이렇게 만들어요', why: '업체에 보낼 소개서와 메일을 같이 만들어요.', steps: ['보여 줄 내 글을 3~5개 골라요', 'AI 초안을 내 말로 고쳐요', 'PDF로 받거나 메일 앱을 열어 직접 보내요'], action: null },
};
const FIRST_KEY = 'minilog.stuck.first';
const MUTE_KEY = 'minilog.stuck.mute';
const today = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
const read = (k: string): Record<string, string> => { try { return JSON.parse(localStorage.getItem(k) ?? '{}') as Record<string, string>; } catch { return {}; } };
const write = (k: string, v: Record<string, string>) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 이번 화면만 */ } };
const OPEN_EVENT = 'minilog:stuck';
/** 이 기기에서 안내를 아예 끔(화면 시험이 일부러 오류를 낼 때 씀) */
const OFF_KEY = 'minilog.stuck.off';

/** 큰 기능 화면이 처음 열릴 때 부른다(그 기기에서 한 번만) */
export function firstTimeHelp(feature: keyof typeof FIRST) {
  const seen = read(FIRST_KEY);
  if (seen[feature]) return;
  write(FIRST_KEY, { ...seen, [feature]: today() });
  try { window.dispatchEvent(new CustomEvent<Guide>(OPEN_EVENT, { detail: FIRST[feature] })); } catch { /* 안내만 못 띄움 */ }
}

/** 시험·도움말에서 쓸 수 있게: 실패 하나가 어떤 안내가 되는지 */
export function guideFor(o: ApiOutcome): Guide { return RULES.find(r => r.test(o))?.guide(o) ?? fallback(o); }

const keyOf = (o: ApiOutcome) => `${o.method} ${o.path.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/g, ':id').split('?')[0]}`;

export function StuckHelp({ onSettings }: { onSettings: (group: GroupKey) => void }) {
  const [guide, setGuide] = useState<Guide | null>(null);
  const [mute, setMute] = useState(false);
  const fails = useRef(new Map<string, number>());
  const lastShown = useRef(new Map<string, number>());
  const box = useRef<HTMLDivElement>(null);

  const show = useCallback((g: Guide) => {
    try { if (localStorage.getItem(OFF_KEY) === '1') return; } catch { /* 저장소를 못 읽으면 그대로 보임 */ }
    if (read(MUTE_KEY)[g.id] === today()) return;
    if (Date.now() - (lastShown.current.get(g.id) ?? 0) < 10 * 60000) return;
    lastShown.current.set(g.id, Date.now());
    setMute(false); setGuide(g);
  }, []);

  useEffect(() => {
    const onApi = (e: Event) => {
      const o = (e as CustomEvent<ApiOutcome>).detail;
      if (!o) return;
      const k = keyOf(o);
      if (o.ok) { fails.current.delete(k); return; }
      if (o.status === 401 || o.status === 409) return; // 로그인 만료·저장 충돌은 각 화면이 따로 안내
      const n = (fails.current.get(k) ?? 0) + 1;
      fails.current.set(k, n);
      const g = guideFor(o);
      if (g.immediate || n >= 2) show(g);
    };
    const onOpen = (e: Event) => { const g = (e as CustomEvent<Guide>).detail; if (g) show(g); };
    window.addEventListener('app:api', onApi);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => { window.removeEventListener('app:api', onApi); window.removeEventListener(OPEN_EVENT, onOpen); };
  }, [show]);

  // 뜰 때 한 번만 첫 버튼에 초점(체크를 눌러도 초점이 튀지 않게)
  useEffect(() => { if (guide) box.current?.querySelector<HTMLElement>('button, a')?.focus(); }, [guide]);
  useEffect(() => {
    if (!guide) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [guide, mute]); // eslint-disable-line react-hooks/exhaustive-deps

  function close() {
    if (guide && mute) write(MUTE_KEY, { ...read(MUTE_KEY), [guide.id]: today() });
    setGuide(null);
  }
  if (!guide) return null;
  const act = guide.action;
  return (
    <div className="stuck-layer" onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div ref={box} className="stuck-pop" role="dialog" aria-modal="true" aria-labelledby="stuck-title">
        <h2 id="stuck-title">{guide.title}</h2>
        <p className="muted small" style={{ margin: 0 }}>{guide.why}{guide.steps.length ? ' 이렇게 해 보세요:' : ''}</p>
        <ol className="stuck-steps">{guide.steps.map(s => <li key={s}>{s}</li>)}</ol>
        <div className="stuck-acts">
          {act?.settings && <button type="button" className="btn primary" onClick={() => { const g = act.settings!; close(); focusSettings(g); onSettings(g); }}>{act.label}</button>}
          {act?.href && <a className="btn primary" href={act.href} target="_blank" rel="noopener noreferrer" onClick={close}>{act.label}</a>}
          <button type="button" className="btn" onClick={close}>{guide.id.startsWith('first:') ? '알겠어요' : '닫고 다시 해 보기'}</button>
        </div>
        {!guide.id.startsWith('first:') && <label className="small muted stuck-mute"><input type="checkbox" checked={mute} onChange={e => setMute(e.target.checked)} /> 오늘은 이 안내 다시 보지 않기</label>}
      </div>
    </div>
  );
}
