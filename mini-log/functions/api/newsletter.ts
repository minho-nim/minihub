import { json, readJson, type HubContext } from '../../../shared/server/d1';
import { requireSession } from '../../../shared/server/auth';
import { AiError, callGemini, LIGHT_MODEL } from '../../../shared/server/ai';
import { parseJson } from '../_writing';
import { styleBlock, styleForDraft } from '../_style';
import { isNewsKind, newsPrompt, readNews, SHORT_LIMITS } from '../_shortText';

// POST /api/newsletter { draft_ids, kind: 'mail'|'notice', month: 'YYYY-MM' } → 이달의 글 소식 초안(시안 4B).
// 내가 게시한 글만 쓰고, 저장·발송하지 않는다(사람이 복사해 메일로 보내거나 공지 글로 올린다).
export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const body = await readJson(ctx.request);
  const ids = Array.isArray(body?.draft_ids) ? [...new Set(body.draft_ids.filter((x: unknown): x is string => typeof x === 'string' && /^[0-9a-f-]{36}$/.test(x)))].slice(0, SHORT_LIMITS.items) : [];
  if (!ids.length) return json({ error: '소식에 넣을 글을 골라 주세요.' }, 400);
  const kind = isNewsKind(body?.kind) ? body.kind : 'mail';
  const month = typeof body?.month === 'string' && /^\d{4}-\d{2}$/.test(body.month) ? body.month : '';
  const marks = ids.map(() => '?').join(', ');
  const rows = (await auth.db.prepare(`SELECT id, title, body, published_url FROM minilog_drafts WHERE user = ? AND status = 'published' AND id IN (${marks})`)
    .bind(auth.session.user, ...ids).all<{ id: string; title: string; body: string; published_url: string }>()).results;
  const posts = ids.map(id => rows.find(r => r.id === id)).filter((r): r is NonNullable<typeof r> => !!r);
  if (!posts.length) return json({ error: '게시한 글만 소식에 넣을 수 있어요.' }, 400);
  const label = month ? `${Number(month.slice(0, 4))}년 ${Number(month.slice(5))}월` : '이번 달';
  try {
    const style = styleBlock(await styleForDraft(auth.db, auth.session.user, 'mine'));
    const { text } = await callGemini({ env: ctx.env, db: auth.db, user: auth.session.user, app: 'minilog', task: 'newsletter', json: true, model: LIGHT_MODEL,
      prompt: newsPrompt(kind, label, posts.map((p, i) => ({ n: i + 1, title: p.title, body: p.body.replace(/\[사진\s*\d+\]/g, '') })), style) });
    const draft = readNews(parseJson(text), posts.length);
    if (!draft) return json({ error: 'AI 답을 읽지 못했어요. 다시 시도해 주세요.', code: 'bad_response' }, 502);
    const lines = new Map(draft.items.map(x => [x.n, x.line]));
    return json({ kind, subject: draft.subject || `${label} 소식`, intro: draft.intro, outro: draft.outro,
      items: posts.map((p, i) => ({ id: p.id, title: p.title.trim() || '제목 없는 글', url: /^https:\/\//.test(p.published_url) ? p.published_url : '', line: lines.get(i + 1) ?? '' })) });
  } catch (error) {
    if (error instanceof AiError) return json({ error: error.message, code: error.code }, error.status);
    throw error;
  }
};
