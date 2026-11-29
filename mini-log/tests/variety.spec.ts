import { expect, test } from '@playwright/test';
import { CODE_C } from '../playwright.config';
import { login } from './helpers';
import { firstSentence, mostSimilar, overlap, pickVariety, repeatedPhrases, varietyBlock } from '../functions/_variety';

test('원고 차별성 규칙: 최근 3편에 쓴 방식은 피하고, 첫 문장·되풀이 표현을 피할 것으로 넘기고, 겹침을 잰다', () => {
  // 최근 3편에 쓴 시작·전개·마무리는 다시 고르지 않는다(어떤 난수든)
  for (const r of [0, 0.3, 0.6, 0.99]) {
    const v = pickVariety([{ o: 'scene', f: 'time', c: 'revisit' }, { o: 'verdict', f: 'rank', c: 'tip' }, { o: 'question', f: 'compare', c: 'who' }], { rand: () => r });
    expect(['scene', 'verdict', 'question']).not.toContain(v.o);
    expect(['time', 'rank', 'compare']).not.toContain(v.f);
    expect(['revisit', 'tip', 'who']).not.toContain(v.c);
  }
  // 직접 고른 전개는 그대로
  expect(pickVariety([], { flow: 'qna' }).f).toBe('qna');

  expect(firstSentence('[사진 1]\n\n토요일 아침 성수동 골목은 조용했어요. 그리고')).toBe('토요일 아침 성수동 골목은 조용했어요.');
  const bodies = ['분위기가 정말 좋았어요 커피도', '여기는 분위기가 정말 좋았어요 다음에', '역시 분위기가 정말 좋았어요', '전혀 다른 글'];
  expect(repeatedPhrases(bodies)).toContain('분위기가 정말 좋았어요');
  expect(overlap('가 나 다 라 마', '가 나 다 라 마')).toBe(1);
  expect(overlap('가 나 다 라', '바 사 아 자')).toBe(0);
  expect(mostSimilar('가 나 다 라 마 바', [{ id: '1', title: '비슷한 글', body: '가 나 다 라 마 바', variety: null }])).toMatchObject({ title: '비슷한 글', percent: 100 });

  const block = varietyBlock({ o: 'scene', f: 'qna', c: 'tip' }, [{ id: '1', title: 't', body: '오늘도 성수 카페에 다녀왔어요. 좋았어요.', variety: null }], false);
  expect(block).toContain('- 시작: 그날 본 장면 하나');
  expect(block).toContain('- 전개: 독자가 물을 법한 질문');
  expect(block).toContain('오늘도 성수 카페에 다녀왔어요.');
  // 홈피드형은 시작·마무리를 구조가 정하므로 전개만
  expect(varietyBlock({ o: 'scene', f: 'qna', c: 'tip' }, [], true)).not.toContain('- 시작');
});

test('AI 초안: 글 전개를 고르면 그 방식으로, 자동이면 글마다 다른 방식으로 쓰고 이번 방식·겹침을 알려 준다', async ({ page }) => {
  await login(page, CODE_C);
  await page.getByRole('button', { name: '새 원고' }).click();
  await page.getByLabel(/직접 겪은 내용/).first().fill('다양성시험 토요일에 동네 빵집에 갔어요. 소금빵이 따뜻했어요.');
  await page.getByLabel('글 전개').selectOption('qna');
  await page.getByRole('button', { name: 'AI로 초안 만들기' }).click();
  await expect(page.getByLabel('본문')).toHaveValue(/\(방식: 독자가 물을 법한 질문/);
  await expect(page.getByRole('status').filter({ hasText: '이번 초안:' })).toContainText('묻고 답하기');
  const first = await page.evaluate(() => location.hash.split('/')[1]);

  // 두 번째 원고(자동): 바로 전 글의 전개는 피하고, 최근 원고의 첫 문장을 피하게 한다
  await page.getByRole('button', { name: '새 원고' }).click();
  // 새 원고 화면이 열린 뒤에 적는다(느린 기기에서 앞 원고 칸에 적히지 않게)
  await page.waitForFunction(id => { const now = location.hash.split('/')[1]; return !!now && now !== id; }, first);
  await expect(page.getByLabel('본문')).toHaveValue('');
  await page.getByLabel(/직접 겪은 내용/).first().fill('다양성시험 일요일에 카페에 갔어요. 라떼가 고소했어요.');
  await expect(page.getByLabel('글 전개')).toHaveValue('auto');
  await page.getByRole('button', { name: 'AI로 초안 만들기' }).click();
  await expect(page.getByLabel('본문')).toHaveValue(/\(첫 문장 피함\)/);
  await expect(page.getByLabel('본문')).not.toHaveValue(/\(방식: 독자가 물을 법한 질문/);
  await expect(page.getByRole('status').filter({ hasText: '이번 초안:' })).not.toContainText('묻고 답하기');
  // 같은 전개로 다시 쓰면 앞 원고와 거의 같아져 겹침을 알려 준다
  page.once('dialog', d => { void d.accept(); });
  await page.getByLabel('글 전개').selectOption('qna');
  await page.getByRole('button', { name: 'AI로 초안 만들기' }).click();
  await expect(page.getByRole('status').filter({ hasText: '겹쳐요' })).toBeVisible();
  const second = await page.evaluate(() => location.hash.split('/')[1]);
  await page.evaluate(async ids => { for (const id of ids) await fetch(`/api/drafts/${id}`, { method: 'DELETE' }); }, [first, second]);
});
