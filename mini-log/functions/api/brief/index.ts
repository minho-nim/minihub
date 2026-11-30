import { json, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { buildBrief } from '../../_brief';
import { refineNewCount } from '../../_style';

// GET: 아침 브리핑(오늘 할 일·숫자). 첫 화면 카드와 휴대폰 알림(서비스 워커)이 읽는다. 본인 것만
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  // style_new: 첫 화면 '문체 다시 맞추기' 알림용(고친 원고 수). 알림(cron)에는 넣지 않는다
  const [brief, styleNew] = await Promise.all([buildBrief(auth.db, auth.session.user, Date.now(), ctx.env), refineNewCount(auth.db, auth.session.user)]);
  return json({ ...brief, style_new: styleNew });
};
