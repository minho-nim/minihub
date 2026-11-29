# Codex 인계 문서 — MINIHUB 1차 개발 (Claude)

작성일: 2026-11-23 · **마지막 갱신: 2026-11-25 23:50 KST**(PR #61 병합·운영 반영 확인 뒤) · 작업 브랜치: `claude/elegant-bohr-dlpqjt` · 처음 PR: minho-nim/minihub #29~#31 (저장소 이름은 2026-11-23에 minially → minihub로 바뀜)
이 문서는 **실제로 구현·검증한 것**과 **계획만 세운 것**을 나눠 적었습니다. 검증 표시가 없는 항목은 검증하지 않은 것입니다.

## 0. 제품 개념(소유자가 정함, 2026-11-24)
- (2026-11-25 소유자 확인) 미니로그에서 각자 자기 숫자(합계·월별 내역)를 보고, 같은 숫자가 미니허브로 가서 사람별로 비교·분석된다. 그래서 두 앱은 같은 계산(`shared/server/report.ts`)을 쓴다.
- 미니로그: 개인별 블로그 관리 반자동화. 미니허브: 개인별 활동을 받아 모아 보고·개별로 보고·비교(나중에 다른 앱도 붙음). 미니어리: 허브에 붙는 일정 앱.
- 미노피아(별도 저장소): 개발·대화·지식을 쌓고 허브 내용도 모아 모든 프로젝트를 총괄. 민랩(별도 저장소): 공개 포트폴리오 웹.

## 1. 구조
```
(저장소 minho-nim/minihub, 예전 이름 minially)
├── minially/   기존 미니어리 전체(웹 + Windows 앱 + Pages Functions). 위치만 옮김, 코드 변경 없음
├── hub/        미니허브 대시보드(React + Vite + Pages Functions)
├── mini-log/   미니로그(React + Vite + Pages Functions)
├── shared/
│   ├── server/   로그인·세션(auth), Gemini 호출(ai), 사용량(usage), 표 만들기(schema), 공통 타입(d1)
│   ├── client/   브라우저 fetch 도구·앱 주소(api.ts)
│   ├── ui/       공통 색·글자 토큰(base.css)
│   └── testing/  가짜 Gemini 서버(mock-gemini.mjs)
├── docs/       SETUP_CLOUDFLARE.md(소유자 설정), 이 문서
└── .github/workflows/  deploy-pages·desktop-release·deploy-release(미니어리), hub-minilog-check(hub·mini-log 검사)
```
- 앱마다 `package.json`·`package-lock.json`이 따로 있습니다(npm workspaces 안 씀). 이유: Windows 앱(electron-builder)이 `minially/node_modules`를 그대로 묶어서, 의존성을 위로 끌어올리면 패키징이 깨질 수 있습니다.
- `shared/`는 외부 패키지를 import하지 않습니다. React 컴포넌트는 공유하지 않습니다(바깥 폴더에서 react를 찾지 못함). 공유하려면 Vite `resolve.dedupe`와 tsconfig `paths`를 같이 맞춰야 합니다.

## 2. 구현 완료(검증함)
| 기능 | 위치 | 검증 |
|---|---|---|
| 미니어리 → `minially/` 이동, 워크플로 경로 수정 | `minially/`, `.github/workflows/*` | lint·build·build:pages·단위 32·데스크톱 20·동기화 13·화면 223 통과 |
| 운영 배포 안전장치(`MINIHUB_LAYOUT_READY`) | `deploy-release.yml` | 변수 설정은 소유자 완료. 워크플로 실제 실행은 아직 안 함 |
| 공통 로그인(미니어리 코드 그대로) + 서버 세션 | `shared/server/auth.ts` | hub·minilog 시험 |
| 세션: 무작위 32바이트 토큰, D1에는 해시만, HttpOnly·SameSite=Lax·(https면)Secure, 30일 | 〃 | 쿠키 확인 |
| 틀린 코드 IP별 10분 20회 제한 | 〃 (`hub_attempts`) | 코드 리뷰만(시험 없음) |
| 앱별 세션 분리(hub 세션은 minilog에서 못 씀) | `sessionFor(..., app)` | 코드 리뷰만 |
| 로그아웃(서버 세션 삭제 + 쿠키 비움), 만료 세션 무효 | 〃 | 시험(로그아웃 후 새로고침해도 로그인 화면) |
| 다른 사이트에서 보낸 상태 변경 요청 거절(Origin 검사) | `sameOrigin` | 시험(다른 Origin 403) |
| 사용자별 Gemini 키(Cloudflare 비밀값 `GEMINI_KEY_C/D`) | `shared/server/ai.ts` | 가짜 Gemini로 시험 |
| Gemini 오류 구분: 키 없음·키 오류·호출 제한(분당)·하루 한도·안전 차단·응답 오류·지연 | 〃 | 호출 제한·한도 초과는 시험, 나머지는 코드 리뷰만 |
| AI 호출 기록(사용자·앱·모델·작업·입력/출력 토큰·성공/오류) | `ai_usage` 표 | 시험(대시보드 숫자) |
| 미니허브 대시보드: 숫자 타일·앱 카드·앱별 사용량 막대/표·계정·Gemini 안내·로그아웃 | `hub/src/App.tsx` | PC 1400·폰 400 가로 넘침 0, 콘솔 오류 0 |
| 미니 가족 디자인: 캐릭터 토몽이(새싹 달린 토마토 SVG), 손글씨 서명 로고, 토마토 서명 색, 앱별 손글씨 글꼴(앱에 내장) | `shared/ui/tomong.ts`, `shared/ui/base.css`, `hub/DESIGN.md` | 화면 확인(PC·폰), 시험 통과 |
| 코드 해시 도우미(브라우저 안에서만 계산) | `hub/public/code-hash.html` | 시험(서버 요청 없음) |
| 미니허브 통합 대시보드(기본, C·D 합계·사용자별·앱별·모델·작업별·오류 종류·게시 글 수) ↔ 내 대시보드 토글(선택은 브라우저에 기억) | `hub/functions/api/overview.ts`, `hub/src/App.tsx` | 시험(합계·사용자별 숫자, 토글 유지, 비로그인 401) |
| 미니로그 내 대시보드(게시 글·AI 호출·토큰·오류·작업별·원고 상태·사진 용량·삭제 예정) | `mini-log/functions/api/dashboard.ts` | 시험(다른 사용자 숫자 섞이지 않음) |
| 미니로그 문체: 내 문체 1개 + 참고 블로그 문체 여러 개(최대 10). 글 붙여 넣기 → 분석 → 원고마다 문체 선택(내 문체/참고/없음). 참고 문체는 말투·리듬·구성만 쓰고 자주 쓰는 표현은 AI에 보내지 않으며 베끼지 말라고 안내 | `mini-log/functions/_style.ts`, `api/styles/*`, `minilog_drafts.style_id` | 가짜 Gemini로 시험(참고 문체 표현이 프롬프트에 안 들어감, 남의 문체 수정·삭제 404, 지우면 원고는 내 문체로) |
| 사진 순서 바꾸기, 순서 변경·삭제 시 본문 [사진 n] 번호 자동 맞춤 | `api/drafts/[id]/photos.ts` PUT, `mini-log/src/photoMarkers.ts` | 시험 |
| 미니로그 협찬·광고 수익 기록: 캠페인(업체·이름·제공 내용·금액·마감일·상태·받은 날·연결 원고·메모), 광고 수익, 내 대시보드 수익 칸(이번 달·6개월·받을 금액·다가오는 마감). 본인 화면 + 미니허브 통합 대시보드(소유자 요청, C·D 합계·사용자별·6개월·다가오는 마감)에서 봄. Minoffia 통계 API(/api/stats)에는 내보내지 않음 | `mini-log/functions/_campaigns.ts`, `api/campaigns/*`, `mini-log/src/Campaigns.tsx` | 시험(정산→수익 합계, 잘못된 날짜·금액·상태·남의 원고 거절, 다른 사용자 404) |
| 미니로그 콘텐츠 캘린더: 게시 예정 원고·게시 완료·협찬 마감을 한 달 달력에, 날짜를 골라 그날 게시할 원고 만들기, 원고에 게시 예정일 | `mini-log/src/Calendar.tsx`, `minilog_drafts.planned_on` | 시험(예정·마감 표시, 날짜로 원고 생성, 예정일 지우면 빠짐, 잘못된 날짜 400, 다른 사용자 안 보임) |
| 운영 DB 기존 표에 칸 더하기: `ensureColumn`(PRAGMA로 확인 뒤 없을 때만 ALTER TABLE ADD COLUMN) | `shared/server/schema.ts` | 시험(예전 구조 표 + 기존 원고 유지, 두 번 실행해도 안전) |
| 미니로그 내 블로그(사용자당 최대 5개, 네이버·티스토리): 네이버 아이디·주소 또는 티스토리 주소 → 공개 RSS(rss.blog.naver.com/아이디.xml, 이름.tistory.com/rss)로 최근 글 가져오기(블로그 키: 네이버는 아이디, 티스토리는 `tistory:이름`), 게시 주소(logNo)로 미니로그 원고 자동 짝짓기, 통계 캡처를 Gemini가 읽어 조회·공감·댓글 기록(캡처 저장 안 함), 직접 적기, 조회수·공감 정렬, 대시보드 조회수 TOP 3 | `mini-log/functions/_blog.ts`, `api/blog/*`, `mini-log/src/Blog.tsx`, 표 `minilog_blogs`·`minilog_posts`, 시험용 `BLOG_RSS_BASE` | 가짜 RSS·가짜 Gemini로 시험(없는 블로그, 짝짓기, 캡처 읽기·못 찾은 글, 쉼표 숫자, 다시 가져와도 숫자 유지, 다른 사용자 404). **실제 네이버 RSS 호출은 미검증**(작업 공간에서 접속 불가) |
| 미니로그 글감 추천: 다가오는 시기(앱 안 1년 달력 + 설·추석 날짜 표 2026~2029, 앞으로 45일) + 참고 블로그(사용자당 10개, 공개 RSS 최근 글 **제목만**) + 내 블로그(조회수 높은 글·자주 쓰는 태그·최근 글)·내 문체 요약·협찬 마감·게시 예정 → Gemini가 글감 8개(글감·제목·이유·해시태그·출처). "최신 검색 포함"을 켰을 때만 Gemini 구글 검색(`tools: google_search`, 이때는 JSON 모드를 못 써서 답 글에서 JSON을 꺼냄). 마지막 추천은 사용자별 저장. "이걸로 원고 만들기"(예정일 선택) → 제목·해시태그만 채운 원고(경험 칸은 비움). 구글 트렌드 RSS는 뉴스·연예 위주라 블로그 글감에 안 맞아 뺌(소유자 결정) | `mini-log/functions/_ideas.ts`(`upcomingSeasons`), `api/ideas/index.ts`·`watch.ts`, `mini-log/src/Ideas.tsx`, 표 `minilog_watch`·`minilog_ideas`, `callGemini`의 `search` | 가짜 Gemini로 시험(시기·참고 블로그 제목이 프롬프트에 들어감, 검색 모드에 tools 전송·글 섞인 JSON 읽기, 없는 블로그 오류, 다시 열어도 유지, 원고 생성, 비로그인 401, 시기 계산·해 넘김·설/추석). **실제 Gemini 검색 연결은 미검증**. 설·추석 표는 2029년까지라 그 뒤는 더해야 함 |
| 미니로그 올리기 보조(원고 ④ 올리기·게시): 한 번에 복사(제목·본문·해시태그, 본문의 [사진 n]은 '📷 사진 n'으로), 블로그처럼 보이는 미리보기에서 제목·문단·사진·해시태그를 눌러 바로 복사(사진은 PNG 이미지로 클립보드에 넣어 글쓰기에 바로 붙여 넣기, `PostPreview.tsx`), 사진을 글 순서대로 `minilog_날짜_01.jpg`로 받기(한글 파일 이름은 일부 브라우저에서 'download'로 바뀌어 영문), 네이버 글쓰기 열기, 올린 뒤 주소 넣어 게시 완료 | `mini-log/src/publishKit.ts`, `mini-log/src/PostPreview.tsx`, `mini-log/src/App.tsx` Editor | 시험(클립보드 글·이미지(PNG), 받은 파일 이름 2개, 게시 완료 뒤 숨김). 네이버 글쓰기 주소(`GoBlogWrite.naver`)와 네이버 에디터에 이미지 붙여 넣기는 실제로 확인하지 못함 |
| 월간 보고(미니로그 '월간보고' 탭 + 미니허브 '월간 보고' 칸): 그달 게시 글(블로그 RSS 기준, 미니로그 게시 수 따로)·조회·공감·댓글 합계, 조회수 TOP 5, 글 목록, 자주 쓴 태그, 받은 금액(협찬·광고·기타, 받은 날 기준), 협찬 건수, AI 사용량, 지난달 대비(+n ▲%), **규칙 기반 한 줄 평**(AI 없이 숫자로만 문장, 다음 달 글감 안내). 미니허브는 C·D 합계 + 사람별 비교표 + 각자 요약·TOP 3. 'PDF로 저장' = 브라우저 인쇄(A4 서식, 메뉴·버튼 빠짐, 수익·AI 사용량은 체크할 때만) | `shared/server/report.ts`(`monthlyReport`, `reportComments`), `shared/client/report.ts`, `mini-log/functions/api/report.ts`, `hub/functions/api/report.ts`, `mini-log/src/Report.tsx`, `hub/src/Monthly.tsx`, 두 앱 `app.css`의 `@media print` | 시험(합계·지난달 비교·달 이동·한 줄 평 문장·인쇄 서식에서 숨김·PDF 생성·다른 사용자 숫자 안 섞임·잘못된 달 400·비로그인 401). 조회수는 누적 숫자를 적은 날 기준이라 '그달 조회수'가 아니라 '그달 올린 글의 조회수 합계' |
| hub 설정 '내 설정': 이름 바꾸기(1~20자, 두 앱·통합 화면·월간 보고에 표시, 기본 '사용자 C'), 화면 테마(기기 설정 따라·밝게·어둡게, 서버 저장 → 두 앱 적용, 기기에도 기억해 첫 화면 깜빡임 없음), 처음 볼 대시보드(이 기기). 로그인 화면 문구 '코드를 입력해 주세요', 코드 칸은 비밀번호 칸(브라우저 비밀번호 저장으로 이 기기에 코드 기억), 로그인 유지는 쓰는 동안 자동 연장(남은 기간이 15일보다 짧으면 `/api/me`가 30일로 늘림). mini-log의 hub 링크·안내는 'hub'로 표기 | `shared/server/profile.ts`, 표 `hub_profiles`, `hub/functions/api/settings.ts`, `shared/server/auth.ts` `renewCookie`, `shared/client/theme.ts`, `hub/src/names.ts`, `hub/src/App.tsx` `SettingsCard` | 시험(이름 바꾸기·통합/월간 보고 반영·잘못된 이름·테마 400, 테마 유지, mini-log에 이름·테마 반영, 비밀번호 칸 속성, 세션 연장) |
| 협찬 제안서·제안 메일(협찬 화면 → '제안서·메일 만들기', 주소 `#proposal`): ① 기본 양식(블로그 이름·주제·한 줄 소개·소개·독자층·좋은 점·협찬 방식·진행 사례·연락처, 사용자당 1개 저장) + **AI로 초안 쓰기**(실제 숫자·실제 협찬 업체만 쓰게 지시) ② A4 미리보기·PDF(평균 조회수·월평균 글·진행한 협찬·대표 글 3개 자동, **단가는 옵션 기본 끔**, 켜면 '협의 가능' 붙음) ③ 제안 메일: 업체 이름만 넣으면 규칙 기반 기본 본문, 직접 고치면 덮지 않음, **AI로 다듬기**, 복사, 메일 앱 열기(mailto, 본문 1,800자까지, PDF는 직접 첨부) | `mini-log/functions/_proposal.ts`, `api/proposal/index.ts`·`draft.ts`·`mail.ts`, 표 `minilog_proposals`, `mini-log/src/Proposal.tsx`, `src/proposalKit.ts` | 시험(기본 메일 문장·을/를·단가 문장·mailto, AI 초안에 실제 숫자·업체, 저장 유지, 인쇄 서식, 고친 본문 유지·다듬기·되돌리기, 다른 사용자 안 보임, 잘못된 이메일 400, 비로그인 401) |
| 제안서 추가: '이번 제안용으로 고치기'(기본 양식은 그대로, 미리보기·PDF·메일에만 반영), 제안 보내기 탭 '메일 / 인스타 DM'(DM 기본 글 300자 안팎, `ig.me/m/아이디`로 DM 열기, 복사, AI 다듬기 kind=dm). AI 글 프롬프트에 `shared/server/koreanStyle.ts`(humanize-korean 요약 규칙) 적용 | `mini-log/src/Proposal.tsx`, `src/proposalKit.ts`, `functions/_proposal.ts` | 시험(업체용 수정 후 기본 양식 유지, DM 기본 글·주소·다듬기·규칙 포함) |
| 원고 ④ 인스타 게시물 글: 규칙으로 만든 글(사진 표시 빼기·해시태그 30개·2,200자) → 'AI로 인스타 글 쓰기'(`POST /api/drafts/:id/instagram`) → 고치기 → 복사. 자동 게시는 Meta 앱 심사가 필요해 안 함 | `src/publishKit.ts` `instagramText`, `functions/api/drafts/[id]/instagram.ts` | 시험 |
| 미니어리 0.1.10: 설치형 앱에서 화면 안 스크롤 탭(캘린더·메모)의 머리줄이 제목 표시줄 높이만큼 두 번 내려가 내용(메모 위쪽·휴지통 버튼)을 가리던 문제 수정. 체험 데이터 '친구 생일'을 반복 일정 없는 날로 | `minially/src/index.css`, `minially/src/sync/demoMode.ts`, `minially/tests/desktop-header-align.spec.ts` | 시험(미니어리 224) |
| 미니어리 0.1.11 백업 복원: 기본 '합치기'(지금 데이터 유지, 없는 항목 더함, 같은 항목은 백업 updatedAt이 더 클 때만 바꿈, 설정은 유지·프리셋 그룹은 없는 것만 더함), 복원 직전 `Minially_Backup_날짜_before-restore.json` 자동 내려받기, '전부 바꾸기' 체크 시 예전처럼 교체. 백업에 메모 사진 포함 | `minially/src/db/indexedDB.ts` `mergeAllData`·`validateBackup`, `SettingsModal.tsx`, `App.tsx` | 시험(합치기 결과·자동 백업 파일 이름·잘못된 파일·전부 바꾸기) |
| 미니어리 0.1.11 메모 수정 기록: IndexedDB v3 `noteVersions`(이 기기만, 동기화 안 함). 직접 고칠 때(10분 안 연속 수정은 한 번)·다른 기기에서 받을 때·되돌리기 전에 바뀌기 전 내용 저장, 같은 내용 중복 안 함, 메모당 30개. 편집기 '수정 기록' 버튼 → 목록·미리보기·되돌리기. 영구 삭제 시 함께 삭제 | `indexedDB.ts` `recordNoteVersion`·`getNoteVersions`·`snapshotNoteBeforeRestore`, `syncEngine.ts` applyRemote, `notes/NoteHistoryDialog.tsx` | 시험(묶음·30개·영구 삭제·되돌리기·동기화로 받은 변경 기록) |
| 미니어리 0.1.11 메모 사진: 문서 블록 `{type:'image', photoId}`(본문 글에는 `[사진]`), 사진은 `notePhotos` 저장소(동기화됨, 긴 변 1280px JPEG·240KB 이하, data URL). 편집기 '사진 넣기'·붙여넣기·끌어다 놓기. 서버 sync가 notePhotos 검사. 영구 삭제 시 사진도 삭제. **0.1.10 이하 앱은 사진 블록을 모르는 형식으로 보고 동기화가 멈춤 → 모든 기기 0.1.11로** | `src/types.ts` NoteImage·NotePhoto, `utils/noteRichDocument.ts`, `utils/notePhotos.ts`, `utils/imageResize.ts`, `notes/noteRichDom.ts`, `notes/RichNoteBody.tsx`, `functions/api/sync.ts` | 시험(형식 검사, 넣기·다시 열기·백업 포함·삭제, 실제 서버 동기화). 붙여넣기 시험은 없음(클립보드 파일 흉내가 어려움). shortcut: 원고에서 지운 사진의 고아 기록은 메모 영구 삭제 때까지 남음 |
| mini-log 원고 동시 수정 보호: 편집 화면이 PUT에 `base_updated_at`(마지막으로 본 수정 시각)을 보냄. 서버 원고가 더 새것이고 제목·본문·경험·해시태그가 다르면 덮어쓰지 않고 '… · 다른 기기 수정 사본' 원고로 남기고 409(code conflict, 최신 원고·사본) → 화면은 최신 내용으로 바꾸고 사본을 목록에 더함 | `functions/api/drafts/[id]/index.ts`, `_drafts.ts` `saveConflictCopy`, `src/App.tsx` Editor, `shared/client/api.ts`(ApiError.data) | 시험(두 기기) |
| mini-log 광고 수익 가져오기(CSV, 애드센스 준비): 협찬 화면 '광고 수익 가져오기' → CSV(애드센스·애드포스트 날짜별/월별 보고서, 한글·영어 머리글·탭·설명 줄·합계 줄) 읽어 달마다 합계 → `POST /api/campaigns/import-ads` → 달마다 '광고' 수익 1개(받은 날 = 말일, memo `import:출처:YYYY-MM`로 같은 달 다시 올리면 금액만 바꿈). 월간 보고·대시보드 수익에 들어감. 구글 자동 연결은 준비 중(앱 승인 필요) | `src/adsImport.ts`, `src/Campaigns.tsx` `AdImport`, `functions/api/campaigns/import-ads.ts` | 시험(CSV 읽기·기록·다시 올리기·월간 보고 반영·400) |
| mini-log 데이터 백업(대시보드 아래 '데이터 백업'): `GET /api/backup` = 원고·협찬·문체·제안서 양식·내 블로그·글 숫자·참고 블로그 JSON(사진·채팅·로그인 제외), `POST /api/backup` = 합치기(없으면 더함, 같은 id는 백업 updated_at이 더 클 때만 바꿈, 다른 사용자 id와 겹치면 건너뜀, 형식이 틀린 항목은 건너뜀, 내 문체는 하나로 합침, 블로그 5·참고 10·참고 문체 10 제한 지킴). 불러오기 전에 지금 데이터를 `minilog-backup-날짜-before-restore.json`으로 자동 받기 | `mini-log/functions/_backup.ts`, `api/backup.ts`, `src/Backup.tsx` | 시험(받기·같은 것 다시 합치기·최신만 바꿈·다른 사용자 건너뜀·잘못된 파일 400·비로그인 401) |
| hub 왼쪽 메뉴 'AI 사용량' → 내 대시보드의 AI 사용량 칸으로 이동(처음 볼 대시보드 설정은 그대로) | `hub/src/App.tsx` | 시험 |
| Minoffia 통계 API `GET /api/stats` (Bearer `STATS_API_TOKEN`, 숫자만) | `hub/functions/api/stats.ts` | 시험(토큰 없음·틀림 401, 맞음 200, 키 원문 없음) |
| 미니로그: 원고 목록·새 원고·편집·자동 저장(0.8초, 창 닫기·다른 앱으로 갈 때는 바로 저장 keepalive, 저장 전 닫으면 확인)·승인·삭제·발행용 복사. 지금 탭·원고를 주소 해시(`#ideas`, `#draft/아이디`)에 남김(새로고침 유지, 뒤로 가기 = 이전 화면) | `mini-log/src/App.tsx`, `mini-log/functions/` | 시험 |
| 미니로그: 경험 글 → AI 초안(제목·본문·[사진] 위치·해시태그) | `functions/api/drafts/[id]/generate.ts` | 가짜 Gemini로 시험 |
| 사용자별 데이터 분리(모든 쿼리에 `WHERE user = ?`) | `mini-log/functions/_drafts.ts` | 시험(D가 C 원고 목록·조회·수정 불가, 비로그인 401) |
| 미니로그 사진 여러 장 올리기(브라우저에서 긴 변 1600px JPG로 줄임, 장당 5MB·원고당 20장, 매직 바이트 검사) | `mini-log/functions/_photos.ts`, `api/drafts/[id]/photos.ts`, `api/photos/[id].ts` | 시험(로컬 R2) |
| 사진 보기·지우기(본인만, R2 공개 주소 없음) | `api/photos/[id].ts` | 시험(D가 C 사진 보기·지우기·올리기 404, 비로그인 401, 사진 아닌 파일 415) |
| 사진 분석: 앞 8장을 Gemini에 함께 보내 [사진 n] 위치 표시 | `api/drafts/[id]/generate.ts` | 가짜 Gemini로 시험(보낸 사진 수 확인) |
| 게시 완료 URL(http/https만) 기록, 게시 후 30일 지나면 사진 삭제, 게시 취소 시 삭제 예정 취소 | `_drafts.ts` `updateDraft`, `_photos.ts` `cleanupExpired` | 화면 시험 + node:sqlite로 시간 흐름 시험(29일 유지·31일 삭제·다른 사용자 사진 유지) |
| mini-log 체험단 가이드 자동 정리: 새 협찬 '✨ 가이드로 채우기'(글 붙여넣기·링크·캡처) → Gemini가 업체·캠페인·제공·금액·마감일과 지킬 것(키워드·해시태그·사진 수·글자 수·링크·방문일·주의)을 정리, 빈 칸만 채우고 가이드는 협찬에 저장(백업 포함). 링크는 공개 https만, 리디렉트도 다시 검사 | `mini-log/functions/_guide.ts`, `api/campaigns/guide.ts`, `src/GuideFill.tsx`, `minilog_campaigns.guide` | 가짜 Gemini로 시험(글·캡처, 내부 주소 거절). 실제 페이지 읽기 성공 경로는 미확인 |
| mini-log 원고 점검: 원고 편집에 연결된 협찬 가이드 + 기본 검색 노출 기준(제목 15~40자, 본문 1,000자, 사진 5장, 해시태그 3개) 점검, 통과 비율 도넛 | `src/DraftCheck.tsx` | 시험(규칙 단위 + 화면) |
| Gemini 일시 오류 다시 부르기: 5xx·끊김은 1초·2.5초 뒤 두 번까지 다시 부름. 503은 '붐빔', 400·404는 '요청 거절'로 따로 알리고 Cloudflare 로그에 상태와 구글 메시지 앞 300자(키 모양 가림) | `shared/server/ai.ts` | 가짜 Gemini로 시험(한 번 503 뒤 성공, 계속 503, 400) |
| 보안 헤더: hub·mini-log·미니어리 `public/_headers`에 CSP(`default-src 'self'`)·HSTS. 코드 해시 도우미 스크립트는 `code-hash.js`로 분리 | `*/public/_headers` | hub·mini-log 시험, 미니어리 동기화 시험(wrangler pages dev) |
| 미니어리 달력: 대한민국 공휴일(설·추석·부처님오신날 표 2024~2030, 대체공휴일 규칙, 선거일, 2026년부터 제헌절)·연휴(공휴일 낀 3일 이상 쉬는 날) 표시, 같은 이름·분류·시작 시간 일정이 이어진 날짜면 한 줄로 이어 그림, 달력 밀어 넘기기 가볍게(앞뒤 달 미리 그림, 넘어가는 중 다시 밀기 받음) | `minially/src/utils/koreanHolidays.ts`, `utils/scheduleSpans.ts`, `components/common/SwipePager.tsx` | 시험(공휴일 계산 단위, 390·1280 화면) |
| mini-log 협찬 제안 화면 개편(먼저 연락하기): ① 업체·제안할 것·**왜 이 업체인지**·일정 ② 메시지(보내기 전 확인 막대: 업체·이유·숫자·방식·답장 받을 곳) ③ 내 소개(한 번 써 두면 접힘). 오른쪽에 받는 사람이 보는 메일·DM 미리보기와 제안서 PDF 탭. 기본 글 순서: 자기소개 → 왜 이 업체 → 업체에 도움이 되는 점(독자·숫자·대표 글) → 제안 내용(방식·일정·비용·결과 공유) → 답장 방법 | `mini-log/src/Proposal.tsx`, `src/proposalKit.ts` | 시험(글 순서·내용 단위 + 화면 흐름) |
| 그래프 중심 대시보드: 공용 그래프 부품(도넛·세로 막대·가로 막대 목록, 라이브러리 없이 SVG·CSS, hub·mini-log에 같은 `Charts.tsx`). hub: 사용자별 토큰·받은 금액 도넛, 월별 수익 막대, 작업별 토큰 막대(모델 표는 접음), 월간 비교 표 칸마다 사람별 막대, 인사 카드 작게. mini-log: 원고 현황 도넛, 최근 6개월 게시 글 막대(`/api/dashboard` `drafts.months`), AI 작업별(상위 5)·조회수 TOP 3 막대. 공통 여백 한 단계 줄임, 긴 안내는 한 줄 + ⓘ(`Help.tsx`) | `hub/src/Charts.tsx`, `mini-log/src/Charts.tsx`, `shared/ui/base.css` | 시험(그래프 이름·값, 가로 넘침), 화면 확인(1280·1400·400) |
| mini-log 업체별 제안 기록: 제안 화면 '보낸 걸로 기록' → 협찬 기록에 '제안 받음 + 제안 기록(보낸 날·메일/DM·답장 기다림)'(같은 업체 제안 중이면 고침). 목록에 'n일째 답장 기다림', 7일 넘으면 '다시 연락해 볼까요?'. 답장 '좋다고 함'이면 진행 중, '거절'이면 취소로. 협찬 목록 '업체별' 탭(건수·진행 중·받은 금액·마지막 날) | `minilog_campaigns.pitch`(JSON), `src/Campaigns.tsx`, `src/Proposal.tsx` | 시험 |
| mini-log 휴대폰 달력 구독(ICS): 캘린더 화면 '휴대폰 달력에 알림 받기' → 사람마다 비밀 구독 주소(`/ics/<48자>.ics`, DB엔 해시만, 새로 만들면 옛 주소 끊김·끄기 가능). 진행 중 협찬 마감·가이드 방문일·게시 예정 원고·답장 없는 제안 7일 뒤 '다시 연락'을 하루 종일 일정 + 전날 오전 9시 알림으로. 금액·메모는 넣지 않음 | `mini-log/functions/_ics.ts`, `api/calendar/feed.ts`, `functions/ics/[token].ts`, `src/CalendarFeed.tsx`, 표 `minilog_ics` | 시험(로그인 없이 받기, 옛 주소 404, 끄기, 금액 없음, 줄 접기). 실제 아이폰·구글 캘린더 등록은 미확인 |
| mini-log 협찬 CSV 받기(지금 보는 목록, 엑셀용 BOM, 수식 막기) · 대시보드 이번 달 수익 목표(받은 금액·받을 금액 막대, `minilog_goals`, `PUT /api/goal`, 백업에는 아직 안 들어감) | `src/csvExport.ts`, `src/GoalBar.tsx`, `functions/api/goal.ts` | 시험 |
| mini-log 원고 글 종류 9가지(맛집·카페·제품 리뷰·여행·나들이·체험단·협찬·뷰티·패션·정보·일상): 고르면 경험 칸에 뼈대(비었거나 이전 뼈대일 때만), AI 초안에 종류별 구성 안내. `minilog_drafts.post_type`(비면 none), 백업 포함 | `mini-log/functions/_postTypes.ts`, `src/App.tsx` | 시험 |
| mini-log 썸네일 만들기(올리기 칸): 원고 사진 위에 글자를 얹어 1:1·4:5·4:3 JPG(1080 폭)로. 시작 틀 2개(아래 띠·가운데 큰 글씨) + 자유 편집(글자 여러 개, 끌어 옮기기, 크기·색·바탕·손글씨 글꼴, 사진 어둡게). 브라우저에서만 그림(서버 저장·AI 없음) | `mini-log/src/Thumbnail.tsx` | 시험(틀·글자·끌기·비율·JPG 크기) |
| mini-log 블로그 구조(왼쪽 메뉴 '구조'): 카테고리 나무 2단(목록 붙여 넣기·이름 바꾸기·순서·지우기), 글 배치(PC 끌어다 놓기·휴대폰 골라서 옮기기, 태그가 카테고리 이름과 같으면 자동 배치), 카테고리별 글 비율·월별 게시·평균 조회수·잠잠함(90일)·쏠림(40%) 표시, 주제 묶음(대표+세부)과 빠진 내부 링크 점검(미니로그 원고 본문 기준)·링크 문구 복사. 원고 편집에 '블로그 카테고리' 고르기, 글감 추천이 잠잠한 카테고리를 꼭 넣음, 백업에 구조·수익 목표 포함(다른 계정 백업은 새 아이디로, 같은 이름이면 다시 안 만듦) | `mini-log/functions/_structure.ts`, `api/structure/*`, `src/Structure.tsx`, `src/CategoryPick.tsx`, 표 `minilog_categories`·`minilog_placements`·`minilog_bundles` | 시험 |
| mini-log 체험단 찾기(협찬 > 관심·신청: 네이버 검색·체험단 사이트를 새 창으로, 미니로그는 공고 사이트를 긁지 않음)·휴대폰 공유로 담기(manifest `share_target`, 공유한 공고 → '관심' 협찬)·가이드로 채우기가 신청 기한·공고 주소 채움 (PR #60) | `src/Campaigns.tsx`, `src/campaignFinder.ts`, `vite.config.ts`(PWA manifest `share_target`) | 시험. 운영 manifest의 공유 대상 등록 확인. **실제 안드로이드 공유는 미확인**(이미 설치했다면 지웠다가 다시 설치해야 공유 목록에 뜰 수 있음) |
| 미니어리 0.1.16: 휴대폰에서 달력을 위아래로 끌어도 출렁이지 않음(달력 영역 `touch-action: pinch-zoom`, `html { overscroll-behavior: none }`). 옆으로 밀어 달 넘기기·주간 하루 목록 스크롤은 그대로 (PR #61) | `minially/src/components/common/SwipePager.tsx`(`touchAction` 속성), `views/CalendarView.tsx`, `src/index.css`, `tests/calendar-touch-lock.spec.ts` | 시험 237·동기화 14·단위 32·데스크톱 20 통과, Windows 앱 0.1.16 빌드·운영 배포 성공, 운영 version.json 0.1.16 확인(23:34). 실제 휴대폰 손 확인은 소유자 몫 |
| hub 통계 토큰 같은 시간 비교 `secretEquals`(해시끼리 끝까지 비교) (PR #61) | `shared/server/auth.ts`, `hub/functions/api/stats.ts` | 단위 시험 + hub 통계 API 시험 |
| 표 확인 줄이기: 표 정의 지문 `SCHEMA_VERSION`(FNV-1a, CREATE 문·추가 칸 목록에서 자동 계산)을 `hub_schema_meta`에 저장, 같으면 읽기 1번으로 끝 (PR #61) | `shared/server/schema.ts` | node:sqlite 시험(지문 같으면 쿼리 1번, 다르면 다시 만들고 지문 고침) |
| mini-log AI 초안 되돌리기: AI 초안을 넣은 뒤 '되돌리기'로 직전 제목·본문·해시태그를 다시 불러와 저장(화면을 떠나기 전까지 한 번, AI 초안을 고친 뒤면 한 번 더 물음) | `mini-log/src/App.tsx` Editor `undoAi` | 시험(되돌리기·재확인·새로고침 뒤 유지·동시 수정 보호에 안 걸림) |
| mini-log '더 내 스타일로': AI 초안 원문을 `minilog_drafts.ai_body`에 따로 남기고(화면·API·백업에는 안 나감), 승인·게시한 원고 중 AI 초안을 고친 것(글자 두 개 묶음 비슷함 0.25 이상, 통째로 새로 쓴 글은 뺌) 최근 5쌍을 Gemini에 자료로 보내 내 문체 요약을 다듬은 안 + 바꾼 이유를 받음 → 바뀔 곳만 '지금 → 바뀜'으로 보여 주고 **적용을 눌러야 저장**. 새 칸 `avoid`(피하는 표현)는 다음 AI 초안에 '쓰지 않는다'로 들어가고, 문체를 다시 분석해도 남음 | `mini-log/functions/_style.ts`(`editedPairs`·`similarity`·`refinePrompt`), `api/styles/refine.ts`, `api/styles/[id]/index.ts` PUT `profile`(내 문체만), `api/drafts/[id]/generate.ts`(`saveAiBody`), `src/App.tsx` `RefineStyle` | 가짜 Gemini로 시험(고친 원고만 셈·새로 쓴 원고 제외, 그대로 두기면 안 바뀜·적용하면 저장, 다음 초안에 피하는 표현, 다시 분석해도 유지, 다른 사람 400·0개, 참고 문체에 profile 400, ai_body 응답에 없음), 화면 1400·400 |
| 미니어리 0.1.17 사진으로 일정 넣기: 들어가는 곳 3곳(새 일정 머리줄 '사진으로', 날짜 시트 빠른 입력 사진 아이콘, 안드로이드 공유 share_target→서비스 워커가 이 기기 캐시에 잠깐 두고 앱이 꺼냄). 사진을 긴 변 1600px JPEG로 줄여(위치 정보 빠짐) `POST /api/photo-schedule`(동기화 코드 Bearer, 같은 코드가 `USER_CODE_HASHES` 사용자면 그 사람 Gemini 키, 기본 모델 `gemini-2.5-flash-lite` → 블로그 Flash와 한도 분리 기대). 서버가 후보를 칸마다 검사(날짜·시간 형식, 끝<시작이면 끝 지움, 최대 10개), 사진 저장 안 함. 화면에서 고치기·체크·카테고리, 같은 시간 겹침·'확인 필요'(짐작한 날짜는 처음 꺼 둠), 고른 것만 한 번에 등록·되돌리기 한 번. 하루 상한은 소유자 결정으로 없음. 안 쓰던 초기화 화면 연결 코드 삭제(`resetDatabaseToDefault`는 시험이 써서 둠) | `minially/functions/_photoSchedule.ts`, `functions/api/photo-schedule.ts`, `functions/share-photo.ts`, `public/share-target-sw.js`, `src/utils/photoSchedule.ts`, `src/components/modals/PhotoScheduleSheet.tsx`, `ScheduleModal.tsx`·`DayScheduleSheet.tsx` `onPhoto`, `vite.config.ts` share_target·importScripts | 단위(후보 검사·프롬프트), 서버 시험(401·연결 안 된 코드 409·형식 400·가짜 Gemini 후보 걸러짐), 화면 시험(겹침·확인 필요·고친 것만 등록, 두 버튼, 로그인 전 안내, 공유 사진 꺼내기·지우기). **실제 안드로이드 공유·실제 Gemini 사진 읽기 품질은 미확인**. 소유자가 minially 프로젝트에 비밀값 3개를 넣어야 켜짐(SETUP_CLOUDFLARE 4-1) |
| 미니어리 0.1.18 글로 일정 넣기: 사진 창에 문자·메일 붙여넣기 → `parseScheduleText`가 **기기 안 규칙**으로 날짜(연도·N월 N일·12/3·내일·다음 주 화요일)·시간(오전/오후·~끝 시간)·장소 줄·보낸 곳 [OO]을 찾음, 이름(…님)·전화번호는 제목에서 뺌, 적힌 요일이 다르면 '확인 필요'. 서버로 안 보냄. 못 찾거나 이상할 때 사람이 'AI로 다시 읽기'를 누를 때만 `POST /api/photo-schedule {text}`(4000자, `<글>` 태그 안 자료, task `text_schedule`). 안드로이드 공유로 글도 받음(share_target title·text·url → 캐시 `shared-text`). 사진은 구글 무료 AI로 읽는다는 안내(무료 Gemini 입력은 구글 개선에 쓰일 수 있음) | `minially/src/utils/textSchedule.ts`, `PhotoScheduleSheet.tsx`, `photoSchedule.ts` `readTextScheduleWithAi`, `functions/_photoSchedule.ts` `textPrompt`, `api/photo-schedule.ts`, `share-target-sw.js`, `vite.config.ts`, `shared/client/aiLabels.ts` | 단위 7(문자·메일·상대 날짜·한 줄 여러 날짜·날짜 아닌 글·10개·프롬프트), 화면 3(기기 안에서만 읽고 고른 것만 등록·요청 0건, 못 찾음→글 고치기·AI는 누를 때만, 공유 글 꺼내기), 서버 1(401·빈 글·4001자·숫자 400·가짜 Gemini). **실제 문자 양식 다양성·안드로이드 글 공유는 미확인** |
| 미니어리 0.1.19~0.1.20: UI 대비·손가락 44px(시험이 지키는 32px 모양은 누르는 범위만), 설정 탭 끝 여백, 업무 메일 글로 넣기('26.11.30·계약건명·기간). 켤 때 3초 뒤 새 버전 알림(데스크톱 첫 확인 10→3초·준비됨이면 지금 재시작 / 웹은 version.json 비교·새로고침 / 업데이트 뒤 첫 실행 바뀐 점). **로그인 코드 기준 = 미니허브 USER_CODE_HASHES**(미니어리는 SYNC_CODE_HASHES도 계속 받음, 해시 그대로라 데이터 공간 유지). 다음 후보: 허브 코드 관리(D1에 해시·처음 데이터 공간을 적어 코드 바꿔도 데이터 유지, 설계 승인 뒤) | `minially/functions/_lib.ts` `allowedCodeHashes`, `UpdateNotice.tsx`, `desktop/main.cjs`, `utils/appVersion.ts`, `textSchedule.ts` | 단위(버전 비교·노트·업무 메일), 화면(알림 5·UI), 동기화(허브에만 있는 코드 로그인·같은 데이터) |
| 누적 합계·월별 내역(미니로그) → 사람별 월별 비교(미니허브): `monthlyHistory`가 최근 12개월을 달별로 묶어 한 번에 셈(쿼리 10개, 정의는 월간 보고 `summary`와 같음)·전체 누적 합계. 미니로그 '월간보고' 아래에 누적 타일·12개월 막대·월별 표(달을 누르면 그달 보고, PDF에는 안 넣음), 미니허브 '월간 보고' 아래에 사람별 묶음 막대(게시 글·조회수·받은 금액·AI 호출 바꿔 보기)·누적 합계 표 | `shared/server/report.ts`(`monthlyHistory`·`monthList`), `shared/client/report.ts`(`History`), `mini-log/functions/api/history.ts`, `hub/functions/api/history.ts`, `mini-log/src/Report.tsx` `HistorySection`, `hub/src/History.tsx`, `hub/src/Charts.tsx` `GroupedColumns` | node:sqlite 시험(12개월 모두 월간 보고와 같음, 한국 시간 달 경계, 12개월 밖까지 누적, 다른 사용자 안 섞임), 화면 시험(이번 달 줄 = 월간 보고, 달 누르면 그달 보고, 인쇄에서 숨김, 허브 사람별 = 각자 월간 보고, 숫자 바꾸기, 401·400), 화면 1400·1280·400 |
| 미니로그 수요 예측 ①(내 데이터만, 2026-11-26): 글감 화면 '다음 4주 수요 예측'. AI·외부 API 없이 규칙으로 ⓐ 작년 이맘때(52주 전 1주 앞~4주 뒤) 올린 글 중 조회수가 내 보통 글(중앙값) 이상인 것 3개(올릴 날 = 작년 날짜 + 51주) ⓑ 6주 안의 시기(2주 전에 올리기)와 내가 예전에 쓴 같은 시기 글(시기 이름 낱말로 제목·태그 찾기) ⓒ 글 2편 이상·평균 조회 1.2배 이상·30일 넘게 안 쓴 태그 2개(날짜 없음 '언제든'). 올릴 날 순, 최대 8개, 항목마다 '이걸로 원고 만들기'(올릴 날·태그가 원고에 들어감). 조회수는 사용자가 넣은 누적 숫자 기준 | `mini-log/functions/_demand.ts` `forecastDemand`·`seasonWords`, `functions/api/ideas/index.ts` GET `demand`, `src/Ideas.tsx`, `app.css` `.demand`, 시험용 RSS `shared/testing/mock-gemini.mjs` `lastyear` | 규칙 시험(작년 이맘때·낮은 조회수 빼기·시기와 예전 글·꾸준한 태그·30일 안 태그 빼기·일주일 안에 끝나는 시기 빼기·해 넘김), 화면 시험(사용자 D·키 없음, 작년 글 블로그 연결→조회수→예측·예전 글 링크·올릴 날로 원고), 화면 1400·1280·400·390 |
| 미니로그 0.38.0 블로그 글쓰기 고도화(2026-11-27): ① 개요 먼저(소제목·문단 내용·사진 번호를 받아 고치고 순서 바꾼 뒤 `generate`에 `outline`으로) ② 고른 부분만 다시 쓰기(더 짧게·더 생생하게·내 말투로·정보 위주로, 전/후 비교 뒤 '적용'해야 들어감, [사진 n]·[작성자 확인 필요]를 빼먹은 답은 서버가 거절) ③ 고친 버릇 자동 반영(승인·게시 원고의 AI 초안↔최종 차이에서 2개 이상 원고에서 지운 표현·3번 넘게 쓴 끝맺음을 규칙으로 뽑아 내 문체 초안 프롬프트에, AI 호출 없음, 문체 화면에 표시) ⑤ 사진 한 줄 설명 후보(저장 안 함, '넣기'로만 메모) ⑥ 원고에 연결된 협찬 가이드를 개요·초안 자료로(필수 키워드·글자 수·링크·광고 표시, 필수 해시태그는 서버가 앞에 붙임) ⑦ 제목 후보 3개(이유 + 규칙 점검: 길이·핵심어 위치·과장, 내 인기 글 제목 비교) ⑧ 맞춤법 밑줄(흔한 틀림 26가지 규칙) ⑨ 판 기록(`minilog_versions`: AI 초안 직전·AI 초안·고친 글 10분마다 한 줄·승인/게시 최종, 원고마다 30개, 휴지통·삭제와 함께) | `mini-log/functions/_writing.ts`, `_draftContext.ts`, `api/drafts/[id]/outline.ts`·`rewrite.ts`·`titles.ts`·`photo-notes.ts`·`versions.ts`, `generate.ts`, `api/drafts/[id]/index.ts`(판 저장), `_campaigns.ts` `guideForDraft`, `_trash.ts`, `shared/server/schema.ts`, `src/Writing.tsx`, `BodyEditor.tsx`, `PhotoNotes.tsx`, `bodyIssues.ts` `SPELLING` | `tests/writing.spec.ts`(규칙·화면 흐름·API 권한/거절/가이드/최종 판), 화면 1400·390 |
| 미니로그 0.39.0 Gmail 연결(2026-11-27, 소유자 결정: C·D 둘 다, 한 메일함): 비밀값 `GMAIL_MAIL_C·D`(앱 비밀번호, OAuth 안 씀) → imap/smtp.gmail.com. 네이버·Gmail을 계정마다 받은 위치(`minilog_mail_cursor`, 네이버는 처음에 `minilog_mail_state` 이어받음)로 따로 받아 한 메일함에, 메일마다 `account`. 같은 UID 충돌은 기존 색인을 지우지 않고 Gmail UID에 2^32를 더해 피함(shortcut 주석). 한 계정이 실패해도 다른 계정은 받고 오류에 계정 이름. 답장은 받은 계정으로, 새 메일은 '보내는 계정' 고르기(from 검사). 화면: 계정이 둘 이상이면 목록·읽기에 네이버/Gmail 표시 | `mini-log/functions/_mailbox.ts`(`mailAccounts`·`accountInfo`), `_mail.ts`(`fetchAccount`), `api/mail/index.ts`·`sync.ts`·`compose.ts`, `src/Mail.tsx`, `shared/server/schema.ts`, `shared/testing/mock-mail.mjs`(uid 지정) | `tests/mail.spec.ts` 6개(가짜 Gmail 8913: 같은 UID 두 계정·계정 표시·받은 계정으로 답장·고른 계정으로 새 메일·잘못된 from 400·다시 받아도 안 겹침) |
| 미니로그 0.40.0 답장 3안·협찬 단계 물어보기(2026-11-27, 소유자 결정): ① 답장 초안을 메일마다 짧게·정중·조건 협의 세 안으로 미리 씀(`minilog_mails.reply_options` JSON, 검사 `readReplies`: 모르는 종류·중복 뺌, 옛 body만 온 답은 정중 한 안), 메일 화면 '답장 안' 탭으로 골라 고친 뒤 보냄 ② 메일 분류가 협찬 단계를 직접 바꾸지 않고 '옮길까요?' 제안만(`minilog_campaigns.suggest` {status, reason}): 선정 안내 → 진행 중 제안(새로 담을 땐 '신청함'으로), 내 제안에 좋다는/거절 답장 → 진행 중/취소 제안. 사람이 '옮기기'(PUT status) 또는 '아니에요'(PUT suggest:null)를 누르면 지워짐, 단계를 바꾸면 자동으로 지워짐, API로 제안을 만들 수는 없음(400). 제안 있는 협찬은 어느 목록에서든 보임 | `mini-log/functions/_mailRules.ts`, `_mail.ts`(`linkCampaign`), `_campaigns.ts`(`suggestStatus`·`cleanSuggest`), `src/Mail.tsx`, `src/Campaigns.tsx`, `shared/server/schema.ts` | `tests/mail.spec.ts`(세 안 검사·탭 바꾸기·제안 만들기 거절·옮기기/아니에요) |
| 미니로그 0.41.0 아침 브리핑·아침 알림(2026-11-27, 소유자 결정: 카드 + 알림): 첫 화면 카드 '오늘 할 일'(규칙만, AI 없음: 지난/3일 안 게시 마감 → 3일 안 신청 마감 → 오늘 게시 원고 → 답장 앞 두 곳 → 단계 확인 제안) + 숫자 4개, '열기'로 그 화면. 웹 푸시는 내용 없는 빈 알림(암호화 불필요)에 VAPID(ES256) 서명, 휴대폰 서비스 워커(`public/push-sw.js`)가 로그인 상태로 `/api/brief`를 읽어 제목만 보여 줌. 푸시 주소는 브라우저 회사 호스트만(fcm·mozilla·apple·windows), 기기 10대, 하루 한 번(`last_sent_on`), 410·404면 구독 지움. 키는 설정 화면에서 브라우저 안에서 만들어 Cloudflare 비밀값으로(서버로 안 보냄). 예약: `brief-push.yml` 매일 23:31 UTC | `mini-log/functions/_brief.ts`, `api/brief/index.ts`·`cron.ts`, `api/push.ts`, `public/push-sw.js`, `vite.config.ts`, `src/Brief.tsx`, `src/App.tsx`, `.github/workflows/brief-push.yml`, `shared/server/schema.ts`(minilog_push), `shared/testing/mock-gemini.mjs`(/push) | `tests/brief.spec.ts`(할 일 순서·카드·열기, 아무 주소 거절·VAPID 머리·빈 본문·하루 한 번·410 지움) |
| 미니로그 0.42.0 구글 일정 겹쳐 보기(2026-11-28, 소유자 결정: 구글 일정은 미니로그 기준): 계정마다 구글 캘린더 'iCal 형식의 비공개 주소' 하나(`minilog_gcal`, 화면엔 가려서만, API로 다시 돌려주지 않음). 캘린더를 열 때마다 서버가 그 주소만 읽어(2MB·10초·리디렉트 안 따라감) 지난 31일~앞으로 90일 일정을 회색 칩으로 겹쳐 보여 줌(읽기만, 일정은 저장 안 함, 반복은 날마다 펼침 `expandIcs`). iCal 읽기는 미니어리와 공용 `shared/server/googleIcs.ts`로 옮김 | `mini-log/functions/api/calendar/google.ts`, `src/Calendar.tsx`, `shared/server/googleIcs.ts`, `minially/functions/_googleIcs.ts`(공용 다시 내보내기), `shared/server/schema.ts` | `tests/gcal.spec.ts`(반복 펼치기 4가지, 주소 검사·계정 저장·주소 안 돌려줌·읽기 전용 표시·남은 못 봄·끊기) |
| 미니로그 0.43.0 네이버 일정 겹쳐 보기·보이기 토글·브리핑 오늘 일정(2026-11-28, 소유자 결정: 미니로그 기준, 미니어리와 별개): 네이버 캘린더 CalDAV(caldav.calendar.naver.com, 네이버 아이디 + 애플리케이션 비밀번호, 읽기만 PROPFIND·REPORT, 쓰기 없음). 계정은 비밀값 `NAVER_CAL_C·D`(없으면 `NAVER_MAIL_C·D`), 사람은 캘린더 화면에서 켜기/끄기와 보일 캘린더(예: 가족)만 고름(`minilog_ncal`: enabled·숨긴 캘린더 주소). 초록 칩. 범례가 보이기 토글(게시 예정·게시 완료·협찬 마감·구글·네이버, 이 기기 localStorage). 아침 브리핑에 '오늘 일정 N개'(구글·네이버, 앞 두 개 시간·제목) 한 줄. 미니어리 1.24.9는 일정 넣기 창의 구글 가져오기를 화면에서만 뺌(코드 남김, `SHOW_GOOGLE_IMPORT`). **실제 네이버 서버 연결은 시험 못 함**(가짜 CalDAV로만 확인, 루트가 안 되면 `/principals/users/아이디/`로 다시 찾음) | `shared/server/naverCaldav.ts`, `mini-log/functions/_extCal.ts`, `mini-log/functions/api/calendar/naver.ts`, `api/calendar/google.ts`(공용 함수로), `_brief.ts`, `src/Calendar.tsx`, `src/Brief.tsx`, `shared/server/schema.ts`, `shared/testing/mock-gemini.mjs`(/caldav), `minially/src/components/modals/PhotoScheduleSheet.tsx` | `tests/ncal.spec.ts`(목록·기간 일정·틀린 비밀번호·계정 형식, 켜기·초록 칩·토글 기억·가족 숨기기·브리핑·D는 못 켬·끄기), `minially/tests-sync/photo-schedule.spec.ts` |
| 미니로그 0.44.0 협찬 흐름·정리·한눈에(2026-11-28, 소유자 결정: 다음 개선 8개 전부 + 이름 바꾸기·지우기·캘린더 개편): ① 정산 챙기기: `minilog_campaigns.posted_on`, 게시 14일 뒤 브리핑 '○○ 입금 확인'(알림에 금액 없음) ② 정산 확인·게시 보고 메일 초안 `POST /api/campaigns/:id/mail`(규칙, AI 없음, 기록에 있는 숫자만, 새 메일에 채우기만) ③ 진행 중이 되면 제목·필수 해시태그·글 종류(협찬)를 넣은 빈 원고를 마감 전날에 준비(`_sponsorFlow.prepareDraft`) ④ 협찬 '단계판'(칸반, 끌어 놓기·‹ ›, 보기 기억) ⑤ 원고 점검: 협찬 연결이면 광고 표시 문구가 제목·앞 300자에 있는지, 가이드 `avoid`(쓰지 말 것) ⑥ 업체별 기록 `GET /api/campaigns/history`, 답장 '조건 협의' 안에 `<지난 협찬>` 자료(금액 약속 금지) ⑦ 메일 목록 폭 조절 ⑧ 제안서 숫자 기준일·30일 지나면 알림. 그 밖: 설정 '내 이름'(`PUT /api/me`, 미니허브와 같은 값), 원고 여러 개 골라 지우기(한 번에 되돌리기), 메일 '미니로그에서 지우기'(휴지통 10분, 원래 메일함은 그대로), 남의 원고 지우기는 404, 캘린더 '한눈에'(놓친 것·오늘·이번 주·다음 주·30일까지, 기본 보기)·달 넘기면 고른 날도 그 달로·인스타 격자 접기, 옆 칸 원고 목록이 '설정' 아래로 넘치던 것·휴대폰 톱니가 머리줄 버튼을 가리던 것 고침 | `functions/_sponsorFlow.ts`, `api/campaigns/[id].ts`·`[id]/mail.ts`·`history.ts`, `_campaigns.ts`, `_brief.ts`, `_mail.ts`·`_mailRules.ts`, `_trash.ts`, `api/mail/[id]/index.ts`, `api/drafts/[id]/index.ts`, `api/me.ts`, `_proposal.ts`, `_guide.ts`, `src/Campaigns.tsx`·`Calendar.tsx`·`Mail.tsx`·`App.tsx`·`DraftCheck.tsx`·`Proposal.tsx`·`proposalKit.ts`·`GuideFill.tsx`, `shared/server/schema.ts` | `tests/sponsorflow.spec.ts`(9), `tests/tidy.spec.ts`(3), 메일·pitch-log 시험 정리 보강, 캘린더 시험은 `useMonthView`로 달력 보기에서 |
| 미니로그 0.45.0 화면 개편·연결 창·글 종류 설정(2026-11-28, 소유자 결정: 시안 섞은 것 + 화면에서 직접 연결 + 글 종류 자주 쓴 순): ① 첫 화면 '오늘' 보드(가장 급한 일 하나를 연주황으로 크게, 그다음 할 일, 이번 주 띠 달력, 답장할 메일, 진행 흐름, 블로그·받을 돈·연결 계정) ② 원고 점검을 '남은 할 일' 체크리스트로(항목마다 '고치기'가 그 칸으로), 경험 칸 크게 ③ 메일 위 협찬 단계 요약, 협찬 메일 옆 협찬 카드(단계·대화·가이드·정산·수락) ④ 메뉴 '오늘'·빨간 숫자, 위 찾기·빠른 추가(선 아이콘 유지) ⑤ 첫 안내 버튼 자리 고정, 로고를 누르면 첫 화면 새로고침, 아침 알림은 켜기/끄기 하나 ⑥ 원고 화면 좌우 폭 조절 ⑦ 글 종류 설정(`minilog_prefs.post_types`: 순서·숨김·기본 뼈대 고침·새 종류 c_xxxxxx, 원고 버튼은 기본 자주 쓴 순, 화살표로 옮기면 내가 정한 순, AI로 뼈대 `POST /api/post-types/outline`) ⑧ 메일·캘린더 연결 창(고르기→따라하기→붙여 넣기→연결 시험, 실제 로그인 성공 때만 저장, `CRED_KEY`로 AES-GCM 암호화·사람·계정 AAD, `minilog_creds`, 화면 연결이 비밀값보다 먼저, 끊으면 비밀값으로) | `src/Today.tsx`·`Brief.tsx`·`DraftCheck.tsx`·`DealCard.tsx`·`Mail.tsx`·`FirstSteps.tsx`·`PostTypes.tsx`·`Connect.tsx`·`App.tsx`, `functions/_typeSettings.ts`·`api/post-types/*`·`_creds.ts`·`api/connections.ts`, `_mail.ts`·`_extCal.ts`(withSaved), `_mailbox.ts`(testLogin), `shared/server/schema.ts`, `docs/SETUP_CLOUDFLARE.md` 4-4 | `tests/tidy.spec.ts`, `tests/post-types.spec.ts`, `tests/connect.spec.ts` |
| 미니로그 0.46.0 화면 틀 v2·내 글·한 단계씩·바로 연결·알림 키 자동(2026-11-28, 소유자 결정: F1 왼쪽+F2 본문, W1(더 구분), 메뉴 4-1×4-2, 타임라인 따로, 원고 2-2+2-1): ① 왼쪽 크림색 메뉴·주황 새 원고, 본문 회백색에 흰 카드(--side-bg·--page-bg, 어두운 화면 따로) ② 메뉴 큰 묶음 '오늘·쓰기(내 글·글감·문체·캘린더)·협찬(협찬·메일)·분석', 휴대폰 아래 탭도 같은 4개(빨간 숫자는 data-n) ③ '내 글'(#mine): 원고·게시한 블로그 글·보낸 메일·SNS 올린 기록, 표(종류 색 띠·칩, 이번 주/지난주 묶음)·날짜별(세로 줄+미리보기, 이 원고에서 나온 것), 찾기·종류 거르기, 여러 개 지우기·이전 원고 더 보기도 여기로. 옆 메뉴 원고 목록은 코드만 남김(SHOW_SIDE_LIST). `GET /api/mine` ④ 원고 '한 단계씩'(data-wstep으로 한 칸만, 아래 이동 막대 자리 고정, 이 기기 기억) ⑤ 메일 화면 미연결이면 연결 창 바로 ⑥ 아침 알림 키: VAPID 비밀값이 없으면 앱이 만들어 CRED_KEY로 암호화(minilog_keys) ⑦ 설정 글 종류 끌어서 순서 | `src/Mine.tsx`, `functions/api/mine.ts`, `src/App.tsx`(GROUPS·SIDE_SECTIONS·MineView·wmode), `src/Connect.tsx`·`Mail.tsx`, `functions/_brief.ts`(vapidKeysFor)·`api/push.ts`·`_creds.ts`(sealWith), `src/PostTypes.tsx`, `src/app.css`, `shared/server/schema.ts` | `tests/push-keys.spec.ts`, `post-types.spec.ts`(끌기), 원고 목록 위치가 바뀐 시험들은 선택자만 '내 글'로 |
| 미니로그 0.47.0 원고·협찬·캘린더 다듬기(2026-11-28~29, 소유자 결정: A1+A2, B1+B2+B3, D1+C1): ① 가게 정보 불러오기(지도 캡처·붙여 넣은 글 → AI가 이름·위치·영업시간·메뉴 칸, 경험 칸에 넣기, 저장 안 함) ② 사진 추천 순서 띠(외관→실내→메뉴판→음식, 앞 8장, '이 순서로 바꾸기'를 눌러야 저장) + 사진 손잡이 끌어서 옮기기(본문 [사진 n] 같이) ③ 협찬 '돈 한눈에': 이번 달 돈 막대·숫자 카드 4개(지난달보다 ▲▼·밀린 정산·다음 마감)·협찬별 진행 막대(마감 가까운 5개) ④ 캘린더 달력에 협찬 시작~마감 띠, 사진 있는 원고는 대표 사진 카드(목록 API cover_id) ⑤ 손맛 기준(미니로그만): 상태 색 5가지 토큰(--st-*), 모서리 14·그림자 없음, 제목 22·칸 제목 15, 누를 때 0.97, 저장됨 0.15초 | `functions/_place.ts`·`api/drafts/[id]/place.ts`·`src/PlaceInfo.tsx`, `functions/_photoOrder.ts`·`api/drafts/[id]/photo-order.ts`·`src/PhotoOrder.tsx`, `src/Campaigns.tsx`(MoneyBoard), `src/Calendar.tsx`, `functions/api/drafts/index.ts`, `src/app.css` | `tests/place.spec.ts`, `photo-order.spec.ts`, `money.spec.ts`, `calendar-bands.spec.ts` |
| 미니로그 0.47.0 블로그 규칙·세팅 점검·썸네일 틀(2026-11-29, 소유자 결정: ①②③④⑦⑧⑨, S3, T1·T2·T3 모두+편집기+내 글씨체): ① 핵심어 공백 뺀 1,500자당 3~5번(7번부터 스팸 의심)·AI 유의어 후보, 외부 링크 3개 넘음·제휴 링크 대가성 문구·대출·보험·의료 효과 단어 ② PNG·WEBP 원본은 '캡처' 표시(minilog_photos.capture), 직접 찍은 사진 점검 ③ 게시 뒤 24시간은 제목·본문 잠금 + 고칠 것 메모(minilog_drafts.fix_note, 24시간 뒤 아침 브리핑 '한 번에 고치기') ④ 복사 안내 한 줄 ⑦ 제목 후보 5개·25자·메인+서브 키워드·독자 궁금점, 참고 제목 붙여 넣기(긁어 오지 않음) ⑧ 초안 전 질문을 '독자가 궁금할 대목 5개 → 대목별 질문'으로, 초안은 1,500자 안팎·말 안 한 감정 금지·뻔한 인사 빼기 ⑨ 소제목별 사진·썸네일 추천(내 사진만) / S3 분석 > 블로그 > '세팅 점검' 탭(8가지 체크 minilog_setup, 소개글 AI 3안은 글 제목만 보내고 메일은 화면에서 붙임, 대표글·서체 추천, 템플릿 틀) + 내 글씨체(TTF·OTF·WOFF 8MB·3개, R2 user/fonts/id, minilog_fonts, 같은 주소로 불러와 CSP 그대로) / 썸네일 틀 T1 강조 3단·T2 모눈 노트·T3 토몽이 말풍선, 강조 단어(색·글씨체 따로, 모눈은 형광펜), 말풍선 바탕, 내 글씨체 고르기, AI로 글자 짜기(글자만, 그림 생성 없음) | `src/DraftCheck.tsx`, `functions/_synonyms.ts`·`api/drafts/[id]/synonyms.ts`, `functions/_photos.ts`, `src/FixNote.tsx`·`api/drafts/[id]/fix-note.ts`·`_brief.ts`, `functions/_writing.ts`(titlesPrompt)·`_questions.ts`·`api/drafts/[id]/generate.ts`, `functions/_photoPicks.ts`·`src/PhotoPicks.tsx`, `functions/_setup.ts`·`api/setup/*`·`api/fonts/*`·`src/BlogSetup.tsx`·`src/myFonts.ts`, `functions/_thumbText.ts`·`api/drafts/[id]/thumb-text.ts`·`src/Thumbnail.tsx`, `shared/server/schema.ts` | `tests/blog-rules.spec.ts`, `setup-fonts.spec.ts`; 소유자가 기준을 바꾼 곳만 시험 고침: `photo-notes.spec.ts`(핵심어 2~8번 → 1,500자당 3~5번), `writing.spec.ts`(버튼 '제목 후보 5개') |
| 미니로그 썸네일 편집기·배경 지우기·AI 시안(2026-11-29, 소유자 결정: 실제로 쓰는 편집기 + 배경 지우기 세 가지 모두 + CSP 'wasm-unsafe-eval' 승인 + AI 시안은 글자만 AI + 글자 바탕 '말풍선' 버튼 화면에서 빼기): ① 편집기: 글자·사진 눌러 고르기, 끌어 옮기기(가운데 분홍 맞춤선), 모서리 손잡이·두 손가락으로 크기, 되돌리기·다시(Ctrl+Z/Y), 화살표·Delete, 줄 맞춤, 복제, 겹치는 순서(사진도), 바탕(사진 꽉·단색 6색·모눈), 만들던 것은 이 기기에 저장(localStorage·IndexedDB) ② 배경 지우기: 자동 오려내기(u2netp Apache-2.0 4.6MB, onnxruntime-web 1.31.1 MIT, 브라우저 워커에서만·사진 밖으로 안 보냄), 색 눌러 지우기(비슷한 색 이어진 곳), 지우개·되살리기 붓, 그림자, 원본 픽셀만 씀(그림 생성 없음) ③ AI 시안 6장: 기존 thumb-text(글자만) + 디자인 공식 배치(포스터 명조·크게 굵게·어두운 바탕·사진 꽉·모눈 노트·라벨 아래 제목), 오려낸 제품이 있으면 제품 자리에 맞춤 ④ 편집기는 한 칸(위 캔버스·아래 도구), 고른 것의 도구를 캔버스 바로 밑에 ⑤ 휴대폰 우선(소유자: 사진은 주로 휴대폰): '크게 편집' 전체 화면(아래 엄지 도구 줄, 지우는 중 두 손가락으로 화면 확대·이동, 확대하면 붓도 가늘게), 휴대폰 버튼 44px ⑥ 편하고 빠르게(소유자): 열자마자 원고 제목으로 시안 6장(AI·모델 기다림 없음), 오려내기는 기본 끔(배경 있어도 됨), '휴대폰에 저장'(공유 창 → 사진 앱), 크게 편집에서 글자 바로 고치기, 글자 두 번 누르면 글자 칸으로, 붓질은 화면 그리기마다 한 번 ⑦ PC 크게 편집: 왼쪽 큰 캔버스 + 오른쪽 모든 도구, 마우스 휠로 화면 확대 ⑧ 사진 바로 넣기: 썸네일 편집기에서 '휴대폰 사진 고르기'(사진 없는 원고도 썸네일부터), 복사한 사진 붙여넣기(PC Ctrl+V는 원고 사진·열린 썸네일에 바로, 휴대폰은 '복사한 사진 붙여넣기' 버튼 → 클립보드 읽기) | `src/Thumbnail.tsx`, `src/thumbDraw.ts`, `src/thumbCutout.ts`, `src/cutout.worker.ts`, `src/thumbDrafts.ts`, `public/models/u2netp.onnx`(+README), `public/_headers`(CSP), `vite.config.ts`(worker es), `src/app.css` | `tests/thumb-editor.spec.ts`(실제 모델로 오려내기 포함), 소유자 결정으로 고친 곳: `setup-fonts.spec.ts`(말풍선 버튼 → 테두리, 말풍선 버튼 없음 확인), `tests/helpers.ts`(pngPixels 추가) |
| 로그인: 개인 아이디·비밀번호 + 얼굴·지문(패스키)(2026-11-29, 소유자 결정: 긴 코드가 불편 → 방법 1·2 모두, 긴 코드는 예비로 그대로): ① 아이디(영어 소문자·숫자 3~20자)·비밀번호(6~64자)는 미니로그 설정 > 로그인에서 정함, D1 `hub_logins`(PBKDF2-SHA256 10만 번 + 소금, 원문 없음), 미니로그·미니허브 같은 아이디, 로그인 화면 '아이디 / 긴 코드'(마지막 방법 기억), 아이디마다 10번 틀리면 10분 잠금 + 기존 IP 제한 ② 얼굴·지문(미니로그만): @simplewebauthn/server 14.1.0·browser 14.0.0(MIT), D1 `hub_passkeys`(공개 키만)·`hub_challenges`(5분 일회 문제), 설정에서 '이 기기 등록하기'·기기 목록·지우기, 로그인 화면 '얼굴·지문으로 들어가기'. 주소(mini-log.pages.dev)마다 따로라 미리보기 주소에서 등록한 건 운영에서 안 됨 ③ 새 비밀값 없음 | `shared/server/auth.ts`, `shared/server/schema.ts`, `mini-log/functions/_passkey.ts`·`api/passkey/*`·`api/passkeys.ts`·`api/login-id.ts`, `hub/functions/api/login-id.ts`, `mini-log/src/LoginSecurity.tsx`·`passkey.ts`·`App.tsx`(Login·설정), `hub/src/App.tsx`(Login) | `mini-log/tests/login-id.spec.ts`(가상 인증기로 패스키 등록·로그인·지우기 포함), `hub/tests/hub.spec.ts`(아이디 로그인) |
| 미니로그 경험 적기·개요·올리기 화면 다듬기(2026-11-29, 소유자: 채팅창 같은 큰 칸 말고, 개요·칸이 안 예쁨): ① 경험 적기 '칸마다'(기본): 글 종류 항목마다 칸(내용만큼 자람)·빠른 칩(좋은 점·아쉬운 점·정보·공정위 문구 등, 누르면 붙고 다시 누르면 빠짐)·채운 수, '한 번에 쓰기'로 예전 큰 칸(방식은 이 기기 기억), 저장은 그대로 '항목: 내용' 글 ② 개요: 번호 점을 세로 선으로 잇고 소제목은 글처럼, 내용 칸 안내 글, 아래 줄 '이 개요로 본문 쓰기' 오른쪽(휴대폰은 꽉) ③ 올리기 칸: '다른 곳에도 올리기'와 안내 글이 좁은 이름 칸에 세로로 쌓이던 것 → 줄 전체 | `src/ExperienceFields.tsx`, `src/App.tsx`, `src/Writing.tsx`, `src/app.css` | `tests/experience-cards.spec.ts`, 소유자 결정으로 고친 곳: `post-type.spec.ts`·`post-types.spec.ts`(큰 칸에 적기 전 '한 번에 쓰기' 누름) |
| 미니로그 화면 다듬기 묶음(2026-11-29, 소유자 요청): ① 옆 메뉴 오른쪽 끝을 끌어 폭 조절(200~400px, 좁히면 접힘)·'«' 접기(아이콘만 68px)·두 번 누르면 기본 폭, 이 기기 기억 ② 오늘 보드(PC 1200px 이상): 그다음 할 일·다가오는 7일·답장할 메일 세 칸, 여백·숫자 칸 줄여 1400×900·1920×1080에서 스크롤 없이 한 화면 ③ 경험 적기는 '칸마다'만(전환 버튼 화면에서 뺌, 코드 SHOW_MODE_SWITCH), 협찬과 연결된 원고는 '협찬 카드 내용 넣기'(빈 칸만: 업체·제공, 가이드 키워드, 공정위 문구) ④ 썸네일: 휴대폰(손가락 기기·공유 가능)은 '사진 앱에 저장'이 기본 버튼 ⑤ 사진 칸 끌어다 놓기 ⑥ '가이드로 채우기'를 팝업으로(공용 Modal: Esc·바깥 누르기·초점 가둠, 휴대폰은 아래에서 올라오는 판) ⑦ 월간 보고: 위에 '업체에 보낼 제안용 PDF → 제안서 PDF 만들기', 아래 버튼 이름 '월간 보고 PDF' ⑧ 원고 옆 칸 아래 여백 48px ⑨ 움직임: 화면 바뀔 때 차례로 떠오르기·목록 한 줄씩·진행 막대 자라기·오늘 숫자 올라가기·팝업 열기(0.15~0.3초, 위치·투명도만, 동작 줄이기면 끔, fill backwards로 끝나면 흔적 없음) ⑩ 전체 화면 점검(PC 1400·휴대폰 390, 화면 18개): 세로로 쌓인 글자·넘침 0 | `src/App.tsx`, `src/Today.tsx`(그대로)·`src/Brief.tsx`(CountUp), `src/ExperienceFields.tsx`, `src/Thumbnail.tsx`, `src/GuideFill.tsx`, `src/Modal.tsx`, `src/Report.tsx`, `src/app.css` | `tests/experience-cards.spec.ts`(협찬 카드 넣기), `tests/thumb-editor.spec.ts`(끌어다 놓기), 소유자 결정으로 고친 곳: `post-type.spec.ts`·`post-types.spec.ts`(항목 카드로 적기), `report.spec.ts`(버튼 이름) |
| 미니로그 오늘 '새 공고'·제안 후보(2026-11-29, 소유자 요청): ① 오늘 보드 맨 아래 줄에 '새 공고' 칸(내 조건 N개·곧 마감·전체, '보러 가기'는 협찬 '관심·신청' 탭의 체험단 찾기를 펼쳐서 엶, sessionStorage 표시 한 번) ② 제안서 ① 단계 위 '내 기록에서 찾은 후보' 칩: 협찬 없이 게시·승인한 원고의 가게 이름 칸, 두 달 넘은 예전 협찬 업체(진행 중 업체·협찬 원고 제외, 지어내지 않음) ③ 원고 편집 화면은 들어올 때 움직임 없음(작업 화면, 겹쳐 그린 글 위치가 흔들리지 않게) | `src/Today.tsx`, `src/Campaigns.tsx`, `src/campaignFinder.ts`, `src/Proposal.tsx`(pitchTargets), `src/App.tsx`, `src/app.css` | `tests/pitch-targets.spec.ts` |
| 미니로그 팝업 6곳·단계 칸 바로 이동(2026-11-29, 소유자 결정: 1-A 원고 가게 정보 가운데 팝업, 2-B 새 협찬 단계형 팝업(단계 칸 누르면 이동, 칸은 숨기지 않음), 3-B 광고 수익 마법사(같은 단계 칸), 4 제목 후보·판 기록 팝오버(버튼 아래, 넓으면 화면 안으로 당김, 휴대폰은 아래 판), 5-B 인스타·스레드·X 실제 게시물 모양 팝업, 6-A 캘린더 빠른 추가(날짜 두 번 누르기·'+ 빠른 추가', 제목만)): 공용 `Modal`(body에 그림·나중 팝업이 위·Esc는 맨 위만)·`StepSheet`·`Popover`, 연결 창 단계 칸도 눌러서 이동(시험 결과 없으면 4단계 막음), 번호 동그라미 숫자 가운데 정렬, 다른 달 날짜를 두 번 누를 때 첫 누름 날짜 사용 | `src/Modal.tsx`, `src/PostMock.tsx`, `src/PlaceInfo.tsx`, `src/Campaigns.tsx`, `src/Writing.tsx`, `src/SocialPosts.tsx`, `src/App.tsx`, `src/Calendar.tsx`, `src/Connect.tsx`, `src/app.css` | `tests/popups.spec.ts`, 팝업으로 옮겨 고친 곳: `postkit.spec.ts`·`sns-features.spec.ts`(팝업 안에서 찾고 닫기) |
| 미니로그 글 구조·문체 꺼내기·사진 고치기·글감 사진·참고 블로그 여러 개(2026-11-29, 소유자 요청): ① 글 구조·문체 고르기를 '자세히 설정' 밖 원고 화면에 늘 보이게(먼저 질문 받기만 자세히 설정에 남음), 글 구조 도움말 ② 원고 사진마다 '✎ 고치기' 팝업: 돌리기·좌우 뒤집기·비율 자르기(원본·1:1·4:5·3:4·4:3·16:9, 끌어서 위치·확대)·밝기·대비·채도(픽셀 계산, 아이폰 사파리도 됨), `PUT /api/photos/:id`로 같은 id·R2 키에 덮어써서 순서·메모·본문 [사진 n] 유지(본인 것만, 형식·5MB 검사) ③ '번호 붙여 복사' 사진은 가로 960px로 맞춰 복사 ④ 글감마다 AI가 '필요한 사진' 3~5개를 적고, 이미 가진 사진·가까운 곳으로 쓸 수 있는 글감을 절반 이상 섞게 함 ⑤ 참고 블로그 주소를 줄 바꿔 여러 개 한 번에 붙여넣기(남은 자리 10개까지, 못 더한 것만 칸에 남김) | `src/App.tsx`·`src/PhotoEdit.tsx`·`src/PostPreview.tsx`·`src/Ideas.tsx`·`functions/_ideas.ts`·`functions/api/photos/[id].ts`·`src/app.css`·`shared/testing/mock-gemini.mjs` | `tests/photo-edit.spec.ts`(새)·`ideas`·`homefeed`·`prefs` |
| 미니로그 사진 고치기 고도화(2026-11-29, 소유자: 실제 편집 앱처럼·인스타 게시물 고치듯, 여러 장은 골라서): 원고 사진 '✎' → 팝업(휴대폰은 전체 화면, 사진은 위에 고정·도구만 스크롤). 탭 ① 자르기: 원본·1:1·4:5·3:4·9:16·4:3·16:9, 90도 돌리기·좌우 뒤집기, 기울기 ±45°(빈 모서리 안 보이게 자동 확대), 끌어서 위치·두 손가락/휠 확대, 삼등분선 ② 보정: 밝기·대비·채도·따뜻함·밝은 곳·어두운 곳·바랜 느낌·비네팅(픽셀 계산, 두 번 누르면 0) ③ 필터 8개(작은 미리보기·세기) ④ 글자: 넣기(검은 화면 위 큰 칸에 쓰기·색·굵게·글씨체·바탕·맞춤), 사진 위에서 끌기(가운데 맞춤선)·두 손가락/휠 크기·두 번 눌러 고치기·Delete 지우기. 위 줄: 이전·다음 사진(바꾼 게 있으면 저장 후 이동)·되돌리기/다시(Ctrl+Z)·누르고 있으면 원본 비교·원본으로. '여러 장에 적용': 사진 체크(모두 선택/해제)+보정·필터/자르기/글자 중 고른 것만, 진행 표시. 서버: 처음 고칠 때 R2 `{r2_key}.orig`에 원본 보관(`has_orig`), 설정 JSON은 `minilog_photos.edit`(서버는 JSON 객체·12,000자만 검사, 화면이 칸마다 다시 검사·캔버스 글자로만 그림), `GET ?orig=1` 원본, `PATCH {edit}`·`PATCH {restore:true}` 원본으로, 지우기·휴지통 비우기 때 원본도 지움. 썸네일 글자 그리기를 `drawTextLayer`로 빼서 같이 씀 | `src/PhotoEdit.tsx`·`src/photoEditCore.ts`(새)·`src/thumbDraw.ts`·`src/App.tsx`·`src/app.css`·`functions/api/photos/[id].ts`·`functions/_photos.ts`·`functions/_trash.ts`·`shared/server/schema.ts` | `tests/photo-edit.spec.ts` |
| 미니로그 원고 차별성(2026-11-29, 소유자: 원고가 비슷비슷하게 써지지 않게): AI 초안마다 시작(장면·한 줄 평·질문·계기·사실·기대와 다른 점)·전개(시간 순서·좋았던 순서·기대와 실제·묻고 답하기·상황별 추천)·마무리(다시 갈지·팁·추천 대상·짧은 총평·질문)를 골라 프롬프트에 넣는다. 최근 원고 3편에 쓴 방식은 피하고(`minilog_drafts.variety` JSON), 최근 8편 첫 문장·10편 중 3편 넘게 되풀이된 세 어절 표현을 '피할 것'으로 넘김. 다 쓴 뒤 최근 20편과 두 어절 겹침 35% 넘으면 '「제목」와 n% 겹쳐요' 안내. 원고 화면에 '글 전개'(자동=글마다 다르게, 직접 고르기)와 '이번 초안: 시작·전개·마무리' 표시. 홈피드형은 시작·마무리를 구조가 정해 전개만, 사람이 고친 개요가 있으면 개요가 먼저 | `functions/_variety.ts`(새)·`functions/api/drafts/[id]/generate.ts`·`src/App.tsx`·`shared/server/schema.ts` | `tests/variety.spec.ts` |
| 미니로그 포트폴리오형 제안서·업체마다 다른 제안(2026-11-29, 소유자: 블로그·이전 글 소개 느낌, 제안서도 비슷비슷하지 않게): `GET /api/proposal`이 내 글 후보(최근 120편, 미니로그 원고와 짝지어진 글은 대표 사진)·실제 끝낸 협찬 글(진행 사례)·최근 제안(업체·시작 방식·첫머리 6개)을 함께 준다. ① '보여 줄 내 글': 업체·제품·이유·주제 낱말이 겹치는 글 먼저, 자동은 겹치는 글만 3편(없으면 조회수 2편), 직접 6편까지 ② 메일 시작 방식 4가지(왜 이 업체·비슷한 내 글·내 독자·숫자 먼저), 자동은 최근 3번 제안에 안 쓴 방식, 맺음말도 방식마다 다름, 고른 글은 '비슷한 글을 이렇게 썼어요 + 링크'로 ③ 제안서 PDF: '○○ 협찬 제안서' 머리말·이 업체용 한 줄(제품·이유·일정)·글 카드(사진·요약·날짜·조회·공감·주소)·실제 진행 사례 ④ '보낸 걸로 기록'에 시작 방식·첫머리 저장(`pitch.angle`·`pitch.opening`), AI 다듬기는 다른 업체에 보낸 첫머리를 피하고 이 업체에만 맞게 | `functions/_proposal.ts`·`functions/api/proposal/index.ts`·`functions/api/proposal/mail.ts`·`functions/_campaigns.ts`·`src/proposalKit.ts`·`src/Proposal.tsx`·`src/app.css` | `tests/proposal-portfolio.spec.ts`(새)·`proposal` |
| 미니로그 릴스 커버·글씨 여러 개(2026-11-29, 소유자: 썸네일 글씨가 하나가 아닐 때가 많다, 릴스 유행 찾아보기): 썸네일 편집기 '시안 종류'에 '릴스 커버·글씨 여러 개' → 9:16 시안 7장(훅 3단·숫자 강조·글자 뒤 사물(오려낸 제품을 글자 위에 한 번 더, 오려내기 안 켜면 큰 제목)·자막바·스티커 태그·목록·질문). AI 썸네일 글자에 머리말·정보·태그·목록·질문·숫자를 더함(숫자는 원고에 그대로 있을 때만). 9:16 비율과 안내선(위 12% 메뉴·아래 22% 아이디·설명 가림, 가운데 3:4 프로필 격자). 참고(업체 블로그 주장이라 숫자는 안 씀): 짧고 굵은 고대비 글씨·한 단어 색 강조·글자 뒤 사물·자막바·가장자리 비우기 | `src/thumbDraw.ts`·`src/thumbDrafts.ts`·`src/Thumbnail.tsx`·`functions/_thumbText.ts`·`functions/api/drafts/[id]/thumb-text.ts` | `tests/thumb-reels.spec.ts`(새) |
| 미니로그 사진 한 번에 끌어다 놓기(2026-11-29, 소유자 요청): 원고 화면 어디에 놓아도 사진 여러 장이 한 번에 올라간다(폴더째 놓으면 안 폴더까지, 이름 순서, 최대 100개 살펴봄, 사진 아닌 파일은 뺌). 끌고 들어오는 동안 화면 전체에 '여기에 놓으면…' 안내(누르기는 막지 않음). 사진 고치기·썸네일 팝업 위에 놓은 건 그 팝업 몫, '사진 고르기' 칸에 놓아도 한 번만 올라감 | `src/clipboardPhotos.ts`·`src/App.tsx`·`src/app.css` | `tests/drop-photos.spec.ts`(새) |
| 미니로그 알림·메일 연결 바로 켜기(2026-11-29, 소유자: 미노피아는 알림이 바로 되던데): 암호화 키를 `CRED_KEY` → `MAIL_CRON_TOKEN` → `USER_CODE_HASHES`(운영에 늘 있음) 순서로 정해, Cloudflare에 새로 넣지 않아도 켜진다. 키가 바뀌어 예전 알림 키를 못 풀면 알림 키를 새로 만든다(알림은 다시 켜기) | `functions/_creds.ts`·`functions/_brief.ts`·`docs/SETUP_CLOUDFLARE.md` | `tests/push-keys.spec.ts` |
| 미니로그 카드뉴스 모양·썸네일 '사진·태그·큰 제목'(2026-11-29, 소유자: 인스타 게시물 참고 이미지): 카드뉴스에 모양 3가지 ① 블로그형: 흰 바탕에 사진 1~2장(2장이면 나란히, 조금 엇갈림) + 아래 가운데 작은 글, 첫 장은 사진 꽉 + 아래 어둡게 + 해시태그 흰 칩 + 큰 흰 제목 ② 여행형: 사진 꽉 + 반투명 회색 말풍선(문단마다, 왼쪽·오른쪽 번갈아) + 왼쪽 아래 번호 이름표(첫 줄, 앞에 번호) + 둘째 사진은 오른쪽 아래 둥근 작은 사진, 첫 장은 흰 상자 제목 ③ 글 카드(예전). 장마다 원고 사진을 눌러 고름(최대 2장, 고른 순서). 썸네일 시안 7번째 '사진·태그·큰 제목'(사진 꽉·아래만 어둡게 `fade`·흰 칩 `chip` 글자 바탕) | `src/CardNews.tsx`·`src/thumbDraw.ts`·`src/thumbDrafts.ts`·`src/Thumbnail.tsx`·`src/App.tsx`·`src/app.css` | `tests/card-styles.spec.ts`(새)·`thumb-editor` |
| 미니어리 1.24.7(2026-11-27): 사진 읽기 기본 모델 gemini-3.5-flash-lite(#92, 서버만 바뀜). 미니어리 운영은 Windows 앱 공개 뒤 release로만 나가서 버전을 올려 desktop-release를 돌림 | `minially/desktop/package.json`, `package-lock.json`, `RELEASE-NOTES.md` | 데스크톱 단위 20개 |

## 3. 미완료(계획만)
- Cloudflare 프로젝트 minihub(Root `hub`)·mini-log(Root `mini-log`) 생성됨(2026-11-23). 앱 폴더 이름은 프로젝트 이름에 맞춰 minilog → mini-log로 바꿈. 앱 안의 이름(세션 app 'minilog', D1 표 minilog_*, R2 minilog-photos)은 데이터 호환 때문에 그대로. 두 주소 모두 운영 중(2026-11-25 확인).
- **실제 Gemini 호출 검증 안 됨.** 가짜 서버로만 시험했습니다. 기본 모델 `gemini-2.5-flash`가 지금도 있는지 확인이 필요합니다(`GEMINI_MODEL`로 바꿀 수 있음).
- 미니로그 1단계는 모두 1차 구현. 참고 블로그는 붙여 넣기만(네이버 자동 수집 안 함). 참고 문체 원문(남의 글)은 사용자 계정에만 저장되며, 저작권 안내 문구를 화면에 표시
- 통합 대시보드는 로그인한 C·D 누구나 두 사람의 **숫자**를 봅니다(원고·사진·문체 글은 안 보임). 사용자가 늘면 권한을 나눠야 합니다.
- 사진 30일 정리는 원고 목록을 열 때만 돕니다(정해진 시각 작업 없음). 오래 접속하지 않으면 늦게 지워집니다.
- HEIC(아이폰 기본 형식) 사진은 브라우저가 못 열면 올릴 수 없습니다(안내 문구만 있음).
- 백로그(소유자가 고르면 진행): 수요 예측 ②(네이버 데이터랩 검색량 붙이기, ①은 끝남), 제안할 업체 찾기(직접 입력 또는 후보 추천), 크롬 확장(네이버 편집기 입력 보조, 발행은 사람이, 기획부터 보여 줄 것), 내 글 검색 순위·키워드 검색량(네이버 API 키 필요), 미니어리 진짜 기간 일정(끝나는 날, 동기화 구조 변경 필요)
- 벤치마크 제안(zerocal·Trace·narani): `docs/BENCHMARK_CALENDAR_AI.md`. 구현은 승인 뒤. 읽으려고 열었던 세 주소는 다 읽은 뒤 환경 허용 목록에서 다시 막음(소유자 요청)
- **하지 않기로 한 것**: AI 채팅(토몽이에게 묻기, 소유자 보류), 손글씨 폰트 추가(나중에), 자동 발행·네이버 로그인 저장·사이트 무단 수집·자동 댓글
- **소유자 답을 기다리는 결정**
  - 미니어리에서 화면에서만 뺀 '기본 데이터로 초기화'·설정 '새 카테고리 추가'를 코드에서도 지울지
  - 체험단 공고 찾기: 1번(맞춤 검색 바로가기)만 구현. 2번(Gemini 검색으로 찾기, '확인 필요' 표시)·3번(약관·RSS를 확인한 곳만 자동 수집)을 할지
  - 수요 예측 ② 네이버 데이터랩을 붙일지(①은 2026-11-26 구현). 웹 검색 요약으로 본 것(2026-11-26, 이 세션은 문서 사이트가 막혀 공식 공지 원문은 못 열어 봄 → 붙이기 전에 원문 확인): 개발자센터(developers.naver.com)는 2026-07-31부터 검색어 트렌드 API 새 신청을 받지 않고, 새 키는 네이버 클라우드 NAVER API HUB에서만 받음(머리 `X-NCP-APIGW-API-KEY-ID` 계열, 주소 `naverapihub.apigw.ntruss.com`). HUB는 '한시적 무료'이고 유료로 바뀌면 미리 공지, 종량제. 데이터랩은 API별 한 달 5만 건, 키당 50 RPS. 숫자는 검색량 자체가 아니라 상대값(가장 많은 때 = 100). 예전 개발자센터 키가 있으면 2027-06-30까지 씀. → 유료 전환 가능성이 있어 소유자 결정 필요. 붙이면 키는 Cloudflare 비밀값에만(채팅에 붙여 넣지 말고 '키 준비됨'만 받음), 하루 호출 상한을 둠
- **다음 후보(⭐ 추천)**: 미니로그 '더 내 스타일로'(AI 초안과 최종 수정본 비교로 문체 갱신)⭐, 사진 개인정보 확인(얼굴·전화번호·차량번호·주소 경고)⭐, 원고 점검 추가(AI 이미지 'AI 활용' 표시·장소 글 지도), 짧은 글 변환·카드뉴스·뉴스레터 초안·정산 도우미·붙여 넣은 댓글 답글 초안, 월간 보고 카테고리별 숫자, 폰 길게 눌러 끌기, 썸네일 틀 저장 / 미니허브 '사람이 할 일' 모음⭐, 월별 활동 비교 그래프, 앱 업데이트 기록, 앱 붙이기 공통 형식 / 미니어리 진짜 기간 일정
- 상태 확인 필요: medinote(mdtl.co.kr) 메모 기능 검토, 인스타 계정 연결
- **미니어리 Gemini 연결 안 함.** 미니어리는 아직 AI 기능이 없고, `callGemini`가 `app: 'minially'`를 받을 수 있게만 해 둠
- 추정 비용은 만들지 않기로 함(소유자 결정, 사용량·토큰·오류만 표시)
- 미니어리 로그인과 미니허브 세션은 따로입니다(같은 코드지만 미니어리는 기존 방식 그대로, 각 사이트에서 따로 로그인). `*.pages.dev`끼리는 쿠키를 나눌 수 없어서입니다. 하나로 묶으려면 개인 도메인이 필요합니다.

## 4. 공통 인증 구조
1. 사용자는 **미니어리 로그인 코드**를 입력합니다.
2. 서버는 `normalizeCode`(대소문자·`-` 무시, O→0, I·L→1) → SHA-256 → `USER_CODE_HASHES`(`C:<해시>,D:<해시>`)에서 사용자 이름을 찾습니다. 코드 원문은 저장·기록하지 않습니다.
3. 맞으면 `hub_sessions`에 토큰 해시·사용자·앱·만료를 넣고 `mh_session` 쿠키를 줍니다.
4. API마다 `requireSession(ctx, app)`으로 확인합니다. 세션의 `app`이 다르면 거절합니다.
- 미니어리 동기화는 기존 `SYNC_CODE_HASHES` + Bearer 코드 방식을 **그대로** 씁니다(바꾸지 않음).

## 5. Gemini 연결 방식
- 브라우저 → `POST /api/drafts/:id/generate` → Pages Function → `callGemini()` → `{GEMINI_API_BASE}/v1beta/models/{model}:generateContent` (헤더 `x-goog-api-key`)
- 키는 `env.GEMINI_KEY_{세션의 user}`에서만 꺼냅니다. 응답·로그·D1에 키를 넣지 않습니다.
- 사용자 글은 프롬프트에서 `<경험>` 자료 칸에만 넣고, 그 안의 지시를 따르지 말라고 명시합니다.
- 성공·실패 모두 `ai_usage`에 한 줄 남깁니다(원문 없이 숫자와 오류 종류만).

## 6. Cloudflare 바인딩·환경 변수 이름
| 이름 | 종류 | 쓰는 곳 |
|---|---|---|
| `DB` | D1 바인딩(세 프로젝트 같은 DB) | minially, hub, mini-log |
| `SYNC_CODE_HASHES` | 비밀값(기존) | minially |
| `USER_CODE_HASHES` | 비밀값 | hub, mini-log |
| `GEMINI_KEY_C`, `GEMINI_KEY_D` | 비밀값 | hub(연결 상태 표시), mini-log |
| `STATS_API_TOKEN` | 비밀값 | hub |
| `GEMINI_MODEL` | 변수(선택) | hub, mini-log |
| `GEMINI_API_BASE` | **시험 전용**. 운영에는 넣지 않음 | 시험 |
| `BLOG_RSS_BASE` | **시험 전용**(가짜 RSS 주소). 운영에는 넣지 않음 | 시험 |
| `MINILOG_PHOTOS` | R2 바인딩(버킷 `minilog-photos`, 공개 주소 끔) | minilog |
| `MINIHUB_LAYOUT_READY` | GitHub 저장소 변수 | deploy-release.yml |

D1 표(설정): `hub_profiles`. D1 표: 기존 `sync_meta`·`sync_records`·`sync_shares`·`sync_attempts`(미니어리), 신규 `hub_sessions`·`hub_attempts`·`ai_usage`·`minilog_drafts`·`minilog_photos`·`minilog_styles`·`minilog_campaigns`·`minilog_blogs`·`minilog_posts`·`minilog_watch`·`minilog_ideas`(`shared/server/schema.ts`, `CREATE TABLE IF NOT EXISTS`만).

## 7. 실제 배포 상태 (2026-11-25 23:50 KST, 운영 version.json을 직접 읽어 확인)
- 세 사이트 모두 main `53a8a45`(PR #61): minially.pages.dev 0.1.16(23:34 빌드), minihub.pages.dev·mini-log.pages.dev(23:23 빌드). Windows 앱 0.1.16 `desktop-release.yml`·`deploy-release.yml` 성공.
- 보안 헤더 확인: 세 사이트 첫 화면(로그인 화면) 응답에 CSP 있음, 390·1400px에서 콘솔 오류 0·가로 넘침 0. 로그인 뒤 화면은 운영에서 직접 보지 못함(로그인 코드 필요), 시험 환경(wrangler pages dev, `_headers` 적용)에서는 hub 15·mini-log 67 통과.
- 아래는 예전 기록(2026-11-23):
- minially.pages.dev: Windows 앱 0.1.9와 함께 운영 배포 완료(`3de87db`). 전용 배포판 `minially-latest` 생성 확인.
- minihub.pages.dev·mini-log.pages.dev: 운영 배포 완료(`0e09807`), DB·로그인 코드 설정 적용 확인(틀린 코드 거절). 실제 로그인·Gemini 호출은 소유자 확인 필요.
- **주의:** 운영 DB에 표가 이미 생겼으므로, 기존 표에 칸을 더할 때는 `ALTER TABLE`이 필요합니다(새 표는 CREATE로 충분).
- minially.pages.dev: Cloudflare Root directory `minially`.

## 8. 시험 실행 결과
**2026-11-25 (실제로 돌림, CSP 포함 main 기준 + PR #61 변경)**

| 명령 | 결과 |
|---|---|
| `minially`: lint·build | 성공 |
| `minially`: `npm test` 전체 | 237 passed (9.9m) |
| `minially`: `npm run test:sync` | 14 passed |
| `minially`: 단위 `tests/*.unit.mjs` | 32 pass |
| `minially`: `desktop:prepare` + `test:desktop:unit` | 20 pass |
| `hub`: lint·build·`npm test` | 15 passed |
| `mini-log`: lint·build·`npm test` | 66 passed(PR #61) → 67 passed(AI 초안 되돌리기 포함) |
| GitHub CI(PR #61) | hub·mini-log 검사, ui-check, Cloudflare 미리보기 2곳 모두 통과. main의 `hub-minilog-check.yml`도 통과 |

**예전 기록(2026-11-23)**

| 명령 | 결과 |
|---|---|
| `minially`: `npm run lint` | 오류 없음 |
| `minially`: `npm run build`, `npm run build:pages` | 성공 |
| `minially`: `node --import tsx --test tests/*.unit.mjs` | 32 passed |
| `minially`: `npm run desktop:prepare && npm run test:desktop:unit` | 20 passed |
| `minially`: `npm run test:sync` | 13 passed (1.5m) |
| `minially`: `npm test` | 233개 중 225 passed(8.6m) + 실패했던 밀기·공휴일 시험 6파일 12개 고친 뒤 다시 통과, `npm run test:sync` 14 passed |
| `hub`: `npm run lint`, `npm run build` | 성공 |
| `hub`: `npm test` | 15 passed (AI 사용량 메뉴, 설정·로그인 유지, 월간 보고, 통합 대시보드·PWA 포함) |
| `mini-log`: `npm run lint`, `npm run build` | 성공 |
| `mini-log`: `npm test` | 48 passed(가이드 정리·원고 점검·Gemini 붐빔 다시 부르기 포함), 제안 화면 개편 뒤 제안 시험 4 passed (데이터 백업, 동시 수정·광고 수익 가져오기, 인스타 DM·인스타 글, 제안서·메일, 이름·테마, 월간 보고, 주소·뒤로 가기, 바로 닫기 저장, 올리기 보조, 사진·순서·게시·30일 정리·내 문체·참고 문체·대시보드·협찬·캘린더·칸 추가·블로그·글감 포함) |
| Windows 설치 파일·패키지 실행 시험 | **안 돌림**(Windows 실행기 필요) |

로컬 시험 브라우저는 `PLAYWRIGHT_CHANNEL` 기본값 `chrome`, CI는 `chromium`. 클라우드 세션은 개인 환경 'minihub'(세션 시작 때 세 앱 `npm ci`, 미리 깔린 Chromium을 Playwright가 찾는 폴더 이름으로 연결, `PLAYWRIGHT_CHANNEL=chromium`)를 쓰면 바로 시험할 수 있습니다. 이 환경은 운영 세 주소와 벤치마크 세 곳만 추가로 열어 두었습니다. `@playwright/test`는 미니어리와 같은 1.64.1로 고정했습니다(실행 환경의 브라우저 버전과 맞추려고).

## 9. 알려진 오류·보안 위험
- 보안 규칙은 저장소 루트 `CLAUDE.md`·`AGENTS.md`의 'MINIHUB 보안 규칙'에 있습니다.
- 미니어리는 동기화 코드를 브라우저 localStorage에 둡니다(오프라인 앱 구조). 화면에 스크립트가 끼어들면 코드도 함께 새므로 CSP를 느슨하게 하지 마세요.
- 음력 공휴일 표는 2030년까지, 임시공휴일은 정부 발표 때 `EXTRA`에 직접 더해야 합니다.
- `.env.example`(minially)은 지금 구조에 맞게 고쳤습니다(브라우저 쪽 비밀값 없음). `@google/genai`도 미니어리에서 안 쓰는데 의존성에 남아 있습니다. 브라우저 번들에 들어가는지 확인 후 정리 권장.
- 세션 쿠키는 SameSite=Lax이고, 상태를 바꾸는 요청(POST·PUT·DELETE)은 `Origin`이 같은 사이트일 때만 받습니다(`sameOrigin`). Origin이 없는 요청은 통과시키므로(서버 간 호출) 세션 쿠키 검사가 마지막 방어선입니다.
- 로그인 시도 제한은 IP 기준이라 IP를 바꾸며 시도하면 막지 못합니다(코드가 80비트라 실질 위험은 낮음).
- 원고 목록은 최근 수정순 200개씩('이전 원고 더 보기', 커서 = 수정 시각_id). 첫 쪽에 오래된 게시 예정 원고를 더해 캘린더에서 빠지지 않게 함. 협찬 목록은 500개까지(넘으면 화면에 안내, CSV도 보이는 목록만), 블로그 글 목록 500개(넘으면 안내). 합계·월간 보고·휴대폰 달력 구독은 SQL로 전체를 셈.
- 체험단 공고 페이지는 2MB까지만 읽음(`readCapped`), 끝에 점이 붙은 이름(`localhost.`)도 내부 주소로 거절.
- 미니어리 PR 검사(`minially-check.yml`): 타입 검사·단위·데스크톱 단위·동기화·화면 시험·빌드. 전에는 병합 뒤 배포 작업에서만 돌았음.
- 글감 검색 모드(구글 검색 연결)는 Gemini 무료 등급 하루 한도가 따로 있고 사용량이 더 듭니다. 버튼을 켰을 때만 씁니다.
- 운영 DB에 `minilog_trends` 표가 남아 있을 수 있습니다(글감 첫 배포 때 생김, 지금은 안 씀). 지워도 됩니다.
- 네이버는 블로그 글쓰기 API를 종료했고(개발자센터 공지), 조회수·공감·애드포스트 수익 API도 없음. 자동 게시·자동 통계는 하지 않음(약관). 검색어 트렌드(데이터랩) API는 2026-07-31부터 새 키를 NAVER API HUB(네이버 클라우드)에서만 받으며 지금은 한시적 무료(유료 전환 때 공지, 종량제)라 소유자 결정 전에는 쓰지 않음(3장). 쇼핑·책·전문자료 검색 API는 2026-07-31 종료.
- 표 확인은 지문(`hub_schema_meta`)이 같으면 읽기 1번. hub와 mini-log를 서로 다른 커밋으로 배포하면 두 앱이 지문을 번갈아 고쳐 그동안은 예전처럼 표 확인을 다시 돕니다(같은 main에서 배포하면 문제없음).
- `minilog_drafts`·`minilog_photos` 표는 아직 운영 DB에 없어서 CREATE 문에 칸을 바로 넣었습니다. 운영에 한 번 생긴 뒤 칸을 늘리려면 `ALTER TABLE`이 필요합니다(`schema.ts` 주석).
- AI 초안 되돌리기는 이 화면 안에서만(새로고침·다른 원고로 가면 사라짐). 서버에 이전 판을 남기지는 않음.
- 사진 메모(`minilog_photos.note`)는 데이터 백업에 들어가지 않습니다.
- 사실 확인은 숫자(가격·날짜·시간·대기 시간)만 잡습니다. '근처'·'저렴한' 같은 표현은 못 잡습니다.
- 운영에서 실제 Gemini 호출은 아직 확인하지 못했습니다(시험은 가짜 응답만).
- 키 보관: Gemini 키는 Cloudflare 비밀값(`GEMINI_KEY_C/D`)에만 있습니다. 서버 D1에 AES-GCM 등으로 암호화해 저장하는 구조는 **없습니다**(이전 인계 메모의 'AES-GCM'은 실제 코드와 다름).

## 10. 다음 개발 우선순위(권장, 2026-11-25)
1. 소유자 답을 기다리는 결정 3가지(3장) 받기
2. 실제 Gemini 1회 호출 확인(모델 이름 `gemini-2.5-flash`, C 계정 오류 원인은 Cloudflare 로그). 개발·시험은 가짜 Gemini만
3. 벤치마크 제안 중 소유자가 고른 것(`docs/BENCHMARK_CALENDAR_AI.md`)
4. 백로그(3장) 중 소유자가 고른 것
5. 원고 목록 200개 제한, 사진 30일 정리를 정해진 시각 작업으로, 미니어리 `@google/genai` 정리
- 끝난 것: 원고 동시 수정 보호(409 + 사본), AI 초안 되돌리기. AI 채팅(토몽이에게 묻기)은 소유자가 보류(`Tomong.tsx`는 캐릭터 그림만)
- 소유자가 직접 확인할 것: 안드로이드 공유로 담기(앱을 지웠다가 다시 설치해야 할 수 있음), 달력 구독 등록, 미니어리 넘김·위아래 고정(실제 폰), 썸네일 끌기, 구조 탭, 운영에서 Gemini로 원고 하나 만들기

## 버전 번호: MinLab 개발일지와 같게 (2026-11-26, 소유자: '앞으로는 통일되게 연결')
- MinLab 개발일지(`minho-nim/MinLab` `.minlab/records.json`, 기준 `docs/version-policy.md`)에 세 앱 기록을 넣었다. 지금 마지막 번호: 미니어리 `1.24.0`(= 앱 0.1.21), 미니로그 `0.29.0`, 미니허브 `0.10.0`.
- **다음 미니어리 릴리스부터 앱 버전을 MinLab 번호로 맞춘다.** 오류 수정·다듬기는 PATCH(`1.24.1`), 새 기능은 MINOR(`1.25.0`). `minially/package.json`·데스크톱 버전·릴리스 노트를 같이 바꾼다. 번호가 커지므로 설치된 Windows 앱(0.1.21)은 그대로 업데이트를 받는다. 태그는 `desktop-v1.24.1`처럼 된다.
- 미니로그·미니허브도 다음 배포부터 `package.json` 버전을 MinLab 번호로 올린다(지금은 화면에 버전 숫자가 없고 version.json은 커밋만 보임).
- MinLab 기록은 소유자가 '개발일지 업데이트'를 요청할 때만 쓴다. 같은 배포의 여러 기록은 같은 번호.

## 11. Codex가 바꾸면 안 되는 것(호환 조건)
- `minially/desktop/policy.cjs`의 `API_ORIGIN = 'https://minially.pages.dev'`, `minially/electron-builder.yml`·`minially/desktop/policy.cjs`의 업데이트 주소 `github.com/minho-nim/minihub/releases/download/minially-latest/`(미니어리 전용 고정 배포판, desktop-release.yml이 배포 때마다 갱신. 0.1.9부터. 0.1.8 이하 설치본은 예전 주소를 보며 GitHub 이름 변경 연결에 기대므로 끊기면 새로 설치): 이미 깔린 Windows 앱이 이 주소로 동기화·업데이트합니다.
- 미니어리 동기화 API(`minially/functions/api/sync.ts`·`share.ts`·`shared.ts`)의 요청·응답 형식과 `SYNC_CODE_HASHES` 방식, `normalizeCode` 규칙: 기존 앱·데이터가 이것으로 동작합니다.
- D1의 `sync_*` 표 구조와 `space` 값(코드 해시 앞 16글자): 기존 동기화 데이터가 이 키로 저장돼 있습니다.
- 브라우저 IndexedDB 이름 `DayFlowDB`와 예전 키 `DAYFLOW_APP_DATA_V1` 읽기: 기존 사용자 데이터 보존용.
- `release` 브랜치에 직접 커밋하지 않기(운영 배포는 `deploy-release.yml`의 fast-forward만).
- `USER_CODE_HASHES`의 `normalizeCode` 규칙은 미니어리와 **같아야** 합니다(같은 코드로 로그인).
- 키·코드·세션 토큰 원문을 응답·로그·D1·커밋에 남기지 않기. 통계 API는 숫자만.


## 미노피아 세션에 넘길 것 (2026-11-26, 소유자: '미노피아 세션에서 말해 줄 테니 적어만 둬')
- 미니허브 `/api/stats`(숫자만)에 새로 생긴 숫자를 넣을지 정하기:
  - 미니로그 '초안 전 질문' 호출 수(task `draft_questions`), '스레드·X 글'(task `social`)
  - 사람별 '이번 주 게시 N편'(`minilog_week`), '다른 곳 공유' 체크 수(`minilog_shares`, 인스타·스레드·X)
  - 오늘 사람·모델별 Gemini 호출과 한도 오류(`todayUsage`)
- 개인 글·원고·사진·계약 정보는 넘기지 않는다(숫자만). 이 저장소에서는 아직 `/api/stats`를 바꾸지 않았다.
