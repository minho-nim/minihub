<p align="center">
  <img src="hub/public/pwa-192x192.png" width="88" alt="미니허브 아이콘(토몽이)">
</p>

<h1 align="center">미니허브</h1>

<p align="center"><b>로그인 하나로 쓰는 생활 앱 네 개, 그 숫자를 한 화면에.</b><br>일정·블로그·이모티콘 앱을 묶고, 앱마다 쌓인 활동을 모아 보는 저장소</p>

<p align="center"><code>미니허브 = 공용 로그인 + 앱 4개 + 활동을 모아 보는 허브</code></p>

<p align="center">
  <img src="https://img.shields.io/badge/운영-무료_클라우드_%2B_무료_키-f2493e?style=flat-square" alt="무료 클라우드와 무료 키로 운영">
  <img src="https://img.shields.io/badge/앱-4개-ffaa9c?style=flat-square" alt="앱 4개">
  <img src="https://img.shields.io/badge/로그인-하나로_넷-2b2233?style=flat-square" alt="로그인 하나로 앱 넷">
  <img src="https://img.shields.io/badge/코딩_경험-없음-6f6473?style=flat-square" alt="코딩 경험 없음">
</p>

<p align="center">
  <a href="https://minially.pages.dev/demo"><b>▶ 미니어리 바로 써 보기</b></a> ·
  <a href="https://mini-log.pages.dev/demo"><b>▶ 미니로그 바로 써 보기</b></a>(둘 다 로그인 없음) ·
  <a href="https://minho-nim.github.io/MinLab/">MinLab에서 전체 프로젝트 보기</a> ·
  <a href="https://github.com/minho-nim/minoffia">미노피아</a>
</p>

<p align="center">
  <img src="minially/public/pwa-192x192.png" width="56" alt="미니어리 아이콘">&nbsp;&nbsp;
  <img src="hub/public/pwa-192x192.png" width="56" alt="미니허브 아이콘">&nbsp;&nbsp;
  <img src="mini-log/public/pwa-192x192.png" width="56" alt="미니로그 아이콘">&nbsp;&nbsp;
  <img src="mimoticon/public/icon.svg" width="56" alt="미모티콘 아이콘">
  <br><sub>미니어리 · 미니허브 · 미니로그 · 미모티콘. 캐릭터 '토몽이'가 앱마다 색만 바꿔 입습니다.</sub>
</p>

## 한눈에

- **앱 넷, 계정 하나** — 미니어리(일정), 미니로그(블로그), 미모티콘(이모티콘)을 같은 계정으로 씁니다. 아이디·비밀번호나 얼굴·지문(패스키)으로 들어옵니다.
- **숫자는 허브로 모임** — 앱마다 쌓인 활동(AI 사용량, 게시 글, 받은 금액 등)이 미니허브로 모여, 사람별로 보고 서로 비교합니다. 달마다 월간 보고도 만듭니다.
- **AI는 거들기만** — 원고 초안, 일정 읽기, 글감 추천은 AI가 돕지만, 올리기·보내기는 늘 사람이 읽고 고친 뒤 직접 합니다. 자동 게시·자동 답글은 하지 않습니다.
- **미노피아·MinLab과 이어짐** — 허브는 숫자만 [미노피아](https://github.com/minho-nim/minoffia)에 넘기고, 앱 소개는 [MinLab](https://minho-nim.github.io/MinLab/)에 모입니다.
- **무료로 운영** — Cloudflare 무료 요금제와 무료 Gemini 키만 씁니다.

## 왜 만들었나

> "자주 쓰는 작은 앱들을 따로 만들지 않고, 한 계정으로 묶어 같이 키우고 싶었습니다."

미니어리를 먼저 만들고 나니, 블로그 관리 도구와 이모티콘 앱도 필요해졌습니다. 앱마다 로그인을 새로 만들고 AI 키를 따로 관리하면 일이 늘기만 합니다. 그래서 로그인·AI 호출·사용량 기록을 `shared/`에 한 번만 만들고, 앱은 그 위에 하나씩 붙였습니다. 새 앱도 같은 방식으로 숫자를 허브에 넘기면 됩니다.

무엇을 만들고 뺄지, 화면을 어떻게 할지, 잘 됐는지 무엇으로 확인할지는 제가 정하고, 코드는 AI와 함께 썼습니다.

### 앱을 따로 만들 때와 무엇이 다른가

| | 앱마다 따로 | 미니허브 |
| --- | --- | --- |
| 로그인 | 앱마다 새로 만들고 따로 들어감 | 공용 로그인 하나, 패스키까지 |
| AI 키·사용량 | 앱마다 따로 관리 | 서버 한곳에서 호출하고 사용량을 기록 |
| 활동 숫자 | 앱을 하나씩 열어 봄 | 허브에서 사람별·앱별로 모아 비교 |
| 새 앱 붙이기 | 처음부터 다시 | 폴더 하나 더하고 `shared/`를 씀 |

## 앱 네 개

| | 앱 | 하는 일 | 주소 |
| :---: | --- | --- | --- |
| <img src="minially/public/pwa-192x192.png" width="40" alt=""> | **미니어리** | 일정·할 일·자주 쓰는 문구를 한 화면에. 웹·휴대폰·Windows 앱이 저절로 맞춰지고, 예약 문자를 붙여 넣으면 일정을 찾아 줍니다. [자세히](minially/README.md) | [minially.pages.dev](https://minially.pages.dev) |
| <img src="mini-log/public/pwa-192x192.png" width="40" alt=""> | **미니로그** | 사진 중심 블로그 관리 도구. 사진 → 경험 → 원고 → 올리기 순서로 원고를 쓰고, 글감 추천, 내 문체, 콘텐츠 달력, 협찬·수익 기록, 제안서·제안 메일, 월간 보고까지 한곳에서 합니다. | [mini-log.pages.dev](https://mini-log.pages.dev) |
| <img src="hub/public/pwa-192x192.png" width="40" alt=""> | **미니허브** | 공용 로그인과 계정 설정, Gemini 연결 상태, 앱별 AI 사용량, 사람별 비교, 월간 보고를 모아 보는 대시보드입니다. | [minihub.pages.dev](https://minihub.pages.dev) |
| <img src="mimoticon/public/icon.svg" width="40" alt=""> | **미모티콘** | 부품을 골라 캐릭터를 만들고 장면 세트를 꾸며, 카카오·네이버 OGQ 규격에 맞춘 PNG 묶음으로 내려받는 이모티콘 앱입니다. 12월 7일에 시작해 만드는 중입니다. | [mimoticon.pages.dev](https://mimoticon.pages.dev) |

## 화면 둘러보기

체험 모드의 실제 화면입니다(예시 데이터). 로그인 없이 같은 화면을 직접 열어 볼 수 있습니다.

**미니어리** — 같은 달력이 PC와 휴대폰에서 똑같이 맞춰집니다.

<p align="center">
  <img src="minially/docs/screenshots/hero.webp" width="760" alt="미니어리 PC 화면과 휴대폰 화면. 같은 12월 달력에 반복 일정과 빨간 날이 보입니다">
</p>

**미니로그 · 오늘** — 들어오면 지금 할 일 하나와 그다음 일이 먼저 보입니다.

<p align="center">
  <img src="docs/screenshots/minilog-today.webp" width="760" alt="미니로그 오늘 화면. 지금 할 일 카드, 그다음 할 일, 시작하기 단계가 보입니다">
</p>

**미니로그 · 올리기** — 다 쓴 원고를 제목·문단별로 눌러 복사해 블로그에 붙여 넣습니다.

<p align="center">
  <img src="docs/screenshots/minilog-publish.webp" width="760" alt="미니로그 원고 올리기 단계. 게시 예정일과 제목·문단별 복사 미리보기가 보입니다">
  <br><sub>PC 1400px에서 찍은 화면(2026-12-12).</sub>
</p>

## 어떻게 이어지나

```mermaid
flowchart LR
    S["shared/<br>로그인·세션·Gemini 호출·사용량"]
    S --> A["미니어리<br>일정"]
    S --> L["미니로그<br>블로그"]
    S --> E["미모티콘<br>이모티콘"]
    A -- 활동 숫자 --> H["미니허브<br>모아 보기·비교·월간 보고"]
    L -- 활동 숫자 --> H
    E -- 활동 숫자 --> H
    H -- "/api/stats<br>숫자만" --> M["미노피아<br>전체 프로젝트 총괄"]
    H -.소개.-> P["MinLab<br>포트폴리오"]
```

- 앱은 사용자·앱·기간 기준의 숫자만 허브에 넘깁니다. 원고 내용이나 계약 정보는 넘기지 않습니다.
- 허브는 미노피아에 숫자만 넘깁니다(`/api/stats`, 토큰으로 확인).
- [MinLab](https://minho-nim.github.io/MinLab/)은 제 모든 프로젝트를 모은 포트폴리오입니다. 미니허브 앱들도 여기서 소개합니다.

## 안전하게 만든 것

| 무엇 | 어떻게 |
| --- | --- |
| AI 키 | Cloudflare 비밀값에만 두고, 브라우저·DB·로그에 넣지 않음 |
| 로그인 | 세션 토큰은 DB에 해시로만 저장, 쿠키는 `HttpOnly`·`Secure`·`SameSite=Lax` |
| 내 것만 보기 | 모든 API가 로그인과 주인을 확인하고, 모든 쿼리에 사용자 조건을 검 |
| AI 답 | 사용자 글은 데이터로 감싸 넘기고, AI 답은 JSON으로 받아 칸마다 검사한 뒤 씀 |
| 화면 | 사용자·AI 글을 HTML로 넣지 않고, 보안 헤더(CSP 등)를 유지 |

## 구조

```
minihub/
├── minially/   미니어리: 일정·할 일·메모(웹 + Windows 앱)
├── mini-log/   미니로그: 사진 중심 블로그 관리
├── hub/        미니허브: 공용 로그인·AI 사용량·사람별 비교·월간 보고
├── mimoticon/  미모티콘: 부품으로 만드는 이모티콘
├── shared/     공용 코드(로그인·세션·Gemini 호출·사용량·디자인 기준)
└── docs/       Cloudflare 설정, 개발 문서, 계획 메모
```

앱마다 `package.json`이 따로 있고, 빌드와 배포도 앱별로 따로 합니다. Windows 앱 패키징이 `minially/node_modules`를 그대로 묶기 때문에 의존성을 위로 끌어올리지 않습니다.

## 기술 스택

| 영역 | 기술 |
| --- | --- |
| 화면 | React 19, TypeScript, Vite, PWA(휴대폰 홈 화면), Electron(미니어리 Windows 앱) |
| 서버 | Cloudflare Pages Functions, D1(앱이 함께 쓰는 DB), R2(미니로그 사진) |
| AI | Gemini API 무료 키(서버에서만 호출) |
| 로그인 | 아이디·비밀번호, 패스키(얼굴·지문) |
| 시험·배포 | Playwright(가짜 Gemini로 실제 API 호출 없이 시험), GitHub Actions, Cloudflare Pages, GitHub Releases(Windows 앱 업데이트) |

## 실행해 보기

```sh
cd hub        # 또는 mini-log, mimoticon
npm ci
npm run lint && npm run build
npm test      # 로컬 Cloudflare 서버 + 가짜 Gemini로 시험(실제 API 호출 없음)
```

미니어리는 `cd minially && npm ci && npm run dev`로 엽니다. 실행·시험 방법은 [minially/docs/DEVELOPMENT.md](minially/docs/DEVELOPMENT.md)를 보세요.

## 배포

| 앱 | 주소 | Cloudflare Root directory |
| --- | --- | --- |
| 미니어리 | https://minially.pages.dev | `minially` |
| 미니허브 | https://minihub.pages.dev | `hub` |
| 미니로그 | https://mini-log.pages.dev | `mini-log` |
| 미모티콘 | https://mimoticon.pages.dev | `mimoticon` |

Windows 앱 자동 업데이트는 이 저장소의 GitHub Releases(`minho-nim/minihub`)를 씁니다. 저장소 이름을 바꾸면 업데이트 주소(`minially/electron-builder.yml`, `minially/desktop/policy.cjs`)와 GitHub Pages 경로(`minially/vite.config.ts`)도 같이 바꿔야 합니다.

## 문서

| 문서 | 내용 |
| --- | --- |
| [미니어리 소개](minially/README.md) | 미니어리 기능과 화면 |
| [Cloudflare 설정](docs/SETUP_CLOUDFLARE.md) | D1·R2·비밀값 연결 |
| [디자인 기준](hub/DESIGN.md) | 토몽이, 색, 화면 구조 |
| [개발 인계 문서](docs/HANDOFF_TO_CODEX.md) | 구현·검증한 것과 계획만 세운 것 |
| [이모티콘 앱 계획](docs/EMOTICON_APP_PLAN.md) | 미모티콘 처음 계획 메모 |
| 변경 기록 | [미니허브](hub/CHANGELOG.md) · [미니로그](mini-log/CHANGELOG.md) |

---

[MinLab](https://minho-nim.github.io/MinLab/) · [미노피아](https://github.com/minho-nim/minoffia) · [미니어리 체험](https://minially.pages.dev/demo) · [미니허브](https://minihub.pages.dev) · [미니로그](https://mini-log.pages.dev)
