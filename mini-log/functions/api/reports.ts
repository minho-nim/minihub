import { json, readJson, type HubContext } from '../../../shared/server/d1';
import { requireSession } from '../../../shared/server/auth';
import { addReport, listReports, readReport } from '../../../shared/server/reports';

// 화면 오류 기록·문의·의견(출시 준비 O1·O2). POST { kind: 'error'|'feedback', text, where, version } · GET ?kind= → 내 것만
export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const r = readReport(await readJson(ctx.request));
  if (!r) return json({ error: '보낼 내용을 적어 주세요.' }, 400);
  const out = await addReport(auth.db, auth.session.user, 'minilog', r);
  if (!out.saved && out.reason === 'limit') return json({ error: '오늘은 더 보낼 수 없어요. 내일 다시 보내 주세요.' }, 429);
  return json({ ok: true, saved: out.saved });
};
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const k = new URL(ctx.request.url).searchParams.get('kind');
  return json({ reports: await listReports(auth.db, auth.session.user, k === 'error' || k === 'feedback' ? k : undefined) });
};
