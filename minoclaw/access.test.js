import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { build } from 'esbuild'

// 실제 서버 함수를 같은 메모리 DB에서 실행한다.
const {outputFiles} = await build({
  stdin:{resolveDir:process.cwd(),contents:`
    export { onRequest as gate } from './functions/_middleware'
    export { onRequest as login } from './functions/api/login'
    export { onRequestPost as record } from './functions/api/activity'
    export { loginIdHandler, sha256Hex } from '../shared/server/auth'
    export { sessionFinish } from '../shared/server/passkey'
  `},
  platform:'node',format:'esm',bundle:true,write:false
})
const {gate,login,record,loginIdHandler,sha256Hex,sessionFinish} =
  await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))

test('소유자만 입장하고 중복 기록과 계정 변경을 막는다',async t=>{
  const sql = new DatabaseSync(':memory:')
  t.after(()=>sql.close())
  const DB = {
    prepare(query){
      let args=[]
      return {
        bind(...values){args=values;return this},
        async first(){return sql.prepare(query).get(...args)??null},
        async all(){return {results:sql.prepare(query).all(...args)}},
        async run(){sql.prepare(query).run(...args)}
      }
    },
    batch:statements=>Promise.all(statements.map(s=>s.run()))
  }
  const code='222222222222', other='333333333333'
  const env={DB,USER_CODE_HASHES:'C:'+await sha256Hex(code)+',D:'+await sha256Hex(other)}
  let cookie=''
  function request(path,handler,body,method=body?'POST':'GET'){
    const ctx={env,data:{},request:new Request('https://example.test/'+path,{
      method,headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)
    }),next:()=>handler(ctx)}
    return gate(ctx)
  }
  const asset=()=>request('game.js',()=>new Response('game'))
  assert.equal((await asset()).status,503)
  env.MINOCLAW_OWNER='C'
  assert.equal((await asset()).status,302)
  assert.equal((await request('api/login',login,{code:other})).status,403)
  const ctx={env,request:new Request('https://example.test/')}
  assert.equal((await sessionFinish('minoclaw')(DB,ctx,'D')).status,403)
  const response=await request('api/login',login,{code})
  assert.equal(response.status,200)
  cookie=response.headers.get('set-cookie').split(';')[0]
  assert.equal((await asset()).status,200)
  const credentials={id:'tester',password:crypto.randomUUID()}
  assert.equal((await request('api/login-id',loginIdHandler('minoclaw'),credentials,'PUT')).status,200)
  assert.equal((await request('api/login',login,credentials)).status,200)
  const event={id:crypto.randomUUID(),kind:'scan',forUser:'C'}
  for(let i=0;i<2;i++) assert.equal((await request('api/activity',record,event)).status,200)
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM minoclaw_activity').get().n,1)
  assert.equal((await request('api/activity',record,{...event,forUser:'D'})).status,403)
  env.MINOCLAW_OWNER='D'
  assert.equal((await asset()).status,403)
  assert.equal((await request('api/login',login,credentials)).status,403)
})
