// 단독 실행판은 이전 저장 이름을 유지한다.
export const storageKey = name => window.claw ? name + ':' + window.claw.user : name
