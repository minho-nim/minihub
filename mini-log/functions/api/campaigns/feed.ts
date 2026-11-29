import { json, type D1Database, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { FEED_SOURCES, FEED_TTL, parseDinnerQueen, type FeedItem } from '../../_campaignFeed';

// GET /api/campaigns/feed → { items, fetched_at, stale, error? }
// 공개 공고 목록(지금은 디너의여왕). 6시간 안에 읽은 게 있으면 그걸 주고, 지나면 한 번 다시 읽는다(모든 사용자 공용, 개인 정보 없음).
// 주소는 코드에 고정(사용자가 준 주소를 열지 않음). 시험에서는 CAMPAIGN_FEED_BASE 아래 가짜 목록.
const MAX_BYTES = 3 * 1024 * 1024;

async function readList(base: string): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(base, { redirect: 'manual', signal: ctrl.signal, headers: { 'user-agent': 'Mozilla/5.0 (compatible; minilog/1.0; personal blog helper)', accept: 'text/html' } });
    if (res.status !== 200) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) return null;
    return new TextDecoder().decode(buf);
  } catch { return null; } finally { clearTimeout(timer); }
}

/** 내 알림 메일에서 뽑은 공고(본인 것만, 마감 안 지난 것, 최근 순 60개) → 공고 카드 모양 */
async function mailItems(db: D1Database, user: string): Promise<FeedItem[]> {
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const rows = (await db.prepare('SELECT id, source, brand, title, region, provided, apply_by, url FROM minilog_mail_feed WHERE user = ? AND (apply_by IS NULL OR apply_by >= ?) ORDER BY created_at DESC LIMIT 60')
    .bind(user, today).all<{ id: string; source: string; brand: string; title: string; region: string; provided: string; apply_by: string | null; url: string }>()).results;
  return rows.map(r => ({ source: 'mail', from: `메일 · ${r.source}`, id: r.id, url: r.url, title: r.title || r.brand, brand: r.brand, region: r.region, provided: r.provided, tags: [],
    days_left: r.apply_by ? Math.round((Date.parse(`${r.apply_by}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000) : null, applied: null, quota: null }));
}

export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const { db } = auth;
  const mine = await mailItems(db, auth.session.user);
  const row = await db.prepare("SELECT items, fetched_at FROM minilog_feed WHERE source = 'dinnerqueen'").first<{ items: string; fetched_at: number }>();
  let items: FeedItem[] = [];
  try { items = row ? JSON.parse(row.items) as FeedItem[] : []; } catch { items = []; }
  const now = Date.now();
  if (row && now - row.fetched_at < FEED_TTL) return json({ items: [...mine, ...items], fetched_at: row.fetched_at, stale: false });
  const base = typeof ctx.env.CAMPAIGN_FEED_BASE === 'string' && ctx.env.CAMPAIGN_FEED_BASE ? `${ctx.env.CAMPAIGN_FEED_BASE}/taste` : FEED_SOURCES.dinnerqueen.list;
  const html = await readList(base);
  const fresh = html ? parseDinnerQueen(html) : [];
  if (!fresh.length) {
    console.error(`campaign feed dinnerqueen: ${html ? '목록 모양이 바뀌어 읽지 못함' : '열지 못함'}`);
    return json({ items: [...mine, ...items], fetched_at: row?.fetched_at ?? null, stale: true, error: '지금은 새 공고를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.' });
  }
  await db.prepare('INSERT INTO minilog_feed (source, items, fetched_at) VALUES (?, ?, ?) ON CONFLICT(source) DO UPDATE SET items = excluded.items, fetched_at = excluded.fetched_at')
    .bind('dinnerqueen', JSON.stringify(fresh), now).run();
  return json({ items: [...mine, ...fresh], fetched_at: now, stale: false });
};
