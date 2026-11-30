import test from 'node:test'; import assert from 'node:assert/strict';
import { isPublicHttps, pageMeta, fetchPublicHtml } from '../../shared/server/publicPage.ts';
import { noteLinks } from '../src/utils/noteLinks.ts';
import { validateNoteFolder } from '../src/utils/notes.ts';

test('링크 카드: 공개 https만 서버가 읽는다', async () => {
  for (const bad of ['http://example.com', 'https://localhost/a', 'https://127.0.0.1/', 'https://10.0.0.1/', 'https://a.internal/', 'https://example.com:8443/', 'https://user:pw@example.com/', 'https://[::1]/'])
    assert.equal(isPublicHttps(new URL(bad)), false, bad);
  assert.equal(isPublicHttps(new URL('https://blog.naver.com/abc')), true);
  assert.equal(await fetchPublicHtml('http://127.0.0.1:1/'), null);
  assert.equal(await fetchPublicHtml('javascript:alert(1)'), null);
});

test('링크 카드: 제목·설명·사이트를 글자로만 뽑는다(태그·제어 문자 제거, 길이 제한)', () => {
  const html = `<html><head><meta property="og:site_name" content="네이버 블로그"><meta property="og:title" content="오사카 &amp; 도톤보리 맛집 10곳 &lt;b&gt;"><meta name="description" content="${'긴 설명 '.repeat(80)}"><title>무시</title></head></html>`;
  const meta = pageMeta(html, new URL('https://blog.naver.com/x'));
  assert.equal(meta.title, '오사카 & 도톤보리 맛집 10곳 b');
  assert.equal(meta.site, '네이버 블로그');
  assert.ok(meta.description.length <= 200);
  assert.deepEqual(pageMeta('<title>그냥 제목</title>', new URL('https://www.example.com/')), { title: '그냥 제목', description: '', site: 'example.com' });
});

test('링크 카드: 본문에서 https 주소만, 끝 문장부호는 떼고 5개까지', () => {
  assert.deepEqual(noteLinks('숙소 https://a.com/x). 그리고 http://b.com 은 빼고 https://a.com/x 중복, https://c.kr/맛집!'), ['https://a.com/x', 'https://c.kr/맛집']);
  assert.equal(noteLinks(Array.from({ length: 9 }, (_, i) => `https://s${i}.com`).join(' ')).length, 5);
});

test('폴더 색: 정해진 색만 저장된다', () => {
  validateNoteFolder({ id: 'f', name: '여행', keywords: [], color: 'sky' });
  assert.throws(() => validateNoteFolder({ id: 'f', name: '여행', keywords: [], color: 'red;background:url(x)' }));
});
