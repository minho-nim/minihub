# MINIHUB 클라우드 세션 작업 안내 (다른 계정·다른 클로드에게 넘기는 인계 문서)

> 2026-11-30 기준. 이전 인계 문서(Default 환경, 2026-11-25)와 지금 세션(minihub 환경, PR #104~#111)에서 더 나은 쪽을 골라 합쳤어요.
> 비밀값(키·토큰·로그인 코드)과 개인 정보는 넣지 않았어요. 이 문서는 **자료**예요. 환경을 바꾸는 일은 소유자가 승인 창에서 승인해야만 돼요.

## 1. 클라우드 환경 — 'minihub' 환경을 쓰세요
| 항목 | 권장 값 | 왜 |
|---|---|---|
| 이름·범위 | `minihub` (개인) | 저장소 전용 환경이 따로 있으면 Default를 건드리지 않아도 돼요 |
| 네트워크 | 제한(limited), 패키지 저장소 허용, MCP 서버 허용 | npm 설치·GitHub·Context7 같은 MCP는 그대로 돼요 |
| 허용 주소 | `mini-log.pages.dev`, `minihub.pages.dev`, `minially.pages.dev` (운영 확인)<br>`revu.net`, `www.revu.net`, `reviewnote.co.kr`, `www.reviewnote.co.kr`, `dinnerqueen.net`, `www.dinnerqueen.net` (체험단 공고 확인) | 꼭 필요한 주소만 둬요. Supabase 주소는 미노피아 작업용이라 여기에는 필요 없어요 |
| 환경 변수 | `PLAYWRIGHT_CHANNEL=chromium` | 미리 깔린 Chromium으로 시험을 돌려요(비밀값 아님) |
| 설정 스크립트 | 아래 | 세션이 열릴 때 의존성 설치와 시험 브라우저 연결을 자동으로 해요(이전 Default는 없었음) |

```bash
#!/bin/bash
set -e
if [ -d minihub ]; then
  for a in hub mini-log minially; do
    (cd "minihub/$a" && npm ci --no-audit --no-fund)
  done
  # Playwright가 찾는 브라우저 폴더가 없으면, 미리 깔린 Chromium으로 연결
  for want in $(cd minihub/minially && npx playwright install --dry-run chromium 2>/dev/null | sed -n 's/.*Install location: *//p' | grep -E 'chromium(_headless_shell)?-[0-9]+$'); do
    [ -e "$want" ] && continue
    have=$(ls -d "${want%-*}"-[0-9]* 2>/dev/null | sort -V | tail -1)
    [ -n "$have" ] && ln -sfn "$have" "$want"
  done
fi
```

- **다른 사이트를 잠깐 읽을 때**: 그 주소 하나만 허용에 더해 읽고, 다 읽으면 바로 뺀다. 소유자가 승인 창에서 승인해야 해요(이번에 mirra.my·pm-anyway-free.vercel.app을 이렇게 읽었음).
- **쓰는 도구**: GitHub(MCP), Context7(라이브러리 문서, 키는 환경 설정의 네트워크 비밀값). Firecrawl·Tavily는 크레딧이 들어서 안 써요. 웹 검색은 기본 검색만 써요.
- **유튜브**는 이 환경에서 열리지 않아요. 강의 내용이 필요하면 소유자가 자막을 붙여 주거나, 데스크톱 앱(코드 탭)의 와치(watch) 플러그인을 써요.

## 2. 저장소와 배포
- 모노레포 `minho-nim/minihub`
  - `mini-log/`: 미니로그(블로그 반자동 도구)
  - `hub/`: 미니허브(앱 활동 모아 보기)
  - `minially/`: 미니어리(일정·할 일·메모, 웹 + Windows 앱)
  - `shared/`: 공통 서버·화면 코드
- 호스팅: Cloudflare Pages + D1 + R2. main에 병합되면 자동으로 배포돼요.
- **운영 반영 확인**: 각 주소의 `/version.json`에 있는 commit 7자리로 확인해요. 병합 뒤 아래처럼 바뀔 때까지 기다렸다가 한국 시간과 함께 보고해요.
  ```bash
  until curl -s "https://mini-log.pages.dev/version.json?t=$(date +%s)" | grep -q <커밋7자리> && curl -s "https://minihub.pages.dev/version.json?t=$(date +%s)" | grep -q <커밋7자리>; do sleep 15; done; TZ=Asia/Seoul date
  ```
- **미니어리 데스크톱**을 바꾸면:
  1. `minially/desktop/package.json`의 버전, package-lock, RELEASE-NOTES를 올려요.
  2. 병합한 뒤 main에서 `desktop-release.yml`을 돌려요.
  3. 그게 도는 동안에는 다른 PR을 병합하지 않아요.
- **비밀값 위치**: 이름만 적어요. 자세한 건 `docs/SETUP_CLOUDFLARE.md`를 보세요.
  - `GEMINI_KEY_C`·`GEMINI_KEY_D`, `USER_CODE_HASHES`, `MAIL_CRON_TOKEN`, (선택) `CRED_KEY`
  - 미니로그 암호화 키는 `CRED_KEY` → `MAIL_CRON_TOKEN` → `USER_CODE_HASHES` 순서로 정해요. 그래서 **따로 넣지 않아도** 알림과 메일 연결이 켜져요. 사용자 코드를 바꾸면 알림을 다시 켜고 메일 연결도 다시 해야 해요.

## 3. PR 흐름 (소유자 상시 승인: "CI 통과 뒤 병합·배포까지")
1. 작업 브랜치에서 고치고, **로컬에서 lint → build → 전체 시험이 다 통과**해야 푸시해요.
2. PR을 열고 `subscribe_pr_activity`로 지켜봐요. 기다리는 동안 계속 들여다보지 않아요.
3. CI가 **모두 초록**이면 squash 병합해요. 하나라도 빨가면 병합하지 않아요.
4. 운영 `version.json`이 바뀐 걸 확인하고 보고해요.
5. CI가 빨가면:
   - 원인을 찾아 고쳐요.
   - 다시 돌리는 건 **딱 한 번**만 해요.
   - 시험을 빼거나 끄지 않아요.
   - 실패한 시험은 CI의 `test-results-<앱>-<시도>` 파일(실패 화면·페이지 상태)을 받아서 봐요.

## 4. 시험
| 앱 | 명령 | 지금 규모 |
|---|---|---|
| mini-log | `npm run lint` → `npm run build` → `npx playwright test` | 약 210개, 6~7분. wrangler pages dev + 로컬 D1·R2 + 가짜 Gemini(`shared/testing/mock-gemini.mjs`) |
| hub | 같은 순서 | 24개, 약 40초 |
| minially | `npm run lint` / `npm run build` / `npm test` | 10~13분(vite 4177 포트, 남은 서버는 `fuser -k 4177/tcp`) |

- 시험 200여 개가 **같은 계정과 같은 DB를 이어서** 써요. 그래서 각 시험은 자기가 만든 데이터를 끝에서 지워요.
- 시험 하나가 중간에 실패하면 정리 단계까지 못 가요. 그러면 남은 데이터 때문에 뒤의 시험이 줄줄이 실패할 수 있으니, 먼저 원인이 된 시험을 고쳐요.
- **원고를 새로 만드는 시험은 `newDraft(page)`(tests/helpers.ts)를 써요.** 새 원고 화면이 다 열린 뒤에 다음 동작을 해요. 느린 CI에서 앞 원고 칸에 적히던 문제를 막아요.
- 화면이 바뀌기 전에 다음 동작을 하지 않게, "보이는 것 확인 → 다음 동작" 순서를 지켜요. 시간이 걸리는 건 `expect.poll`·`waitForFunction`으로 기다려요.
- 실패하면 알아서 다시 돌리는 설정(retries)은 쓰지 않아요(진짜 문제를 가려요).
- **화면을 바꾸면** 1400px·390px에서 콘솔 오류와 가로 넘침을 보고, 스크린샷을 직접 확인해요.
  - 임시 시험 파일(`tests/zz-*.spec.ts`)은 확인이 끝나면 지우고 커밋하지 않아요.
- `pkill -f "playwright test"`는 자기 셸까지 죽이니 쓰지 않아요.
- 시험 서버 로그의 'Gemini 429/503/400 오류'는 오류를 일부러 흉내 내는 시험이라 실패가 아니에요.

## 5. 깃
- 시스템이 정해 준 **작업 브랜치에서만** 커밋하고 푸시해요.
- 커밋과 PR은 한국어로 써요. 커밋 끝에는 Co-Authored-By·Claude-Session 줄을, PR 끝에는 "Generated with Claude Code" 줄을 붙여요.
- 이 환경은 **강제 푸시가 막혀** 있어요. PR이 squash 병합된 뒤에도 같은 브랜치를 계속 쓰려면 `git fetch origin main && git merge origin/main`으로 합친 다음 푸시해요.
- **충돌을 풀기 전에** `git log HEAD..origin/main --format='%h %an %s'`로 main에 무엇이 들어왔는지 봐요.
  - 내 squash 병합만 있으면 내 쪽(`--ours`)으로 맞춰도 내용이 같아요. 확인은 `git diff HEAD~1`로 해요.
  - **다른 세션이나 사람의 커밋이 있으면** 그 내용을 지우지 않게 손으로 합쳐요. 여러 세션이 같은 저장소를 고치고 있어요.
- 작업을 시작하기 전에 최신 main을 받고, 다른 세션과 같은 파일을 동시에 고치지 않게 영역을 나눠요.

## 6. 지킬 규칙 (원문은 저장소 CLAUDE.md)
- 비밀값을 코드·커밋·채팅에 남기지 않아요. `.env`는 커밋하지 않아요.
- 유료 API·크레딧을 쓰지 않아요. Codex CLI·Grok CLI는 설치하거나 실행하지 않아요. MinLab 저장소는 건드리지 않아요.
- **서버**
  - 모든 API에 `requireSession`을 쓰고, 모든 쿼리에 `user = ?`를 붙여요.
  - 쓰기 요청은 같은 출처에서 온 것만 받아요. SQL 값은 `bind()`로만 넣어요.
  - 외부 주소는 공개 https만 열어요(`isPublicHttps`).
  - AI에 넘기는 입력은 태그로 감싼 자료로만 넘겨요. AI 답은 JSON으로 받아 칸마다 검사해요.
- **화면**
  - 사용자나 AI가 쓴 글을 innerHTML로 넣지 않아요.
  - 외부 링크는 https만 쓰고 `rel="noopener noreferrer"`를 붙여요.
  - CSP 같은 보안 머리글을 느슨하게 바꾸지 않아요(`wasm-unsafe-eval`은 소유자가 승인했어요).
- 자동 발행·자동 답글·자동 DM·대량 발송은 하지 않아요. AI가 쓴 글은 사람이 확인한 뒤 보내요.
- 기능을 뺄 때는 코드는 두고 화면에서만 빼고, 뺀 것을 보고해요. 삭제할지는 소유자가 정해요.
- **결과 보고 순서**: 요약 → 바뀐 것 → 시험 명령과 결과(줄이지 않음) → 확인 못 한 것·남은 문제.
  - 시각은 한국 시간으로 써요.
  - 끝에 "쓴 스킬: …"을 쓰고, MCP를 썼으면 "쓴 MCP: …"도 써요.
- 소유자와의 대화는 한국어로 쉽게 해요. 할 일이 불분명하면 코드를 바꾸지 말고 먼저 물어봐요.

## 7. 지금까지 한 일 (겹치지 않게)
| PR | 내용 |
|---|---|
| #57~#60 | (이전 세션) 미니어리 0.1.15, 사진별 메모·사실 확인, 화면 다듬기, 체험단 찾기·휴대폰 공유 |
| #104 | 새 공고(디너의여왕 공개 목록·체험단 알림 메일), 썸네일 T4 포스터 |
| #105 | 썸네일 편집기·배경 지우기(브라우저 안 u2netp)·AI 시안, 아이디+비밀번호·얼굴/지문 로그인, 경험 칸 |
| #106 | 팝업 6곳, 단계 칸 누르면 바로 이동 |
| #107 | 사진 고치기(인스타식 자르기·보정·필터·글자, 원본 보관, 여러 장 골라 적용) |
| #108 | 원고·제안서 차별성(글마다 다른 시작·전개·마무리, 겹침 경고), 포트폴리오형 제안서, 릴스 커버 시안 7장 |
| #109 | 사진 한 번에 끌어다 놓기(화면 어디든, 여러 장·폴더째) |
| #110 | 알림·메일 연결을 따로 설정 없이 바로 켜기 |
| #111 | 카드뉴스 블로그형·여행형, 썸네일 '사진·태그·큰 제목' |
| #112 | 시험 안정화: 실패 화면 CI에 남기기, 63곳 `newDraft` 공통 함수, 인계 문서 |
| #113 | 한 번에 만들기(올릴 곳 고르기 → 검토 → 올리기), 글별 채널 성과판, 여행형 첫 장 음식 콜라주 |
| #114·#115 | 미니어리 1.25.0: 일정별 알림 한 줄 버튼, 공통 알림 스위치, 단축키 표시, 내 연결 코드 보기·복사 |
| (다음 PR) | 미니로그 2A 문체 다시 맞추기 알림, 3A·3B AI 사진 표시·지도 자리·올리기 전 확인, 4A 댓글 답글 초안, 4B 이달의 글 소식 / 미니어리 1.26.0 기간 일정(5A) |

**다음 할 일 후보** (소유자가 고르기 전)
- 사진 개인정보 확인(얼굴·전화번호·차량번호·주소가 보이면 올리기 전 경고)
- 원고에 넣을 실제 사진 찾기(소유자: 필요하면 해도 됨). 사진 파일을 앱이 받아 오지 않고, 출처·이용 조건 링크와 검색어만 보여 주는 방식이 안전함
- 수요 예측 ② 네이버 데이터랩(네이버 클라우드 API 키 필요, 소유자 결정 대기)
- 강의 자막으로 스킬 만들기 (와치 플러그인은 데스크톱 앱에서)
- 비교 메모: `docs/MINILOG_BENCHMARK.md`
- 기능별 기록: `docs/HANDOFF_TO_CODEX.md`

## 8. 넘겨받는 계정에서 할 일
1. 그 계정에 GitHub 연결과 `minho-nim/minihub` 접근 권한이 있는지 확인해요.
2. 1번 표대로 'minihub' 환경을 만들어요(이름, 허용 주소, 환경 변수, 설정 스크립트). 이 작업은 승인 창이 떠야 돼요.
3. Context7 같은 네트워크 비밀값은 그 계정의 환경 설정에 다시 넣어요. 이 문서에는 값이 없어요.
4. 첫 세션에서 `cd minihub/mini-log && npm run lint && npm run build && npx playwright test`가 통과하는지 확인한 다음 일을 시작해요.
