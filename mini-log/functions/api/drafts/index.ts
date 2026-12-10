import { json, readJson, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { createDraft, listDrafts, readPatch, updateDraft } from '../../_drafts';
import { cleanChoice, saveChoice } from '../../_keywords';
import { purgeTrash } from '../../_trash';
import { cleanupExpired } from '../../_photos';

// 목록을 열 때 게시 후 30일이 지난 사진을 먼저 정리한다(본인 것만).
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const { db, session } = auth;
  const beforeParam = new URL(ctx.request.url).searchParams.get('before');
  const cursor = beforeParam === null ? null : beforeParam.match(/^(\d{1,15})_([0-9a-f-]{36})$/);
  if (beforeParam !== null && !cursor) return json({ error: '목록 위치 값이 올바르지 않아요.' }, 400);
  if (!cursor) { await cleanupExpired(db, ctx.env.MINILOG_PHOTOS, session.user); await purgeTrash(db, ctx.env.MINILOG_PHOTOS, session.user); }
  const { drafts, more, next_before } = await listDrafts(db, session.user, cursor ? { at: Number(cursor[1]), id: cursor[2] } : null);
  // 대표 사진(캘린더 카드): SQLite는 MIN()과 같이 고른 칸을 그 줄(맨 앞 사진)에서 가져온다
  const counts = (await db.prepare('SELECT draft_id, COUNT(*) AS n, id AS cover_id, MIN(position) AS first FROM minilog_photos WHERE user = ? GROUP BY draft_id').bind(session.user).all<{ draft_id: string; n: number; cover_id: string }>()).results;
  const byDraft = new Map(counts.map(c => [c.draft_id, c]));
  return json({ drafts: drafts.map(d => ({ ...d, photo_count: byDraft.get(d.id)?.n ?? 0, cover_id: byDraft.get(d.id)?.cover_id ?? null })), more, next_before });
};

export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  // 캘린더에서 날짜를 골라 만들면 { planned_on: 'YYYY-MM-DD' }, 글감에서 만들면 제목·해시태그도 함께(경험 칸은 사용자가 직접 씀)
  const body = (await readJson(ctx.request)) ?? {};
  const patch = readPatch({ planned_on: body.planned_on, title: body.title, hashtags: body.hashtags });
  if (typeof patch === 'string') return json({ error: patch }, 400);
  const { planned_on, ...rest } = patch;
  let draft = await createDraft(auth.db, auth.session.user, planned_on ?? null);
  if (Object.keys(rest).length) {
    const updated = await updateDraft(auth.db, auth.session.user, draft.id, rest);
    if (updated && typeof updated !== 'string') draft = updated;
  }
  // K-B: 오늘의 키워드에서 만들면 { keyword, how?, checks? } → 그 키워드를 메인으로 정해 둔다(사람이 누를 때만)
  const choice = body.keyword ? cleanChoice({ main: body.keyword, subs: [], how: body.how, checks: body.checks }) : null;
  if (choice) await saveChoice(auth.db, auth.session.user, draft.id, choice);
  return json({ draft: { ...draft, photo_count: 0 } }, 201);
};
