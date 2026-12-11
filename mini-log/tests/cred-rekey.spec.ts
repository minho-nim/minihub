import { DatabaseSync } from 'node:sqlite';
import { expect, test } from '@playwright/test';
import { rekeySealed, sealWith, unsealWith } from '../functions/_creds';
import { fakeD1 } from './fakeD1';

// CRED_KEY를 나중에 넣어도(2026-12-11 보안 리뷰) 예전 키(MAIL_CRON_TOKEN에서 뽑은 것)로 잠근 연결·알림 키가 계속 풀리고,
// 예약 작업이 한 번 돌면 새 키로 다시 잠가 둔다.
const legacy = { MAIL_CRON_TOKEN: 'cron-token-for-test-0123456789' };
const withKey = { ...legacy, CRED_KEY: Buffer.alloc(32, 9).toString('base64') };
const keyOnly = { CRED_KEY: withKey.CRED_KEY };

function db() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('CREATE TABLE minilog_creds (user TEXT NOT NULL, provider TEXT NOT NULL, login TEXT NOT NULL, secret TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (user, provider))');
  sqlite.exec('CREATE TABLE minilog_keys (name TEXT PRIMARY KEY, pub TEXT NOT NULL, secret TEXT NOT NULL, created_at INTEGER NOT NULL)');
  return { sqlite, d1: fakeD1(sqlite) };
}

test('CRED_KEY를 넣은 뒤에도 예전 키로 잠근 값이 풀린다', async () => {
  const sealed = await sealWith(legacy, 'C:naver', 'app-pass');
  expect(sealed).toMatch(/^v1\./);
  expect(await unsealWith(withKey, 'C:naver', sealed!)).toBe('app-pass');
  expect(await unsealWith(keyOnly, 'C:naver', sealed!)).toBeNull(); // 예전 키 재료가 없으면 못 푼다
  expect(await unsealWith(withKey, 'D:naver', sealed!)).toBeNull(); // 다른 자리로 옮기면 안 풀린다
});

test('예약 작업이 예전 키로 잠근 연결·알림 키를 새 키로 다시 잠근다(한 번만, 못 푸는 것은 그대로)', async () => {
  const { sqlite, d1 } = db();
  const put = sqlite.prepare('INSERT INTO minilog_creds (user, provider, login, secret, updated_at) VALUES (?, ?, ?, ?, 0)');
  put.run('C', 'naver', 'c@naver.com', (await sealWith(legacy, 'C:naver', 'app-pass'))!);
  put.run('D', 'coupang', 'access', (await sealWith(legacy, 'D:coupang', 'coupang-secret'))!);
  put.run('C', 'gmail', 'c@gmail.com', (await sealWith({ CRED_KEY: Buffer.alloc(32, 1).toString('base64') }, 'C:gmail', 'other'))!);
  sqlite.prepare("INSERT INTO minilog_keys (name, pub, secret, created_at) VALUES ('vapid', 'pub', ?, 0)").run((await sealWith(legacy, 'app:vapid', 'vapid-priv'))!);

  expect(await rekeySealed(legacy, d1)).toBe(0); // CRED_KEY가 없으면 아무것도 안 한다
  expect(await rekeySealed(withKey, d1)).toBe(3);
  const secret = (sql: string) => (sqlite.prepare(sql).get() as { secret: string }).secret;
  expect(await unsealWith(keyOnly, 'C:naver', secret("SELECT secret FROM minilog_creds WHERE user = 'C' AND provider = 'naver'"))).toBe('app-pass');
  expect(await unsealWith(keyOnly, 'D:coupang', secret("SELECT secret FROM minilog_creds WHERE user = 'D' AND provider = 'coupang'"))).toBe('coupang-secret');
  expect(await unsealWith(keyOnly, 'app:vapid', secret("SELECT secret FROM minilog_keys WHERE name = 'vapid'"))).toBe('vapid-priv');
  const untouched = secret("SELECT secret FROM minilog_creds WHERE user = 'C' AND provider = 'gmail'");
  expect(await rekeySealed(withKey, d1)).toBe(0); // 두 번째는 할 일 없음
  expect(secret("SELECT secret FROM minilog_creds WHERE user = 'C' AND provider = 'gmail'")).toBe(untouched);
});

test('MAIL_CRON_TOKEN을 나중에 넣어도 USER_CODE_HASHES로 잠근 값이 풀리고 새 키로 옮겨진다', async () => {
  const hashesOnly = { USER_CODE_HASHES: 'C:hash-for-test-0123456789abcdef' };
  const later = { ...hashesOnly, ...legacy };
  const sealed = (await sealWith(hashesOnly, 'C:naver', 'app-pass'))!;
  expect(await unsealWith(later, 'C:naver', sealed)).toBe('app-pass'); // CRED_KEY 없이 토큰만 더해도
  expect(await unsealWith({ ...later, CRED_KEY: withKey.CRED_KEY }, 'C:naver', sealed)).toBe('app-pass');
  const { sqlite, d1 } = db();
  sqlite.prepare("INSERT INTO minilog_creds (user, provider, login, secret, updated_at) VALUES ('C', 'naver', 'c@naver.com', ?, 0)").run(sealed);
  expect(await rekeySealed({ ...later, CRED_KEY: withKey.CRED_KEY }, d1)).toBe(1);
  const moved = (sqlite.prepare("SELECT secret FROM minilog_creds WHERE user = 'C'").get() as { secret: string }).secret;
  expect(await unsealWith(keyOnly, 'C:naver', moved)).toBe('app-pass');
});
