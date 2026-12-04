// 체험단 자동 담기(시안 2 · 2026-12-04 소유자 요청 "사람 손 덜 타게"): 아침 예약 작업이 내 조건에 맞는 새 공고를 '관심'에 담는다. 신청은 사람이 한다.
import { expect, test } from '@playwright/test';
import { fakeD1 } from './fakeD1';
import { ensureHubSchema } from '../../shared/server/schema';
import { autoPick, buildBrief } from '../functions/_brief';
import { listCampaigns } from '../functions/_campaigns';
import { readAutoPick } from '../src/campaignRules';
import { CODE_C } from '../playwright.config';
import { login } from './helpers';

const item = (id: string, brand: string, days: number | null, seen: number) => ({ source: 'dinnerqueen', from: '디너의여왕', id, url: `https://dinnerqueen.net/taste/${id}`, title: `[서울 성수] ${brand}`, brand, region: '서울 성수', provided: '2인 식사', tags: ['방문'], days_left: days, applied: 1, quota: 5, seen_at: seen });

test('설정 값: 없으면 켬·하루 5개, 허용하지 않는 개수는 5개', () => {
  expect(readAutoPick(null)).toEqual({ on: true, per_day: 5 });
  expect(readAutoPick({ on: false, per_day: 10 })).toEqual({ on: false, per_day: 10 });
  expect(readAutoPick({ on: 'x', per_day: 99 })).toEqual({ on: true, per_day: 5 });
});

test('아침 자동 담기: 조건에 맞는 새 공고만 하루 개수까지, 마감 임박·제외 품목은 빼고, 두 번 돌아도 겹치지 않고, 뺀 공고는 다시 안 담음', async () => {
  const db = fakeD1();
  await ensureHubSchema(db);
  const now = Date.parse('2026-12-04T23:31:00Z'); // 한국 12월 5일 8:31
  const items = [item('1', '구름베이커리', 5, now - 3600000), item('2', '뚝섬 파스타', 2, now - 3600000), item('3', '성수 술집', 7, now - 3600000),
    item('4', '왕십리 카페', null, now - 3600000), item('5', '지난 공고', 9, 0), item('6', '성수 떡집', 4, now - 3600000)];
  await db.prepare('INSERT INTO minilog_feed (source, items, fetched_at) VALUES (?, ?, ?)').bind('dinnerqueen', JSON.stringify(items), now).run();
  // 조건을 정하지 않았으면 담지 않는다
  expect(await autoPick(db, 'C', now)).toBe(0);
  await db.prepare("INSERT INTO minilog_prefs (user, structure, campaign_finder, campaign_excludes, campaign_auto, updated_at) VALUES ('C', 'basic', ?, ?, ?, 1)")
    .bind(JSON.stringify({ region: '성수', topic: '' }), JSON.stringify({ groups: [], words: ['술집'] }), JSON.stringify({ on: true, per_day: 3 })).run();
  expect(await autoPick(db, 'C', now)).toBe(3);
  const { campaigns } = await listCampaigns(db, 'C');
  // 마감 2일(2)·제외 품목(3)·처음 읽은 목록(5)은 빠지고, 하루 3개까지
  expect(campaigns.map(c => c.brand).sort()).toEqual(['구름베이커리', '성수 떡집', '왕십리 카페']);
  expect(campaigns.every(c => c.auto && c.status === 'interested' && c.source_url.startsWith('https://'))).toBe(true);
  expect(campaigns.find(c => c.brand === '구름베이커리')?.apply_by).toBe('2026-12-10');
  // 같은 날 또 불려도 더 담지 않는다
  expect(await autoPick(db, 'C', now + 60000)).toBe(0);
  const brief = await buildBrief(db, 'C', now);
  expect(brief.items.find(i => i.kind === 'feed')).toMatchObject({ title: '공고 3개를 관심에 담아 뒀어요', target: 'campaigns' });
  // 사람이 빼면 다음 날에도 다시 담지 않는다, 끄면 담지 않는다
  await db.prepare("DELETE FROM minilog_campaigns WHERE user = 'C' AND brand = '구름베이커리'").run();
  await db.prepare('UPDATE minilog_feed SET items = ?').bind(JSON.stringify(items.map(i => ({ ...i, seen_at: i.seen_at ? now + 86400000 - 3600000 : 0 })))).run();
  expect(await autoPick(db, 'C', now + 86400000)).toBe(0);
  await db.prepare("UPDATE minilog_prefs SET campaign_auto = ? WHERE user = 'C'").bind(JSON.stringify({ on: false, per_day: 3 })).run();
  expect(await autoPick(db, 'C', now + 2 * 86400000)).toBe(0);
  // 다른 사람 것은 건드리지 않는다
  expect((await listCampaigns(db, 'D')).campaigns).toEqual([]);
});

test('협찬 화면: 자동 담기 켜기·하루 개수는 계정에 저장되고 다시 열어도 그대로', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await login(page, CODE_C);
  await page.getByRole('button', { name: '협찬', exact: true }).click();
  await page.getByRole('tab', { name: '관심·신청' }).click();
  const finder = page.locator('details.finder');
  if (!(await finder.evaluate(e => (e as HTMLDetailsElement).open))) await finder.locator('> summary').click();
  const box = page.getByRole('group', { name: '자동 담기' });
  await expect(box.getByRole('checkbox')).toBeChecked();
  await box.getByLabel('하루에 담을 공고 수').selectOption('10');
  await box.getByRole('checkbox').uncheck();
  await expect.poll(async () => (await page.evaluate(async () => (await (await fetch('/api/campaigns/plan')).json()).auto))).toEqual({ on: false, per_day: 10 });
  await page.reload();
  await page.getByRole('button', { name: '협찬', exact: true }).click();
  await page.getByRole('tab', { name: '관심·신청' }).click();
  if (!(await finder.evaluate(e => (e as HTMLDetailsElement).open))) await finder.locator('> summary').click();
  await expect(box.getByRole('checkbox')).not.toBeChecked();
  await expect(box.getByLabel('하루에 담을 공고 수')).toHaveValue('10');
  expect((await page.request.put('/api/campaigns/plan', { data: { auto: { on: true, per_day: 7 } }, headers: { origin: new URL(page.url()).origin } })).status()).toBe(400);
  await page.evaluate(async () => { await fetch('/api/campaigns/plan', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ auto: { on: true, per_day: 5 } }) }); });
  expect(errors).toEqual([]);
});
