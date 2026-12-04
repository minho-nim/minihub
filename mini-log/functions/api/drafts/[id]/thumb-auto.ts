import { json, readJson, type HubContext } from '../../../../../shared/server/d1';
import { callGemini, LIGHT_MODEL } from '../../../../../shared/server/ai';
import { ownDraft } from '../../../_draftContext';
import { parseJson } from '../../../_writing';
import { readThumbText, thumbTextPrompt } from '../../../_thumbText';

// 썸네일 자동 준비(시안 1A · 2026-12-04 소유자 요청 "사람 손 덜 타게"): 원고를 저장해 제목·사진이 생기면 화면이 부른다.
// POST /api/drafts/:id/thumb-auto { ai: boolean } → { text, cached } · 같은 제목이면 저장해 둔 글자를 돌려주고 AI를 다시 부르지 않는다(본인 원고만)
// AI 키가 없거나 ai=false면 글자 없이(text: null) 준비한다. 화면은 제목으로 시안을 그린다.
const keyOf = (title: string) => title.replace(/\s+/g, ' ').trim().slice(0, 100);

export const onRequestPost = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  const { db, user, draft: d } = own;
  const key = keyOf(d.title);
  if (!key) return json({ error: '제목을 먼저 적어 주세요.' }, 400);
  const photo = await db.prepare('SELECT 1 AS ok FROM minilog_photos WHERE user = ? AND draft_id = ? LIMIT 1').bind(user, d.id).first();
  if (!photo) return json({ error: '사진을 한 장 이상 올려 주세요.' }, 400);
  const row = await db.prepare('SELECT thumb_auto FROM minilog_drafts WHERE user = ? AND id = ?').bind(user, d.id).first<{ thumb_auto: string | null }>();
  let saved: { key?: unknown; text?: unknown } = {};
  try { saved = JSON.parse(row?.thumb_auto ?? '{}') ?? {}; } catch { saved = {}; }
  const body = await readJson(ctx.request);
  const source = `${d.title}\n${d.body}\n${d.experience}`;
  const wantAi = body?.ai !== false;
  // 같은 제목이고 (AI 글자가 있거나 AI를 원하지 않으면) 저장해 둔 것을 쓴다
  if (saved.key === key && (saved.text || !wantAi)) return json({ text: saved.text ? readThumbText(saved.text, source) : null, cached: true });
  let text: ReturnType<typeof readThumbText> = null;
  if (wantAi) {
    try {
      const r = await callGemini({ env: ctx.env, db, user, app: 'minilog', task: 'thumb_text', json: true, model: LIGHT_MODEL, prompt: thumbTextPrompt(d.title, d.body, d.experience) });
      text = readThumbText(parseJson(r.text), source);
    } catch (e) {
      // AI가 막혀도 준비는 한다(제목으로 시안). 저장하지 않아 다음 저장 때 다시 시도
      console.error(`thumb auto: ${String(e).slice(0, 200)}`);
      return json({ text: null, cached: false });
    }
  }
  await db.prepare('UPDATE minilog_drafts SET thumb_auto = ? WHERE user = ? AND id = ?').bind(JSON.stringify({ key, text, at: Date.now() }), user, d.id).run();
  return json({ text, cached: false });
};
