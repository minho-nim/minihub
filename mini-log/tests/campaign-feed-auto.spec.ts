// 체험단 자동 찾기(시안 3A·3C): 미블 첫 화면 공개 카드 읽기, 출처별 6시간 캐시, '처음 본 때', 아침 알림의 '내 조건 새 공고'
import { expect, test } from '@playwright/test';
import { fakeD1 } from './fakeD1';
import { ensureHubSchema } from '../../shared/server/schema';
import { parseMrBlog, parseReviewPlace, parseStoryN } from '../functions/_campaignFeed';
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
    expect(first.failed).toEqual(['스토리앤미디어', '리뷰플레이스']); // 시험 서버에 없는 곳
    // 6시간 안에는 다시 열지 않는다(막힌 곳도 1시간 안에는 다시 안 두드림)
    await feedItems(db, env, t0 + 30 * 60000);
    expect(calls.length).toBe(4);
    // 7시간 뒤: 새 공고 하나 추가, 미블은 막힘(전에 읽은 것은 그대로 보임)
    pages['http://feed.test/mrblog'] = '<html>점검 중</html>';
    pages['http://feed.test/taste'] += '<a class="qz-dq-card__link" href="/taste/2" title="[서울 성수] 새 카페 신청하기"></a><p>5</p><p>일 남음</p>';
    const t1 = t0 + 7 * 3600000;
    const second = await feedItems(db, env, t1);
    expect(second.failed).toEqual(['미블', '스토리앤미디어', '리뷰플레이스']);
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

test('스토리앤미디어 목록·리뷰플레이스 첫 화면 카드 읽기: 지역·종류·D-n·신청/모집, 상세 주소', () => {
  const sn = (id: string, name: string, dday: string) => `<li><div class="box"><div class="thumb"><a href="review_campaign.php?cp_id=${id}"><img src="x"></a></div><a href="review_campaign.php?cp_id=${id}"> <div class="it_info"> <div class="top_info"> <div class="sns_info"> <span class="sns nclip">N클립</span> </div> <div class="option2"> <span>방문형</span> </div> </div> <span class="it_name">${name}</span> <span class="it_description">네이버 클립 체험단</span> <div class="option"> <span class="dday">${dday}</span> <span>신청 1,204 / 모집<b class="point_color4">10</b></span> </div> </div> </a></div></li>`;
  const items = parseStoryN(sn('1795755944', '[경기 김포] 아구어 구래점', 'D-Day 3') + sn('1795755944', '중복', 'D-Day') + sn('17', '[배송] 겨울 담요', 'D-Day'));
  expect(items.map(i => i.id)).toEqual(['sn-1795755944', 'sn-17']);
  expect(items[0]).toMatchObject({ from: '스토리앤미디어', region: '경기 김포', brand: '아구어 구래점', provided: '네이버 클립 체험단', days_left: 3, applied: 1204, quota: 10, url: 'https://www.storyn.kr/review_campaign.php?cp_id=1795755944', tags: ['방문', '클립'] });
  expect(items[1]).toMatchObject({ region: '', brand: '겨울 담요', days_left: 0 });
  const rp = (id: string, tit: string, date: string) => `<div class='item'><a href='/pr/?id=${id}&rp_apply_refresh=x'><div class='img'><img src="y"></div><div class='item_info'><div class='sns_icon'><div class='blog_icon'><svg><path d="M0"/></svg></div></div><div class='txt_wrap'><p class='tit'>${tit}</p><p class='txt'>사과즙 100ml *30포</p></div><div class='date_wrap'><p class='date'><em class='d_ico'>D</em> - ${date}</p><div class='num'><p>신청 1870<span> / 10명</span></p></div></div></div></a></div>`;
  const r = parseReviewPlace(rp('322537', '[블로그] 껍질째 그대로! 100% 사과즙', '1') + rp('5', '[서울 강남][블로그] 강남 파스타', 'Day'));
  expect(r[0]).toMatchObject({ id: 'rp-322537', from: '리뷰플레이스', brand: '껍질째 그대로! 100% 사과즙', region: '', days_left: 1, applied: 1870, quota: 10, url: 'https://www.reviewplace.co.kr/pr/?id=322537', tags: ['블로그'] });
  expect(r[1]).toMatchObject({ region: '서울 강남', days_left: 0, tags: ['블로그', '방문'] });
  expect(parseStoryN('<html>바뀐 모양</html>')).toEqual([]);
  expect(parseReviewPlace('<html>바뀐 모양</html>')).toEqual([]);
});
