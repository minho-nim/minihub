// 공개 공고 목록 읽기(디너의여왕·미블·스토리앤미디어·리뷰플레이스): 6시간에 한 번, 모든 사용자 공용 캐시(minilog_feed). 개인 정보 없음.
// 주소는 코드에 고정(사용자가 준 주소를 열지 않음). 시험에서는 CAMPAIGN_FEED_BASE 아래 가짜 목록(/taste, /mrblog).
import type { D1Database, HubEnv } from '../../shared/server/d1';
import { FEED_SOURCES, FEED_TTL, parseDinnerQueen, parseMrBlog, parseReviewPlace, parseStoryN, type FeedItem } from './_campaignFeed';

const MAX_BYTES = 3 * 1024 * 1024;
const FEED_RETRY = 3600000; // 막혔을 때 다시 읽기까지 1시간
async function readList(url: string): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, { redirect: 'manual', signal: ctrl.signal, headers: { 'user-agent': 'Mozilla/5.0 (compatible; minilog/1.0; personal blog helper)', accept: 'text/html' } });
    if (res.status !== 200) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_BYTES) return null;
    return new TextDecoder().decode(buf);
  } catch { return null; } finally { clearTimeout(timer); }
}

const SOURCES = [
  { key: 'dinnerqueen', test: '/taste', parse: parseDinnerQueen },
  { key: 'mrblog', test: '/mrblog', parse: parseMrBlog },
  { key: 'storyn', test: '/storyn', parse: parseStoryN },
  { key: 'reviewplace', test: '/reviewplace', parse: parseReviewPlace },
] as const;

/** 모든 출처의 공고. force가 아니면 6시간 안에 읽은 것은 그대로. 한 곳이 막혀도 다른 곳은 보여 준다 */
export async function feedItems(db: D1Database, env: HubEnv, now = Date.now(), force = false): Promise<{ items: FeedItem[]; fetched_at: number | null; failed: string[] }> {
  const items: FeedItem[] = [];
  const failed: string[] = [];
  let oldest: number | null = null;
  const base = typeof env.CAMPAIGN_FEED_BASE === 'string' && env.CAMPAIGN_FEED_BASE ? env.CAMPAIGN_FEED_BASE : '';
  for (const src of SOURCES) {
    const row = await db.prepare('SELECT items, fetched_at FROM minilog_feed WHERE source = ?').bind(src.key).first<{ items: string; fetched_at: number }>();
    let cached: FeedItem[] = [];
    try { cached = row ? JSON.parse(row.items) as FeedItem[] : []; } catch { cached = []; }
    if (row && !force && now - row.fetched_at < FEED_TTL) { items.push(...cached); oldest = Math.min(oldest ?? row.fetched_at, row.fetched_at); continue; }
    const html = await readList(base ? `${base}${src.test}` : FEED_SOURCES[src.key].list);
    const fresh = html ? src.parse(html) : [];
    if (!fresh.length) {
      console.error(`campaign feed ${src.key}: ${html ? '목록 모양이 바뀌어 읽지 못함' : '열지 못함'}`);
      failed.push(FEED_SOURCES[src.key].name);
      items.push(...cached);
      if (row) oldest = Math.min(oldest ?? row.fetched_at, row.fetched_at);
      // 막힌 사이트를 요청마다 다시 두드리지 않게 1시간 뒤에 다시 읽는다(전에 읽은 공고는 그대로 둠)
      await db.prepare('INSERT INTO minilog_feed (source, items, fetched_at) VALUES (?, ?, ?) ON CONFLICT(source) DO UPDATE SET fetched_at = excluded.fetched_at')
        .bind(src.key, JSON.stringify(cached), now - FEED_TTL + FEED_RETRY).run();
      continue;
    }
    // 처음 본 때를 이어 간다(처음 읽는 목록이면 0: 아침 알림에서 한꺼번에 '새 공고'로 세지 않게)
    const prev = new Map(cached.map(i => [i.id, i.seen_at ?? 0]));
    for (const it of fresh) it.seen_at = cached.length ? prev.get(it.id) ?? now : 0;
    await db.prepare('INSERT INTO minilog_feed (source, items, fetched_at) VALUES (?, ?, ?) ON CONFLICT(source) DO UPDATE SET items = excluded.items, fetched_at = excluded.fetched_at')
      .bind(src.key, JSON.stringify(fresh), now).run();
    items.push(...fresh);
    oldest = Math.min(oldest ?? now, now);
  }
  return { items, fetched_at: oldest, failed };
}
