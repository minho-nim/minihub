import { json, readJson, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { minialySpace } from '../../../../shared/server/aiLink';
import { readAutoPick, readExcludes } from '../../../src/campaignRules';

// 체험단 계획 자료(시안 3AB·4B·5AB) — 본인 것만.
// GET → { excludes, finder, auto, posted_days, writing, busy_days, progress } · PUT { excludes?, finder?, auto? } → 저장
/** 체험단 찾기 지역·분야(아침 '새 공고' 알림에 씀): 30자까지, 꺾쇠·제어 문자 빼고 */
const readFinder = (v: unknown) => {
  const o = (v ?? {}) as Record<string, unknown>;
  const t = (x: unknown) => typeof x === 'string' ? x.replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 30) : '';
  return { region: t(o.region), topic: t(o.topic) };
};
const kst = (ms: number) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10);

export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const { db, session: { user } } = auth;
  const now = Date.now(), from = kst(now - 63 * 86400000), until = kst(now + 120 * 86400000);
  const pref = await db.prepare('SELECT campaign_excludes, campaign_finder, campaign_auto FROM minilog_prefs WHERE user = ?').bind(user).first<{ campaign_excludes: string | null; campaign_finder: string | null; campaign_auto: string | null }>();
  let finder = { region: '', topic: '' };
  try { finder = readFinder(JSON.parse(pref?.campaign_finder ?? 'null')); } catch { /* 기본값 */ }
  let excludes = readExcludes(null);
  let auto = readAutoPick(null);
  try { auto = readAutoPick(JSON.parse(pref?.campaign_auto ?? 'null')); } catch { /* 기본값 */ }
  try { excludes = readExcludes(JSON.parse(pref?.campaign_excludes ?? 'null')); } catch { /* 기본값 */ }
  // 평소 속도: 블로그 글(RSS)과 미니로그에서 게시 완료로 한 원고(같은 날 같은 글이 겹칠 수 있어 블로그 글이 있으면 그것만)
  const posts = await db.prepare('SELECT published_on FROM minilog_posts WHERE user = ? AND published_on >= ?').bind(user, from).all<{ published_on: string }>();
  const drafts = await db.prepare("SELECT published_at FROM minilog_drafts WHERE user = ? AND status = 'published' AND published_at >= ?").bind(user, now - 63 * 86400000).all<{ published_at: number }>();
  const posted_days = posts.results.length ? posts.results.map(r => r.published_on.slice(0, 10)) : drafts.results.map(r => kst(r.published_at));
  const writing = (await db.prepare("SELECT COUNT(*) AS n FROM minilog_drafts WHERE user = ? AND status = 'draft' AND updated_at >= ? AND trim(body) != ''").bind(user, now - 7 * 86400000).first<{ n: number }>())?.n ?? 0;
  // 일정 있는 날: 미니어리 일정(같은 계정의 동기화 공간) + 협찬 방문일
  const busy = new Set<string>();
  const space = minialySpace(ctx.env, user);
  if (space) {
    const rows = await db.prepare("SELECT json_extract(data, '$.date') AS d, json_extract(data, '$.endDate') AS e FROM sync_records WHERE space = ? AND store = 'schedules' AND data IS NOT NULL AND json_extract(data, '$.date') <= ? AND COALESCE(json_extract(data, '$.endDate'), json_extract(data, '$.date')) >= ? LIMIT 500")
      .bind(space, until, kst(now)).all<{ d: string; e: string | null }>().catch(() => ({ results: [] as { d: string; e: string | null }[] }));
    for (const r of rows.results) {
      if (typeof r.d !== 'string') continue;
      for (let t = Date.parse(r.d + 'T00:00:00Z'), end = Date.parse((r.e ?? r.d) + 'T00:00:00Z'), n = 0; t <= end && n < 31; t += 86400000, n++) busy.add(new Date(t).toISOString().slice(0, 10));
    }
  }
  // 진행 중 협찬의 원고 진행(가이드 조건 대비)
  const camps = await db.prepare("SELECT c.id, c.guide, d.body, d.hashtags, d.id AS draft_id FROM minilog_campaigns c JOIN minilog_drafts d ON d.id = c.draft_id AND d.user = c.user WHERE c.user = ? AND c.status = 'in_progress' AND c.guide IS NOT NULL LIMIT 50")
    .bind(user).all<{ id: string; guide: string; body: string; hashtags: string; draft_id: string }>();
  const progress: Record<string, unknown> = {};
  for (const c of camps.results) {
    let g: { min_photos?: number | null; min_chars?: number | null; hashtags?: string[]; visit_on?: string | null } = {};
    try { g = JSON.parse(c.guide) ?? {}; } catch { continue; }
    if (typeof g.visit_on === 'string') busy.add(g.visit_on);
    const photos = (await db.prepare('SELECT COUNT(*) AS n FROM minilog_photos WHERE user = ? AND draft_id = ?').bind(user, c.draft_id).first<{ n: number }>())?.n ?? 0;
    const tags = new Set(c.hashtags.split('\n').map(t => t.replace(/^#/, '').replace(/\s/g, '').toLowerCase()).filter(Boolean));
    const want = (Array.isArray(g.hashtags) ? g.hashtags : []).filter((t): t is string => typeof t === 'string');
    progress[c.id] = { photos, chars: c.body.replace(/\s/g, '').length, tags_ok: want.filter(t => tags.has(t.replace(/^#/, '').replace(/\s/g, '').toLowerCase())).length, tags_total: want.length,
      min_photos: typeof g.min_photos === 'number' ? g.min_photos : null, min_chars: typeof g.min_chars === 'number' ? g.min_chars : null };
  }
  return json({ excludes, finder, auto, posted_days, writing, busy_days: [...busy].sort(), progress });
};

export const onRequestPut = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const body = await readJson(ctx.request);
  const out: Record<string, unknown> = {};
  if (body?.excludes !== undefined) {
    if (!body.excludes || typeof body.excludes !== 'object') return json({ error: '제외 품목 형식이 올바르지 않아요.' }, 400);
    const excludes = readExcludes(body.excludes);
    await auth.db.prepare("INSERT INTO minilog_prefs (user, structure, campaign_excludes, updated_at) VALUES (?, 'basic', ?, ?) ON CONFLICT(user) DO UPDATE SET campaign_excludes = excluded.campaign_excludes, updated_at = excluded.updated_at")
      .bind(auth.session.user, JSON.stringify(excludes), Date.now()).run();
    out.excludes = excludes;
  }
  if (body?.finder !== undefined) {
    if (!body.finder || typeof body.finder !== 'object') return json({ error: '지역·분야 형식이 올바르지 않아요.' }, 400);
    const finder = readFinder(body.finder);
    await auth.db.prepare("INSERT INTO minilog_prefs (user, structure, campaign_finder, updated_at) VALUES (?, 'basic', ?, ?) ON CONFLICT(user) DO UPDATE SET campaign_finder = excluded.campaign_finder, updated_at = excluded.updated_at")
      .bind(auth.session.user, JSON.stringify(finder), Date.now()).run();
    out.finder = finder;
  }
  if (body?.auto !== undefined) {
    const a = body.auto as Record<string, unknown> | null;
    if (!a || typeof a !== 'object' || typeof a.on !== 'boolean' || ![3, 5, 10].includes(a.per_day as number)) return json({ error: '자동 담기 설정이 올바르지 않아요.' }, 400);
    const auto = readAutoPick(a);
    await auth.db.prepare("INSERT INTO minilog_prefs (user, structure, campaign_auto, updated_at) VALUES (?, 'basic', ?, ?) ON CONFLICT(user) DO UPDATE SET campaign_auto = excluded.campaign_auto, updated_at = excluded.updated_at")
      .bind(auth.session.user, JSON.stringify(auto), Date.now()).run();
    out.auto = auto;
  }
  if (!Object.keys(out).length) return json({ error: '바꿀 설정이 없어요.' }, 400);
  return json(out);
};
