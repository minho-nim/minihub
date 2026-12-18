import type { D1Database } from './d1';

// 미니어리 표(sync_*)와 같은 D1을 쓰므로 이름 앞에 hub_·ai_·minilog_를 붙여 겹치지 않게 한다.
// 기존 표는 건드리지 않는다(만들기만 하고 지우거나 바꾸지 않음).
// 표 만들기는 DB(바인딩)마다 한 번만. 같은 Worker 안에서 다른 DB가 오면 그 DB도 확인한다.
// 바인딩 객체가 요청마다 새로 와도 hub_schema_meta의 지문이 같으면 읽기 한 번으로 끝난다.
const ready = new WeakSet<object>();

const SAFE_NAME = /^[a-z_]+$/;
/** 칸이 없을 때만 ALTER TABLE ADD COLUMN(이름은 이 파일의 상수만 받는다) */
async function ensureColumn(db: D1Database, table: string, column: string, type: string) {
  if (!SAFE_NAME.test(table) || !SAFE_NAME.test(column) || !/^[A-Z ]+$/.test(type)) throw new Error('bad schema name');
  const columns = (await db.prepare(`PRAGMA table_info(${table})`).all<{ name: string }>()).results;
  if (!columns.some(c => c.name === column)) await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`).run();
}

// 표·색인 만들기(CREATE ... IF NOT EXISTS). 문장을 바꾸면 SCHEMA_VERSION이 저절로 바뀌어 다음 요청 때 다시 확인한다.
const TABLES = [
  "CREATE TABLE IF NOT EXISTS minoclaw_activity (user TEXT NOT NULL, event_id TEXT NOT NULL, kind TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY(user, event_id))",
  "CREATE INDEX IF NOT EXISTS minoclaw_month ON minoclaw_activity(user, created_at, kind)",
  // 미모티콘 활동(만든 캐릭터·내보내기 횟수). mimoticon/functions/api/activity.ts와 같은 모양(허브가 먼저 읽어도 표가 있게)
  'CREATE TABLE IF NOT EXISTS mimoticon_activity (user TEXT NOT NULL, kind TEXT NOT NULL, event_id TEXT NOT NULL, count INTEGER NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (user, kind, event_id))',
  'CREATE INDEX IF NOT EXISTS mimoticon_month ON mimoticon_activity(user, created_at, kind)',
  // 서버 세션: 토큰 원문 대신 해시만 저장. app은 세션을 만든 앱(다른 앱에서는 못 씀).
  'CREATE TABLE IF NOT EXISTS hub_sessions (token_hash TEXT PRIMARY KEY, user TEXT NOT NULL, app TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS hub_sessions_user ON hub_sessions (user)',
  // 틀린 코드 시도 횟수(IP별, 10분 창)
  'CREATE TABLE IF NOT EXISTS hub_attempts (ip TEXT PRIMARY KEY, window_start INTEGER NOT NULL, failures INTEGER NOT NULL)',
  // 개인 아이디 로그인(사용자마다 하나, 소유자 결정 2026-11-29): 비밀번호 원문 대신 PBKDF2 해시와 소금만.
  'CREATE TABLE IF NOT EXISTS hub_logins (user TEXT PRIMARY KEY, login_id TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, hash TEXT NOT NULL, iterations INTEGER NOT NULL, updated_at INTEGER NOT NULL)',
  // 얼굴·지문 로그인(패스키): 공개 키만 저장(비밀 키는 기기 밖으로 나오지 않음). 앱·주소(rp_id)마다 따로.
  'CREATE TABLE IF NOT EXISTS hub_passkeys (id TEXT PRIMARY KEY, user TEXT NOT NULL, app TEXT NOT NULL, rp_id TEXT NOT NULL, public_key TEXT NOT NULL, counter INTEGER NOT NULL, transports TEXT NOT NULL, name TEXT NOT NULL, created_at INTEGER NOT NULL, last_used_at INTEGER)',
  'CREATE INDEX IF NOT EXISTS hub_passkeys_user ON hub_passkeys (user, app)',
  // 패스키 확인용 일회 문제(5분)
  'CREATE TABLE IF NOT EXISTS hub_challenges (id TEXT PRIMARY KEY, challenge TEXT NOT NULL, user TEXT, kind TEXT NOT NULL, expires_at INTEGER NOT NULL)',
  // AI 호출 기록: 키·입력·출력 원문은 남기지 않고 숫자와 오류 종류만.
  'CREATE TABLE IF NOT EXISTS ai_usage (id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT NOT NULL, app TEXT NOT NULL, model TEXT NOT NULL, task TEXT NOT NULL, input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL, error_code TEXT, created_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS ai_usage_user_time ON ai_usage (user, created_at)',
  // 미니로그 원고
  // 주의: 운영 DB에 표가 생긴 뒤에는 이 CREATE 문을 고쳐도 기존 표에 칸이 생기지 않는다. 칸을 늘릴 때는 ALTER TABLE을 따로 넣는다.
  "CREATE TABLE IF NOT EXISTS minilog_drafts (id TEXT PRIMARY KEY, user TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', hashtags TEXT NOT NULL DEFAULT '', experience TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'draft', published_url TEXT NOT NULL DEFAULT '', published_at INTEGER, style_id TEXT NOT NULL DEFAULT 'mine', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)",
  'CREATE INDEX IF NOT EXISTS minilog_drafts_user ON minilog_drafts (user, updated_at)',
  // 미니로그 사진: 파일은 R2(키 = 사용자/원고/사진id), 여기에는 정보만. expires_at이 지나면 지운다(게시 후 30일).
  'CREATE TABLE IF NOT EXISTS minilog_photos (id TEXT PRIMARY KEY, user TEXT NOT NULL, draft_id TEXT NOT NULL, r2_key TEXT NOT NULL, name TEXT NOT NULL, content_type TEXT NOT NULL, size INTEGER NOT NULL, position INTEGER NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER)',
  'CREATE INDEX IF NOT EXISTS minilog_photos_draft ON minilog_photos (user, draft_id, position)',
  'CREATE INDEX IF NOT EXISTS minilog_photos_expiry ON minilog_photos (user, expires_at)',
  // 문체: kind='mine'(내 문체, 사용자당 1개) 또는 'reference'(참고 블로거, 여러 개). samples = 붙여 넣은 글(JSON 배열), profile = AI 요약(JSON)
  "CREATE TABLE IF NOT EXISTS minilog_styles (id TEXT PRIMARY KEY, user TEXT NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', samples TEXT NOT NULL DEFAULT '[]', profile TEXT, analyzed_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)",
  'CREATE INDEX IF NOT EXISTS minilog_styles_user ON minilog_styles (user, kind, created_at)',
  // 협찬·광고 캠페인과 수익. 계약 정보라 본인만 보고, 통합 대시보드·통계 API에는 내보내지 않는다.
  "CREATE TABLE IF NOT EXISTS minilog_campaigns (id TEXT PRIMARY KEY, user TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'sponsor', brand TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', provided TEXT NOT NULL DEFAULT '', amount INTEGER NOT NULL DEFAULT 0, deadline TEXT, status TEXT NOT NULL DEFAULT 'proposed', paid_on TEXT, draft_id TEXT, memo TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)",
  'CREATE INDEX IF NOT EXISTS minilog_campaigns_user ON minilog_campaigns (user, status, deadline)',
  // 내 네이버 블로그(사용자당 여러 개): 아이디와 RSS로 가져온 글(조회수·공감·댓글은 사용자가 캡처나 손으로 기록)
  'CREATE TABLE IF NOT EXISTS minilog_blogs (user TEXT NOT NULL, blog_id TEXT NOT NULL, synced_at INTEGER, created_at INTEGER NOT NULL, PRIMARY KEY (user, blog_id))',
  "CREATE TABLE IF NOT EXISTS minilog_posts (user TEXT NOT NULL, post_key TEXT NOT NULL, blog_id TEXT NOT NULL DEFAULT '', url TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', published_on TEXT, summary TEXT NOT NULL DEFAULT '', tags TEXT NOT NULL DEFAULT '', views INTEGER, likes INTEGER, comments INTEGER, stats_on TEXT, draft_id TEXT, created_at INTEGER NOT NULL, PRIMARY KEY (user, post_key))",
  // 사용자 설정(보여 줄 이름·화면 테마). 두 앱이 함께 쓴다.
  'CREATE TABLE IF NOT EXISTS hub_profiles (user TEXT PRIMARY KEY, name TEXT NOT NULL, theme TEXT NOT NULL DEFAULT \'auto\', updated_at INTEGER NOT NULL)',
  // 협찬 제안서 기본 양식(사용자당 1개)
  'CREATE TABLE IF NOT EXISTS minilog_proposals (user TEXT PRIMARY KEY, form TEXT NOT NULL, updated_at INTEGER NOT NULL)',
  // 글감: 참고 블로그(사용자별, 최근 글 제목만), 마지막 추천 결과
  "CREATE TABLE IF NOT EXISTS minilog_watch (user TEXT NOT NULL, blog_id TEXT NOT NULL, titles TEXT NOT NULL DEFAULT '[]', synced_at INTEGER, created_at INTEGER NOT NULL, PRIMARY KEY (user, blog_id))",
  // 달력 구독 주소: 주소에 든 비밀값은 해시만 저장(사람마다 하나, 다시 만들면 이전 주소는 끊김)
  // 체험단 자동 담기 기록: 한 번 담은 공고 주소는 사람이 빼도 다시 담지 않는다(하루 개수도 여기서 센다)
  'CREATE TABLE IF NOT EXISTS minilog_auto_seen (user TEXT NOT NULL, url TEXT NOT NULL, added_on TEXT NOT NULL, PRIMARY KEY (user, url))',
  'CREATE TABLE IF NOT EXISTS minilog_ics (user TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS minilog_goals (user TEXT PRIMARY KEY, monthly INTEGER NOT NULL, updated_at INTEGER NOT NULL)', // 한 달 수익 목표(원)
  // 블로그 구조: 카테고리(2단까지), 글 배치(item = 'post:<글키>' 또는 'draft:<원고id>'), 주제 묶음(대표 글 + 세부 글)
  'CREATE TABLE IF NOT EXISTS minilog_categories (id TEXT PRIMARY KEY, user TEXT NOT NULL, name TEXT NOT NULL, parent_id TEXT, sort INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS minilog_placements (user TEXT NOT NULL, item TEXT NOT NULL, category_id TEXT NOT NULL, PRIMARY KEY (user, item))',
  'CREATE TABLE IF NOT EXISTS minilog_bundles (id TEXT PRIMARY KEY, user TEXT NOT NULL, name TEXT NOT NULL, hub TEXT NOT NULL, members TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS minilog_ideas (user TEXT PRIMARY KEY, ideas TEXT NOT NULL, used_search INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)',
  // 다른 곳에도 올리기: 사람이 '올렸어요'로 체크한 곳(instagram·threads·x)과 시각. 앱이 대신 올리지 않으므로 기록만 한다
  'CREATE TABLE IF NOT EXISTS minilog_shares (user TEXT NOT NULL, draft_id TEXT NOT NULL, channel TEXT NOT NULL, shared_at INTEGER NOT NULL, PRIMARY KEY (user, draft_id, channel))',
  // 게시 시간표: 글을 올리는 요일(0=일~6=토, JSON 배열). 원고를 빈 게시일에 나눠 넣을 때만 쓰고 자동 게시는 하지 않는다
  'CREATE TABLE IF NOT EXISTS minilog_rhythm (user TEXT PRIMARY KEY, days TEXT NOT NULL, updated_at INTEGER NOT NULL)',
  // 계정 정보: 사람이 적은 공개 SNS 아이디만(비밀번호·토큰은 저장하지 않음)
  'CREATE TABLE IF NOT EXISTS minilog_accounts (user TEXT NOT NULL, platform TEXT NOT NULL, handle TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (user, platform))',
  // 받은 메일(네이버 메일 연결): 보낸 사람·제목·본문 앞부분(4,000자)과 AI 분류·답장 초안. 90일 지나면 지운다. 계정 비밀번호는 여기에 없다
  "CREATE TABLE IF NOT EXISTS minilog_mails (id TEXT PRIMARY KEY, user TEXT NOT NULL, uid INTEGER NOT NULL, message_id TEXT NOT NULL DEFAULT '', refs TEXT NOT NULL DEFAULT '', from_name TEXT NOT NULL DEFAULT '', from_addr TEXT NOT NULL DEFAULT '', subject TEXT NOT NULL DEFAULT '', received_at INTEGER NOT NULL, snippet TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT 'unknown', brand TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '', deadline TEXT, needs_reply INTEGER NOT NULL DEFAULT 0, reply_subject TEXT NOT NULL DEFAULT '', reply_body TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'new', campaign_id TEXT, sent_at INTEGER, created_at INTEGER NOT NULL)",
  'CREATE UNIQUE INDEX IF NOT EXISTS minilog_mails_uid ON minilog_mails (user, uid)',
  // 메일 받기 상태: 마지막으로 읽은 UID, 동시에 두 번 돌지 않게 잡는 잠금 시각, 마지막 오류
  'CREATE TABLE IF NOT EXISTS minilog_mail_state (user TEXT PRIMARY KEY, uid_validity INTEGER NOT NULL DEFAULT 0, last_uid INTEGER NOT NULL DEFAULT 0, synced_at INTEGER, lock_until INTEGER NOT NULL DEFAULT 0, error TEXT NOT NULL DEFAULT \'\')',
  // 글감 담아 두기: 떠오른 글감 한 줄(100자)·메모(500자)·참고 주소(https)만. 한 사람 200개까지
  "CREATE TABLE IF NOT EXISTS minilog_saved_ideas (id TEXT PRIMARY KEY, user TEXT NOT NULL, text TEXT NOT NULL, memo TEXT NOT NULL DEFAULT '', url TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL)",
  'CREATE INDEX IF NOT EXISTS minilog_saved_ideas_user ON minilog_saved_ideas (user, created_at)',
  // 해시태그 묶음: 자주 쓰는 태그 모음(이름 20자, 태그 30개). 한 사람 20묶음까지
  "CREATE TABLE IF NOT EXISTS minilog_tag_sets (id TEXT PRIMARY KEY, user TEXT NOT NULL, name TEXT NOT NULL, tags TEXT NOT NULL, created_at INTEGER NOT NULL)",
  // 글쓰기 설정(계정 기반): 원고 글 구조(기본·홈피드형). 자주 쓴 글 종류는 따로 저장하지 않고 원고에서 센다
  "CREATE TABLE IF NOT EXISTS minilog_prefs (user TEXT PRIMARY KEY, structure TEXT NOT NULL DEFAULT 'basic', updated_at INTEGER NOT NULL)",
  // 블로그 세팅 점검 체크(본인 것만) · 내 글씨체(파일은 R2 MINILOG_PHOTOS의 user/fonts/id)
  // 새 공고(공개 목록, 모든 사용자 공용 캐시 · 개인 정보 없음)
  'CREATE TABLE IF NOT EXISTS minilog_feed (source TEXT PRIMARY KEY, items TEXT NOT NULL, fetched_at INTEGER NOT NULL)',
  // 새 공고(체험단 알림 메일에서 뽑은 것, 본인 것만 · 30일 보관)
  'CREATE TABLE IF NOT EXISTS minilog_mail_feed (id TEXT PRIMARY KEY, user TEXT NOT NULL, mail_id TEXT NOT NULL, source TEXT NOT NULL, brand TEXT NOT NULL, title TEXT NOT NULL, region TEXT NOT NULL, provided TEXT NOT NULL, apply_by TEXT, url TEXT NOT NULL, created_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS minilog_mail_feed_user ON minilog_mail_feed (user, created_at)',
  'CREATE TABLE IF NOT EXISTS minilog_setup (user TEXT PRIMARY KEY, checks TEXT NOT NULL, updated_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS minilog_fonts (id TEXT PRIMARY KEY, user TEXT NOT NULL, name TEXT NOT NULL, r2_key TEXT NOT NULL, content_type TEXT NOT NULL, size INTEGER NOT NULL, created_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS minilog_fonts_user ON minilog_fonts (user, created_at)',
  // 휴지통: 지운 원고·사진을 10분 동안 되돌릴 수 있게 행 내용을 JSON으로 둔다(사진 파일은 10분 뒤 지움)
  "CREATE TABLE IF NOT EXISTS minilog_trash (user TEXT NOT NULL, id TEXT NOT NULL, kind TEXT NOT NULL, data TEXT NOT NULL, deleted_at INTEGER NOT NULL, PRIMARY KEY (user, id))",
  // 게시 7일 뒤 돌아보기: 사람이 고른 평가(good·ok·low)와 메모(300자), 그때 조회수
  "CREATE TABLE IF NOT EXISTS minilog_reviews (user TEXT NOT NULL, draft_id TEXT NOT NULL, verdict TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', views INTEGER, created_at INTEGER NOT NULL, PRIMARY KEY (user, draft_id))",
  // 원고 판 기록: AI 초안 직전·AI 초안·고친 글(10분마다 한 줄)·승인/게시 때 최종. 원고마다 30개까지(mini-log/functions/_writing.ts)
  "CREATE TABLE IF NOT EXISTS minilog_versions (id TEXT PRIMARY KEY, user TEXT NOT NULL, draft_id TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL)",
  'CREATE INDEX IF NOT EXISTS minilog_versions_draft ON minilog_versions (user, draft_id, created_at)',
  // 메일 계정(네이버·Gmail)마다 어디까지 받았는지. 네이버는 처음에 minilog_mail_state 값을 이어받는다
  // 아침 알림(웹 푸시) 구독: 기기(브라우저)마다 한 줄. 알림에 내용은 싣지 않는다. 같은 기기를 다른 사람이 쓰면 그 사람으로 바뀐다
  'CREATE TABLE IF NOT EXISTS minilog_push (endpoint TEXT PRIMARY KEY, user TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, last_sent_on TEXT, created_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS minilog_push_user ON minilog_push (user)',
  // 구글 캘린더 겹쳐 보기: 사람이 넣은 'iCal 형식의 비공개 주소'(계정마다 하나, 화면에는 가려서만 보여 줌). 일정은 저장하지 않고 볼 때마다 읽는다
  'CREATE TABLE IF NOT EXISTS minilog_gcal (user TEXT PRIMARY KEY, url TEXT NOT NULL, updated_at INTEGER NOT NULL)',
  // 네이버 캘린더 겹쳐 보기: 켜기 여부와 숨긴 캘린더 주소 목록만(계정은 Cloudflare 비밀값, 일정은 저장하지 않음)
  'CREATE TABLE IF NOT EXISTS minilog_ncal (user TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 0, hidden TEXT, updated_at INTEGER NOT NULL)',
  // 화면에서 직접 연결한 메일·캘린더 계정: 로그인 주소와, CRED_KEY(Cloudflare 비밀값)로 암호화한 앱 비밀번호만. 원문·키는 DB에 두지 않는다
  // 앱 공용 키(지금은 아침 알림 VAPID): 공개 키는 그대로, 비밀 키는 CRED_KEY로 암호화해서만
  'CREATE TABLE IF NOT EXISTS minilog_keys (name TEXT PRIMARY KEY, pub TEXT NOT NULL, secret TEXT NOT NULL, created_at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS minilog_creds (user TEXT NOT NULL, provider TEXT NOT NULL, login TEXT NOT NULL, secret TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (user, provider))',
  // 네이버 검색어 트렌드 결과 하루 보관(같은 주제를 하루에 한 번만 부른다). 상대값(가장 많은 때 = 100)만
  'CREATE TABLE IF NOT EXISTS minilog_trend_cache (user TEXT NOT NULL, topic TEXT NOT NULL, data TEXT NOT NULL, fetched_at INTEGER NOT NULL, PRIMARY KEY (user, topic))',
  'CREATE TABLE IF NOT EXISTS minilog_mail_cursor (user TEXT NOT NULL, account TEXT NOT NULL, uid_validity INTEGER NOT NULL DEFAULT 0, last_uid INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user, account))',
  // Claude 연결(시안 4A): 사람마다 하나, 토큰은 해시만. scopes = {minially, minilog, write}
  'CREATE TABLE IF NOT EXISTS ai_links (user TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, scopes TEXT NOT NULL, created_at INTEGER NOT NULL, last_used_at INTEGER)',
  // 'AI가 한 일'(시안 4B): AI가 바꾼 것과 되돌릴 정보. 사람이 되돌리면 undone_at
  'CREATE TABLE IF NOT EXISTS ai_actions (id TEXT PRIMARY KEY, user TEXT NOT NULL, at INTEGER NOT NULL, app TEXT NOT NULL, kind TEXT NOT NULL, summary TEXT NOT NULL, undo TEXT NOT NULL, undone_at INTEGER)',
  'CREATE INDEX IF NOT EXISTS ai_actions_user ON ai_actions (user, at)',
  // 출시 준비 O1·O2: 화면 오류 기록·문의·의견(본인 것만 읽음, 글은 500자까지)
  'CREATE TABLE IF NOT EXISTS app_reports (id TEXT PRIMARY KEY, user TEXT NOT NULL, app TEXT NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL, text TEXT NOT NULL, place TEXT NOT NULL DEFAULT \'\', version TEXT NOT NULL DEFAULT \'\')',
  'CREATE INDEX IF NOT EXISTS app_reports_user ON app_reports (user, kind, at)',
  // 미니어리 동기화 표(미니어리가 먼저 만들지만, Claude가 일정을 넣을 때 표가 없을 수도 있어 같은 모양으로)
  'CREATE TABLE IF NOT EXISTS sync_meta (space TEXT PRIMARY KEY, seq INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS sync_records (space TEXT NOT NULL, store TEXT NOT NULL, id TEXT NOT NULL, data TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (space, store, id))',
  // 쿠팡 파트너스 상품 검색 결과 1시간 보관(검색 API 시간당 횟수가 적음). 결과는 공개 상품 정보와 내 파트너스 링크
  'CREATE TABLE IF NOT EXISTS minilog_coupang_cache (user TEXT NOT NULL, keyword TEXT NOT NULL, data TEXT NOT NULL, fetched_at INTEGER NOT NULL, PRIMARY KEY (user, keyword))',
  // K-A 키워드 기회 점수 하루 보관(JSON {month, newMonth, perDay, ratio, at}: 네이버 공개 숫자만)
  'CREATE TABLE IF NOT EXISTS minilog_kw_cache (user TEXT NOT NULL, keyword TEXT NOT NULL, data TEXT NOT NULL, fetched_at INTEGER NOT NULL, PRIMARY KEY (user, keyword))',
  // K-B 오늘의 키워드 3개(한국 날짜마다 한 번 계산, JSON {items[], hints[]})
  'CREATE TABLE IF NOT EXISTS minilog_kw_daily (user TEXT NOT NULL, day TEXT NOT NULL, data TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (user, day))',
];
// 이미 만들어진 표에 나중에 더한 칸(운영 DB는 CREATE 문을 고쳐도 칸이 생기지 않는다). 있으면 건너뛴다.
const COLUMNS: [table: string, column: string, type: string][] = [
  ['minilog_drafts', 'planned_on', 'TEXT'], // 게시 예정일 YYYY-MM-DD
  ['minilog_shares', 'text', 'TEXT'],
  ['minilog_shares', 'views', 'INTEGER'], // 그 채널에서 본 수(사람이 넣음: 조회·도달)
  ['minilog_shares', 'likes', 'INTEGER'],
  ['minilog_shares', 'comments', 'INTEGER'],
  ['minilog_shares', 'saves', 'INTEGER'], // 저장·공유(인스타 저장, 스레드 재게시 등)
  ['minilog_shares', 'stats_on', 'TEXT'], // 숫자를 넣은 날 YYYY-MM-DD(한국) // '올렸어요'를 누를 때 그 채널에 올린 글(내 글 화면에서 다시 봄)
  ['minilog_drafts', 'post_type', 'TEXT'], // 글 종류(맛집·제품 등, mini-log/functions/_postTypes.ts)
  ['minilog_campaigns', 'guide', 'TEXT'], // 체험단 가이드 정리(JSON: 필수 키워드·사진 수·방문일 등)
  ['minilog_campaigns', 'pitch', 'TEXT'], // 먼저 제안한 기록(JSON: 보낸 날·메일/DM·답장)
  ['minilog_photos', 'note', 'TEXT'], // 사진마다 적는 실제 경험 메모(AI 초안 재료)
  ['minilog_drafts', 'fix_note', 'TEXT'], // 게시 직후 고칠 것 메모(24시간 뒤 한 번에)
  ['minilog_photos', 'capture', 'INTEGER'], // 1이면 화면 캡처·내려받은 그림(점검에서 '손보세요' 안내)
  ['minilog_drafts', 'variety', 'TEXT'], // AI 초안을 쓴 방식(JSON: 시작·전개·마무리). 다음 초안은 최근에 쓴 방식을 피한다
  ['minilog_photos', 'edit', 'TEXT'], // 앱에서 고친 설정(JSON: 자르기·보정·필터·글자). 원본에 다시 적용해 이어서 고친다
  ['minilog_photos', 'has_orig', 'INTEGER'],
  ['minilog_photos', 'ai', 'INTEGER'], // 1이면 사람이 'AI로 만든 사진'이라고 표시(점검·올리기 전 확인에서 'AI 활용' 표시 안내) // 1이면 R2 '{r2_key}.orig'에 고치기 전 원본이 있다
  ['minilog_campaigns', 'source_url', 'TEXT'], // 체험단 모집 공고 주소(직접 붙여 넣음, https만)
  ['minilog_campaigns', 'apply_by', 'TEXT'], // 신청 마감일 YYYY-MM-DD
  ['minilog_drafts', 'ai_body', 'TEXT'], // AI가 마지막으로 쓴 본문 원문('더 내 스타일로'에서 사람이 고친 최종본과 비교)
  ['minilog_mails', 'body_html', 'TEXT'], // 받은 메일 HTML 원문(300KB까지, 화면이 허용한 모양으로만 다시 그림)
  ['minilog_mails', 'reply_doc', 'TEXT'], // 서식 있는 답장(JSON 문서, _mailDoc.ts)
  ['minilog_mails', 'to_addr', 'TEXT'], // 내가 새로 쓴 메일의 받는 사람
  ['minilog_campaigns', 'posted_on', 'TEXT'], // 게시 완료로 바꾼 날 YYYY-MM-DD(정산 확인 알림)
  ['minilog_campaigns', 'suggest', 'TEXT'], // 메일로 본 단계 이동 제안(JSON {status, reason}). 사람이 '옮기기'를 눌러야 바뀜
  ['minilog_mails', 'reply_options', 'TEXT'], // 답장 세 안(짧게·정중·조건 협의, JSON). 사람이 하나 골라 고쳐 보낸다
  ['minilog_mails', 'account', 'TEXT'], // 받은·보낸 계정(naver·gmail, 비어 있으면 naver)
  ['minilog_prefs', 'marks_off', 'INTEGER'], // 원고 본문 밑줄 끄기(1이면 끔, 계정 기반)
  ['minilog_prefs', 'steps_done', 'INTEGER'],
  ['minilog_prefs', 'draw_presets', 'TEXT'], // 내 그림 설정(JSON, 사진 AI로 다시 그리기 화풍·분위기·시간, 글 종류별 기본)
  ['minilog_prefs', 'campaign_excludes', 'TEXT'], // 체험단 제외 품목(시안 3AB) JSON {groups, words}
  ['minilog_fonts', 'shared', 'INTEGER'], // 글씨체 같이 쓰기(1·NULL = 다른 계정도 씀, 0 = 나만). 올리면 기본으로 같이 씀(소유자 결정 2026-11-30)
  ['minilog_prefs', 'campaign_finder', 'TEXT'],
  ['minilog_prefs', 'blog_direction', 'TEXT'], // 내 블로그 방향 한 줄·시리즈(묶음 ④) JSON {line, series[]} // 체험단 찾기 지역·분야 JSON {region, topic}(아침 '새 공고' 알림에 씀)
  ['minilog_drafts', 'keywords', 'TEXT'], // 고른 키워드(K1): JSON {main, subs[]}. 개요·초안·발행 전 점검이 같이 쓴다
  ['minilog_drafts', 'thumb_auto', 'TEXT'], // 썸네일 자동 준비(시안 1A): JSON {key: 제목, text: AI가 짠 글자 또는 null, at}. 같은 제목이면 AI를 다시 부르지 않는다
  ['minilog_campaigns', 'auto', 'INTEGER'], // 1이면 아침 예약 작업이 내 조건으로 '관심'에 자동으로 담은 공고(사람이 빼거나 단계를 바꿀 수 있음)
  ['minilog_prefs', 'campaign_auto', 'TEXT'], // 체험단 자동 담기 설정 JSON {on, per_day}(없으면 켬·하루 5개)
  ['minilog_campaigns', 'revisions', 'TEXT'], // F3 업체 수정 요청(JSON [{id, round, text, done, from, at}]). 원고 옆 체크와 협찬 카드 기록이 같이 쓴다
  ['minilog_prefs', 'post_types', 'TEXT'], // 글 종류 설정(JSON: 순서·숨김·기본 뼈대 고침·새 글 종류) // 첫 안내 3단계를 다 봄(1, 계정 기반)
];

/** 표 정의 전체의 지문(FNV-1a). 두 앱(hub·mini-log)이 같은 코드를 쓰므로 같은 값이 나온다 */
export const SCHEMA_VERSION = (() => {
  let h = 0x811c9dc5;
  for (const ch of JSON.stringify([TABLES, COLUMNS])) { h ^= ch.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
})();

export async function ensureHubSchema(db: D1Database) {
  if (ready.has(db)) return;
  // 이미 지금 구조로 만들어진 DB면 읽기 한 번으로 끝낸다(요청마다 바인딩 객체가 새로 와도 CREATE·PRAGMA를 다시 돌지 않게).
  const done = await db.prepare('SELECT version FROM hub_schema_meta WHERE id = 1').first<{ version: string }>().catch(() => null);
  if (done?.version === SCHEMA_VERSION) { ready.add(db); return; }
  await db.batch(TABLES.map(sql => db.prepare(sql)));
  for (const [table, column, type] of COLUMNS) await ensureColumn(db, table, column, type);
  await db.prepare('CREATE TABLE IF NOT EXISTS hub_schema_meta (id INTEGER PRIMARY KEY CHECK (id = 1), version TEXT NOT NULL)').run();
  await db.prepare('INSERT INTO hub_schema_meta (id, version) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET version = excluded.version').bind(SCHEMA_VERSION).run();
  ready.add(db);
}
