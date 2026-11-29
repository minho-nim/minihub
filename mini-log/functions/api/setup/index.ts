import { json, readJson, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { typeUsage } from '../../../../shared/server/writing';
import { cleanChecks, fontHint, templateText } from '../../_setup';

// GET /api/setup → { checks, pinned: 조회수 높은 내 글 3개, font: 서체 추천, template: 템플릿 틀 }
// PUT /api/setup { checks } → { checks } (본인 것만)
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const { db, session } = auth;
  const row = await db.prepare('SELECT checks FROM minilog_setup WHERE user = ?').bind(session.user).first<{ checks: string }>();
  let checks: string[] = [];
  try { checks = cleanChecks(JSON.parse(row?.checks ?? '[]')) ?? []; } catch { checks = []; }
  const pinned = (await db.prepare("SELECT title, url, views FROM minilog_posts WHERE user = ? AND views IS NOT NULL AND title != '' ORDER BY views DESC LIMIT 3").bind(session.user).all<{ title: string; url: string; views: number }>()).results
    .map(p => ({ ...p, url: /^https:\/\//.test(p.url) ? p.url : '' }));
  const usage = await typeUsage(db, session.user);
  return json({ checks, pinned, font: fontHint(usage), template: templateText(usage[0]?.type ?? 'food'), top_type: usage[0]?.label ?? '' });
};

export const onRequestPut = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const checks = cleanChecks((await readJson(ctx.request))?.checks);
  if (!checks) return json({ error: '체크 값이 올바르지 않아요.' }, 400);
  await auth.db.prepare('INSERT INTO minilog_setup (user, checks, updated_at) VALUES (?, ?, ?) ON CONFLICT(user) DO UPDATE SET checks = excluded.checks, updated_at = excluded.updated_at')
    .bind(auth.session.user, JSON.stringify(checks), Date.now()).run();
  return json({ checks });
};
