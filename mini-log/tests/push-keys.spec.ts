import { expect, test } from '@playwright/test';
import { vapidKeysFor } from '../functions/_brief';
import type { D1Database } from '../../shared/server/d1';

// 아주 작은 가짜 D1: minilog_keys 한 줄만 흉내 낸다
function fakeDb() {
  const rows = new Map<string, { pub: string; secret: string }>();
  const db = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const st = {
        bind(...a: unknown[]) { args = a; return st; },
        async first() { return rows.get('vapid') ?? null; },
        async run() {
          if (/INSERT OR IGNORE/.test(sql) && !rows.has('vapid')) rows.set('vapid', { pub: String(args[0]), secret: String(args[1]) });
          if (/DELETE FROM minilog_keys/.test(sql) && rows.get('vapid')?.secret === args[0]) rows.delete('vapid');
          return {};
        },
      };
      return st;
    },
  };
  return { db: db as unknown as D1Database, rows };
}

test('알림 키: CRED_KEY → MAIL_CRON_TOKEN → USER_CODE_HASHES 순서로 암호화 키를 정해 한 번 만들어 두고, 다음에는 같은 키, 키가 바뀌면 새로 만든다', async () => {
  const env = { CRED_KEY: Buffer.alloc(32, 5).toString('base64') };
  const { db, rows } = fakeDb();
  const a = await vapidKeysFor(env, db);
  expect(a).not.toBeNull();
  expect(Buffer.from(a!.pub.replace(/-/g, '+').replace(/_/g, '/'), 'base64').length).toBe(65);
  expect(rows.get('vapid')!.secret).toMatch(/^v1\./);
  expect(rows.get('vapid')!.secret).not.toContain(a!.priv); // 비밀 키 원문은 DB에 없음
  const b = await vapidKeysFor(env, db);
  expect(b).toEqual(a); // 같은 키를 다시 씀
  expect(await vapidKeysFor({}, fakeDb().db)).toBeNull();
  // 암호화 키가 바뀌어 예전 키를 못 풀면 새 알림 키를 만든다(예전 비밀 키는 다른 키로 안 풀림)
  const changed = await vapidKeysFor({ CRED_KEY: Buffer.alloc(32, 6).toString('base64') }, db);
  expect(changed).not.toBeNull();
  expect(changed!.pub).not.toBe(a!.pub);
  // CRED_KEY가 없어도 운영에 이미 있는 MAIL_CRON_TOKEN에서 키를 뽑아 바로 켤 수 있다(Cloudflare에 따로 넣지 않아도)
  const viaCron = { MAIL_CRON_TOKEN: 'cron-token-for-test-0123456789' };
  const c1 = fakeDb();
  const k1 = await vapidKeysFor(viaCron, c1.db);
  expect(k1).not.toBeNull();
  expect(await vapidKeysFor(viaCron, c1.db)).toEqual(k1);
  expect(await vapidKeysFor({ MAIL_CRON_TOKEN: 'short' }, fakeDb().db)).toBeNull(); // 너무 짧은 값은 쓰지 않음
  // 둘 다 없어도 로그인에 쓰는 USER_CODE_HASHES(운영에 늘 있음)로 바로 켠다(미노피아처럼 따로 설정 없이)
  const viaLogin = { USER_CODE_HASHES: `C:${'a'.repeat(64)},D:${'b'.repeat(64)}` };
  const c2 = fakeDb();
  const k2 = await vapidKeysFor(viaLogin, c2.db);
  expect(k2).not.toBeNull();
  expect(await vapidKeysFor(viaLogin, c2.db)).toEqual(k2);
  expect(c2.rows.get('vapid')!.secret).not.toContain(k2!.priv);
});
