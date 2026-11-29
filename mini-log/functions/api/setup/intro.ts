import { json, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { callGemini, LIGHT_MODEL } from '../../../../shared/server/ai';
import { typeUsage } from '../../../../shared/server/writing';
import { aiFail } from '../../_draftContext';
import { parseJson } from '../../_writing';
import { introPrompt, readIntros } from '../../_setup';

// POST /api/setup/intro → { intros: [3안] } · 최근 글 제목과 글 종류만 AI에 보낸다(메일 주소는 화면에서 붙임). 저장하지 않는다.
export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const { db, session } = auth;
  const posts = (await db.prepare("SELECT title FROM minilog_posts WHERE user = ? AND title != '' ORDER BY published_on DESC LIMIT 15").bind(session.user).all<{ title: string }>()).results.map(p => p.title);
  const drafts = posts.length ? [] : (await db.prepare("SELECT title FROM minilog_drafts WHERE user = ? AND title != '' ORDER BY updated_at DESC LIMIT 15").bind(session.user).all<{ title: string }>()).results.map(p => p.title);
  const titles = [...posts, ...drafts];
  if (!titles.length) return json({ error: '글이 하나 이상 있어야 소개글을 추천할 수 있어요.' }, 400);
  const types = (await typeUsage(db, session.user)).slice(0, 3).map(t => t.label);
  try {
    const { text } = await callGemini({ env: ctx.env, db, user: session.user, app: 'minilog', task: 'setup_intro', json: true, model: LIGHT_MODEL, prompt: introPrompt(titles, types) });
    const intros = readIntros(parseJson(text));
    if (!intros.length) return json({ error: 'AI가 소개글을 만들지 못했어요. 다시 눌러 주세요.', code: 'bad_response' }, 502);
    return json({ intros });
  } catch (error) { return aiFail(error); }
};
