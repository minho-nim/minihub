import { test, expect } from '@playwright/test';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { startSession, sessionFor } from '../../shared/server/auth';
import { ensureHubSchema } from '../../shared/server/schema';
import type { D1Database } from '../../shared/server/d1';
import { issueForLog, logBridge } from '../../shared/server/minilogBridge';

test('허브에서 미니로그로만, 요청한 브라우저에서 한 번만 로그인', async () => {
  const sql = new DatabaseSync(':memory:');
  const prepare = (q:string, ...params:SQLInputValue[]) => ({
    bind: (...values:SQLInputValue[]) => prepare(q,...values),
    first: async () => sql.prepare(q).get(...params),
    run: async () => sql.prepare(q).run(...params),
    all: async () => ({results:sql.prepare(q).all(...params)})
  });
  const DB = {prepare, batch: async (items:ReturnType<typeof prepare>[]) => Promise.all(items.map(i=>i.all()))} as unknown as D1Database;
  await ensureHubSchema(DB);
  const hub='https://minihub.pages.dev', log='https://mini-log.pages.dev';
  const ctx=(site:string,body:unknown,cookie='',origin=site)=>({
    request:new Request(site+'/',{method:'POST',body:JSON.stringify(body),headers:{cookie,origin,'Content-Type':'application/json'}}),env:{DB}
  });
  const cookie=(r:Response)=>r.headers.getSetCookie()[0].split(';')[0];
  const session=cookie(await startSession(DB,ctx(hub,{}).request,'C','hub'));
  const flow=await logBridge(ctx(log,{action:'start'}));
  const {challenge}=await flow.json();
  expect(await (await issueForLog(ctx(hub,{challenge}))).json()).toEqual({code:null});
  expect((await issueForLog(ctx(hub,{challenge},session,log))).status).toBe(403);
  const issue=async()=>({action:'finish',code:(await (await issueForLog(ctx(hub,{challenge},session))).json()).code});
  const grant=await issue();
  expect((await logBridge(ctx(log,grant))).status).toBe(403);
  const other=cookie(await logBridge(ctx(log,{action:'start'})));
  expect((await logBridge(ctx(log,grant,other))).status).toBe(403);
  const finish=await logBridge(ctx(log,grant,cookie(flow)));
  expect(finish.status).toBe(200);
  expect((await sessionFor(ctx(log,{},cookie(finish)).request,DB,'minilog'))?.user).toBe('C');
  expect((await logBridge(ctx(log,grant,cookie(flow)))).status).toBe(403);
  const d=cookie(await startSession(DB,ctx(log,{}).request,'D','minilog'));
  expect((await logBridge(ctx(log,await issue(),cookie(flow)+'; '+d))).status).toBe(409);
  const expired=await issue();
  sql.exec('UPDATE hub_minilog_grants SET expires=0');
  expect((await logBridge(ctx(log,expired,cookie(flow)))).status).toBe(403);
  sql.close();
});
