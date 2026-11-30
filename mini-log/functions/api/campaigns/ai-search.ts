import { json, readJson, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { callGemini } from '../../../../shared/server/ai';
import { aiFail } from '../../_draftContext';
import { campaignSearchPrompt, readFoundCampaigns } from '../../_aiFind';

// POST /api/campaigns/ai-search { region?, topic? } → { items } : AI(Gemini + 구글 검색)로 지금 모집 중인 체험단 공고 후보를 찾는다.
// 이 계정의 Gemini 키·무료 한도 안에서만(넘으면 멈춤). 결과는 후보 — 저장하지 않고, 사람이 열어 보고 '관심에 담기'.
const t = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 30) : '');
export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const body = await readJson(ctx.request);
  let region = t(body?.region), topic = t(body?.topic);
  if (!region && !topic) {
    const row = await auth.db.prepare('SELECT campaign_finder FROM minilog_prefs WHERE user = ?').bind(auth.session.user).first<{ campaign_finder: string | null }>();
    try { const f = JSON.parse(row?.campaign_finder ?? '{}') ?? {}; region = t(f.region); topic = t(f.topic); } catch { /* 없음 */ }
  }
  if (!region && !topic) return json({ error: '체험단 찾기에서 지역이나 분야를 먼저 정해 주세요.' }, 400);
  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  try {
    const { text } = await callGemini({ env: ctx.env, db: auth.db, user: auth.session.user, app: 'minilog', task: 'campaign_search', search: true, prompt: campaignSearchPrompt(region, topic, today) });
    return json({ items: readFoundCampaigns(text, today), region, topic });
  } catch (error) { return aiFail(error); }
};
