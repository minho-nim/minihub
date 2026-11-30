// 체험단 자동 찾기(시안 3A·3C): 미블 첫 화면 공개 카드 읽기, 출처별 6시간 캐시, '처음 본 때', 아침 알림의 '내 조건 새 공고'
import { expect, test } from '@playwright/test';
import { fakeD1 } from './fakeD1';
import { ensureHubSchema } from '../../shared/server/schema';
import { parseMrBlog } from '../functions/_campaignFeed';
import { feedItems } from '../functions/_feedRefresh';
import { buildBrief, newFeedFor } from '../functions/_brief';
import type { HubEnv } from '../../shared/server/d1';

const card = (id: string, area: string, brand: string, desc: string, dday: string, cnt = '<span class="current">신청 <strong>1,508명</strong></span> / 모집 5명', sns = 'blog') =>
  `<a href="https://www.mrblog.net/campaigns/${id}" class="campaign_item"><div class="thumb"><img src="x"></div><div class="txt"><span class="area"><span class="sns_icon ${sns}"></span> ${area} </span><strong class="subject">${brand}</strong><p class="desc"> ${desc} </p><div class="status"><span class="d_day"> ${dday} </span><div class="count">${cnt} </div></div></div></a>`;

test('미블 첫 화면 카드 읽기: 지역·배송·업체·제공·D-n·신청/모집, 같은 공고 한 번, 꺾쇠 지움, 모양이 바뀌면 빈 목록', () => {
  const html = card('11', '잠실역', '성수 빵집 &lt;b&gt;', '소금빵 2개', 'D-3') + card('11', '중복', 'x', 'x', 'D-1')
    + card('12', '배송', '그린잇', '붕어빵 or 슈크림', 'D-Day', '<span class="current">신청 <strong>508명</strong></span> / 모집 10명', 'instagram');
  const items = parseMrBlog(html);
  expect(items.map(i => i.id)).toEqual(['mb-11', 'mb-12']);
  expect(items[0]).toMatchObject({ source: 'mrblog', from: '미블', brand: '성수 빵집 b', region: '잠실역', provided: '소금빵 2개', days_left: 3, applied: 1508, quota: 5, url: 'https://www.mrblog.net/campaigns/11', tags: ['방문'] });
  expect(items[1]).toMatchObject({ region: '', days_left: 0, applied: 508, quota: 10, tags: ['배송', '인스타'] });
  expect(parseMrBlog('<html>로그인이 필요합니다</html>')).toEqual([]);
});

test('공개 목록 캐시: 출처마다 6시간, 한 곳이 막혀도 다른 곳은 보이고, 처음 읽은 목록은 새 공고로 세지 않음 → 다음에 나온 공고만 새 공고', async () => {
  const db = fakeD1();
  await ensureHubSchema(db);
  const pages: Record<string, string> = {
    'http://feed.test/taste': '<a class="qz-dq-card__link" href="/taste/1" title="[서울 성수] 구름베이커리 신청하기"></a><p class="qz-caption-kr x ellipsis w">빵</p><p>3</p><p>일 남음</p>',
    'http://feed.test/mrblog': card('21', '성수역', '성수 카페', '음료', 'D-5'),
  };
  const calls: string[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (u: string) => { calls.push(String(u)); const body = pages[String(u)]; return new Response(body ?? 'nope', { status: body ? 200 : 404, headers: { 'content-type': 'text/html' } }); }) as typeof fetch;
  try {
    const env = { CAMPAIGN_FEED_BASE: 'http://feed.test' } as HubEnv;
    const t0 = Date.parse('2026-11-30T00:00:00Z');
    const first = await feedItems(db, env, t0);
    expect(first.items.map(i => i.id).sort()).toEqual(['1', 'mb-21']);
    expect(first.items.every(i => i.seen_at === 0)).toBe(true);
    // 6시간 안에는 다시 열지 않는다
    await feedItems(db, env, t0 + 3600000);
    expect(calls.length).toBe(2);
    // 7시간 뒤: 새 공고 하나 추가, 미블은 막힘(전에 읽은 것은 그대로 보임)
    pages['http://feed.test/mrblog'] = '<html>점검 중</html>';
    pages['http://feed.test/taste'] += '<a class="qz-dq-card__link" href="/taste/2" title="[서울 성수] 새 카페 신청하기"></a><p>5</p><p>일 남음</p>';
    const t1 = t0 + 7 * 3600000;
    const second = await feedItems(db, env, t1);
    expect(second.failed).toEqual(['미블']);
    expect(second.items.find(i => i.id === '2')?.seen_at).toBe(t1);
    expect(second.items.find(i => i.id === '1')?.seen_at).toBe(0);
    expect(second.items.some(i => i.id === 'mb-21')).toBe(true);
    // 아침 알림: 조건을 안 정했으면 알리지 않음 → 성수로 정하면 새 공고 1개, 제외 품목이면 빠짐, 담았으면 빠짐
    expect(await newFeedFor(db, 'C', t1)).toEqual([]);
    await db.prepare("INSERT INTO minilog_prefs (user, structure, campaign_finder, updated_at) VALUES ('C', 'basic', ?, 1)").bind(JSON.stringify({ region: '성수', topic: '' })).run();
    expect((await newFeedFor(db, 'C', t1)).map(i => i.id)).toEqual(['2']);
    const brief = await buildBrief(db, 'C', t1);
    expect(brief.items.find(i => i.kind === 'feed')).toMatchObject({ title: '내 조건 새 공고 1개', target: 'campaigns' });
    await db.prepare("UPDATE minilog_prefs SET campaign_excludes = ? WHERE user = 'C'").bind(JSON.stringify({ groups: [], words: ['카페'] })).run();
    expect(await newFeedFor(db, 'C', t1)).toEqual([]);
    await db.prepare("UPDATE minilog_prefs SET campaign_excludes = NULL WHERE user = 'C'").run();
    await db.prepare("INSERT INTO minilog_campaigns (id, user, kind, brand, title, status, source_url, created_at, updated_at) VALUES ('c1', 'C', 'sponsor', '새 카페', '', 'interested', 'https://dinnerqueen.net/taste/2', 1, 1)").run();
    expect(await newFeedFor(db, 'C', t1)).toEqual([]);
    // 하루가 지나면 더는 '새' 공고가 아니다
    await db.prepare("DELETE FROM minilog_campaigns WHERE id = 'c1'").run();
    expect(await newFeedFor(db, 'C', t1 + 25 * 3600000)).toEqual([]);
  } finally { globalThis.fetch = realFetch; }
});
