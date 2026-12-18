// 시험용 가짜 Gemini 서버(실제 Google API·크레딧을 쓰지 않음).
// 사용: node mock-gemini.mjs <port>. 받은 글에 "RATE-LIMIT"가 있으면 429, "QUOTA-OVER"면 하루 한도 초과,
// "OVERLOAD-ONCE"면 처음 한 번만 503(다시 부르기 시험), "OVERLOAD-ALWAYS"면 계속 503, "BAD-REQUEST"면 400을 흉내 낸다.
import { createServer } from 'node:http';
import { deflateSync } from 'node:zlib';
import { createHmac } from 'node:crypto';

const port = Number(process.argv[2] ?? 8899);
const overloadedOnce = new Set(); // 'OVERLOAD-ONCE' 글은 처음 한 번만 503
const pushLog = [];
let coupangCalls = 0; // 쿠팡 검색 부른 횟수(1시간 저장 시험)
createServer((req, res) => {
  let raw = '';
  req.on('data', chunk => { raw += chunk; });
  req.on('end', () => {
    const send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (req.url === '/health') return send(200, { ok: true });
    // 웹 푸시 흉내: /push/<이름>에 온 요청(머리만)을 기록, /push/gone-*은 410(구독 끝남), GET /push-log로 본다
    const push = (req.url ?? '').match(/^\/push\/([\w-]+)$/);
    if (push && req.method === 'POST') { pushLog.push({ id: push[1], authorization: req.headers.authorization ?? '', ttl: req.headers.ttl ?? '', length: raw.length }); return send(push[1].startsWith('gone') ? 410 : 201, {}); }
    if (req.url === '/push-log') return send(200, pushLog);
    // 오픈스트리트맵(Nominatim) 장소 찾기 흉내: q에 '없는곳'이 있으면 빈 목록
    if ((req.url ?? '').startsWith('/search?')) {
      const q = new URL(req.url, 'http://x').searchParams.get('q') ?? '';
      if (q.includes('없는곳')) return send(200, []);
      return send(200, [{ name: '시험 회의실', display_name: '시험 회의실, 서울 중구, 대한민국', lat: '37.5665', lon: '126.9780' }]);
    }
    // 구글 캘린더 iCal 흉내(미니어리 '구글 캘린더에서 가져오기' 시험): 다가오는 일정 2개(하나는 반복)와 지난 일정 하나
    if (req.url === '/dq/taste') { // 디너의여왕 공개 목록 흉내(3개, 꺾쇠 글자는 서버가 지움)
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return res.end('<html><body><div class="qz-dq-card"><a class="qz-dq-card__link opa-hover" href="/taste/9001" title="[서울 성수][릴스] 구름베이커리 성수점 신청하기"><div class="qz-dq-card__badge-row"><p><strong>방문</strong></p></div></a><div class="qz-dq-card__text"><p class="qz-caption-kr color-placeholder"><span>맛집</span></p><p class="qz-body2-kr ellipsis">[서울 성수][릴스] 구름베이커리 성수점</p><p class="qz-caption-kr color-placeholder ellipsis w-500">2인 소금빵 세트 30,000원 상당</p><p><strong>3</strong><span>일 남음</span></p><p>신청 <strong>12</strong>/<span>5</span></p></div></div><div class="qz-dq-card"><a class="qz-dq-card__link opa-hover" href="/taste/9002" title="[이탈리코] 캡슐커피머신 신청하기"><div class="qz-dq-card__badge-row"><p><strong>배송</strong></p></div></a><div class="qz-dq-card__text"><p class="qz-caption-kr color-placeholder"><span>생활</span></p><p class="qz-body2-kr ellipsis">[이탈리코] 캡슐커피머신</p><p class="qz-caption-kr color-placeholder ellipsis w-500">캡슐커피머신 1대 &amp; 캡슐 2박스</p><p><strong>7</strong><span>일 남음</span></p><p>신청 <strong>150</strong>/<span>10</span></p></div></div><div class="qz-dq-card"><a class="qz-dq-card__link opa-hover" href="/taste/9003" title="[부산 해운대] 바다 카페 &lt;script&gt; 신청하기"><div class="qz-dq-card__badge-row"><p><strong>방문</strong></p></div></a><div class="qz-dq-card__text"><p class="qz-caption-kr color-placeholder"><span>카페</span></p><p class="qz-body2-kr ellipsis">[부산 해운대] 바다 카페 &lt;script&gt;</p><p class="qz-caption-kr color-placeholder ellipsis w-500">음료 2잔</p><p><strong>1</strong><span>일 남음</span></p><p>신청 <strong>4</strong>/<span>3</span></p></div></div></body></html>');
    }
    // 쿠팡 파트너스 공식 API 흉내: 서명 머리 모양 확인, 'badkey00'이면 401, 쿠팡이 아닌 주소 하나 섞어 서버가 거르는지 본다
    if ((req.url ?? '').startsWith('/v2/providers/affiliate_open_api/apis/openapi/products/search')) {
      coupangCalls++;
      const authz = String(req.headers.authorization ?? '');
      if (!/^CEA algorithm=HmacSHA256, access-key=[A-Za-z0-9-]+, signed-date=\d{6}T\d{6}Z, signature=[0-9a-f]{64}$/.test(authz) || authz.includes('access-key=badkey00')) return send(401, { rCode: '401', rMessage: 'Unauthorized' });
      return send(200, { rCode: '0', rMessage: '', data: { landingUrl: 'https://link.coupang.com/a/x', productData: [
        { productId: 1, productName: '소금빵 틀 6구 <b>', productPrice: 12900, productUrl: 'https://link.coupang.com/re/AFFSDP?pageKey=1', isRocket: true, categoryName: '주방용품' },
        { productId: 2, productName: '가짜 상품', productPrice: 1, productUrl: 'https://evil.example/x', isRocket: false, categoryName: '' },
      ] } });
    }
    if (req.url === '/__coupang-calls') return send(200, { calls: coupangCalls });
    // 본 공고 담기(시안 1B): 공개 공고 페이지 흉내 · 로그인 페이지로 보내는 공고
    if ((req.url ?? '').startsWith('/campaign/open.html')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return res.end('<html><head><meta property="og:site_name" content="무신사"><meta property="og:title" content="겨울 머플러 체험단 &amp; 후기 이벤트"><meta name="description" content="머플러 1개 제공 · 사진 5장 이상"><title>무시</title></head><body><p>모집기간 2026.11.20 ~ 2099.12.05</p><p>발표 2099.12.08</p></body></html>');
    }
    if (req.url === '/campaign/login') { res.writeHead(302, { location: 'http://10.0.0.1/login' }); return res.end(); }
    if (req.url === '/ics/basic.ics') {
      const d = days => new Date(Date.now() + 9 * 3600000 + days * 86400000).toISOString().slice(0, 10).replace(/-/g, '');
      res.writeHead(200, { 'content-type': 'text/calendar; charset=utf-8' });
      return res.end(['BEGIN:VCALENDAR', 'VERSION:2.0',
        'BEGIN:VEVENT', 'UID:g1@google.com', `DTSTART;TZID=Asia/Seoul:${d(3)}T150000`, `DTEND;TZID=Asia/Seoul:${d(3)}T160000`, 'SUMMARY:구글 치과 예약', 'LOCATION:밝은미소치과', 'END:VEVENT',
        'BEGIN:VEVENT', 'UID:g2@google.com', `DTSTART;TZID=Asia/Seoul:${d(1)}T070000`, 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE', 'SUMMARY:구글 아침 수영', 'END:VEVENT',
        'BEGIN:VEVENT', 'UID:g3@google.com', `DTSTART;TZID=Asia/Seoul:${d(-10)}T090000`, 'SUMMARY:지난 구글 일정', 'END:VEVENT',
        'END:VCALENDAR', ''].join('\r\n'));
    }
    // 사진 찾아오기 흉내: 무료 사진(Openverse) · 네이버 이미지 · 그림 파일(/img/*.png, 단색 PNG)
    if ((req.url ?? '').startsWith('/img/')) {
      const color = (req.url ?? '').includes('blue') ? [40, 60, 200] : [200, 90, 40];
      const w = 48, h = 36, row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { row[1 + x * 3] = color[0]; row[2 + x * 3] = color[1]; row[3 + x * 3] = color[2]; }
      const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
      const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
      const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
      const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk('IEND', Buffer.alloc(0))]);
      res.writeHead(200, { 'content-type': 'image/png' }); return res.end(png);
    }
    if ((req.url ?? '').startsWith('/v1/images/')) {
      const base = `http://127.0.0.1:${port}`;
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ results: [
        { id: 'ov1', title: '소금빵 사진', url: `${base}/img/orange.png`, thumbnail: `${base}/img/orange.png`, foreign_landing_url: 'https://example.org/photo/ov1', creator: '김사진', license: 'by', license_version: '4.0', provider: 'flickr', width: 48, height: 36 },
        { id: 'ov2', title: '파란 하늘', url: `${base}/img/blue.png`, thumbnail: `${base}/img/blue.png`, foreign_landing_url: 'https://example.org/photo/ov2', creator: '', license: 'cc0', license_version: '1.0', provider: 'wikimedia', width: 48, height: 36 },
        { id: 'ov3', title: '내부 주소', url: 'http://10.0.0.1/x.png', thumbnail: 'http://10.0.0.1/x.png' },
      ] }));
    }
    if ((req.url ?? '').startsWith('/search/v1/image')) {
      if (req.headers['x-ncp-apigw-api-key-id'] !== 'test-id' || req.headers['x-ncp-apigw-api-key'] !== 'test-secret') { res.writeHead(401); return res.end('{}'); }
      const base = `http://127.0.0.1:${port}`;
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ items: [{ title: '<b>소금빵</b> 가게', link: `${base}/img/orange.png`, thumbnail: `${base}/img/orange.png`, sizewidth: '48', sizeheight: '36' }] }));
    }
    // 네이버 검색광고 키워드 도구 흉내(/keywordstool, K-A·K-B): 고객 1234567·액세스 test-access-key·비밀 test-secret-key 서명만 통과
    if ((req.url ?? '').startsWith('/keywordstool')) {
      const ts = String(req.headers['x-timestamp'] ?? '');
      const sig = createHmac('sha256', 'test-secret-key').update(`${ts}.GET./keywordstool`).digest('base64');
      if (req.headers['x-api-key'] !== 'test-access-key' || req.headers['x-customer'] !== '1234567' || req.headers['x-signature'] !== sig) { res.writeHead(403); return res.end('{}'); }
      const hints = (new URL(req.url, 'http://x').searchParams.get('hintKeywords') ?? '').split(',').filter(Boolean);
      const months = { 성수브런치: [4000, 20000], 성수오르는브런치: [100, 1900], 성수브런치주차: [50, 950], 성수아이랑브런치: ['< 10', 300] };
      const related = [['성수베이글', 2000, 10000], ['성수카페추천', 9000, 36000], ['성수디저트', 1000, 7000], ['성수디저트카페', 500, 2500], ['성수맛집', 100000, 400000], ['성수팝업', 50, 250], ['성수소금빵', '< 10', '< 10']];
      const list = [...hints.map(h => [h, ...(months[h] ?? ['< 10', '< 10'])]), ...(hints.includes('성수브런치') ? related : [])]
        .map(([relKeyword, monthlyPcQcCnt, monthlyMobileQcCnt]) => ({ relKeyword, monthlyPcQcCnt, monthlyMobileQcCnt }));
      return send(200, { keywordList: list });
    }
    // 블로그 검색 최신순(sort=date, K-A 새 글 수): '카페추천'은 이틀에 100개(더 있음), '디저트'는 닷새에 100개, '베이글'은 30일에 30개, 나머지는 60일에 40개
    if ((req.url ?? '').startsWith('/search/v1/blog') && new URL(req.url, 'http://x').searchParams.get('sort') === 'date') {
      if (req.headers['x-ncp-apigw-api-key-id'] !== 'test-id' || req.headers['x-ncp-apigw-api-key'] !== 'test-secret') { res.writeHead(401); return res.end('{}'); }
      const q = (new URL(req.url, 'http://x').searchParams.get('query') ?? '').replace(/\s/g, '');
      if (q.includes('없는말')) return send(200, { total: 0, items: [] });
      const [n, days, total] = q.includes('카페추천') ? [100, 2, 50000] : q.includes('디저트') && !q.includes('카페') ? [100, 5, 9000] : q.includes('베이글') ? [30, 30, 30] : [40, 60, 40];
      const ymd = ms => new Date(ms + 9 * 3600000).toISOString().slice(0, 10).replace(/-/g, '');
      const items = Array.from({ length: n }, (_, i) => ({ title: `${q} 글 ${i}`, link: `https://blog.naver.com/test/d${i}`, bloggername: 'b', postdate: ymd(Date.now() - Math.floor((i * days) / n) * 86400000) }));
      return send(200, { total, items });
    }
    // 네이버 블로그 검색 흉내(/search/v1/blog): 상위 글 참고(시안 ⑤A)
    if ((req.url ?? '').startsWith('/search/v1/blog')) {
      if (req.headers['x-ncp-apigw-api-key-id'] !== 'test-id' || req.headers['x-ncp-apigw-api-key'] !== 'test-secret') { res.writeHead(401); return res.end('{}'); }
      const items = ['성수 <b>소금빵</b> 맛집 웨이팅 꿀팁', '<b>소금빵</b> 맛집 성수 웨이팅 후기 &amp; 가격', '성수 <b>소금빵</b> 가격 정리', '소금빵 성수 주차 정보'].map((t, i) => ({ title: t, link: i === 3 ? 'http://bad.example/x' : `https://blog.naver.com/test/${i}`, bloggername: `블로거${i}`, postdate: '20261120', description: `줄이 길었지만 <b>소금빵</b>이 맛있었어요 ${i}` }));
      // total: 검색어에 '없는말'이 있으면 0(키워드 고르기에서 'AI 제안'으로 남는지 본다), 아니면 82,000
      const query = new URL(req.url, 'http://x').searchParams.get('query') ?? '';
      res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(query.includes('없는말') ? { total: 0, items: [] } : { total: 82000, items }));
    }
    // 네이버 검색어 트렌드 흉내(/search-trend/v1/search): 키 test-id·test-secret만 통과. '오르는'이 들어간 주제는 오르는 모양
    if ((req.url ?? '') === '/search-trend/v1/search') {
      if (req.headers['x-ncp-apigw-api-key-id'] !== 'test-id' || req.headers['x-ncp-apigw-api-key'] !== 'test-secret') { res.writeHead(401, { 'content-type': 'application/json' }); return res.end('{"errorMessage":"Authentication Failed"}'); }
      globalThis.__trendCalls = (globalThis.__trendCalls ?? 0) + 1;
      const q = JSON.parse(raw || '{}');
      const results = (q.keywordGroups ?? []).map(g => ({ title: g.groupName, keywords: g.keywords, data: Array.from({ length: 12 }, (_, i) => ({ period: `2026-09-${String(i + 1).padStart(2, '0')}`, ratio: g.groupName.includes('오르는') ? 10 + i * 8 : 50 })) }));
      res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ startDate: q.startDate, endDate: q.endDate, timeUnit: q.timeUnit, results }));
    }
    if ((req.url ?? '') === '/__trend-calls') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ calls: globalThis.__trendCalls ?? 0 })); }
    // 네이버 캘린더 CalDAV 흉내(/caldav): 아이디 c-test·비밀번호 app-pass만 통과. 캘린더 '내 캘린더'·'가족'
    if ((req.url ?? '').startsWith('/caldav')) {
      if (req.headers.authorization !== `Basic ${Buffer.from('c-test:app-pass').toString('base64')}`) { res.writeHead(401); return res.end(); }
      const d = days => new Date(Date.now() + 9 * 3600000 + days * 86400000).toISOString().slice(0, 10).replace(/-/g, '');
      const xml = body => { res.writeHead(207, { 'content-type': 'application/xml; charset=utf-8' }); res.end(`<?xml version="1.0" encoding="UTF-8"?><D:multistatus xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav">${body}</D:multistatus>`); };
      const ev = (uid, lines) => `<D:response><D:href>/caldav/c-test/calendar/${uid}.ics</D:href><D:propstat><D:prop><C:calendar-data>${['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `UID:${uid}`, ...lines, 'END:VEVENT', 'END:VCALENDAR'].join('&#13;\n').replace(/&(?!#13;)/g, '&amp;')}</C:calendar-data></D:prop></D:propstat></D:response>`;
      const u = req.url;
      if (req.method === 'PROPFIND' && u === '/caldav/') return xml('<D:response><D:href>/caldav/</D:href><D:propstat><D:prop><D:current-user-principal><D:href>/caldav/c-test/</D:href></D:current-user-principal></D:prop></D:propstat></D:response>');
      if (req.method === 'PROPFIND' && u === '/caldav/c-test/' && raw.includes('calendar-home-set')) return xml('<D:response><D:href>/caldav/c-test/</D:href><D:propstat><D:prop><C:calendar-home-set><D:href>/caldav/c-test/calendar/</D:href></C:calendar-home-set></D:prop></D:propstat></D:response>');
      if (req.method === 'PROPFIND' && u === '/caldav/c-test/calendar/') return xml([
        '<D:response><D:href>/caldav/c-test/calendar/</D:href><D:propstat><D:prop><D:resourcetype><D:collection/></D:resourcetype></D:prop></D:propstat></D:response>',
        '<D:response><D:href>/caldav/c-test/calendar/main/</D:href><D:propstat><D:prop><D:displayname>내 캘린더</D:displayname><D:resourcetype><D:collection/><C:calendar/></D:resourcetype></D:prop></D:propstat></D:response>',
        '<D:response><D:href>/caldav/c-test/calendar/family/</D:href><D:propstat><D:prop><D:displayname>가족 &amp; 친척</D:displayname><D:resourcetype><D:collection/><C:calendar/></D:resourcetype></D:prop></D:propstat></D:response>',
      ].join(''));
      if (req.method === 'REPORT' && u === '/caldav/c-test/calendar/main/') return xml(ev('n1', [`DTSTART;TZID=Asia/Seoul:${d(0)}T140000`, `DTEND;TZID=Asia/Seoul:${d(0)}T150000`, 'SUMMARY:네이버 체험단 방문', 'LOCATION:성수동 구름카페']) + ev('n2', [`DTSTART;TZID=Asia/Seoul:${d(4)}T100000`, 'SUMMARY:네이버 촬영 & 미팅']));
      if (req.method === 'REPORT' && u === '/caldav/c-test/calendar/family/') return xml(ev('f1', [`DTSTART;VALUE=DATE:${d(5)}`, `DTEND;VALUE=DATE:${d(6)}`, 'SUMMARY:네이버 가족 생일']));
      res.writeHead(404); return res.end();
    }
    // 티스토리 RSS 흉내: /rss/tistory/{이름}/rss (태그는 <category>로)
    const tistory = (req.url ?? '').match(/^\/rss\/tistory\/([^/]+)\/rss$/);
    if (tistory) {
      const name = tistory[1];
      res.writeHead(200, { 'content-type': 'application/xml; charset=utf-8' });
      return res.end(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${name}</title><item><title>제주 여행 3박 4일 코스</title><link>https://${name}.tistory.com/42</link><description>&lt;p&gt;제주 여행 정리&lt;/p&gt;</description><category>여행</category><category>제주</category><pubDate>Sun, 22 Nov 2026 07:00:00 +0900</pubDate></item></channel></rss>`);
    }
    // 네이버 블로그 RSS 흉내: /rss/{아이디}.xml (아이디 'nobody'는 없는 블로그)
    const rss = (req.url ?? '').match(/^\/rss\/([^/]+)\.xml$/);
    if (rss) {
      if (rss[1] === 'nobody') { res.writeHead(404); return res.end('not found'); }
      const id = rss[1];
      const pre = id === 'myblog' ? '223' : id === 'lastyear' ? '225' : '224'; // 네이버 글 번호는 블로그끼리 겹치지 않는다
      const item = (no, title, date, tags) => `<item><title><![CDATA[${title}]]></title><link>https://blog.naver.com/${id}/${no}?fromRss=true&amp;trackingCode=rss</link><guid>https://blog.naver.com/${id}/${no}</guid><description><![CDATA[<p>${title} 본문 앞부분이에요 &amp; 사진도 있어요.</p>]]></description><pubDate>${date}</pubDate><tag><![CDATA[${tags}]]></tag></item>`;
      res.writeHead(200, { 'content-type': 'application/rss+xml; charset=utf-8' });
      // 수요 예측 시험용: 오늘 기준 작년 이맘때(352·345일 전, 한국 정오) 글
      const daysAgo = days => { const d = new Date(Date.now() - days * 86400000); d.setUTCHours(3, 0, 0, 0); return d.toUTCString(); };
      if (id === 'lastyear') return res.end(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${id}</title>` +
        item(`${pre}000000001`, '작년 겨울 붕어빵 지도', daysAgo(352), '붕어빵,겨울간식') + item(`${pre}000000002`, '작년 귤 따기 체험', daysAgo(345), '귤') + '</channel></rss>');
      return res.end(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${id}</title>` +
        (id === 'myblog'
          ? item(`${pre}000000001`, '동네 빵집 소금빵 후기', 'Mon, 02 Nov 2026 10:00:00 +0900', '빵집,소금빵') +
            item(`${pre}000000002`, '겨울 카페 투어 3곳', 'Sat, 14 Nov 2026 18:30:00 +0900', '카페') +
            item(`${pre}000000003`, '앰플 한 달 사용기', 'Fri, 20 Nov 2026 09:00:00 +0900', '')
          : item(`${pre}000000001`, `${id}의 첫 글`, 'Sun, 22 Nov 2026 08:00:00 +0900', '')) + '</channel></rss>');
    }
    if (!/^\/v1beta\/models\/[^/]+:generateContent$/.test(req.url ?? '')) return send(404, { error: { message: 'not found' } });
    if (!req.headers['x-goog-api-key']) return send(400, { error: { message: 'API key not valid.' } });
    const parts = JSON.parse(raw || '{}').contents?.[0]?.parts ?? [];
    const prompt = parts.map(p => p.text ?? '').join('');
    const images = parts.filter(p => p.inline_data?.data).length;
    if (prompt.includes('OVERLOAD-ALWAYS')) return send(503, { error: { code: 503, message: 'The model is overloaded. Please try again later.', status: 'UNAVAILABLE' } });
    if (prompt.includes('OVERLOAD-ONCE') && !overloadedOnce.has(prompt)) { overloadedOnce.add(prompt); return send(503, { error: { code: 503, message: 'The model is overloaded.', status: 'UNAVAILABLE' } }); }
    // 구글이 2.5 모델을 새 키에 열어 주지 않는 경우(404): 대체 모델(3.x)로는 답한다
    if (prompt.includes('OLD-MODEL-GONE') && /gemini-2\.5|gemini-3\.5-flash-lite/.test(req.url ?? '')) return send(404, { error: { code: 404, message: 'models/gemini-2.5-flash-lite is no longer available to new users.', status: 'NOT_FOUND' } });
    if (prompt.includes('BAD-REQUEST')) return send(400, { error: { code: 400, message: 'Request contains an invalid argument.', status: 'INVALID_ARGUMENT' } });
    // 실제 구글 429 모양(QuotaFailure·RetryInfo): 하루 한도·분 한도, 기본 모델(3.5-flash-lite)만 막힌 경우
    const realLimit = (perDay, sec) => send(429, { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: `You exceeded your current quota, please check your plan and billing details.\n* Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 20\nPlease retry in ${sec}.4s.`, details: [
      { '@type': 'type.googleapis.com/google.rpc.QuotaFailure', violations: [{ quotaMetric: 'generativelanguage.googleapis.com/generate_content_free_tier_requests', quotaId: perDay ? 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' : 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier' }] },
      { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: `${sec}s` }] } });
    if (prompt.includes('REAL-DAILY')) return realLimit(true, 41);
    if (prompt.includes('REAL-MINUTE')) return realLimit(false, 41);
    if (prompt.includes('LITE-BUSY') && /gemini-3\.5-flash-lite/.test(req.url ?? '')) return realLimit(true, 30);
    if (prompt.includes('RATE-LIMIT')) return send(429, { error: { message: 'Resource has been exhausted (e.g. check quota). per minute' } });
    if (prompt.includes('QUOTA-OVER')) return send(429, { error: { message: 'You exceeded your current quota. limit: 0 per day' } });
    const ok = text => send(200, { candidates: [{ content: { parts: [{ text: JSON.stringify(text) }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 45, totalTokenCount: 165 } });
    if (prompt.includes('가게 정보를 칸으로 정리한다')) {
      const hasImg = images > 0;
      return ok({ name: hasImg ? '샹블랑제리 낙성대본점' : '구름카페 성수점', category: '베이커리', address: hasImg ? '서울 관악구 낙성대역길 8' : '서울 성동구 연무장길 12', transit: '낙성대역 4번 출구 도보 50m', parking: '주차장 없음', hours: '07:00 영업 시작', phone: '02-889-5170', link: 'javascript:alert(1)', menu: ['맘모스빵'], note: '<b>별점 4.44</b>' });
    }
    if (prompt.includes('<글종류>')) {
      const label = prompt.match(/<글종류>([^<]*)<\/글종류>\s*$/)?.[1] ?? '';
      return ok({ outline: [`${label} 이름·위치`, '간 날짜·누구와', '좋았던 점', '아쉬운 점', '다시 할지'], guide: `${label}: 정보 → 경험 → 총평 순서` });
    }
    if (prompt.includes('체험단 공고 알림 메일에서 공고를 뽑는')) {
      // 메일 m1의 공고 2개(두 번째는 없는 주소 번호 → 서버가 비움) + 없는 메일 id(서버가 버림)
      return ok({ items: [
        { mail: 'm1', brand: '성수 소금빵집', title: '[서울 성수] 소금빵 체험단', region: '서울 성수', provided: '소금빵 세트 2인', apply_by: '2099-12-31', link: 1 },
        { mail: 'm1', brand: '연남 파스타', title: '<b>파스타</b> 체험단', region: '서울 연남', provided: '파스타 2인', apply_by: 'not-a-date', link: 9 },
        { mail: 'm9', brand: '없는 메일', title: 'x', link: 1 },
      ] });
    }
    if (prompt.includes('블로거의 메일함을 정리하는')) {
      // 제목 낱말로 종류를 정한다: 협찬 제안 → offer, 선정 → notice, 답장 → pitch_reply, 그 밖 → other
      const mails = [...prompt.matchAll(/<메일 id="([^"]+)">\n보낸 사람: .*\n제목: (.*)\n/g)].map(m => {
        const [id, subject] = [m[1], m[2]];
        if (subject.includes('협찬 제안')) return { id, kind: 'offer', brand: '메일빵집', title: '겨울 신메뉴 체험', amount: 50000, deadline: '2026-12-20', visit_on: null, answer: 'unknown', summary: '메일빵집이 신메뉴 체험을 제안', needs_reply: true };
        if (subject.includes('선정')) return { id, kind: 'notice', brand: '메일구름카페', title: '체험단 선정', amount: 0, deadline: null, visit_on: '2026-12-05', answer: 'unknown', summary: '체험단 선정 안내', needs_reply: false };
        if (subject.includes('답장')) return { id, kind: 'pitch_reply', brand: '메일달빛상점', title: '', amount: 0, deadline: null, visit_on: null, answer: 'yes', summary: '내 제안에 좋다고 답함', needs_reply: true };
        return { id, kind: 'other', brand: '', title: '', amount: 0, deadline: null, visit_on: null, answer: 'unknown', summary: '기타', needs_reply: false };
      });
      return ok({ mails });
    }
    if (prompt.includes('블로거 대신 메일 답장 초안을')) {
      const sign = prompt.match(/끝에 서명: (.*)/)?.[1] ?? '';
      const replies = [...prompt.matchAll(/<메일 id="([^"]+)" 종류="[^"]+">\n보낸 사람: .*\n제목: (.*)\n([\s\S]*?)<\/메일>/g)].map(m => ({ id: m[1], subject: `Re: ${m[2]}`,
        // 세 안(짧게·정중·조건 협의). 모르는 종류·같은 종류 두 번은 서버가 빼야 한다
        options: [{ style: 'terms', body: `원고료와 일정 조건을 여쭤봐요. 가짜 조건 협의 안.${(m[3].match(/<지난 협찬>\n([\s\S]*?)\n<\/지난 협찬>/) ?? [])[1] ? `\n(지난 기록 참고: ${m[3].match(/<지난 협찬>\n([\s\S]*?)\n<\/지난 협찬>/)[1].split('\n')[0]})` : ''}\n${sign}` }, { style: 'short', body: `감사합니다. 가짜 짧은 안.\n${sign}` }, { style: 'polite', body: `안녕하세요, 가짜 AI 답장 초안이에요.\n방문 일정은 [확인 필요]\n${sign}` }, { style: 'polite', body: '두 번째 정중 안(뺌)' }, { style: 'rude', body: '모르는 종류(뺌)' }] }));
      return ok({ replies });
    }
    if (prompt.includes('블로그 체험단 가이드를 정리하는')) {
      const brand = images ? '캡처카페' : (prompt.match(/업체명:\s*(\S+)/)?.[1] ?? '가이드카페');
      return ok({ brand, title: `${brand} 겨울 신메뉴 체험단`, provided: '2인 식사권(5만 원 상당)', amount: 30000, deadline: '2026-12-10', apply_by: '2026-11-28', visit_on: '2026-12-01', keywords: ['성수 카페', '소금빵', '성수 카페'], hashtags: ['#성수카페', '체험단'], min_photos: 15, min_chars: 1500, links: ['https://map.naver.com/p/entry/place/1', 'http://not-https.example'], avoid: ['스타벅스'], notes: '공정위 문구 필수' });
    }
    if (prompt.includes('협찬 제안서(미디어킷) 문구')) {
      // 자료에 있는 숫자·업체만 쓰는지 시험에서 확인할 수 있게 자료 일부를 그대로 돌려준다
      const avg = prompt.match(/평균 조회수 (\S+?)\(/)?.[1] ?? '?';
      return ok({ blog_name: '토몽이의 동네 기록', topic: '동네 카페·빵집', intro: '직접 가 보고 솔직하게 쓰는 동네 기록', about: `평균 조회수 ${avg} 기준으로 소개해요.`, audience: '주말 나들이를 찾는 20~30대로 보여요.', strengths: '- 사진이 많아요\n- 솔직한 후기\n- 꾸준한 업로드', offers: '- 체험단(방문 후기)\n- 제품 리뷰', cases: prompt.includes('보고시험카페') ? '- 보고시험카페 체험단' : '' });
    }
    if (prompt.includes('인스타그램 게시물 글로 바꾸는')) {
      return ok({ caption: `오늘의 기록 한 줄 [사진 1]\n\n가짜 AI 인스타 글이에요.${prompt.includes('[자연스러운 한국어 규칙]') ? ' (규칙 적용)' : ''}`, hashtags: ['#카페', '시험 태그', '카페'] });
    }
    if (prompt.includes('협찬 제안 인스타그램 DM을 다듬는')) {
      return ok({ subject: '', body: `안녕하세요! 다듬은 DM이에요.${prompt.includes('[자연스러운 한국어 규칙]') ? ' (규칙 적용)' : ''}` });
    }
    if (prompt.includes('협찬 제안 메일을 다듬는')) {
      const brand = prompt.match(/\[업체\] (.+)/)?.[1] ?? '';
      return ok({ subject: `[협찬 제안] ${brand}님께 (다듬음)`, body: `안녕하세요, ${brand} 담당자님. 다듬은 본문이에요. 블로그 소개서(PDF)를 첨부했어요.${prompt.includes("비슷하게 시작하지 않는다") ? " (첫머리 피함)" : ""}` });
    }
    if (prompt.includes('블로그 글감을 추천')) {
      // 검색 모드(tools)면 JSON 앞뒤에 설명 글이 섞여 오는 것까지 흉내 낸다
      const search = Array.isArray(JSON.parse(raw || '{}').tools);
      const ideas = [
        /\[다가오는 시기\]\n- \d\d-\d\d~/.test(prompt) ? { topic: '시기에 맞춘 카페 글', title: '시기 맞춤: 창가 자리 카페 3곳', reason: '다가오는 시기', hashtags: ['#카페', '데이트'], source: 'trend', shots: ['가게 입구', '창가 자리', '대표 메뉴 가까이'] } : { topic: '시기 없음', title: '시기 없이 쓴 글감', reason: '시기 없음', hashtags: [], source: 'mine' },
        { topic: '겨울 여행 코스', title: prompt.includes('제주 여행 3박 4일 코스') ? '참고 블로그 반영: 겨울 제주 코스' : '겨울 국내 여행 코스', reason: '참고 블로그 흐름', hashtags: ['여행'], source: 'blogs' },
        ...((q => (q ? [{ topic: `잠잠한 카테고리: ${q[1]}`, title: `${q[1]} 새 글`, reason: '오래 글이 없는 카테고리', hashtags: [], source: 'mine' }] : []))(prompt.match(/\[오래 글이 없는 내 블로그 카테고리[^\]]*\]\n- ([^\n]+)/))),
        ...(search ? [{ topic: '검색으로 찾은 글감', title: '요즘 뜨는 연말 팝업 후기', reason: '구글 검색', hashtags: ['팝업'], source: 'search' }] : []),
      ];
      const text = JSON.stringify({ ideas });
      return send(200, { candidates: [{ content: { parts: [{ text: search ? `검색해 보니 이래요.\n\`\`\`json\n${text}\n\`\`\`` : text }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 300, candidatesTokenCount: 80, totalTokenCount: 380 } });
    }
    if (prompt.includes('통계 화면')) {
      return ok({ posts: [{ title: '동네 빵집 소금빵 후기', views: 1520, likes: 48, comments: 12 }, { title: '겨울 카페 투어', views: 830, likes: 21, comments: null }, { title: '없는 글 제목', views: 5, likes: 0, comments: 0 }] });
    }
    if (prompt.includes('스레드와 X(트위터)에 올릴 짧은 글')) {
      // 다른 곳에도 올리기: 서버가 해시태그·주소·[사진] 표시를 지워야 한다
      return ok({ threads: '빵 좋아하면 꼭 가 보세요 #빵스타그램\n소금빵이 바삭해요 [사진 1]', x: '동네 빵집 소금빵 바삭 https://spam.example' });
    }
    if (prompt.includes('블로그 초안을 쓰기 전에 작성자에게 물어볼 질문')) {
      // 초안 전 질문: 경험 글이 <경험> 안에 들어갔는지 첫 질문의 이유 칸에 앞부분을 돌려준다
      const exp = prompt.match(/<경험>\n([\s\S]*?)\n<\/경험>/)?.[1] ?? '';
      return ok({ questions: [{ part: '메뉴·가격', q: '소금빵 가격은 얼마였나요?', why: `경험: ${exp.slice(0, 12)}` }, { part: '아쉬운 점', q: '아쉬웠던 점이 있었나요?', why: '솔직한 단점' }, { q: '', why: '빈 질문은 서버가 뺌' }] });
    }
    if(prompt.includes('<OCR자료>')){
      const body=prompt.match(/<OCR자료>\n([\s\S]*?)\n<\/OCR자료>/)?.[1]??'';
      if(!body.trim()&&images){const text='2026년 12월 2일(수) 오후 3시 진료 예약\n2026년 12/18(금) 저녁 7시';return ok({text,events:[{title:'치과 진료',date:'2026-12-02',start:'15:00',end:'16:00',location:'',memo:'',source:'12월 2일(수) 오후 3시 진료 예약',uncertain:false},{title:'송년회',date:'2026-12-18',start:'19:00',end:null,location:'',memo:'',source:'12/18(금) 저녁 7시',uncertain:true}]});}
      return ok({text:body,events:[{title:'회의',date:'2026-12-24',start:'15:30',end:null,location:'',memo:'',source:body.includes('NO_SOURCE')?'원문에 없는 근거':body.slice(0,120),uncertain:false}]});
    }
    if (prompt.includes('글(예약 문자·메일·공지) 속 일정을 찾는 도우미')) {
      // 글로 넣기 'AI로 다시 읽기': 붙여넣은 글이 <글> 안에 들어갔는지 근거 칸에 그대로 돌려준다
      const body = prompt.match(/<글>\n([\s\S]*?)\n<\/글>/)?.[1] ?? '';
      return ok({ events: [{ title: '돌잔치', date: '2026-12-20', start: '12:00', end: null, location: '', memo: '', source: body.slice(0, 40), uncertain: false }] });
    }
    if (prompt.includes('사진 속 일정을 찾는 도우미')) {
      // 사진으로 일정 넣기: 오늘 날짜가 프롬프트에 들어갔는지 제목에 적고, 형식이 틀린 후보(날짜 없음·13월)는 서버가 걸러야 한다
      const today = prompt.match(/오늘은 (\d{4}-\d{2}-\d{2})/)?.[1] ?? '';
      return ok({ events: [
        { title: '치과 진료', date: '2026-12-02', start: '15:00', end: '16:00', location: '', memo: '', source: '12월 2일(수) 오후 3시 진료 예약', uncertain: false },
        { title: `송년회(오늘 ${today})`, date: '2026-12-18', start: '19:00', end: '18:00', location: '강남역 3번 출구', memo: '', source: '12/18(금) 저녁 7시', uncertain: true },
        { title: '날짜 없는 일정', date: '', start: null, end: null },
        { title: '틀린 날짜', date: '2026-13-01', start: '25:00' },
      ] });
    }
    // 사진 다시 그리기(그림으로 답): 'NO-IMAGE'가 들어가면 무료 키처럼 그림 모델 한도 0
    // AI로 공고 찾기(구글 검색 연결): 답 글 안에 JSON 배열(http·내부 주소·지난 마감·같은 주소는 서버가 거름)
    if (prompt.includes('체험단 공고를 찾아 주는 도우미')) {
      const arr = [
        { title: '성수 소금빵 체험단 모집', site: '레뷰', url: 'https://www.revu.net/campaign/123', deadline: '2099-12-10', why: '성수·맛집' },
        { title: '같은 주소', site: 'x', url: 'https://www.revu.net/campaign/123', deadline: '' },
        { title: 'http 공고', site: 'x', url: 'http://example.com/a', deadline: '' },
        { title: '내부 주소', site: 'x', url: 'https://localhost/a', deadline: '' },
        { title: '지난 공고 <script>', site: '디너의여왕', url: 'https://dinnerqueen.net/taste/9', deadline: '2001-01-01', why: '' },
      ];
      return send(200, { candidates: [{ content: { parts: [{ text: `찾은 공고예요.\n${JSON.stringify(arr)}\n끝.` }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 10 } });
    }
    if (prompt.includes('20초 릴스·네이버 클립 나레이션 대본')) return ok({ search_title: '성수 소금빵 맛집 웨이팅 꿀팁', hook: prompt.includes('<내블로그방향>') ? '방향 반영: 줄 서도 먹는 소금빵' : '줄 서도 먹는 소금빵', script: ['첫 장면: 줄 선 가게 앞', '버터 향이 확 나요', '저장해 두고 가 보세요'] });
    if (prompt.includes('블로그 글에 함께 소개하면 좋은 상품 검색어')) return ok({ keywords: ['소금빵 틀', '종이 봉투', '영양제', '소금빵 틀'] });
    if (prompt.includes('새로 그려 주세요')) {
      if (prompt.includes('NO-IMAGE') || (req.url ?? '').includes('no-image')) return send(429, { error: { message: 'You exceeded your current quota. limit: 0 per day' } });
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DwHwyBNIMjAwMDAwMAUbAF+4P2CQAAAABJRU5ErkJggg==', 'base64');
      return send(200, { candidates: [{ content: { parts: [{ text: '그렸어요' }, { inlineData: { mimeType: 'image/png', data: png.toString('base64') } }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 10 } });
    }
    if (prompt.includes('문체 요약을 다듬는')) {
      // '더 내 스타일로': 보낸 원고 쌍 수를 요약에 적어 시험에서 확인한다
      const pairs = (prompt.match(/<고친 글>\n/g) ?? []).length; // 안내 문장 속 '<고친 글>은'은 빼고 자료 칸만 센다
      return ok({ summary: `더 짧고 담백하게 다듬은 문체예요(고친 원고 ${pairs}개 반영).`, tone: '담백한 존댓말', sentence: '더 짧은 문장', structure: '방문 계기 → 메뉴 → 총평', expressions: ['진짜'], emoji: '거의 안 씀', hashtags: '지역+가게 이름', avoid: ['정말 강력 추천'], changes: ['감탄 표현을 줄였어요', '이모티콘을 거의 지웠어요'] });
    }
    if (prompt.includes('문체를 분석') && prompt.includes('다른 블로거의 글이다')) {
      return ok({ summary: '참고 블로거는 정보를 표로 정리하고 담백하게 써요.', tone: '담백한 존댓말', sentence: '중간 길이', structure: '요약 → 상세 → 팁', expressions: ['남의표현'], emoji: '거의 안 씀', hashtags: '5개 안팎' });
    }
    if (prompt.includes('문체를 분석')) {
      return ok({ summary: '친근한 존댓말로 짧게 끊어 쓰는 문체예요. 감탄과 솔직한 후기가 많아요.', tone: '친근한 존댓말', sentence: '짧은 문장 위주', structure: '방문 계기 → 메뉴 → 총평', expressions: ['진짜', '완전 추천'], emoji: 'ㅎㅎ를 가끔 씀', hashtags: '지역+가게 이름' });
    }
    if (prompt.includes('검색 키워드를 고르는 도우미')) {
      // K1: 같은 말·빈 말은 서버가 빼고 5개까지. '없는말'은 네이버 글 수 0 → AI 제안, '오르는'은 흐름이 오른다
      return ok({ keywords: [{ keyword: '성수 브런치', why: '가장 넓은 검색어', how: '위치·주차를 먼저, 메뉴는 사진으로, 가격은 표로' }, { keyword: '성수 브런치', why: '같은 말' }, { keyword: '', why: '빈 말' },
        { keyword: '성수 오르는 브런치', why: '요즘 찾는 사람이 늘어요' }, { keyword: '성수 브런치 주차', why: '차 가져갈 사람' }, { keyword: '성수 없는말 카페', why: '숫자 없음' },
        { keyword: '성수 아이랑 브런치', why: '아이와 갈 사람' }, { keyword: '여섯번째 키워드', why: '5개를 넘음' }] });
    }
    if (prompt.includes('네이버 블로그 글감을 돕는 편집자')) {
      // K-C 오늘의 키워드 쓰는 법: 키워드마다 한 줄, 모르는 키워드는 서버가 뺀다
      const words = (prompt.match(/<키워드>\n([\s\S]*?)\n<\/키워드>/)?.[1] ?? '').split('\n').filter(Boolean);
      return ok({ items: [...words.map(k => ({ keyword: k, how: `${k} 고른 이유부터, 가격은 공식 자료로 확인` })), { keyword: '모르는 말', how: '빠져야 함' }] });
    }
    if (prompt.includes('발행하기 전에 고칠 곳을 짚어 주는 편집자')) {
      // K4: 본문에 없는 원문·원문과 같은 수정안·겹치는 원문은 서버가 뺀다. 모르는 종류는 '문장 다듬기'로
      const body = prompt.match(/<본문>\n([\s\S]*?)\n<\/본문>/)?.[1] ?? '';
      const lines = body.split('\n').map(l => l.trim()).filter(l => l.length >= 6 && !/^\[사진/.test(l));
      const a = lines[0] ?? '', b = lines[1] ?? '';
      return ok({ items: [
        { kind: '감탄 줄이기', from: a, to: `(고침) ${a.replace(/!+/g, '.')}`, why: '감탄 대신 사실로' },
        { kind: '이상한 종류', from: b, to: `(고침) ${b}`, why: '종류는 서버가 고친다' },
        { kind: '키워드', from: '본문에 없는 말이에요', to: '고친 말', why: '원문이 없어 빠진다' },
        { kind: '줄바꿈', from: a, to: '겹치는 원문', why: '겹쳐서 빠진다' },
        { kind: '문장 다듬기', from: b.slice(0, 8), to: b.slice(0, 8), why: '같은 글이라 빠진다' },
      ] });
    }
    if (prompt.includes('개요(목차)를 먼저 짜는')) {
      // 개요 먼저: 없는 사진 번호(99)와 빈 소제목은 서버가 걸러야 한다. 협찬 가이드가 자료로 들어갔는지 소제목에 적는다
      const guided = prompt.includes('<협찬 가이드>\n') ? ' · 가이드' : '';
      const kw = prompt.match(/핵심 키워드: 메인 "([^"]+)"/)?.[1] ?? '';
      return ok({
        questions: ['주말에 웨이팅 얼마나 해요?', '주차는 어디에 해요?', '아이랑 가도 돼요?', '넷째 질문은 빠져요'],
        intros: [{ label: '장면으로 시작', text: '토요일 10시 반, 문 앞 줄이 벌써 여덟 팀이었어요.' }, { label: '답 먼저', text: '결론부터: 주차는 건물 뒤, 웨이팅은 30분쯤.' }, { label: '셋째', text: '빠져요' }],
        sections: [{ heading: `방문 계기${guided}`, points: '친구랑 주말에 감', photos: [1], exp: '몇 시에 가서 몇 분 기다렸는지', keyword: kw || '성수 브런치', chars: 310 }, { heading: '메뉴와 맛', points: '가격은 [작성자 확인 필요]', photos: [2, 99], exp: '시킨 메뉴와 가격', keyword: '<b>태그</b>', chars: 5000 }, { heading: '', points: '빈 소제목' }, { heading: '총평', points: '다시 갈 곳', photos: [], chars: 'x' }],
      });
    }
    if (prompt.includes('블로그 원고의 일부만 고치는 도우미')) {
      // 고른 부분 다시 쓰기: 고칠 부분에 DROP-MARK가 있으면 [사진] 표시를 빼먹은 답(서버가 거절해야 함)
      const part = prompt.match(/<고칠 부분>\n([\s\S]*?)\n<\/고칠 부분>/)?.[1] ?? '';
      const mode = prompt.includes('더 짧고 간결하게') ? '짧게' : prompt.includes('정보(무엇') ? '정보' : prompt.includes('<문체>') ? '내 말투' : '생생';
      return ok({ text: part.includes('DROP-MARK') ? '표시를 뺀 글' : `(${mode}) ${part}` });
    }
    if (prompt.includes('댓글에 답글을 다는 것을 돕는 도우미')) {
      const list = (prompt.split('<댓글>\n')[1] ?? '').split('\n</댓글>')[0].split('\n').filter(Boolean);
      const tone = prompt.includes('한두 문장으로 짧게') ? '짧게' : prompt.includes('정중한 존댓말') ? '정중' : '친근';
      return ok({ replies: list.map((c, i) => ({ n: i + 1, reply: c.includes('주차') ? `(${tone}) 주차는 확인해 보고 알려 드릴게요!` : `(${tone}) 저는 20분 정도 기다렸어요!`, check: c.includes('주차'), basis: c.includes('주차') ? '' : '웨이팅 20분' })) });
    }
    if (prompt.includes('한 달 동안 쓴 글을 모아')) {
      const count = (prompt.match(/<글 \d+>/g) ?? []).length;
      return ok({ subject: prompt.includes('이웃에게 보여 줄 공지 글') ? '이달의 글 모음' : '이달의 소식', intro: '이번 달도 찾아 주셔서 고마워요.', items: Array.from({ length: count }, (_, i) => ({ n: i + 1, line: `가짜 한 줄 소개 ${i + 1}` })), outro: '다음 달에 또 만나요.' });
    }
    if (prompt.includes('블로그 상위 글을 짧게 정리해 주는 도우미')) return ok({ covers: [{ point: '웨이팅 시간과 줄 서는 꿀팁', n: 3 }, { point: '소금빵 가격', n: 2 }, { point: '', n: 1 }], adds: ['주차 가능 여부', '<script>빼기</script> 포장 방법'] });
    if (prompt.includes('제목 후보를 만드는 도우미')) {
      const top = prompt.includes('<내 인기 제목>') ? ' · 인기 제목 참고' : '';
      return ok({ titles: [{ title: '성수 소금빵 맛집 솔직 후기', reason: `핵심어가 앞에${top}` }, { title: '역대급 충격 빵집 다녀옴', reason: '과장 예시' }, { title: '성수 소금빵 맛집 솔직 후기', reason: '같은 제목(서버가 뺌)' }, { title: '주말 아침 성수동 빵집 산책, 소금빵 세 개', reason: '긴 제목' }] });
    }
    if (prompt.includes('같은 뜻으로 바꿔 쓸 수 있는 짧은 말')) {
      const w = prompt.match(/핵심어 "([^"]+)"/)?.[1] ?? '';
      return ok({ words: ['버터 롤', w, '<b>시오빵</b>', '이 빵', '버터 롤'] }); // 같은 말·중복·태그는 서버가 거른다
    }
    if (prompt.includes('블로그 썸네일에 넣을 글자를 짜는')) {
      // 강조 단어가 제목에 없으면 서버가 비운다 → 여기서는 있는 단어로
      return ok({ deco: 'pink', title: '성수 소금빵\n오픈런 후기', accent: '소금빵', sub: '겉바속촉 버터 향 3,500원', brand: '구름베이커리 성수', tip: '아침 8시 반이 덜 붐벼요', bubble: '또 갈 거야!',
        kicker: '성수 빵집', info: '소금빵 3,500원 · 8시 오픈', tags: ['#겉바속촉', '웨이팅', '버터향', '주차', '다섯번째'], list: ['소금빵', '앙버터', '바게트'], question: '오픈런 할 만할까?', number: '99,999원' }); // 원고에 없는 숫자는 서버가 비운다
    }
    if (prompt.includes('네이버 블로그 소개글을 쓰는 도우미')) {
      return ok({ intros: ['성수·연남 맛집과 카페를\n직접 다녀와 솔직하게 적어요', '주말마다 다녀온 곳 기록\n<b>가격</b>·웨이팅까지 정리해요', '성수·연남 맛집과 카페를\n직접 다녀와 솔직하게 적어요', 7] }); // 중복·태그·숫자는 서버가 거른다
    }
    if (prompt.includes('너는 블로그 사진을 고르는 도우미다')) {
      const heads = [...(prompt.match(/<소제목>\n([\s\S]*?)\n<\/소제목>/)?.[1] ?? '').matchAll(/^- (.+)$/gm)].map(m => m[1]);
      // 썸네일은 마지막 사진, 소제목은 뒤에서부터 · 없는 번호(99)는 서버가 0으로
      return ok({ thumb: { photo: images, why: '빵이 크게 보여요' }, sections: [...heads.map((h, i) => ({ heading: h, photo: Math.max(1, images - i), why: `${h} 장면` })), { heading: '없는 소제목', photo: 99 }] });
    }
    if (prompt.includes('블로그 사진을 글 순서에 맞게 나누는')) {
      const cycle = ['음식', '외관', '메뉴판', '실내', '이상한칸']; // 1번이 음식, 2번이 외관 → 추천은 2,4,3,1… · 모르는 칸은 '기타'
      return ok({ photos: [...Array.from({ length: images }, (_, i) => ({ photo: i + 1, kind: cycle[i % cycle.length] })), { photo: 99, kind: '외관' }] });
    }
    if (prompt.includes('블로그 사진마다 "무엇이 찍혔는지"')) {
      return ok({ notes: [...Array.from({ length: images }, (_, i) => ({ photo: i + 1, note: `시험 사진 ${i + 1}: 빵과 커피` })), { photo: 99, note: '없는 사진' }] });
    }
    const outlined = prompt.match(/<개요>\n1\. ([^\n(]+)/)?.[1]?.trim(); // 사람이 고친 개요가 들어갔는지
    const kwIn = prompt.match(/핵심 키워드: 메인 "([^"]+)"/)?.[1]; // K1 고른 키워드가 들어갔는지
    const introIn = prompt.match(/<도입>\n([^\n]+)/)?.[1]; // K2 고른 도입이 들어갔는지
    const asked = (prompt.match(/<독자 질문>\n([\s\S]*?)\n<\/독자 질문>/)?.[1] ?? '').split('\n').filter(Boolean).length;
    const guideIn = prompt.includes('<협찬 가이드>\n') ? '\n(가이드 반영)' : '';
    const habitIn = prompt.includes('작성자가 자주 지운 표현') ? '\n(버릇 반영)' : '';
    // 경험 글에 '다양성시험'이 있으면 이번 글 방식·피할 것이 들어갔는지 본문에 드러낸다
    const varietyIn = prompt.includes('다양성시험') ? `\n(방식: ${prompt.match(/- 전개: ([^\n]+)/)?.[1] ?? '없음'})${prompt.includes('이렇게 시작하지 않는다') ? '\n(첫 문장 피함)' : ''}${prompt.includes('되풀이된 표현') ? '\n(되풀이 피함)' : ''}` : '';
    const postType = prompt.match(/\[글 종류: ([^\]]+)\]/)?.[1]; // 글 종류 안내가 들어갔는지 시험에서 볼 수 있게
    const photoLines = images ? Array.from({ length: images }, (_, i) => `[사진 ${i + 1}]`).join('\n') : '[사진]';
    const avoided = prompt.includes('피하는 표현(') ? ' · 피하는 표현' : ''; // '더 내 스타일로'로 생긴 피하는 표현이 초안 프롬프트에 들어갔는지
    const styled = !prompt.includes('<문체>') ? '' : prompt.includes('다른 블로거의 쓰는 방식') ? (prompt.includes('남의표현') ? ' · 표현 샘' : ' · 참고 문체') : ' · 내 문체';
    const memo = prompt.match(/<사진 메모>\n([\s\S]*?)\n<\/사진 메모>/)?.[1]; // 사진 메모가 자료로 들어갔는지 시험에서 볼 수 있게
    const draft = { title: (images ? `가짜 Gemini가 쓴 제목(사진 ${images}장)` : '가짜 Gemini가 쓴 제목') + styled + avoided, body: `첫 문단입니다.\n${photoLines}\n두 번째 문단입니다. [작성자 확인 필요]${postType ? `\n(글 종류: ${postType})` : ''}${prompt.includes('[글 구조: 홈피드형]') ? '\n(글 구조: 홈피드형)' : ''}${outlined ? `\n(개요 반영: ${outlined})` : ''}${kwIn ? `\n(키워드 반영: ${kwIn})` : ''}${introIn ? `\n(도입 반영: ${introIn.slice(0, 12)})` : ''}${asked ? `\n(독자 질문 ${asked}개)` : ''}${guideIn}${habitIn}${varietyIn}${memo ? `\n(메모 반영: ${memo.split('\n')[0]})\n가격은 9,900원이었어요.` : ''}${prompt.includes('마무리 문단에 독자가 사거나 예약하는') ? `\n(구매 안내: ${['이런 사람에게', '가격과 사거나', '선택지끼리'].filter(w => prompt.includes(w)).length}개)` : ''}${prompt.includes('[예약 링크 자리]를 한 줄로') ? '\n숙소는 바다 앞 호텔이었어요.\n[예약 링크 자리]' : ''}`, hashtags: ['#시험', '미니로그', '시험'] };
    send(200, {
      candidates: [{ content: { parts: [{ text: JSON.stringify(draft) }] }, finishReason: 'STOP' }],
      usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 45, totalTokenCount: 165 },
    });
  });
}).listen(port, '127.0.0.1');
