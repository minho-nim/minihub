import { json, readJson, type HubContext } from '../../../../../shared/server/d1';
import { ownDraft } from '../../../_draftContext';

// 게시 직후 고칠 것 메모: 게시 뒤 24시간 안에 여러 번 고치지 않게, 고칠 것만 적어 두고 24시간 뒤 한 번에 고친다.
// GET → { note } · PUT { note } → { note } (빈 글자면 지움). 아침 브리핑이 24시간이 지난 메모를 할 일로 보여 준다.
export const FIX_NOTE_MAX = 1000;
export const onRequestGet = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  const row = await own.db.prepare('SELECT COALESCE(fix_note, \'\') AS note FROM minilog_drafts WHERE user = ? AND id = ?').bind(own.user, own.draft.id).first<{ note: string }>();
  return json({ note: row?.note ?? '' });
};
export const onRequestPut = async (ctx: HubContext) => {
  const own = await ownDraft(ctx);
  if (own instanceof Response) return own;
  const body = await readJson(ctx.request);
  if (typeof body?.note !== 'string') return json({ error: '메모는 글자로 적어 주세요.' }, 400);
  const note = body.note.replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, FIX_NOTE_MAX);
  await own.db.prepare('UPDATE minilog_drafts SET fix_note = ? WHERE user = ? AND id = ?').bind(note || null, own.user, own.draft.id).run();
  return json({ note });
};
