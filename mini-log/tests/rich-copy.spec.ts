import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login, newDraft } from './helpers';
import { richHtml, richPlain } from '../src/publishKit';

test('서식째 복사 변환: 소제목·굵게·인용·구분선·사진 자리, 사용자 글의 태그는 글자로', () => {
  const html = richHtml('제목 <b>', '## 가게 소개\n평일 **웨이팅 20분**\n> 버터 향이 진해요\n---\n[사진 1]\n<script>x</script>', ['빵', '마포']);
  expect(html).toContain('<span style="font-size:19px"><b>가게 소개</b></span>');
  expect(html).toContain('평일 <b>웨이팅 20분</b>');
  expect(html).toContain('<blockquote><p>버터 향이 진해요</p></blockquote>');
  expect(html).toContain('<hr>');
  expect(html).toContain('<p>📷 사진 1</p>');
  expect(html).toContain('&lt;script&gt;x&lt;/script&gt;');
  expect(html).toContain('제목 &lt;b&gt;');
  expect(html).not.toContain('<script>');
  expect(richPlain('제목', '## 가게\n**굵게**\n> 인용\n---', [])).toBe('제목\n\n가게\n굵게\n인용\n────────');
});

test('서식째 복사(1A): 버튼을 누르면 HTML(서식)과 글자가 함께 복사된다', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await login(page, CODE_C);
  const id = await newDraft(page);
  await page.getByLabel('제목').fill('소금빵 후기');
  await page.getByLabel('본문').fill('## 가게 소개\n평일 **웨이팅 20분**이었어요.\n---\n> 또 갈래요');
  await expect(page.getByText('저장됨')).toBeVisible();
  const kit = page.locator('.post-kit');
  await kit.getByRole('button', { name: '네이버에 붙여넣기(서식째)' }).click();
  await expect(kit.getByRole('button', { name: '서식째 복사됨 ✓' })).toBeVisible();
  const got = await page.evaluate(async () => { const [item] = await navigator.clipboard.read(); return { html: await (await item.getType('text/html')).text(), plain: await (await item.getType('text/plain')).text() }; });
  expect(got.html).toContain('<b>웨이팅 20분</b>');
  expect(got.html).toContain('<blockquote>');
  expect(got.plain).toContain('평일 웨이팅 20분이었어요.');
  // '한 번에 복사'는 예전처럼 글자만
  await kit.getByRole('button', { name: '글자만 복사' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('**웨이팅 20분**');
  await page.evaluate(async id => { await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, id);
});
