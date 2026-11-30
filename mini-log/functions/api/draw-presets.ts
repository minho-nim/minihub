import { json, readJson, type HubContext } from '../../../shared/server/d1';
import { requireSession } from '../../../shared/server/auth';
import { getPresets, readPresets, savePresets } from '../_draw';

// GET → { presets } · PUT { presets } → 내 그림 설정 저장(계정 기반, 12개까지)
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  return json({ presets: await getPresets(auth.db, auth.session.user) });
};
export const onRequestPut = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const presets = readPresets((await readJson(ctx.request))?.presets);
  if (!presets) return json({ error: '그림 설정 형식이 올바르지 않아요(이름은 20자까지, 12개까지).' }, 400);
  await savePresets(auth.db, auth.session.user, presets);
  return json({ presets });
};
