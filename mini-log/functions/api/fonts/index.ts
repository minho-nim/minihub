import { json, type HubContext } from '../../../../shared/server/d1';
import { requireSession } from '../../../../shared/server/auth';
import { cleanFontName, FONT_LIMITS, sniffFont } from '../../_setup';
import { listVisibleFonts } from '../../../../shared/server/fonts';

// 내 글씨체: 다른 프로그램에서 만든 글씨체 파일(TTF·OTF·WOFF·WOFF2)을 올려 썸네일·카드뉴스 글자에 쓴다(본인만).
// 올린 글씨체는 기본으로 다른 계정도 같이 쓴다(미니허브에 등록, 소유자 결정 2026-11-30). 주인만 지우거나 '나만 쓰기'로 바꾼다.
// GET → { fonts: [{id, name, size, created_at, owner, mine, shared}] } · POST(본문 = 파일 바이트, 머리글 x-font-name) → { font }
export const onRequestGet = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const fonts = await listVisibleFonts(auth.db, auth.session.user);
  return json({ fonts, storage: !!ctx.env.MINILOG_PHOTOS });
};

export const onRequestPost = async (ctx: HubContext) => {
  const auth = await requireSession(ctx, 'minilog');
  if (auth instanceof Response) return auth;
  const bucket = ctx.env.MINILOG_PHOTOS;
  if (!bucket) return json({ error: '파일 저장소(R2)가 아직 연결되지 않았어요.' }, 503);
  if (Number(ctx.request.headers.get('content-length') ?? 0) > FONT_LIMITS.bytes) return json({ error: '글씨체 파일은 8MB까지 올릴 수 있어요.' }, 413);
  const n = (await auth.db.prepare('SELECT COUNT(*) AS n FROM minilog_fonts WHERE user = ?').bind(auth.session.user).first<{ n: number }>())?.n ?? 0;
  if (n >= FONT_LIMITS.count) return json({ error: `글씨체는 ${FONT_LIMITS.count}개까지 올릴 수 있어요. 안 쓰는 것을 지워 주세요.` }, 400);
  const bytes = new Uint8Array(await ctx.request.arrayBuffer());
  if (bytes.byteLength === 0) return json({ error: '빈 파일이에요.' }, 400);
  if (bytes.byteLength > FONT_LIMITS.bytes) return json({ error: '글씨체 파일은 8MB까지 올릴 수 있어요.' }, 413);
  const type = sniffFont(bytes);
  if (!type) return json({ error: 'TTF·OTF·WOFF 글씨체 파일만 올릴 수 있어요.' }, 415);
  const id = crypto.randomUUID();
  const key = `${auth.session.user}/fonts/${id}`;
  const name = cleanFontName(ctx.request.headers.get('x-font-name'));
  await bucket.put(key, bytes, { httpMetadata: { contentType: type } });
  try {
    await auth.db.prepare('INSERT INTO minilog_fonts (id, user, name, r2_key, content_type, size, created_at, shared) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
      .bind(id, auth.session.user, name, key, type, bytes.byteLength, Date.now()).run();
  } catch (error) { await bucket.delete(key); throw error; }
  return json({ font: { id, name, size: bytes.byteLength, created_at: Date.now(), owner: auth.session.user, mine: true, shared: true } }, 201);
};
