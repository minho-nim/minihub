import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { CODE_C } from '../playwright.config';

const D1_DIR = '.wrangler/test-state/v3/d1/miniflare-D1DatabaseObject';

for (const width of [1400, 390]) test(`도우미 사용(3A+3B, ${width}px): 사람별 표·기능별 막대·한 줄 평, 지난달로 바꾸기, 숫자만`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await page.getByLabel('로그인 코드').fill(CODE_C);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await expect(page.locator('.scope')).toBeVisible();
  const file = readdirSync(D1_DIR).find(f => f.endsWith('.sqlite') && f !== 'metadata.sqlite')!;
  const db = new DatabaseSync(`${D1_DIR}/${file}`);
  const now = Date.now();
  db.exec("DELETE FROM ai_usage WHERE task IN ('reply_drafts', 'newsletter', 'style_refine')");
  const insert = db.prepare("INSERT INTO ai_usage (user, app, model, task, input_tokens, output_tokens, status, error_code, created_at) VALUES (?, 'minilog', 'm', ?, 1, 1, ?, NULL, ?)");
  for (let i = 0; i < 4; i++) insert.run('C', 'reply_drafts', 'ok', now);
  insert.run('D', 'reply_drafts', 'ok', now);
  insert.run('D', 'reply_drafts', 'error', now); // 실패는 세지 않는다
  insert.run('C', 'newsletter', 'ok', now);
  insert.run('D', 'style_refine', 'ok', now - 40 * 86400000); // 지난달 이전(지난달 칸에도 안 들어갈 수 있음)
  // 미니어리 동기화 공간: 로그인 코드 해시 앞 16자리(기간 일정 2개 + 하루 일정 1개)
  db.exec('CREATE TABLE IF NOT EXISTS sync_records (space TEXT NOT NULL, store TEXT NOT NULL, id TEXT NOT NULL, data TEXT, seq INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (space, store, id))');
  const space = createHash('sha256').update(CODE_C.replace(/-/g, '')).digest('hex').slice(0, 16);
  const month = new Date(now + 9 * 3600000).toISOString().slice(0, 7);
  const rec = db.prepare("INSERT OR REPLACE INTO sync_records (space, store, id, data, seq, updated_at) VALUES (?, 'schedules', ?, ?, 1, ?)");
  rec.run(space, 'p1', JSON.stringify({ id: 'p1', title: '여행', date: `${month}-03`, endDate: `${month}-06` }), now);
  rec.run(space, 'p2', JSON.stringify({ id: 'p2', title: '출장', date: `${month}-10`, endDate: `${month}-11` }), now);
  rec.run(space, 'd1', JSON.stringify({ id: 'd1', title: '치과', date: `${month}-12` }), now);
  db.close();
  await page.reload();
  await page.getByRole('navigation', { name: '미니허브 메뉴' }).getByRole('link', { name: '비교' }).click(); // 도우미 사용은 '비교' 보기
  const sec = page.getByRole('region', { name: '도우미 사용' });
  const table = sec.getByRole('table');
  await expect(table.getByRole('row', { name: /답글 초안 미니로그 4 1/ })).toBeVisible();
  await expect(table.getByRole('row', { name: /이달의 소식 미니로그 1 0/ })).toBeVisible();
  await expect(table.getByRole('row', { name: /기간 일정 미니어리 2 0/ })).toBeVisible();
  await expect(sec.getByRole('note')).toHaveText('답글 초안을(를) 가장 많이 썼어요(5번). 사용자 C이(가) 사용자 D보다 4배 많이 썼어요.');
  await expect(sec.getByRole('list').getByRole('listitem').filter({ hasText: '답글 초안' })).toContainText('5');
  // 지난달로 바꾸면 이번 달 숫자는 빠진다
  await sec.getByRole('radio', { name: /지난달/ }).click();
  await expect(table.getByRole('row', { name: /답글 초안 미니로그 0 0/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // 숫자만: 일정 제목은 내려오지 않는다
  const overview = await page.evaluate(async () => JSON.stringify(await (await fetch('/api/overview')).json()));
  expect(overview).not.toContain('여행');
  expect(overview).not.toContain('치과');
  expect(errors).toEqual([]);
  await sec.screenshot({ path: `test-results/helpers-${width}.png` });
  // 다른 시험(사용량 합계)에 영향이 없게 넣은 기록을 지운다
  const db2 = new DatabaseSync(`${D1_DIR}/${file}`);
  db2.exec("DELETE FROM ai_usage WHERE task IN ('reply_drafts', 'newsletter', 'style_refine')");
  db2.prepare('DELETE FROM sync_records WHERE space = ?').run(space);
  db2.close();
});
