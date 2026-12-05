// 녹음 알림 장소 찾기: 이름·주소로 좌표를 찾는다(OpenStreetMap Nominatim, 무료. 사용 규칙: 초당 1번 이하·앱 이름 밝히기).
// 로그인한 사람만, 검색어는 저장하지 않는다. 결과는 이름·주소·좌표만 칸마다 검사해 돌려준다.
import { json, ensureSchema, spaceFor, blocked, recordFailure, tooManyResponse, type Context, type Env } from '../_lib';

interface GeoEnv extends Env { GEO_TEST_BASE?: string }
const BASE = 'https://nominatim.openstreetmap.org';
let last = 0;

export const onRequestGet = async ({ request, env }: Context): Promise<Response> => {
  if (!env.DB) return json({ error: '서버 동기화가 아직 설정되지 않았습니다.' }, 503);
  await ensureSchema(env.DB);
  if (await blocked(env.DB, request)) return tooManyResponse();
  if (!(await spaceFor(request, env))) { await recordFailure(env.DB, request); return json({ error: '로그인(동기화)한 뒤에 장소를 찾을 수 있어요.' }, 401); }
  const q = (new URL(request.url).searchParams.get('q') ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 100);
  if (q.length < 2) return json({ error: '장소 이름이나 주소를 두 글자 넘게 적어 주세요.' }, 400);
  const wait = 1100 - (Date.now() - last);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  last = Date.now();
  const test = (env as GeoEnv).GEO_TEST_BASE;
  const base = typeof test === 'string' && /^http:\/\/127\.0\.0\.1:\d+$/.test(test) ? test : BASE;
  const url = `${base}/search?format=jsonv2&limit=5&countrycodes=kr&accept-language=ko&q=${encodeURIComponent(q)}`;
  let raw: unknown;
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'minially-record/1.0 (+https://minially.pages.dev)', accept: 'application/json' }, redirect: 'manual', signal: AbortSignal.timeout(8000) });
    if (!res.ok) return json({ error: '장소 찾기가 잠시 안 돼요. 조금 뒤 다시 해 주세요.' }, 502);
    raw = await res.json();
  } catch { return json({ error: '장소 찾기가 잠시 안 돼요. 조금 뒤 다시 해 주세요.' }, 502); }
  const text = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, max) : '';
  const items = (Array.isArray(raw) ? raw : []).slice(0, 5).map((r: Record<string, unknown>) => {
    const lat = Number(r.lat), lng = Number(r.lon);
    const address = text(r.display_name, 160);
    return { name: text(r.name, 60) || address.split(',')[0]?.trim() || q, address, lat, lng };
  }).filter(r => Number.isFinite(r.lat) && Number.isFinite(r.lng) && Math.abs(r.lat) <= 90 && Math.abs(r.lng) <= 180);
  return json({ items });
};
