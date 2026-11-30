import { json, type D1Database, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { type FeedItem } from '../../_campaignFeed';
import { feedItems } from '../../_feedRefresh';

// GET /api/campaigns/feed → { items, fetched_at, stale, error? }
// 공개 공고 목록(디너의여왕·미블 첫 화면)과 내 알림 메일에서 뽑은 공고. 공개 목록은 6시간에 한 번 다시 읽는다(_feedRefresh).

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
  const mine = await mailItems(auth.db, auth.session.user);
  const { items, fetched_at, failed } = await feedItems(auth.db, ctx.env);
  if (!items.length && failed.length) return json({ items: mine, fetched_at, stale: true, error: '지금은 새 공고를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.' });
  return json({ items: [...mine, ...items], fetched_at, stale: false });
};
