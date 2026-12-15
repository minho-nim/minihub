# Cloudflare 설정 안내 (소유자가 직접)

미니허브 저장소는 앱마다 Cloudflare Pages 프로젝트를 따로 씁니다. 같은 GitHub 저장소를 보고 **Root directory만 다릅니다.**
각 프로젝트는 **같은 D1 데이터베이스**를 `DB`라는 이름으로 연결합니다(미니어리 표와 이름이 겹치지 않게 만들어 둠).

## 1. 기존 minially 프로젝트 (완료)
| 칸 | 값 |
|---|---|
| Root directory | `minially` ✅ |
| Build watch paths → Include paths | `minially/*` (hub·mini-log만 고쳤을 때 다시 빌드하지 않게, 선택) |

## 2. 새 프로젝트 두 개 만들기
Workers & Pages → Create → Pages → Connect to Git → `minho-nim/minihub` 선택.

| 칸 | minihub 프로젝트 | mini-log 프로젝트 |
|---|---|---|
| Project name | `minihub` | `mini-log` |
| Production branch | `main` | `main` |
| Build command | `npm run build` | `npm run build` |
| Build output directory | `dist` | `dist` |
| Root directory | `hub` | `mini-log` (프로젝트 이름과 같은 폴더) |
| Build watch paths | `hub/*`, `shared/*` | `mini-log/*`, `shared/*` |

주소가 `minihub.pages.dev`·`mini-log.pages.dev`로 안 나오면(이미 다른 사람이 쓰는 이름) 실제 주소를 알려 주세요. `shared/client/api.ts`의 `APP_LINKS`를 고칩니다.

## 3. 데이터베이스 연결 (두 프로젝트 모두)
Settings → Bindings → Add → D1 database
- Variable name: `DB`
- D1 database: **minially 프로젝트가 쓰는 것과 같은 DB** (minially 프로젝트 Settings → Bindings에서 이름 확인)

처음 로그인할 때 새 표(hub_sessions·hub_attempts·ai_usage·minilog_drafts)가 자동으로 생깁니다. 미니어리 표(sync_*)는 건드리지 않습니다.

## 3-1. 사진 저장소 R2 (mini-log 프로젝트만)
1. Cloudflare 왼쪽 메뉴 **R2 Object Storage** → **Create bucket** → 이름 `minilog-photos` (지역은 자동). 처음 쓰면 R2 사용 신청(무료 10GB)을 먼저 해야 할 수 있습니다.
2. mini-log 프로젝트 Settings → Bindings → Add → **R2 bucket** → Variable name `MINILOG_PHOTOS`, bucket `minilog-photos`
3. 공개 주소(Public access)는 **켜지 않습니다.** 사진은 로그인한 본인만 앱을 거쳐 봅니다.

사진은 게시 완료 후 30일이 지나면 앱이 지웁니다(원고 목록을 열 때 정리). R2 수명 규칙은 따로 넣지 않아도 됩니다.

## 4. 비밀값 (Settings → Variables and Secrets → Add → **Secret**)
| 이름 | 값 | minihub | mini-log |
|---|---|---|---|
| `USER_CODE_HASHES` | `C:<해시>,D:<해시>` (아래 5번) | ✅ | ✅ |
| `GEMINI_KEY_C` | 사용자 C의 Gemini API 키 | ✅ | ✅ |
| `GEMINI_KEY_D` | 사용자 D의 Gemini API 키 | ✅ | ✅ |
| `STATS_API_TOKEN` | 아무도 못 맞힐 긴 무작위 글자(Minoffia 통계용) | ✅ | |
| `GEMINI_MODEL` | (선택) 기본 `gemini-3.5-flash-lite`(사용자 C·D 같음)가 안 될 때만 | 선택 | 선택 |

비밀값을 넣거나 바꾼 뒤에는 Deployments에서 **Retry deployment**를 한 번 해야 반영됩니다.

## 4-1. 미니어리 '사진으로 일정 넣기' (minially 프로젝트, 2026-11-26)
minially 프로젝트에도 아래 비밀값을 **minihub·mini-log와 같은 값**으로 넣어야 사진 읽기가 켜집니다(없으면 앱이 "아직 연결되지 않았어요"라고 안내).

| 이름 | 값 | 넣는 곳 |
|---|---|---|
| `USER_CODE_HASHES` | minihub와 같은 값(`C:<해시>,D:<해시>`) | minially 프로젝트 Secret |
| `GEMINI_KEY_C`, `GEMINI_KEY_D` | minihub와 같은 키 | minially 프로젝트 Secret |
| `GEMINI_PHOTO_MODEL` | (선택) 기본 `gemini-3.5-flash-lite`가 안 될 때만 | minially 프로젝트 변수 |

미니어리 코드가 미니허브 사용자 코드와 같아야 그 사람의 키로 읽습니다. 넣은 뒤 **Retry deployment**.

**로그인 코드 기준은 미니허브(2026-11-26, 미니어리 0.1.20부터):** 미니허브의 `USER_CODE_HASHES`에 있는 코드면 미니허브·미니로그·미니어리 세 앱 모두 로그인됩니다. 미니어리는 예전 `SYNC_CODE_HASHES`(해시만)도 그대로 받으니 지우지 않아도 됩니다. 해시 규칙이 같아 같은 코드면 미니어리 데이터 공간도 그대로입니다(코드·해시를 바꿀 필요 없음). 새 사람을 붙일 때는 미니허브 줄에만 넣고, 같은 줄을 mini-log·minially 프로젝트에 복사합니다. 사진은 서버에 저장되지 않고, 사용량은 미니허브 AI 사용량에 '미니어리'로 잡힙니다.

## 4-2. 미니로그 네이버 메일 자동 처리 (mini-log 프로젝트, 2026-11-26)
메일을 15분마다 받아 협찬 관련 메일을 고르고 답장 초안을 써 둡니다. 보내기는 사람이 '보내기 → 보내기 확정'을 누를 때만 됩니다.
1. 사람마다 네이버 메일 → 환경설정 → POP3/IMAP 설정 → IMAP 사용함.
2. 네이버 2단계 인증을 켜고 메일용 **애플리케이션 비밀번호**를 만든다(진짜 네이버 비밀번호는 쓰지 않는다. 문제가 생기면 그 앱 비밀번호만 지우면 끊긴다).
3. mini-log 프로젝트 비밀값(Secret):
   - `NAVER_MAIL_C` = `아이디@naver.com:애플리케이션비밀번호`
   - `NAVER_MAIL_D` = 같은 형식(D가 쓸 때만)
   - `GMAIL_MAIL_C` = `주소@gmail.com:앱비밀번호` (Gmail, 선택. 구글 계정 2단계 인증 → 보안 → 앱 비밀번호. 빈칸은 지워도 되고 서버가 지움)
   - `GMAIL_MAIL_D` = 같은 형식(D가 쓸 때만). 네이버·Gmail을 둘 다 넣으면 한 메일함에 모이고, 답장은 받은 계정으로 나간다
   - `NAVER_CAL_C`·`NAVER_CAL_D` = `아이디@naver.com:애플리케이션비밀번호` (네이버 캘린더 겹쳐 보기, 선택. 넣지 않으면 `NAVER_MAIL_C·D` 값을 그대로 씀. 캘린더용 애플리케이션 비밀번호를 따로 만들고 싶을 때만 넣음). 미니로그 캘린더 → '네이버 일정 겹쳐 보기'에서 사람이 켜야 읽기 시작하고, 읽기만 함(caldav.calendar.naver.com)
   - `NAVER_API_C`·`NAVER_API_D` = `클라이언트ID:클라이언트시크릿` (네이버 검색량, 선택. 계정마다 자기 키. 네이버 클라우드 NAVER API HUB에서 '검색어 트렌드' 키를 받음. 미니로그 글감 > 수요 예측의 '키 넣기'로 화면에서 넣어도 되고 그쪽이 먼저 쓰임(암호화 저장). 없으면 데이터랩 바로가기만 보임)
   - `NAVER_SEARCHAD_C`·`NAVER_SEARCHAD_D` = `고객ID:액세스라이선스:비밀키` (네이버 검색광고 API, 선택·무료. 계정마다 자기 키. searchad.naver.com › 도구 › API 사용 관리에서 받음. 키워드 고르기의 '한 달 검색·기회 배수'와 오늘 화면 '오늘의 키워드'에 씀. 미니로그 설정 › 연결에서 화면으로 넣어도 되고 그쪽이 먼저 쓰임(암호화 저장). 네이버 API 키(블로그 검색)도 함께 있어야 함)
   - `COUPANG_C`·`COUPANG_D` = `AccessKey:SecretKey` (쿠팡 파트너스 공식 Open API, 선택. 계정마다 자기 키. 쿠팡 파트너스 → 추가 기능 → Open API에서 받음. 미니로그 원고 > 제휴 링크 넣기의 '키 연결'로 화면에서 넣어도 되고 그쪽이 먼저 쓰임(암호화 저장). 쿠팡 사이트는 긁지 않음)
   - 권장: 블로그·협찬 전용 Gmail을 새로 만들어 쓰기(앱 비밀번호가 새도 협찬 메일만 영향), Gemini 키용 구글 계정과는 따로
   - `MAIL_CRON_TOKEN` = 아무도 모르는 긴 글자(예: `openssl rand -hex 32`로 만든 값)
4. GitHub 저장소 → Settings → Secrets and variables → Actions → New repository secret: `MAIL_CRON_TOKEN` = 3번과 **같은 값**. 그러면 `mail-sync.yml`이 15분마다 받는다. 토큰이 없으면 예약 작업은 아무것도 안 한다.
5. 다시 배포(비밀값은 배포 뒤 적용) → 미니로그 '메일' 화면에서 '지금 받기'로 한 번 확인.
- 서버 주소는 imap.naver.com(993, SSL)·smtp.naver.com(465, SSL). 키·비밀번호는 채팅·코드에 붙여 넣지 말 것.

## 4-3. 미니로그 아침 알림 (mini-log 프로젝트, 2026-11-27)
할 일(마감·답장·오늘 올릴 원고)이 있는 날 아침 8시 31분쯤 휴대폰으로 한 번 알립니다. 알림에는 내용을 싣지 않고, 휴대폰이 로그인된 상태로 할 일 제목만 읽어 보여 줍니다.
1. 미니로그 → 설정 → 아침 알림 → **알림 키 만들기(관리자)**. 키는 그 기기 안에서만 만들어지고 서버로 가지 않는다.
2. mini-log 프로젝트 비밀값(Secret): `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`에 나온 두 값을 넣는다(채팅·코드에 붙이지 말 것). 다시 배포.
3. 토큰은 메일 자동 받기와 같은 `MAIL_CRON_TOKEN`을 쓴다(GitHub Actions 비밀값도 같은 것). `brief-push.yml`이 매일 아침 부른다.
4. 각자 휴대폰에서 미니로그 → 설정 → **이 기기에서 아침 알림 켜기** → 알림 허용. 아이폰은 사파리에서 '홈 화면에 추가'한 미니로그 앱에서 켜야 한다.
- 키를 바꾸면 이미 켠 기기는 다시 켜야 한다. 시험용 `PUSH_TEST_ORIGIN`은 운영에 넣지 않는다.

## 4-4. 미니로그 메일·캘린더를 화면에서 직접 연결 (mini-log 프로젝트, 2026-11-28)
- 비밀값 이름: `CRED_KEY` (Secret). 넣는 곳: Cloudflare → mini-log → Settings → Variables and Secrets.
- 값 만들기: 미니로그 설정 → '메일·캘린더 연결' → '아직 화면에서 연결할 수 없어요 · 관리자용' → '암호화 키 만들기'(브라우저 안에서만 만들고 서버로 보내지 않음). 32바이트를 base64로 적은 글자입니다.
- **CRED_KEY를 넣지 않아도 됩니다(2026-11-28, 소유자: '미노피아처럼 바로 켜지게').** 없으면 이미 운영에 있는 `MAIL_CRON_TOKEN`에서 HKDF로 암호화 키를 뽑아 씁니다. `MAIL_CRON_TOKEN`을 바꾸면 화면에서 넣은 연결과 알림 키를 다시 만들어야 합니다(연결은 다시, 알림은 끄고 켜기). 따로 두고 싶으면 CRED_KEY를 넣으면 그것이 먼저입니다.
- **MAIL_CRON_TOKEN도 없으면(2026-11-29, 소유자: '미노피아는 알림이 바로 되던데')** 로그인에 쓰는 `USER_CODE_HASHES`에서 뽑습니다(운영에 늘 있음). 그래서 아무것도 새로 넣지 않아도 아침 알림·메일 연결이 켜집니다. 사용자 코드를 바꾸면 키가 바뀌어, 화면에서 넣은 메일 연결은 다시 하고 알림은 다시 켜야 합니다(알림 키는 앱이 새로 만듦). 순서: `CRED_KEY` → `MAIL_CRON_TOKEN` → `USER_CODE_HASHES`.
- 아침 알림 키도 이 키 하나로 해결됩니다: `VAPID_PUBLIC_KEY·VAPID_PRIVATE_KEY`가 없으면 앱이 처음 한 번 알림 키를 만들어 비밀 키만 `CRED_KEY`로 암호화해 D1 `minilog_keys`에 둡니다. 그래서 4-3의 VAPID 비밀값은 이제 넣지 않아도 됩니다(넣어 두면 그것을 먼저 씀).
- 쓰임: 사용자가 화면에서 넣은 네이버·Gmail 앱 비밀번호를 AES-GCM으로 암호화해 D1 `minilog_creds`에 저장합니다. 키가 없으면 화면 연결은 꺼진 채로 보이고, 지금처럼 `NAVER_MAIL_C·D`·`GMAIL_MAIL_C·D` 비밀값만 씁니다.
- 둘 다 있으면 화면에서 넣은 연결이 먼저입니다(소유자 결정). 화면에서 '끊기'를 누르면 비밀값으로 돌아갑니다.
- 키를 바꾸거나 지우면 저장된 연결이 풀리지 않으니, 사용자가 다시 연결해야 합니다.
- **CRED_KEY를 나중에 넣을 때(2026-12-11 보안 리뷰 권장: 열쇠를 다른 비밀값과 나눠 두기).** 넣어도 연결이 끊기지 않습니다. 앱이 CRED_KEY로 안 풀리면 예전 키(`MAIL_CRON_TOKEN` → `USER_CODE_HASHES`)로 한 번 더 풀고, 메일 자동 받기(15분마다)가 돌 때 예전 키로 잠근 화면 연결·쿠팡·검색광고·네이버 API 키·알림 키를 CRED_KEY로 다시 잠급니다(`rekeySealed`). 순서: 이 코드가 배포된 뒤 CRED_KEY를 넣고 다시 배포 → 15분 안에 옮겨짐. 옮긴 뒤에도 `MAIL_CRON_TOKEN`은 그대로 두세요(자동 받기에 씀).
- 값 만들기(Windows PowerShell): `$b=New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)` — 나온 한 줄을 Cloudflare 비밀값에만 붙여 넣고, 채팅·메모에 남기지 않습니다.

## 4-5. 미니어리 녹음 알림 (minially 프로젝트, 2026-12-05)
녹음 알림을 켠 일정의 시작 시각에 휴대폰으로 '녹음 시작 · 일정 제목' 알림을 보냅니다. 무료 예약 서비스 **cron-job.org**가 1분마다 서버를 깨웁니다(GitHub Actions 예약은 몇 분씩 늦어 쓰지 않음).
1. 아무도 모르는 긴 글자(16자 이상, 예: 비밀번호 관리자로 만든 32자)를 하나 정합니다. 채팅·코드·커밋에 붙이지 않습니다.
2. Cloudflare → minially → Settings → Variables and Secrets → Add → **Secret** 이름 `RECORD_CRON_TOKEN`, 값은 1의 글자. 저장 뒤 **Retry deployment**.
3. cron-job.org 가입(무료) → Create cronjob:
   - URL: `https://<미니어리 주소>/api/record-cron`
   - Schedule: Every 1 minute
   - Advanced → Request method **POST**, Headers에 `x-cron-token` = 1의 글자
   - 저장 뒤 'Test run'이 `{"due":0,...}`처럼 나오면 연결됨(401이면 글자가 다름).
4. 각자 휴대폰: 사파리에서 미니어리를 **홈 화면에 추가** → 그 앱으로 열고 로그인 → 설정 › 달력 › 녹음 알림 → **녹음 알림 켜기** → 허용 → **시험 알림 받기**.
5. (선택) 단축어 앱에 '미니어리 녹음 시작' 단축어(음성 메모 → 녹음 동작 하나)를 만들면 알림을 열고 '녹음 시작' 한 번으로 녹음됩니다.
- 알림 키(VAPID)는 따로 넣지 않아도 됩니다. 처음 켤 때 서버가 만들어 비밀 키만 `RECORD_CRON_TOKEN`에서 뽑은 키로 암호화해 D1 `record_keys`에 둡니다. `VAPID_PUBLIC_KEY`·`VAPID_PRIVATE_KEY`를 넣으면 그것을 먼저 씁니다. **`RECORD_CRON_TOKEN`을 바꾸면** 알림 키가 새로 생겨 각 휴대폰에서 알림을 다시 켜야 합니다(cron-job.org 머리 값도 함께 바꾸기).
- 장소 찾기는 OpenStreetMap(무료, 키 없음)을 씁니다. 위치는 알림을 연 휴대폰 안에서만 확인하고 서버로 보내지 않습니다.
- 시험용 `PUSH_TEST_ORIGIN`·`GEO_TEST_BASE`는 운영에 넣지 않습니다.

## 4-6. 미모티콘 (mimoticon 프로젝트, 2026-12-06)
이모티콘 만들기 앱. 지금은 로그인·설정만 있는 기본 틀입니다(만들기 화면은 시안 승인 뒤).
| 칸 | 값 |
|---|---|
| Project name | `mimoticon` (주소 https://mimoticon.pages.dev) |
| Production branch | `main` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | `mimoticon` |
| Build watch paths → Include | `mimoticon/*`, `shared/*` (다른 앱만 바뀐 PR에서는 빌드하지 않게) |
- Settings → Bindings → D1 database: 변수 이름 `DB`, **minihub와 같은 데이터베이스**(아이디·비밀번호가 그대로 통함).
- Secret: `USER_CODE_HASHES` = minihub와 같은 값. AI를 쓰지 않아 Gemini 키는 넣지 않습니다.
- 넣은 뒤 Deployments → **Retry deployment**. 확인: `https://mimoticon.pages.dev/api/me` → `{"user":null}`.
- 얼굴·지문 로그인은 주소마다 따로라, 미모티콘 설정 › 로그인에서 기기를 한 번 더 등록합니다.

<a id="minoclaw"></a>
## 4-7. 미노클로 (소유자 전용)

1. Pages에서 GitHub `minho-nim/minihub`를 연결합니다. 운영 브랜치는 `main`, 루트는 `minoclaw`, 빌드는 `npm run build`, 출력 폴더는 `dist`, `NODE_VERSION`은 `24`입니다.
2. 기존 미니허브 D1을 `DB`로 연결합니다. 운영 환경에만 허브와 같은 `USER_CODE_HASHES` 비밀값을 넣고 `MINOCLAW_OWNER`에 내 계정 문자 하나(C 또는 D)를 지정합니다. 설정이 없으면 게임은 열리지 않습니다. 미리보기에는 운영 DB와 비밀값을 연결하지 마세요.
3. Pages Functions가 모든 경로에서 실행되도록 유지하고 사용량 한도 초과 시 차단(Fail closed)을 선택합니다. 정적 파일만 올리면 보호되지 않습니다. 다시 배포한 뒤 로그아웃 상태로 `/game.js`가 로그인 화면으로 이동하는지 확인합니다.
4. 새 주소에서 허브 아이디·비밀번호 또는 긴 코드로 로그인합니다. 패스키는 게임 방법에서 이 주소에 따로 등록합니다. 코인을 넣고 허브의 앱 연결 화면을 새로 열어 내 횟수를 확인합니다.
5. 검증 후 `minoclaw/pages/index.html`의 기존 Sites 목적지를 새 주소로 교체합니다. 허브는 이 GitHub Pages 연결 주소를 그대로 사용합니다. 집계는 새 버전에서 전송에 성공한 기록부터 시작합니다.

## 5. USER_CODE_HASHES 만들기
minihub가 배포되면 `https://minihub.pages.dev/code-hash.html`을 엽니다.
사용자를 고르고 미니어리 로그인 코드를 넣으면 `C:abc…` 한 줄이 나옵니다(코드는 브라우저 안에서만 계산하고 어디에도 보내지 않음).
C와 D를 쉼표로 이어 붙여 `USER_CODE_HASHES`에 넣습니다. 예: `C:abc…,D:def…`

## 6. 확인
- minihub.pages.dev: 로그인 → 대시보드에 "사용자 C" · Gemini 연결됨
- mini-log.pages.dev: 로그인 → 새 원고 → 경험 적고 "AI로 초안 만들기"
