#!/usr/bin/env bash
# 새 앱이 미니허브 저장소에 제대로 붙었는지 확인한다(파일만 읽음, 아무것도 바꾸지 않음).
# 쓰기: bash .claude/skills/minihub-new-app/scripts/check-app.sh <폴더 이름> <앱 키>
#   예) bash .claude/skills/minihub-new-app/scripts/check-app.sh mimoticon mimoticon
#       bash .claude/skills/minihub-new-app/scripts/check-app.sh hub hub   (이미 있는 앱으로 스크립트 시험)
set -u
DIR="${1:?폴더 이름을 주세요}"; KEY="${2:?앱 키를 주세요(영어 소문자)}"
ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"; cd "$ROOT"
fail=0; ok() { echo "  ✅ $1"; }; no() { echo "  ❌ $1"; fail=1; }
has() { grep -qE -- "$2" "$1" 2>/dev/null; }

echo "[1] 폴더·스크립트"
[ -d "$DIR" ] && ok "$DIR 폴더" || { no "$DIR 폴더가 없음"; echo "결과: 빠진 것이 있어요"; exit 1; }
for s in lint build test; do has "$DIR/package.json" "\"$s\"\\s*:" && ok "npm run $s" || no "package.json에 \"$s\" 스크립트 없음"; done
has "$DIR/package.json" '"@simplewebauthn/server": "14\.1\.0"' && ok "@simplewebauthn/server 14.1.0" || no "@simplewebauthn/server 14.1.0(정확한 버전) 없음"
has "$DIR/package.json" '"@simplewebauthn/browser": "14\.0\.0"' && ok "@simplewebauthn/browser 14.0.0" || no "@simplewebauthn/browser 14.0.0(정확한 버전) 없음"

echo "[2] 공용 로그인에 앱 이름"
has shared/server/auth.ts "export type AppName = .*'$KEY'" && ok "shared/server/auth.ts AppName에 '$KEY'" || no "shared/server/auth.ts의 AppName에 '$KEY'를 더해야 함"
has shared/client/api.ts "^\s*$KEY: 'https://" && ok "APP_LINKS에 $KEY" || no "shared/client/api.ts APP_LINKS에 $KEY 주소 없음"
has shared/client/api.ts "APP_LABELS.*$KEY:" && ok "APP_LABELS에 $KEY" || no "shared/client/api.ts APP_LABELS에 $KEY 한글 이름 없음"

echo "[3] 서버 주소(functions)"
F="$DIR/functions"
has "$F/api/login.ts" "loginHandler\('$KEY'\)" && ok "api/login.ts" || no "functions/api/login.ts: loginHandler('$KEY')"
has "$F/api/logout.ts" "logoutHandler\(\)" && ok "api/logout.ts" || no "functions/api/logout.ts: logoutHandler()"
has "$F/api/login-id.ts" "loginIdHandler\('$KEY'\)" && ok "api/login-id.ts" || no "functions/api/login-id.ts: loginIdHandler('$KEY')"
has "$F/api/me.ts" "sessionFor\(.*'$KEY'\)" && ok "api/me.ts" || no "functions/api/me.ts: sessionFor(..., '$KEY')"
has "$F/api/me.ts" "renewCookie" && ok "api/me.ts 로그인 연장(renewCookie)" || no "functions/api/me.ts: renewCookie 없음(앱을 열 때 로그인 연장)"
has "$F/_passkey.ts" "app: '$KEY'" && ok "_passkey.ts" || no "functions/_passkey.ts: passkeyApi({ app: '$KEY', ... })"
for p in login-options login register-options register; do [ -f "$F/api/passkey/$p.ts" ] && ok "api/passkey/$p.ts" || no "functions/api/passkey/$p.ts 없음"; done
has "$F/api/passkeys.ts" "onRequestDelete" && ok "api/passkeys.ts" || no "functions/api/passkeys.ts(GET·DELETE) 없음"

echo "[4] 화면"
grep -rqs "passkeyLogin" "$DIR/src" && ok "로그인 화면에 얼굴·지문 버튼" || no "src에 passkeyLogin(Face ID · 지문으로 로그인) 없음"
grep -rqs "/api/login-id" "$DIR/src" && ok "설정 > 로그인 칸(아이디)" || no "src에 /api/login-id를 쓰는 설정 칸 없음"
grep -rqs "passkeyRegister" "$DIR/src" && ok "설정 > 이 기기 등록" || no "src에 passkeyRegister(이 기기 등록) 없음"

echo "[5] 보안"
has "$DIR/public/_headers" "frame-ancestors 'none'" && has "$DIR/public/_headers" "Strict-Transport-Security" && ok "public/_headers(CSP·HSTS)" || no "public/_headers가 없거나 CSP·HSTS가 빠짐(hub 것을 그대로)"
if grep -rIlqs --exclude-dir=node_modules --exclude-dir=dist --exclude-dir=tests --exclude-dir=test-results --exclude-dir=.wrangler -E "AIza[0-9A-Za-z_-]{20,}" "$DIR"; then no "키처럼 보이는 글자(AIza…)가 코드에 있음"; else ok "코드에 키 없음(시험의 가짜 키는 빼고 봄)"; fi
[ -f "$DIR/.env" ] && git ls-files --error-unmatch "$DIR/.env" >/dev/null 2>&1 && no ".env가 커밋돼 있음" || ok ".env 커밋 안 됨"

echo "[6] 시험·CI·문서"
[ -f "$DIR/playwright.config.ts" ] && ok "playwright.config.ts" || no "playwright.config.ts 없음"
mine=$(grep -hoE "(PORT|MOCK) = [0-9]+" "$DIR/playwright.config.ts" 2>/dev/null | grep -oE "[0-9]+" | sort -u)
others=$(for f in */playwright*.ts; do case "$f" in "$DIR"/*) ;; *) grep -hoE "(PORT|MOCK) = [0-9]+" "$f" | grep -oE "[0-9]+";; esac; done | sort -u)
clash=$(comm -12 <(echo "$mine") <(echo "$others") | tr '\n' ' ')
[ -n "$mine" ] && [ -z "${clash// /}" ] && ok "시험 포트가 다른 앱과 안 겹침($(echo $mine))" || no "시험 포트가 없거나 다른 앱과 겹침: ${clash:-없음}"
grep -rqs "addVirtualAuthenticator" "$DIR/tests" && ok "얼굴·지문 시험(가상 인증기)" || no "tests/에 얼굴·지문 시험 없음(hub/tests/passkey.spec.ts 참고)"
has .github/workflows/hub-minilog-check.yml "app: \[.*$DIR" && has .github/workflows/hub-minilog-check.yml "'$DIR/\*\*'" && ok "CI(hub-minilog-check.yml) 목록·paths" || no "hub-minilog-check.yml의 matrix.app과 paths에 $DIR 없음"
has docs/SETUP_CLOUDFLARE.md "$DIR" && ok "docs/SETUP_CLOUDFLARE.md" || no "docs/SETUP_CLOUDFLARE.md에 $DIR 칸 없음"

[ $fail = 0 ] && echo "결과: 모두 붙었어요" || echo "결과: 빠진 것이 있어요(❌)"
exit $fail
