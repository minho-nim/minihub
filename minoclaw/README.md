<p align="center">
  <img src="assets/minoclaw.svg" width="88" alt="미노클로 아이콘">
</p>

<h1 align="center">미노클로 · MinoClaw</h1>

<p align="center"><b>집에서 즐기는 40초 오락실 인형뽑기.</b><br>내 인형 사진을 찍어 기계에 넣고, 실제 기계처럼 흔들리는 집게로 뽑아 모으는 3D 웹 게임</p>

<p align="center"><code>미노클로 = 3D 인형뽑기 기계 + 사진으로 만드는 내 인형 + 계정에 쌓이는 도감</code></p>

<p align="center">
  <img src="https://img.shields.io/badge/3D-Three.js-148fff?style=flat-square" alt="Three.js 3D">
  <img src="https://img.shields.io/badge/조준-40초-f2493e?style=flat-square" alt="한 판 40초 조준">
  <img src="https://img.shields.io/badge/기계-4대-ffaa9c?style=flat-square" alt="기계 4대">
  <img src="https://img.shields.io/badge/사진_선택-브라우저_안에서-2b2233?style=flat-square" alt="사진 속 인형 선택은 브라우저 안에서">
  <img src="https://img.shields.io/badge/PC·휴대폰-웹으로-6f6473?style=flat-square" alt="PC와 휴대폰 웹">
</p>

<p align="center">
  <a href="https://minoclaw.pages.dev/try"><b>▶ 계정 없이 체험하기</b></a> ·
  <a href="https://minoclaw.pages.dev/">미노클로 열기</a> ·
  <a href="https://minho-nim.github.io/MinLab/">MinLab에서 전체 프로젝트 보기</a> ·
  <a href="https://github.com/minho-nim/minoffia">미노피아</a>
</p>

<p align="center">
  <img src="docs/screenshots/machine-026.png" width="300" alt="휴대폰 화면의 미노클로. 흰 철제 기계 안에 봉제인형이 쌓여 있고, 아래에 남은 시간 00:37과 레버, 뽑기 버튼이 보입니다">
  <br><sub>휴대폰 폭(400px)에서 조준하는 화면. 레버와 뽑기 버튼이 실제 기계처럼 움직입니다.</sub>
</p>

## 한눈에

- **40초 한 판** — 코인을 넣으면 40초 동안 집게를 움직이고, 뽑기를 누르거나 시간이 끝나면 집게가 내려갑니다. 방향키·WASD, 화면 조이스틱, 기계 앞 레버로 조작합니다.
- **실제 기계처럼 움직이는 집게** — 케이블에 매달린 집게의 흔들림, 세 발이 닿는 위치, 인형 부위별 무게와 마찰을 계산해 인형이 기울고 미끄러집니다.
- **사진으로 만드는 내 인형** — 인형 사진을 찍고 한 번 누르면 브라우저가 윤곽을 골라 줍니다. 두께와 소품을 더해 2.5D 인형으로 만들고 기계에 넣습니다.
- **기계 4대와 도감** — 뽑을 때마다 포인트를 받아 기계를 늘리고, 모은 인형은 계정의 도감에 남습니다.
- **미니허브 계정 하나로** — [미니허브](../README.md) 계정으로 로그인하고, 이번 달 플레이·획득·스캔 횟수를 허브에 넘깁니다.

## 왜 만들었나

> "오락실에서 하던 인형뽑기를 집에서 짧게 즐기고, 갖고 있는 인형도 기계에 넣어 보고 싶었습니다."

화면만 그럴듯한 뽑기가 아니라, 무게중심을 보고 집게를 어디에 걸지 고민하게 만드는 것이 목표였습니다. 그래서 기계 크기, 집게 힘, 인형 무게를 실제 기계에 가깝게 가정하고 물리 계산을 조금씩 다듬어 왔습니다. 그 과정은 [버전 기록](CHANGELOG.md)에 남아 있습니다.

무엇을 넣고 뺄지, 어떤 손맛이 맞는지는 제가 정하고, 코드는 AI와 함께 썼습니다. 처음 기획은 [기획서](docs/game-design.md)에 있습니다.

## 화면 둘러보기

**인형 시안** — 기본 인형은 봉제선과 원단, 자수까지 입체로 만들었습니다.

<p align="center">
  <img src="docs/screenshots/plush-29-wide.png" width="760" alt="미노클로 전체 인형 시안 화면. 피카츄, 잠만보, 시나모롤, 가나디 등 봉제인형 29종이 카드로 나열되어 있습니다">
  <br><sub>PC 1400px 화면.</sub>
</p>

## 할 수 있는 것

| | 무엇 | 어떻게 |
| :---: | --- | --- |
| 🎮 | **뽑기** | 코인 → 40초 조준 → 하강 → 결과. 화면을 끌어 시점을 돌리고 휠이나 두 손가락으로 확대합니다. Esc로 잠시 멈춥니다. |
| 🏭 | **기계 4대** | 봉제인형(기본) · 미니 키링(30 P) · 대형 인형(60 P) · 초소형 인형(90 P). 기계마다 집게 크기, 속도, 힘이 다릅니다. |
| 📷 | **인형 스캔** | 사진에서 인형을 고르고, 붓으로 고치고, 하트·꽃다발·파란 모자·꽃목걸이 중 소품을 얹어 2.5D 인형으로 만듭니다. |
| ✨ | **AI 전신 만들기** | 로그인한 사용자가 전송을 확인할 때만 선택 영역을 Gemini에 보내 전신과 다른 각도 그림을 만듭니다. |
| 📖 | **도감** | 18개 작품·브랜드의 봉제 경품 목록을 검색하고, 포켓몬은 PokéAPI에서 키·몸무게·타입을 불러옵니다. |
| 🎞️ | **다시보기 GIF** | 성공과 실패 장면을 GIF로 저장하거나 복사합니다. |
| 🌤️ | **배경** | 서울 시간과 날씨에 맞춰 배경이 바뀝니다. |

체험판은 계정 없이 한 기계에서 가나디 5종을 포함한 11종을 뽑아 볼 수 있습니다. 체험 기록은 저장되지 않고, 스캔과 AI 만들기는 로그인 후에만 됩니다.

## 집게는 어떻게 움직이나

- **흔들리는 집게** — 집게는 케이블 길이에 따라 흔들리는 진자로 계산합니다(100 Hz). 레버를 놓아도 잠시 흔들리고, 바로 내리면 그 흔들림이 이어집니다.
- **세 발의 접촉** — 발마다 눌린 깊이에 따라 미는 힘과 마찰을 더합니다. 한쪽에 몰려 잡거나 무게중심에서 멀면 지지력이 줄어 미끄러집니다.
- **잡는 힘과 운반 힘** — 파고드는 0.5초 뒤 1초가 지나면 잡는 힘에서 더 약한 운반 힘으로 바뀝니다. 실제 기계 매뉴얼을 참고했습니다([계산 근거](docs/grip-calibration.md)).
- **손맛 조정** — 목표 획득률을 약 15%로 맞추고, 잘 잡았는데 계속 놓치면 집는 힘을 보정합니다.

기계 크기(폭 약 117 cm, 높이 180 cm)와 인형 기준 무게(150 g)는 가정한 값이고, 마찰과 모터 힘은 추정값입니다.

## 어떻게 이어지나

```mermaid
flowchart LR
    C["사진"] --> S["인형 선택<br>브라우저 안에서"]
    S --> P["2.5D 인형"]
    P --> M["미노클로 기계<br>40초 뽑기"]
    M --> D["도감·포인트<br>계정에 저장"]
    D -- "이번 달 플레이·획득·스캔 횟수" --> H["미니허브"]
    H -- "숫자만" --> O["미노피아<br>전체 프로젝트 총괄"]
    H -.소개.-> L["MinLab<br>포트폴리오"]
```

- 로그인과 사용량 기록은 미니허브의 공용 계정을 씁니다. 허브에는 횟수만 넘깁니다.
- [미노피아](https://github.com/minho-nim/minoffia)는 허브의 숫자를 모아 제 프로젝트 전체를 관리합니다.
- [MinLab](https://minho-nim.github.io/MinLab/)은 제 프로젝트를 모아 소개하는 포트폴리오입니다.

## 안전하게 만든 것

| 무엇 | 어떻게 |
| --- | --- |
| 사진 | 인형 선택은 브라우저 안에서 처리하고, 사진과 마스크는 그 브라우저에 남깁니다. 계정 저장은 직접 고를 때만 합니다. |
| AI 전송 | 로그인 후 전송을 확인할 때만 Gemini에 보냅니다. 키는 Cloudflare 비밀값에만 둡니다. |
| 계정 | 미니허브 공용 로그인과 패스키(얼굴·지문). 서버는 로그인과 주인을 확인한 뒤에만 기록을 읽고 씁니다. |
| 체험판 | 기록을 메모리에만 두고 로그인 계정과 합치지 않습니다. |

## 기술 스택

| 영역 | 기술 |
| --- | --- |
| 게임 화면 | Three.js, TypeScript, 웹 오디오, PWA |
| 사진 선택 | MediaPipe Interactive Segmenter(브라우저 안에서 실행) |
| 서버 | Cloudflare Pages Functions, D1 |
| AI | Gemini API(서버에서만 호출) |
| 로그인 | 미니허브 계정, SimpleWebAuthn(패스키) |
| 기타 | gifenc(GIF 저장), esbuild(빌드), Node 기본 시험(`node --test`) |

## 실행해 보기

Node.js 24에서 실행합니다.

```sh
cd minoclaw
npm ci
npm run typecheck
npm test
npm run build
```

개인 기기에서만 쓸 단독 실행판은 `npm run build:offline`으로 만들고 `dist/MinoClaw.html`을 엽니다. 로그인과 허브 집계가 없으니 배포하지 마세요. 배포 설정은 [Cloudflare 설정](../docs/SETUP_CLOUDFLARE.md#minoclaw)을 따릅니다.

## 구조

```
minoclaw/
├── app.js        게임 본체(기계·집게·조작·화면)
├── dynamics.js   집게와 인형의 움직임 계산
├── pressure.js   집게 발이 누르는 힘
├── plush.js      봉제인형 모델
├── workshop.js   사진 스캔과 2.5D 인형 만들기
├── stock/        기본 인형 원단·패턴·자료
├── functions/    Cloudflare 서버(로그인·도감·활동 기록·AI)
├── src/          로그인 화면, 사진 선택, 진행 저장
└── docs/         기획서, 상세 안내, 계산 근거, 스크린샷
```

## 문서

| 문서 | 내용 |
| --- | --- |
| [상세 안내](docs/guide.md) | 조작, 저장 방식, 스캔, 검색 자료 출처, 물리 계산 전체 |
| [기획서](docs/game-design.md) | 처음 정한 재미와 규칙 |
| [집게 계산 근거](docs/grip-calibration.md) | 매뉴얼과 마찰 실험, 추정값 |
| [인형 목록 출처](docs/plush-sources.md) | 봉제 경품 우선 목록 |
| [버전 기록](CHANGELOG.md) | 버전별 변경 내용 |

---

[미노클로 체험](https://minoclaw.pages.dev/try) · [미니허브](../README.md) · [MinLab](https://minho-nim.github.io/MinLab/) · [미노피아](https://github.com/minho-nim/minoffia)
