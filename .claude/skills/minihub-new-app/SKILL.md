---
name: minihub-new-app
description: "미니허브 저장소에 새 앱 붙이기. 미니허브(minihub) 저장소에 새 앱 폴더를 만들거나(예: mimoticon), 클라우드플레어 Pages 프로젝트를 새로 세팅하거나, 새 앱에 미니로그와 같은 로그인(아이디·비밀번호, 긴 코드, 얼굴·지문)을 붙일 때 쓴다. 소유자가 할 클라우드플레어 체크리스트, AI가 고칠 파일 순서, 다 붙었는지 확인하는 검사 스크립트가 들어 있다."
metadata:
  minoffia-category: 시작·구조
  minoffia-related: db-security-check, ui-check, security-and-hardening
---

# 미니허브 저장소에 새 앱 붙이기

> **minoffia 메모:** 미노피아가 만든 스킬(2026-12-06 소유자 "미모티콘 세팅하고 로그인 만들기를 스킬로"). 미니허브·미니로그·미니어리에 로그인을 맞춘 경험을 정리했다. 기준 앱은 **hub**(쿠키 세션 방식)이다. 실제로 이대로 만든 예: minihub `mimoticon/`(로그인·설정만 있는 기본 틀). 미니어리는 코드 동기화 앱이라 방식이 다르다(맨 아래 참고).

## 0. 먼저 정할 것(소유자에게 확인)

| 칸 | 예 | 규칙 |
|---|---|---|
| 폴더 이름 | `mimoticon` | 클라우드플레어 프로젝트 이름과 같게 |
| 앱 키(AppName) | `mimoticon` | 영어 소문자. 로그인 세션·얼굴·지문 기록·사용량이 이 이름으로 나뉜다 |
| 한글 이름 | 미모티콘 | 화면·얼굴·지문 등록 창에 보인다 |
| 주소 | `https://mimoticon.pages.dev` | 이미 쓰는 이름이면 다르게 나온다(mini-log처럼). 실제 주소를 받아 적는다 |

폴더가 GitHub main에 아직 없으면 **코드부터 만들지 말고** 소유자에게 폴더를 올려 달라고 하거나, 새로 만들지 묻는다.

## 1. 소유자가 할 일: 클라우드플레어

순서가 중요하다. **폴더를 먼저 main에 올린 뒤** 프로젝트를 만든다. 폴더 없이 프로젝트를 먼저 연결하면 저장소의 모든 PR에서 그 프로젝트 빌드가 빨갛게 실패해 다른 앱 병합이 막힌다(2026-12-06 mimoticon에서 겪음).

1. Workers & Pages → Create → Pages → Connect to Git → `minho-nim/minihub`

   | 칸 | 값 |
   |---|---|
   | Production branch | `main` |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Root directory | 폴더 이름 |
   | Build watch paths (Include) | `<폴더>/*`, `shared/*` ← **꼭** 넣는다(다른 앱만 바뀐 PR에서는 빌드하지 않게) |

2. Settings → Bindings → D1 database: 변수 이름 `DB`, 데이터베이스는 **다른 앱과 같은 것**. 같은 DB여야 아이디·비밀번호(hub_logins)가 그대로 통한다.
3. (그림·파일을 저장하면) R2 버킷을 새로 만들어 Bindings에 연결. 공개 주소(Public access)는 켜지 않는다.
4. Settings → Variables and Secrets → **Secret**
   - `USER_CODE_HASHES`: 미니허브와 같은 값(긴 코드 로그인)
   - AI를 쓰면 `GEMINI_KEY_C`·`GEMINI_KEY_D`: 미니허브와 같은 값
   - 넣은 뒤 Deployments → **Retry deployment**
5. 받은 주소를 AI에게 알려 준다.

비밀값은 채팅에 붙여 넣지 않는다. AI는 이름과 넣는 곳만 문서에 적는다.

## 2. AI가 할 일(이 순서로, hub에서 복사해 앱 이름만 바꿈)

1. **공용 로그인에 앱 이름**
   - `shared/server/auth.ts`: `export type AppName = 'hub' | 'minilog' | '<키>'`
   - `shared/client/api.ts`: `APP_LINKS`에 주소, `APP_LABELS`에 한글 이름
   - 바꾼 뒤 hub·mini-log도 `npm run lint`(공용 파일이라 같이 깨질 수 있음)
2. **package.json**: `lint`(tsc --noEmit)·`build`·`test`(playwright) 스크립트, `@simplewebauthn/server` **14.1.0**·`@simplewebauthn/browser` **14.0.0**(정확한 버전, `npm install --save-exact`)
3. **서버(functions)**: hub 파일을 그대로 복사해 `'hub'`만 바꾼다
   - `api/login.ts` → `loginHandler('<키>')` (아이디·비밀번호와 긴 코드 둘 다 받음, 잠금 포함)
   - `api/logout.ts` → `logoutHandler()`
   - `api/login-id.ts` → `loginIdHandler('<키>')`
   - `api/me.ts` → `sessionFor(request, env.DB, '<키>')` + `renewCookie`(연장 쿠키를 응답에 붙임), 로그인 전이면 `{ user: null }`(콘솔 오류 없게)
   - `_passkey.ts` → `passkeyApi({ app: '<키>', rpName: '<한글 이름>', lib: {...} })`
   - `api/passkey/{login-options,login,register-options,register}.ts`, `api/passkeys.ts`(GET·DELETE)
   - 그 밖의 API는 모두 `requireSession(ctx, '<키>')`로 시작하고 쿼리마다 `user = ?`
4. **화면(src)**
   - `src/passkey.ts`: hub 것 복사
   - 로그인 화면: hub `src/App.tsx`의 `Login`을 복사한다. 순서는 입력 칸 → "로그아웃할 때까지 이 기기에서 로그인 상태를 유지해요." → 로그인 → "Face ID · 지문으로 로그인" → 맨 아래 `.login-switch`의 '아이디 로그인/코드 로그인' 전환(위쪽 탭 없음). 회원가입 버튼은 아직 없다(보류)
   - 로그인 유지: `api/me.ts`에서 `renewCookie`를 불러 앱을 열 때마다 세션을 400일로 다시 늘린다(로그아웃할 때만 끝남, 2026-12-31 소유자 결정)
   - 설정: hub `src/LoginSecurity.tsx`(아이디·비밀번호 정하기, 이 기기 등록·지우기)를 설정 화면에 넣는다
5. **보안 헤더**: hub `public/_headers`를 그대로. 외부 출처가 꼭 필요하면 그 출처만 더하고 이유를 적는다
6. **시험**
   - `playwright.config.ts`: hub 것 복사(AI를 안 쓰는 앱이면 가짜 Gemini 서버 줄은 뺀다), **포트를 다른 앱과 겹치지 않게**(지금 쓰는 것: hub 8813·8897, mini-log 8812·8898·8903·8913, minially 8799·8897, mimoticon 8814 → 새 앱은 예: 8815·8899)
   - `tests/passkey.spec.ts`: hub 것 복사(로그인 없이 401, 다른 사이트 403, 가상 인증기로 등록→로그아웃→얼굴·지문 로그인→지우면 못 들어옴, 아이디 만들기→아이디 로그인)
7. **CI**: `.github/workflows/hub-minilog-check.yml`의 `matrix.app`과 `paths`에 폴더 추가
8. **문서**: `docs/SETUP_CLOUDFLARE.md`에 새 앱 칸(1번 표·비밀값 이름)
9. (허브에 숫자를 넘길 때) 사용량은 `shared/server/usage.ts` 방식대로 사용자·앱·기간으로. 개인 글은 넘기지 않는다

## 3. 확인

```bash
bash .claude/skills/minihub-new-app/scripts/check-app.sh <폴더> <키>   # 빠진 곳을 ❌로 보여 준다(읽기만)
cd <폴더> && npm run lint && npm test -- --trace off && npm run build
```

- 시험은 **앱마다 차례로** 돌린다. 같이 돌리면 가짜 서버 포트가 겹쳐 "is already used"로 시작도 못 한다(hub·minially는 8897을 같이 씀).
- 화면은 ui-check(1400·390px, 콘솔 오류·가로 넘침, 스크린샷).
- 배포 뒤: `curl -s https://<주소>/api/me` → `{"user":null}`, `/version.json`이 새 커밋인지.
- 운영에서 아이디 로그인 → 설정에서 이 기기 등록 → 로그아웃 → 얼굴·지문으로 들어오기를 소유자와 한 번.

## 4. 알아 둘 것

- **아이디·비밀번호는 모든 앱이 하나**(hub_logins). 새 앱에서 따로 만들 필요 없다.
- **얼굴·지문은 주소마다 따로 등록**한다(기기가 주소별로 키를 만든다). 새 앱에서 한 번씩 등록하라고 안내한다.
- 로그인 세션은 앱마다 따로다(쿠키 하나지만 `app` 값이 다르면 통하지 않음). 그래서 AppName에 꼭 넣는다.
- `shared/` 폴더에는 node_modules가 없다. 라이브러리 함수는 각 앱이 넘긴다(`passkeyApi`의 `lib`처럼).
- PC 앱(Electron)처럼 주소가 `https://`가 아닌 곳은 얼굴·지문을 쓸 수 없다. 숨기고 아이디·코드로 안내한다.
- 코드 동기화 앱(미니어리 방식: 쿠키 없이 `Authorization: Bearer 코드`)이면 쿠키 세션 대신 **기기 토큰**: `minially/functions/api/login-token.ts`·`_passkey.ts`(`who`·`finish`를 바꿈)·`_lib.ts`의 `issueToken`을 참고한다.
