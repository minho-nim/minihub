import { expect, test, type Page } from '@playwright/test';
import { CODE_C, CODE_D } from '../playwright.config';
import { login, newDraft } from './helpers';
import { cleanChoice, keywordBlock, readCandidates } from '../functions/_keywords';
import { readPrepub } from '../functions/_prepub';
import { cleanIntros, cleanOutline, cleanQuestions } from '../functions/_writing';
import { bodyRules, qualityCheck } from '../src/DraftCheck';

// K1 키워드 고르기 · K2 개요 강화 · K3 본문 규칙 · K4 발행 전 점검(2026-12-05 소유자 승인)

test('K 검사 함수: 키워드·개요·본문 규칙·발행 전 점검 항목', () => {
  // K1: 같은 말·빈 말·5개 넘는 것은 빼고, 고른 키워드는 메인 필수·보조 3개까지
  expect(readCandidates({ keywords: [{ keyword: '성수 브런치' }, { keyword: '성수 브런치' }, { keyword: '' }, { keyword: '<b>a</b>' }, 1, { keyword: 'c' }, { keyword: 'd' }, { keyword: 'e' }, { keyword: 'f' }] }).map(c => c.keyword))
    .toEqual(['성수 브런치', 'b a b', 'c', 'd', 'e']);
  expect(cleanChoice({ main: '', subs: ['a'] })).toBeNull();
  expect(cleanChoice({ main: '성수 브런치', subs: ['성수 브런치', '주차', '아이랑', '셋째', '넷째'] })).toEqual({ main: '성수 브런치', subs: ['주차', '아이랑', '셋째'] });
  // A: 확인 기록은 고른 키워드 것만, 날짜·숫자가 맞아야 '네이버 확인'
  expect(cleanChoice({ main: '성수 브런치', subs: ['주차'], checks: [
    { keyword: '성수 브런치', source: 'checked', total: 82000, at: '2026-12-06' },
    { keyword: '주차', source: 'checked', total: 10, at: '어제' },
    { keyword: '남의 말', source: 'checked', total: 1, at: '2026-12-06' },
  ] })).toEqual({ main: '성수 브런치', subs: ['주차'], checks: [{ keyword: '성수 브런치', source: 'checked', total: 82000, at: '2026-12-06' }, { keyword: '주차', source: 'ai' }] });
  expect(keywordBlock({ main: '성수 브런치', subs: ['주차'] })).toContain('메인 "성수 브런치", 서브 "주차"');
  expect(keywordBlock(null)).toBe('');

  // K2: 소제목별 경험·키워드·분량(80~900자, 50자 단위), 질문 3개·도입 2안까지
  const outline = cleanOutline([{ heading: '메뉴', points: '', photos: [], exp: '시킨 메뉴', keyword: '<b>성수</b>', chars: 5000 }, { heading: '총평', chars: 'x' }], 0)!;
  expect(outline[0]).toMatchObject({ exp: '시킨 메뉴', keyword: 'b성수b', chars: 900 });
  expect(outline[1].chars).toBeUndefined();
  expect(cleanQuestions(['a', 'a', 'b', 'c', 'd'])).toEqual(['a', 'b', 'c']);
  expect(cleanIntros([{ label: '장면', text: '토요일' }, { text: '답' }, { label: '셋째', text: '빠짐' }])).toEqual([{ label: '장면', text: '토요일' }, { label: '2안', text: '답' }]);

  // K3: 1,350~1,700자, 한 문장짜리 줄 4줄 연속, 과장·감탄
  const para = '주말 아침에 성수동 빵집에 다녀왔어요. 소금빵은 3,500원이었고 버터 향이 진했어요. 줄은 20분쯤 섰어요.';
  expect(bodyRules('짧은 글')).toEqual([]);
  const fine = bodyRules(Array.from({ length: 30 }, () => para).join('\n\n'));
  expect(fine.find(i => i.label.startsWith('본문 1,500자'))?.ok).toBe(true);
  expect(fine.every(i => i.ok)).toBe(true);
  const choppy = bodyRules(Array.from({ length: 30 }, () => '소금빵이 정말 맛있었어요.').join('\n\n') + `\n${para.repeat(4)}`);
  expect(choppy.find(i => i.label === '한 문장마다 줄 바꾸지 않기')?.ok).toBe(false);
  const hype = bodyRules(`인생 맛집이에요!! 대박이었어요! 역대급! ${para.repeat(8)}`);
  expect(hype.find(i => i.label === '과장·감탄 줄이기')).toMatchObject({ ok: false });
  expect(hype.find(i => i.label.startsWith('본문'))?.ok).toBe(false); // 짧음
  // 고른 메인 키워드가 해시태그보다 먼저 핵심어가 된다
  const kw = qualityCheck({ title: 't', body: '성수 브런치 좋아요', hashtags: ['빵'], photos: 0, keyword: '성수 브런치' }, null);
  expect(kw.find(i => i.label.startsWith('핵심어 '))?.label).toContain("'성수 브런치'");

  // K4: 원문이 본문에 그대로 있는 것만, 같은 수정안·겹침·사진 표시를 잃는 수정안은 뺀다
  const body = '정말 최고예요!! 일찍 가세요.\n[사진 1]\n메뉴는 다양하고 맛있었어요.';
  const items = readPrepub({ items: [
    { kind: '감탄 줄이기', from: '정말 최고예요!!', to: '11시 전에 가면 덜 붐벼요.', why: '사실로' },
    { kind: '모름', from: '메뉴는 다양하고 맛있었어요.', to: '소금빵과 [작성자 확인 필요]를 시켰어요.', why: '' },
    { kind: '키워드', from: '본문에 없는 말', to: 'x', why: '' },
    { kind: '문장 다듬기', from: '정말 최고예요', to: '겹침', why: '' },
    { kind: '줄바꿈', from: '일찍 가세요.\n[사진 1]', to: '일찍 가세요.', why: '사진 표시를 잃음' },
    { kind: '문장 다듬기', from: '일찍 가세요.', to: '일찍 가세요.', why: '같음' },
  ] }, body);
  expect(items.map(i => [i.kind, i.from])).toEqual([['감탄 줄이기', '정말 최고예요!!'], ['문장 다듬기', '메뉴는 다양하고 맛있었어요.']]);
});

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

for (const width of [1400, 390]) {
  test(`K1~K4 화면 ${width}: 키워드 고르기 → 개요(질문·도입·소제목 할 일) → 초안 → 발행 전 점검`, async ({ page, browser }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await login(page, CODE_C);
    const id = await newDraft(page);
    await page.getByLabel(/직접 겪은 내용/).fill('토요일 10시 반에 성수 브런치 카페에 갔어요. 30분 기다렸고 건물 뒤에 주차했어요.');

    // 네이버 키 없음: 모두 'AI 제안'과 키 안내
    await page.getByRole('button', { name: '키워드 5개 고르기' }).click();
    let pick = page.getByRole('region', { name: '키워드 고르기' });
    await expect(pick.getByRole('listitem').filter({ has: page.locator('.kw-word') })).toHaveCount(5);
    await expect(pick.locator('.kw-badge.checked')).toHaveCount(0);
    await expect(pick).toContainText('네이버 키가 없어');
    await pick.getByRole('button', { name: '닫기' }).click();

    // 네이버 키 있음: 글 수·흐름·위 글 제목, 글이 0개면 AI 제안
    await page.evaluate(async () => { await fetch('/api/ideas/trend', { method: 'PUT', body: JSON.stringify({ client_id: 'test-id', client_secret: 'test-secret' }) }); });
    await page.getByRole('button', { name: '키워드 5개 고르기' }).click();
    pick = page.getByRole('region', { name: '키워드 고르기' });
    const item = (k: string) => pick.getByRole('listitem').filter({ has: page.locator('.kw-word', { hasText: new RegExp(`^${k}$`) }) });
    await expect(item('성수 브런치').locator('.kw-badge')).toHaveText(/^네이버 \d{1,2}\/\d{1,2}$/);
    await expect(item('성수 브런치')).toContainText('블로그 글 8.2만');
    await expect(item('성수 오르는 브런치')).toContainText('오르는 중');
    await expect(item('성수 없는말 카페')).toContainText('AI 제안');
    await expect(pick).not.toContainText('네이버 키가 없어');
    await expect(pick.getByRole('button', { name: '메인을 하나 골라 주세요' })).toBeDisabled();
    await item('성수 브런치').getByRole('button', { name: '메인' }).click();
    await item('성수 브런치 주차').getByRole('button', { name: '보조' }).click();
    await item('성수 아이랑 브런치').getByRole('button', { name: '보조' }).click();
    await item('성수 없는말 카페').getByRole('button', { name: '보조' }).click();
    await expect(item('성수 오르는 브런치').getByRole('button', { name: '보조' })).toBeDisabled(); // 보조는 3개까지
    await noOverflow(page);
    await pick.screenshot({ path: `test-results/k1-keywords-${width}.png` });
    await pick.getByRole('button', { name: /이 키워드로 정하기/ }).click();
    const chosen = page.getByRole('table', { name: '고른 키워드' });
    await expect(chosen.getByRole('row')).toHaveCount(5); // 머리 + 메인 1 + 보조 3
    await expect(chosen.getByRole('row').nth(1)).toContainText('메인성수 브런치8.2만네이버');
    await expect(chosen.getByRole('row').filter({ hasText: '성수 없는말 카페' })).toContainText('—AI 제안');

    // 개요: 독자 질문 3개·도입 2안·소제목별 경험/키워드/분량(고른 메인 키워드가 들어감)
    await page.getByRole('button', { name: '개요 먼저 보기' }).click();
    const plan = page.getByRole('region', { name: '개요' });
    await expect(plan.locator('.outline-qs li')).toHaveCount(3);
    await expect(plan.getByRole('radio')).toHaveCount(3); // 2안 + 고르지 않기
    await expect(plan.locator('.outline-meta').first()).toContainText('키워드 자리 성수 브런치');
    await expect(plan.locator('.outline-meta').first()).toContainText('약 300자');
    await expect(plan).toContainText('약 900자'); // 5000자는 900자로
    await plan.getByRole('radio', { name: /답 먼저/ }).check();
    await noOverflow(page);
    await plan.screenshot({ path: `test-results/k2-outline-${width}.png` });
    await plan.getByRole('button', { name: '이 개요로 본문 쓰기' }).click();
    const body = page.getByLabel('본문');
    await expect(body).toHaveValue(/키워드 반영: 성수 브런치/);
    await expect(body).toHaveValue(/도입 반영: 결론부터/);
    await expect(body).toHaveValue(/독자 질문 3개/);

    // K4 발행 전 점검: 눌러야만 바뀌고, 되돌리기·그대로 두기
    const text = `대박 인생 맛집이에요!! 줄이 길었어요.\n두 번째 문단은 메뉴 이야기예요. 소금빵이 맛있었어요.\n${'주차는 건물 뒤에 했어요. '.repeat(25)}`;
    await body.fill(text);
    const pre = page.getByRole('region', { name: '발행 전 점검(AI)' });
    await pre.getByRole('button', { name: '고칠 곳 5개 보기' }).click();
    await expect(pre.locator('.prepub-item')).toHaveCount(2);
    // B: 한 줄 신호 + 항목별 통과/수정 필요, 누르면 그 묶음 수정안만
    await expect(pre.locator('.prepub-sig')).toContainText(/통과 \d+수정 필요 \d+/);
    await expect(pre.getByRole('button', { name: /읽기 쉬움\s*수정 필요 2/ })).toBeVisible();
    await expect(pre.locator('.prepub-rows li').filter({ hasText: '경험·정보' })).toContainText('통과');
    await pre.getByRole('button', { name: /읽기 쉬움/ }).click();
    await expect(pre.locator('.prepub-item')).toHaveCount(2);
    await pre.getByRole('button', { name: '수정안 모두 보기' }).click();
    await expect(pre.locator('.prepub-item').nth(1)).toContainText('문장 다듬기'); // 모르는 종류
    await expect(body).toHaveValue(text); // 저절로 바뀌지 않음
    await pre.locator('.prepub-item').first().getByRole('button', { name: '반영' }).click();
    await expect(body).toHaveValue(/^\(고침\) 대박 인생 맛집이에요\. 줄이 길었어요\./);
    await expect(pre).toContainText('1 / 2 봄');
    await pre.locator('.prepub-item').nth(1).getByRole('button', { name: '그대로 두기' }).click();
    await expect(pre).toContainText('2 / 2 봄');
    await noOverflow(page);
    await pre.screenshot({ path: `test-results/k4-prepub-${width}.png` });
    await pre.locator('.prepub-item').first().getByRole('button', { name: '되돌리기' }).click();
    await expect(body).toHaveValue(text);
    // K3 점검: 과장·감탄이 점검 목록에 뜬다
    await expect(page.getByText('과장·감탄 줄이기')).toBeVisible();
    expect(errors).toEqual([]);

    // 다른 사람·로그인 안 한 사람은 못 본다, 잘못 고른 키워드는 400
    const call = (p: Page, path: string, method: string, data?: unknown) => p.evaluate(async ([u, m, d]) => (await fetch(u as string, { method: m as string, ...(d === undefined ? {} : { body: JSON.stringify(d) }) })).status, [path, method, data] as const);
    expect(await call(page, `/api/drafts/${id}/keywords`, 'PUT', { main: '', subs: [] })).toBe(400);
    expect(await call(page, `/api/drafts/${id}/prepub`, 'POST', { body: '짧아' })).toBe(400);
    const other = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const otherPage = await other.newPage();
    await login(otherPage, CODE_D);
    expect(await call(otherPage, `/api/drafts/${id}/keywords`, 'GET')).toBe(404);
    expect(await call(otherPage, `/api/drafts/${id}/keywords`, 'PUT', { main: 'x' })).toBe(404);
    expect(await call(otherPage, `/api/drafts/${id}/prepub`, 'POST', { body: text })).toBe(404);
    await other.close();
    const anon = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const anonPage = await anon.newPage();
    await anonPage.goto('/');
    expect(await call(anonPage, `/api/drafts/${id}/keywords`, 'GET')).toBe(401);
    await anon.close();

    await page.evaluate(async draftId => {
      await fetch('/api/ideas/trend', { method: 'DELETE' });
      await fetch(`/api/drafts/${draftId}`, { method: 'DELETE' });
    }, id);
  });
}
