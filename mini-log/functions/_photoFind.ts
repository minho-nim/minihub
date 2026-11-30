// 사진 찾아오기(소유자 결정 2026-11-30, 시안 2A + '직접 찾아와 줘'): 무료 출처(Openverse, CC 사진)와 네이버 이미지 검색(계정마다 자기 키).
// 사진이 더 필요하거나 글을 쓸 때 골라서 ① 그대로 원고에 넣거나 ② 기기 안에서 그림체로 바꾸거나 ③ Gemini로 다시 그려 넣는다.
// 네이버 이미지는 남의 사진일 수 있어 화면이 넣기 전에 한 번 안내하고(막지는 않음, 소유자 결정), 출처는 사진 메모에 자동으로 남긴다.
// 서버가 여는 주소는 공개 https만, 리디렉트도 한 번씩 다시 검사하고 크기·시간을 제한한다.
import type { HubEnv } from '../../shared/server/d1';
import { isPublicHttps } from './_guide';
import { sniffImage } from './_photos';
import type { NaverKey } from './_naverApi';

export type FindSource = 'free' | 'naver';
export interface Found { id: string; title: string; image: string; thumb: string; page: string; credit: string; license: string; width: number; height: number; source: FindSource }
export const FIND_LIMITS = { query: 60, results: 12, thumbBytes: 1_500_000, imageBytes: 5 * 1024 * 1024 };
const OPENVERSE = 'https://api.openverse.org';
const HUB = 'https://naverapihub.apigw.ntruss.com';

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');
let testOrigin = '';
/** 시험에서만: 가짜 서버 주소(http)를 https처럼 받아 준다 */
export const setFindTestOrigin = (env: HubEnv) => { testOrigin = typeof env.PHOTO_TEST_ORIGIN === 'string' ? env.PHOTO_TEST_ORIGIN : ''; return testOrigin; };
const httpsUrl = (v: unknown) => { try { const u = new URL(String(v)); return u.protocol === 'https:' || (testOrigin && u.origin === testOrigin) ? u.toString() : ''; } catch { return ''; } };
export const cleanQuery = (v: unknown) => str(v, FIND_LIMITS.query);

export async function searchFree(env: HubEnv, q: string): Promise<Found[]> {
  const base = typeof env.OPENVERSE_TEST_BASE === 'string' && env.OPENVERSE_TEST_BASE ? env.OPENVERSE_TEST_BASE : OPENVERSE;
  const res = await fetch(`${base}/v1/images/?q=${encodeURIComponent(q)}&page_size=${FIND_LIMITS.results}&mature=false`, { headers: { accept: 'application/json', 'user-agent': 'mini-log photo finder' }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`openverse ${res.status}`);
  const data = await res.json() as { results?: Record<string, unknown>[] };
  return (data.results ?? []).map(r => {
    const license = `${str(r.license, 20).toUpperCase()}${r.license_version ? ` ${str(r.license_version, 10)}` : ''}`.trim();
    const creator = str(r.creator, 80);
    return { id: `ov-${str(r.id, 60)}`, title: str(r.title, 120) || q, image: httpsUrl(r.url), thumb: httpsUrl(r.thumbnail) || httpsUrl(r.url), page: httpsUrl(r.foreign_landing_url), credit: `${creator ? `${creator} · ` : ''}${license ? `CC ${license}` : 'CC'}${r.provider ? ` · ${str(r.provider, 30)}` : ''}`, license: license ? `CC ${license}` : 'CC', width: Number(r.width) || 0, height: Number(r.height) || 0, source: 'free' as const };
  }).filter(f => f.image);
}

export async function searchNaver(env: HubEnv, key: NaverKey, q: string): Promise<Found[]> {
  const base = typeof env.NAVER_API_TEST_BASE === 'string' && env.NAVER_API_TEST_BASE ? env.NAVER_API_TEST_BASE : HUB;
  const res = await fetch(`${base}/search/v1/image?query=${encodeURIComponent(q)}&display=${FIND_LIMITS.results}&sort=sim`, { headers: { 'X-NCP-APIGW-API-KEY-ID': key.id, 'X-NCP-APIGW-API-KEY': key.secret }, signal: AbortSignal.timeout(10000) });
  if (res.status === 401 || res.status === 403) throw Object.assign(new Error('naver key'), { code: 'key' });
  if (!res.ok) throw new Error(`naver image ${res.status}`);
  const data = await res.json() as { items?: Record<string, unknown>[] };
  return (data.items ?? []).map((r, i) => {
    const image = httpsUrl(r.link);
    let host = ''; try { host = new URL(image).hostname; } catch { /* 빈 주소 */ }
    return { id: `nv-${i}-${image.slice(-24)}`, title: str(r.title, 120) || q, image, thumb: httpsUrl(r.thumbnail) || image, page: image, credit: `네이버 이미지 검색${host ? ` · ${host}` : ''}`, license: '저작권 확인 필요', width: Number(r.sizewidth) || 0, height: Number(r.sizeheight) || 0, source: 'naver' as const };
  }).filter(f => f.image);
}

/** 공개 https 그림 한 장 받기(리디렉트 3번까지 다시 검사, max바이트까지, 실제 그림인지 확인) */
export async function fetchImage(url: string, max: number, testOrigin = ''): Promise<{ bytes: Uint8Array; type: string } | { error: string }> {
  try {
    let next = new URL(url), res: Response | null = null;
    for (let hop = 0; hop < 4; hop++) {
      // testOrigin: 시험에서만(가짜 서버 http://127.0.0.1). 운영에는 이 값이 없다
      if (!isPublicHttps(next) && !(testOrigin && next.origin === testOrigin)) return { error: '열 수 없는 주소예요.' };
      res = await fetch(next.toString(), { headers: { accept: 'image/*', 'user-agent': 'Mozilla/5.0 (mini-log photo finder)' }, redirect: 'manual', signal: AbortSignal.timeout(15000) });
      const location = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
      if (!location) break;
      await res.body?.cancel();
      next = new URL(location, next); res = null;
    }
    if (!res || !res.ok) return { error: '사진을 받아 오지 못했어요(원래 사이트가 막았을 수 있어요).' };
    if (Number(res.headers.get('content-length') ?? 0) > max) { await res.body?.cancel(); return { error: '사진이 너무 커요(5MB까지).' }; }
    const reader = res.body?.getReader();
    if (!reader) return { error: '사진을 받아 오지 못했어요.' };
    const chunks: Uint8Array[] = []; let size = 0;
    while (true) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > max) { await reader.cancel(); return { error: '사진이 너무 커요(5MB까지).' }; } chunks.push(value); }
    const bytes = new Uint8Array(size); let off = 0; for (const c of chunks) { bytes.set(c, off); off += c.byteLength; }
    const type = sniffImage(bytes);
    return type ? { bytes, type } : { error: 'JPG·PNG·WEBP 사진만 넣을 수 있어요.' };
  } catch { return { error: '사진을 받아 오지 못했어요.' }; }
}

export const creditNote = (f: { source: FindSource; credit: string; page: string; title: string }) =>
  f.source === 'naver' ? `출처: ${f.page || '네이버 이미지 검색'} (네이버 이미지 검색, 저작권 확인 필요)` : `출처: ${f.title} — ${f.credit}${f.page ? ` (${f.page})` : ''}`;
