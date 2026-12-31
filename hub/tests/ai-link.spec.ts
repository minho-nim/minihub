import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { CODE_C } from '../playwright.config';

// 시안 4A+4B: Claude 연결(MCP) — 읽기 먼저, 쓰기는 켜야, 지우기 없음 — 과 'AI가 한 일' 되돌리기
const D1_DIR = '.wrangler/test-state/v3/d1/miniflare-D1DatabaseObject';
const openDb = () => new DatabaseSync(`${D1_DIR}/${readdirSync(D1_DIR).find(f => f.endsWith('.sqlite') && f !== 'metadata.sqlite')}`);

test('Claude 연결: 주소 만들기 → 읽기 도구만 → 쓰기 켜면 넣기·제목 바꾸기 → AI가 한 일에서 되돌리기', async ({ page, request }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await page.getByLabel('로그인 코드').fill(CODE_C);
  await page.getByRole('button', { name: '로그인', exact: true }).click();
  await page.getByRole('button', { name: '설정 열기' }).click(); // 설정은 오른쪽 서랍(2026-12-11 시안)
  const panel = page.getByRole('region', { name: 'AI 연결(Claude)' });
  await expect(panel.getByText('아직 연결하지 않았어요')).toBeVisible();
  await panel.getByRole('button', { name: '연결 주소 만들기' }).click();
  const url = await panel.getByRole('textbox', { name: '연결 주소' }).inputValue();
  expect(url).toMatch(/\/mcp\/[A-Za-z0-9_-]{32}$/);
  const token = url.split('/mcp/')[1];
  const db = openDb();
  // 토큰 원문은 DB에 없다(해시만)
  const stored = db.prepare("SELECT token_hash FROM ai_links WHERE user = 'C'").get() as { token_hash: string };
  expect(stored.token_hash).toBe(createHash('sha256').update(token).digest('hex'));
  expect(JSON.stringify(db.prepare('SELECT * FROM ai_links').all())).not.toContain(token);

  // 미니로그 원고·협찬, 미니어리 공간 준비
  const now = Date.now();
  db.prepare("INSERT OR REPLACE INTO minilog_drafts (id, user, title, body, created_at, updated_at) VALUES ('ai-draft-1', 'C', '소금빵집 후기', '본문입니다', ?, ?)").run(now, now);
  db.prepare("INSERT OR REPLACE INTO minilog_drafts (id, user, title, body, created_at, updated_at) VALUES ('ai-draft-d', 'D', 'D의 비밀 원고', '남의 글', ?, ?)").run(now, now);
  db.prepare("INSERT OR REPLACE INTO minilog_campaigns (id, user, brand, title, amount, deadline, status, memo, created_at, updated_at) VALUES ('ai-camp-1', 'C', '카카오', '겨울 담요', 300000, '2026-12-14', 'in_progress', '담당자 010-0000-0000', ?, ?)").run(now, now);
  const space = createHash('sha256').update(CODE_C.replace(/-/g, '')).digest('hex').slice(0, 16);

  let rpcId = 0;
  const rpc = async (method: string, params: Record<string, unknown> = {}, path = url) => {
    const r = await request.post(path, { data: { jsonrpc: '2.0', id: ++rpcId, method, params } });
    return { status: r.status(), body: await r.json().catch(() => null) };
  };
  const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  expect(init.body.result.protocolVersion).toBe('2025-06-18');
  expect(init.body.result.capabilities.tools).toBeTruthy();
  expect((await request.post(url, { data: { jsonrpc: '2.0', method: 'notifications/initialized' } })).status()).toBe(202);

  // 처음에는 읽기 도구만(쓰기 꺼짐), 지우는 도구는 언제나 없다
  let tools = (await rpc('tools/list')).body.result.tools as { name: string; annotations: { readOnlyHint: boolean } }[];
  expect(tools.map(t => t.name).sort()).toEqual(['minially_list_schedules', 'minially_list_tasks', 'minilog_get_draft', 'minilog_list_deadlines', 'minilog_list_drafts']);
  expect(tools.every(t => t.annotations.readOnlyHint)).toBe(true);
  const blocked = (await rpc('tools/call', { name: 'minially_add_schedule', arguments: { title: '몰래 넣기', date: '2026-12-03' } })).body.result;
  expect(blocked.isError).toBe(true);
  expect(blocked.content[0].text).toContain('쓰기 허용이 꺼져 있어요');

  const drafts = (await rpc('tools/call', { name: 'minilog_list_drafts', arguments: {} })).body.result.structuredContent.drafts as { id: string; title: string }[];
  expect(drafts.some(d => d.title === '소금빵집 후기')).toBe(true);
  expect(drafts.some(d => d.id === 'ai-draft-d')).toBe(false); // 남의 원고는 안 보인다
  expect((await rpc('tools/call', { name: 'minilog_get_draft', arguments: { id: 'ai-draft-d' } })).body.result.isError).toBe(true);
  const deadlines = JSON.stringify((await rpc('tools/call', { name: 'minilog_list_deadlines', arguments: {} })).body.result.structuredContent);
  expect(deadlines).toContain('겨울 담요');
  expect(deadlines).not.toContain('300000'); // 금액은 내보내지 않는다
  expect(deadlines).not.toContain('010-');   // 메모(연락처)도

  // 쓰기 켜기 → 넣기·제목 바꾸기
  await panel.getByRole('checkbox', { name: /쓰기 허용/ }).check();
  await expect(panel.getByText('켜짐')).toBeVisible();
  tools = (await rpc('tools/list')).body.result.tools;
  expect(tools.map(t => t.name)).toEqual(expect.arrayContaining(['minially_add_schedule', 'minially_add_task', 'minilog_rename_draft']));
  expect(tools.some(t => /delete|remove/.test(t.name))).toBe(false);
  const added = (await rpc('tools/call', { name: 'minially_add_schedule', arguments: { title: '오사카 여행', date: '2026-12-03', endDate: '2026-12-06' } })).body.result;
  expect(added.isError).toBe(false);
  const schedId = added.structuredContent.id as string;
  const rec = db.prepare("SELECT data FROM sync_records WHERE space = ? AND store = 'schedules' AND id = ?").get(space, schedId) as { data: string };
  expect(JSON.parse(rec.data)).toMatchObject({ title: '오사카 여행', date: '2026-12-03', endDate: '2026-12-06', category: 'personal', completed: false });
  const listed = (await rpc('tools/call', { name: 'minially_list_schedules', arguments: { from: '2026-12-01', to: '2026-12-31' } })).body.result.structuredContent.schedules;
  expect(listed.map((s: { title: string }) => s.title)).toContain('오사카 여행');
  const task = (await rpc('tools/call', { name: 'minially_add_task', arguments: { title: '여권 챙기기', dueDate: '2026-12-02' } })).body.result.structuredContent.id as string;
  expect((await rpc('tools/call', { name: 'minilog_rename_draft', arguments: { id: 'ai-draft-1', title: '줄 서는 소금빵집' } })).body.result.isError).toBe(false);
  expect((db.prepare("SELECT title FROM minilog_drafts WHERE id = 'ai-draft-1'").get() as { title: string }).title).toBe('줄 서는 소금빵집');
  expect((await rpc('tools/call', { name: 'minilog_rename_draft', arguments: { id: 'ai-draft-d', title: '남의 것 바꾸기' } })).body.result.isError).toBe(true);
  // 사람이 그 뒤에 고친 할 일은 되돌리지 않는다
  db.prepare("UPDATE sync_records SET data = json_set(data, '$.title', '여권·지갑 챙기기') WHERE space = ? AND store = 'tasks' AND id = ?").run(space, task);

  // AI가 한 일 → 되돌리기
  await page.reload();
  const done = panel.getByRole('region', { name: 'AI가 한 일' }).or(panel.locator('.ai-done'));
  await expect(done.getByRole('listitem')).toHaveCount(3);
  await expect(done).toContainText("원고 제목 바꿈 · '소금빵집 후기' → '줄 서는 소금빵집'");
  await done.getByRole('button', { name: /되돌리기: 원고 제목 바꿈/ }).click();
  await expect(panel.getByRole('status')).toContainText('되돌렸어요');
  expect((db.prepare("SELECT title FROM minilog_drafts WHERE id = 'ai-draft-1'").get() as { title: string }).title).toBe('소금빵집 후기');
  await done.getByRole('button', { name: /되돌리기: 일정 넣음/ }).click();
  await expect(done.getByRole('button', { name: /되돌리기: 일정 넣음/ })).toHaveCount(0);
  expect((db.prepare("SELECT data FROM sync_records WHERE space = ? AND store = 'schedules' AND id = ?").get(space, schedId) as { data: string | null }).data).toBeNull();
  await done.getByRole('button', { name: /되돌리기: 할 일 넣음/ }).click();
  await expect(panel.getByRole('alert')).toContainText('그 뒤에 사람이 고쳐서');
  expect((db.prepare("SELECT data FROM sync_records WHERE space = ? AND store = 'tasks' AND id = ?").get(space, task) as { data: string }).data).toContain('여권·지갑');
  await expect(done.getByText('되돌림')).toHaveCount(2);

  // 막는 것들: 다른 사이트에서, GET, 끊은 주소
  expect((await request.post(url, { headers: { origin: 'https://evil.example' }, data: { jsonrpc: '2.0', id: 1, method: 'tools/list' } })).status()).toBe(403);
  expect((await request.get(url)).status()).toBe(405);
  expect((await request.post(url.replace(/\/mcp\/.*/, '/mcp'), { headers: { authorization: `Bearer ${token}` }, data: { jsonrpc: '2.0', id: 1, method: 'ping' } })).status()).toBe(200);
  await panel.screenshot({ path: 'test-results/ai-link-1400.png' });
  await page.setViewportSize({ width: 390, height: 900 });
  await expect(page.getByRole('dialog', { name: '설정' })).toBeVisible(); // 휴대폰: 설정 서랍이 아래에서 올라온 그대로
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await panel.screenshot({ path: 'test-results/ai-link-390.png' });
  await panel.getByRole('button', { name: '연결 끊기' }).click();
  await panel.getByRole('group', { name: '연결 끊기 확인' }).getByRole('button', { name: '끊기' }).click();
  await expect(panel.getByText('아직 연결하지 않았어요')).toBeVisible();
  expect((await rpc('tools/list')).status).toBe(401);
  expect(errors).toEqual([]);
  // 다른 시험에 남기지 않는다
  db.exec("DELETE FROM ai_actions; DELETE FROM ai_links; DELETE FROM minilog_drafts WHERE id LIKE 'ai-draft-%'; DELETE FROM minilog_campaigns WHERE id = 'ai-camp-1'");
  db.prepare('DELETE FROM sync_records WHERE space = ? AND id IN (?, ?)').run(space, schedId, task);
  db.close();
});
