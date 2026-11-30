# Claude 연결(미니허브 > AI 연결)

미니어리 일정·할 일과 미니로그 원고·협찬 마감을 Claude가 보고, 허용하면 일정·할 일을 넣거나 원고 제목을 바꿀 수 있게 하는 연결 주소(MCP)예요.

## 연결하기
1. 미니허브 > **AI 연결(Claude)** > **연결 주소 만들기** → 주소 복사(한 번만 보여요).
2. Claude(웹·앱) > 설정 > 커넥터 > **사용자 지정 커넥터 추가** → 이름 `미니허브`, 주소 붙여 넣기.
   - Claude Code: `claude mcp add --transport http minihub <연결 주소>`
3. 처음에는 **읽기만** 돼요. 넣기·바꾸기를 시키려면 미니허브에서 **쓰기 허용**을 켜요.

## 지키는 것
- 지우는 도구는 없어요. 메일·계약 금액·협찬 메모(연락처)는 내보내지 않아요.
- 주소 속 토큰은 DB에 SHA-256 해시로만 둬요. 주소가 새어 나가면 **새 주소 만들기**(예전 주소는 바로 막힘) 또는 **연결 끊기**.
- Claude가 넣거나 바꾼 것은 **AI가 한 일**에 남고 **되돌리기** 한 번으로 돌아가요. 그 뒤에 사람이 고친 것은 되돌리지 않아요.
- 미니어리에 넣은 일정·할 일은 각 기기가 다음 동기화 때 받아 가요.

## 서버
- `POST /mcp/<토큰>`(또는 `POST /mcp` + `Authorization: Bearer <토큰>`), JSON-RPC: initialize · tools/list · tools/call · ping.
- 코드: `shared/server/aiLink.ts`, `hub/functions/mcp/[[token]].ts`, `hub/functions/api/ai-link.ts`, `hub/functions/api/ai-actions/[id]/undo.ts`.
- 표: `ai_links`(사람마다 하나), `ai_actions`(AI가 한 일).
