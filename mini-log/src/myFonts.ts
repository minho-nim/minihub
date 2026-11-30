import { api } from '../../shared/client/api';

// 내 글씨체: 올린 글씨체 목록을 읽고, 쓸 때 브라우저에 불러온다(같은 주소 /api/fonts/:id 라서 보안 헤더를 바꾸지 않음).
/** owner·mine·shared: 다른 계정이 같이 쓰게 한 글씨체도 목록에 온다(미니허브 등록, 2026-11-30) */
export interface MyFont { id: string; name: string; size: number; created_at: number; owner?: string; mine?: boolean; shared?: boolean }
export const fontFamily = (id: string) => `myfont-${id}`;
const loaded = new Map<string, Promise<boolean>>();
export async function listFonts(): Promise<MyFont[]> {
  try { return (await api<{ fonts: MyFont[] }>('/api/fonts')).fonts; } catch { return []; }
}
/** 글씨체를 불러와 캔버스에서 쓸 수 있게 한다. 실패하면 false(기본 글씨로 그림) */
export function loadFont(id: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return Promise.resolve(false);
  let p = loaded.get(id);
  if (!p) {
    p = new FontFace(fontFamily(id), `url(/api/fonts/${id})`).load().then(face => { document.fonts.add(face); return true; }).catch(() => false);
    loaded.set(id, p);
  }
  return p;
}
export async function uploadFont(file: File): Promise<MyFont> {
  let response: Response;
  try { response = await fetch('/api/fonts', { method: 'POST', body: file, credentials: 'same-origin', headers: { 'content-type': 'application/octet-stream', 'x-font-name': encodeURIComponent(file.name.slice(0, 60)) } }); }
  catch { throw new Error('인터넷 연결을 확인해 주세요.'); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((data as { error?: string }).error ?? '글씨체를 올리지 못했어요.');
  return (data as { font: MyFont }).font;
}
