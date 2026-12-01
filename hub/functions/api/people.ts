import { json, type HubContext } from '../../../shared/server/d1';
import { requireSession, USERS } from '../../../shared/server/auth';
import { geminiStatus } from '../../../shared/server/usage';
import { getLink } from '../../../shared/server/aiLink';

// 설정 비교(소유자 결정 2026-12-01: 통합 / C / D 좌우 비교): 두 사람의 연결 상태만(있다·없다·쓰기 켜짐). 키·주소·토큰은 없다.
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'hub');
  if (auth instanceof Response) return auth;
  const people = await Promise.all(USERS.map(async user => {
    const link = await getLink(auth.db, user).catch(() => null);
    return { user, gemini: geminiStatus(ctx.env, user).connected, ai_link: link ? { connected: true, write: link.scopes.write } : { connected: false, write: false } };
  }));
  return json({ people });
};
