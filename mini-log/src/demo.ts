// 체험(데모) 모드(2026-12-06 소유자 "정해진 내용으로 쓰는 시늉만, 미노피아·미니어리 데모처럼").
// 로그인 없이 /demo 로 들어오면 켜진다. 켜져 있는 동안 '/api/…' 요청은 서버로 보내지 않고
// 이 파일이 정해진 예시 응답(demoData.json, 날짜는 오늘 기준으로 옮김)을 돌려준다.
// 원고·협찬 고치기는 이 창 안에서만 바뀌고(새로 고치면 처음으로), AI는 정해진 결과만 보여 준다. 서버·AI·외부 사이트를 부르지 않는다.
import fixture from './demoData.json';
import { DAY, shiftDates } from './demoDates';

const FLAG = 'minilog.demo';
export const DEMO_PATH = '/demo';
const BLOCKED = '체험 모드에서는 이 기능을 쓸 수 없어요. 로그인하면 쓸 수 있어요.';

export function isDemo() { try { return localStorage.getItem(FLAG) === '1'; } catch { return false; } }
/** /demo 로 들어왔으면 체험을 켜고 주소를 / 로 바꾼다 */
export function demoWanted() {
  if (location.pathname.replace(/\/+$/, '') === DEMO_PATH) {
    try { localStorage.setItem(FLAG, '1'); } catch { /* 이 창만 */ }
    history.replaceState(null, '', `/${location.hash}`);
    return true;
  }
  return isDemo();
}
export function endDemo() {
  // 체험 깃발만 지운다(같은 기기에서 실제로 쓰던 사람의 화면 설정은 그대로)
  try { localStorage.removeItem(FLAG); } catch { /* 없음 */ }
  location.assign('/');
}

type Json = Record<string, unknown>;
const kstToday = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);

interface Fixture { captured_on: string; get: Record<string, Json>; generated: { title: string; body: string } }
const fx = fixture as unknown as Fixture;
const days = Math.round((Date.parse(`${kstToday()}T00:00:00Z`) - Date.parse(`${fx.captured_on}T00:00:00Z`)) / DAY);
const store: Record<string, Json> = shiftDates(structuredClone(fx.get), days);
// AI 버튼이 열리게 '연결됨'으로 보인다(누르면 정해진 예시 초안만, 실제 AI는 부르지 않음)
if (store['/api/me']) store['/api/me'] = { ...store['/api/me'], gemini: { connected: true } };
// K-B 오늘의 키워드 예시(체험은 네이버를 부르지 않는다, 숫자는 예시)
store['/api/ideas/daily'] = { state: 'ready', daily: { day: '', hints: ['성수 브런치'], items: [
  { keyword: '성수 베이글', month: 12000, newMonth: 30, perDay: 1, ratio: 400, rising: true, how: '줄 서는 시간부터, 메뉴는 사진으로, 가격은 표로' },
  { keyword: '성수 디저트 카페', month: 3000, newMonth: 20, perDay: 0.7, ratio: 150, how: '자리·콘센트 먼저, 디저트는 단면 사진으로' },
  { keyword: '성수 카페 추천', month: 45000, newMonth: 1500, perDay: 50, ratio: 30, how: '고른 기준을 먼저, 카페마다 한 줄 요약' },
] } };
store['/api/ideas/searchad'] = { connected: false, from: null, can_save: false };

const ok = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
const blocked = () => ok({ error: BLOCKED, code: 'demo' }, 403);
const uuid = () => crypto.randomUUID();
const list = <T = Json>(path: string, key: string) => ((store[path]?.[key] as T[] | undefined) ?? []);

function draftsList() { return list<Json>('/api/drafts', 'drafts'); }
function saveDraft(d: Json) {
  const all = draftsList();
  const i = all.findIndex(x => x.id === d.id);
  const next = i >= 0 ? all.map(x => (x.id === d.id ? { ...x, ...d } : x)) : [d, ...all];
  store['/api/drafts'] = { ...(store['/api/drafts'] ?? {}), drafts: next };
  const item = store[`/api/drafts/${d.id}`] ?? {};
  store[`/api/drafts/${d.id}`] = { ...item, draft: { ...((item.draft as Json) ?? {}), ...d } };
  return store[`/api/drafts/${d.id}`].draft as Json;
}
function campaigns() { return list<Json>('/api/campaigns', 'campaigns'); }
function saveCampaign(c: Json) {
  const all = campaigns();
  const next = all.some(x => x.id === c.id) ? all.map(x => (x.id === c.id ? { ...x, ...c } : x)) : [c, ...all];
  store['/api/campaigns'] = { ...(store['/api/campaigns'] ?? {}), campaigns: next };
  return next.find(x => x.id === c.id)!;
}

async function handle(url: URL, method: string, body: Json): Promise<Response> {
  const path = url.pathname;
  const full = path + url.search;
  if (method === 'GET') {
    const hit = store[full] ?? store[path];
    if (hit) return ok(structuredClone(hit));
    // 원고 사진은 비어 있다(체험은 글만)
    if (/^\/api\/drafts\/[0-9a-f-]{36}\/photos$/.test(path)) return ok({ photos: [], storage: false });
    return ok({ error: BLOCKED, code: 'demo' }, 404);
  }
  if (path === '/api/logout') { setTimeout(endDemo, 0); return ok({ ok: true }); }
  if (path === '/api/app-report' || path.startsWith('/api/report-error')) return ok({ ok: true });
  // 원고
  if (path === '/api/drafts' && method === 'POST') {
    const now = Date.now();
    const draft = saveDraft({
      id: uuid(), title: typeof body.title === 'string' ? body.title : '', body: '', hashtags: [], experience: '', status: 'draft', published_url: '', published_at: null,
      style_id: 'mine', post_type: 'none', planned_on: typeof body.planned_on === 'string' ? body.planned_on : null, created_at: now, updated_at: now, photo_count: 0,
    });
    return ok({ draft }, 201);
  }
  const d = path.match(/^\/api\/drafts\/([0-9a-f-]{36})(\/[a-z-]+)?$/);
  if (d) {
    const cur = (store[`/api/drafts/${d[1]}`]?.draft as Json | undefined) ?? draftsList().find(x => x.id === d[1]);
    if (!cur) return ok({ error: '원고를 찾을 수 없어요.' }, 404);
    if (!d[2] && method === 'PUT') return ok({ draft: saveDraft({ ...cur, ...body, id: d[1], updated_at: Date.now() }) });
    if (!d[2] && method === 'DELETE') {
      store['/api/drafts'] = { ...(store['/api/drafts'] ?? {}), drafts: draftsList().filter(x => x.id !== d[1]) };
      return ok({ ok: true, undo_ms: 0 });
    }
    if (d[2] === '/generate') {
      await new Promise(r => setTimeout(r, 900)); // 쓰는 시늉
      const exp = String(cur.experience ?? '').trim();
      if (exp.length < 10) return ok({ error: '실제 방문·사용 경험을 10자 이상 적어 주세요.' }, 400);
      return ok({ draft: saveDraft({ ...cur, title: String(cur.title || fx.generated.title), body: fx.generated.body, updated_at: Date.now() }), photos_used: 0, guide: null, variety: '체험용 예시 초안', similar: null });
    }
    return blocked();
  }
  // 협찬
  if (path === '/api/campaigns' && method === 'POST') {
    const now = Date.now();
    const c = saveCampaign({ id: uuid(), kind: 'sponsor', brand: '', title: '', provided: '', amount: 0, deadline: null, status: 'proposed', paid_on: null, draft_id: null, memo: '', guide: null, pitch: null, source_url: '', apply_by: null, suggest: null, posted_on: null, auto: false, created_at: now, updated_at: now, ...body });
    return ok({ campaign: c }, 201);
  }
  const c = path.match(/^\/api\/campaigns\/([0-9a-f-]{36})$/);
  if (c && method === 'PUT') {
    const cur = campaigns().find(x => x.id === c[1]);
    return cur ? ok({ campaign: saveCampaign({ ...cur, ...body, id: c[1], updated_at: Date.now() }), prepared_draft: null }) : ok({ error: '캠페인을 찾을 수 없어요.' }, 404);
  }
  if (c && method === 'DELETE') {
    store['/api/campaigns'] = { ...(store['/api/campaigns'] ?? {}), campaigns: campaigns().filter(x => x.id !== c[1]) };
    return ok({ ok: true, undo_ms: 0 });
  }
  // 수정 요청 체크
  const r = path.match(/^\/api\/campaigns\/([0-9a-f-]{36})\/revisions$/);
  if (r && method === 'PATCH') {
    const sets = list<Json>('/api/campaigns/revisions', 'items');
    let revs: Json[] = [];
    store['/api/campaigns/revisions'] = { items: sets.map(s => {
      if (s.campaign_id !== r[1]) return s;
      revs = (s.revisions as Json[]).map(x => (x.id === body.id ? { ...x, done: body.done === true } : x));
      return { ...s, revisions: revs };
    }) };
    for (const k of Object.keys(store)) if (k.startsWith('/api/campaigns/revisions?')) delete store[k]; // 원고 옆 목록은 다시 만든다
    return ok({ revisions: revs });
  }
  return blocked();
}

/** fetch를 감싸 '/api/…'만 예시 응답으로 돌린다(다른 주소는 그대로) */
export function installDemo() {
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.origin);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return real(input, init);
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
    let body: Json = {};
    if (typeof init?.body === 'string') { try { body = JSON.parse(init.body) as Json; } catch { /* 글이 아님 */ } }
    // 원고 옆 수정 요청: 원고 하나 것만
    if (method === 'GET' && url.pathname === '/api/campaigns/revisions' && url.searchParams.get('draft')) {
      const items = list<Json>('/api/campaigns/revisions', 'items').filter(s => s.draft_id === url.searchParams.get('draft'));
      return ok({ items });
    }
    return handle(url, method, body);
  };
}
