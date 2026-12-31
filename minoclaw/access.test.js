import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { build } from 'esbuild'

// 실제 서버 함수를 같은 메모리 DB에서 실행한다.
const {outputFiles} = await build({
  stdin:{resolveDir:process.cwd(),contents:`
    export { progress as bindProgress } from './src/progress'
    export { readings, withSeoulSky } from './src/sky'
    export { onRequest as studio } from './functions/api/studio'
    export { onRequest as plush } from './functions/api/plush'
    export { onRequest as progress } from './functions/api/progress'
    export { onRequest as rooms } from './functions/api/rooms'
    export { onRequest as trialRooms } from './functions/api/trial-rooms'
    export { sampleBudget } from './src/rooms'
    export { onRequest as gate } from './functions/_middleware'
    export { onRequestGet as me } from './functions/api/me'
    export { onRequest as logout } from './functions/api/logout'
    export { onRequest as login } from './functions/api/login'
    export { onRequestPost as record } from './functions/api/activity'
    export { loginIdHandler, sha256Hex } from '../shared/server/auth'
    export { sessionFinish } from '../shared/server/passkey'
  `},
  platform:'node',format:'esm',bundle:true,write:false
})
const {readings,withSeoulSky,bindProgress,sampleBudget,rooms,trialRooms,studio,plush,progress,gate,login,logout,me,record,loginIdHandler,sha256Hex,sessionFinish} =
  await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))

test('C와 D 모두 로그인하며 다른 계정의 기록과 중복 전송을 막는다',async t=>{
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
      method,headers:{cookie,origin:'https://example.test','content-type':'application/json','content-length':String(JSON.stringify(body)?.length||0)},body:JSON.stringify(body)
    }),next:()=>handler(ctx)}
    return gate(ctx)
  }
  const signIn=(path='signin')=>request(path,()=>new Response('signin'))
  assert.equal((await signIn()).status,200)
  const asset=()=>request('game.js',()=>new Response('game'))
  for(const path of ['icon.svg','icon-180.png','icon-192.png','icon-512.png','manifest.webmanifest'])
    assert.equal((await request(path,()=>new Response('icon'))).status,200)
  for(const path of ['samples/1.webp','portraits/0.webp','turns/0.webp','turns/prev-0.webp','turns/ref-0.svg','turns/ganadi-white.webp','turns/Chibimon.png','turns/cloth-16.webp'])assert.equal((await request(path,()=>assert.fail(path))).status,302)
  const preview=()=>request('preview',()=>new Response('gallery'))
  const redirect=await preview()
  assert.equal(redirect.status,302)
  assert.equal(redirect.headers.get('location'),'/signin?view=preview')
  assert.equal((await request('preview.html',()=>assert.fail())).status,302)
  const trial=await request('try',()=>new Response('trial'))
  assert.equal(trial.status,200)
  assert.match(trial.headers.get('content-security-policy'),/connect-src 'none'/)
  assert.equal(trial.headers.has('set-cookie'),false)
  assert.match(trial.headers.get('cache-control'),/no-store/)
  for(const [ext,type] of [['js','application/javascript'],['woff2','font/woff2'],['webp','image/webp']]){
    const path='trial-0123456789abcdefabcd.'+ext
    for(const method of ['GET','HEAD']){
      const file=await request(path,()=>new Response(null,{headers:{'Content-Type':type}}),undefined,method)
      assert.equal(file.status,200)
      assert.equal(file.headers.get('cache-control'),'private, max-age=31536000, immutable')
      assert.equal(file.headers.get('x-content-type-options'),'nosniff')
    }
    const fallback=await request(path,()=>new Response('private',{headers:{'Content-Type':'text/html'}}))
    assert.equal(fallback.status,404)
    assert.equal(await fallback.text(),'')
    assert.equal((await request(path,()=>assert.fail(),undefined,'POST')).status,302)
    for(const invalid of [path+'/extra',path+'.map',path.replace('012','x')])
      assert.equal((await request(invalid,()=>assert.fail(invalid))).status,302)
  }
  for(const path of ['api/me','api/progress','api/studio','api/plush','api/activity','api/rooms']){
    for(const method of ['GET','POST','PUT']){
      assert.equal((await request(path,()=>assert.fail(path),undefined,method)).status,401)
    }
  }
  for(const path of ['','try/extra','boot.js','segment-test.js','try.html','props-12345678.png','props-extra-12345678.webp']){
    assert.equal((await request(path,()=>assert.fail(path))).status,302)
  }
  assert.equal((await asset()).status,302)
  assert.equal((await request('api/login',login,{code:'444444444444'})).status,401)
  const ctx={env,request:new Request('https://example.test/')}
  assert.equal((await sessionFinish('minoclaw')(DB,ctx,'D')).status,200)
  const response=await request('api/login',login,{code})
  assert.equal(response.status,200)
  cookie=response.headers.get('set-cookie').split(';')[0]
  assert.equal((await asset()).status,200)
  const persistent=resp=>['Max-Age=34560000','Secure','HttpOnly','SameSite=Lax','Path=/'].every(part=>resp.headers.get('set-cookie')?.includes(part))
  assert.ok(persistent(response))
  for(const path of ['signin','signin/','signin.html','signin?next=https://example.org']){
    const resume=await signIn(path)
    assert.equal(resume.status,302)
    assert.equal(resume.headers.get('location'),'/')
    assert.match(resume.headers.get('cache-control'),/no-store/)
  }
  assert.equal((await signIn('signin?view=preview')).headers.get('location'),'/preview')
  sql.prepare('UPDATE hub_sessions SET expires_at = ?').run(Date.now()+3600000)
  const renewed=await request('api/me',me)
  assert.ok(persistent(renewed))
  assert.equal((await renewed.json()).user,'C')
  assert.equal((await request('api/me',me)).headers.has('set-cookie'),false)
  const page=await preview()
  assert.equal(page.status,200)
  assert.match(page.headers.get('cache-control'),/private, no-store/)
  const credentials={id:'tester',password:crypto.randomUUID()}
  assert.equal((await request('api/login-id',loginIdHandler('minoclaw'),credentials,'PUT')).status,200)
  assert.equal((await request('api/login',login,credentials)).status,200)
  const event={id:crypto.randomUUID(),kind:'scan',forUser:'C'}
  for(let i=0;i<2;i++) assert.equal((await request('api/activity',record,event)).status,200)
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM minoclaw_activity').get().n,1)
  assert.equal((await request('api/activity',record,{...event,forUser:'D'})).status,403)
  const state={points:40,selected:1,owned:[0,1],collection:[['기념 인형',2]],skins:[0],lighting:0}
  const put=(body)=>request('api/progress',progress,body,'PUT')
  const save={state,revision:0,forUser:'C'}
  assert.equal((await put({...save,forUser:'D'})).status,403)
  assert.equal((await put({...save,state:{...state,points:-1}})).status,400)
  assert.equal((await put({...save,state:{...state,selected:2}})).status,400)
  assert.equal((await put({...save,state:{...state,collection:[['<img>',1]]}})).status,400)
  assert.equal((await put({...save,state:{...state,photo:'local only'}})).status,200)
  assert.equal((await put(save)).status,409)
  assert.deepEqual((await (await request('api/progress',progress)).json()).state,state)
  assert.equal((await put({...save,revision:1})).status,200)
  assert.equal((await put({...save,revision:1})).status,409)
  const shelfState={...state,shelves:[0,-1,-1,-1,0,...Array(15).fill(-1)]}
  for(const shelves of [[1,-1,-1,-1,-1,-1],[0,0,0,-1,-1,-1],[0],['0',-1,-1,-1,-1,-1]]){
    assert.equal((await put({...save,revision:2,state:{...state,shelves:shelves.length===6?shelves.concat(Array(14).fill(-1)):shelves}})).status,400)
  }
  assert.equal((await put({...save,revision:2,state:shelfState})).status,200)
  assert.deepEqual((await (await request('api/progress',progress)).json()).state,shelfState)
  const path='api/studio?user=C&id='+crypto.randomUUID()
  const design={name:'인형',amount:.071,rank:1,volume:1,src:'data:image/webp;base64,YQ==',mask:'data:image/png;base64,Yg=='}
  assert.equal((await request(path,studio,{...design,mask:'https://example.test'},'PUT')).status,400)
  assert.equal((await request(path,studio,design,'PUT')).status,200)
  assert.equal((await (await request(path,studio)).json()).src,design.src)
  const firstSession=cookie
  const second=await request('api/login',login,{code:other})
  assert.equal(second.status,200)
  cookie=second.headers.get('set-cookie').split(';')[0]
  assert.equal((await asset()).status,200)
  assert.equal((await request(path,studio)).status,403)
  assert.equal((await request(path,studio,undefined,'DELETE')).status,403)
  assert.equal((await request(path.replace('user=C','user=D'),studio)).status,404)
  assert.equal((await request('api/activity',record,event)).status,403)
  assert.equal((await request('api/activity',record,{...event,forUser:'D'})).status,200)
  assert.equal((await put(save)).status,403)
  assert.equal((await (await request('api/progress',progress)).json()).state,null)
  assert.equal((await put({...save,forUser:'D'})).status,200)
  const rows=sql.prepare('SELECT user FROM minoclaw_activity ORDER BY user').all()
  assert.deepEqual(rows.map(row=>row.user),['C','D'])
  const secondId={id:'tester2',password:crypto.randomUUID()}
  assert.equal((await request('api/login-id',loginIdHandler('minoclaw'),secondId,'PUT')).status,200)
  for(const [body,user] of [[credentials,'C'],[secondId,'D']]){
    const result=await request('api/login',login,body)
    assert.equal((await result.json()).user,user)
  }
  assert.equal((await request('api/logout',logout)).status,405)
  const ended=await request('api/logout',logout,{})
  assert.equal(ended.status,200)
  assert.match(ended.headers.get('set-cookie'),/max-age=0/i)
  assert.equal((await asset()).status,302)
  assert.equal((await request('api/progress',progress)).status,401)
  assert.equal((await signIn()).status,200)
  cookie=firstSession
  assert.equal((await signIn()).status,302)
  assert.equal((await asset()).status,200)
  assert.equal((await (await request('api/progress',progress)).json()).user,'C')
  sql.exec('UPDATE hub_sessions SET expires_at = 0')
  assert.equal((await signIn()).status,200)
  assert.equal((await request('api/me',me)).status,401)
})

test('전신 만들기는 세션에 해당하는 키만 쓰고 선택한 확대 사진만 추가한다',async t=>{
  const env={GEMINI_KEY_C:'test-c',DB:{prepare:()=>({bind:()=>({run:async()=>{}})})}}
  const url='https://example.test/api/plush'
  function run(user,body,origin='https://example.test'){
    const text=JSON.stringify(body)
    return plush({env,data:{session:{user}},request:new Request(url,{method:body?'POST':'GET',
      headers:{origin,'content-type':'application/json','content-length':String(text?.length||0)},body:text})})
  }
  assert.deepEqual(await (await run('D')).json(),{user:'D',ready:false})
  assert.equal((await run('D',{forUser:'D'})).status,409)
  assert.equal((await run('C',{forUser:'D'})).status,403)
  assert.equal((await run('C',{forUser:'C'},'https://other.test')).status,403)
  assert.equal((await run('C',{forUser:'C'})).status,400)
  env.GEMINI_KEY_D='test-d'
  const keys=[]
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    keys.push(init.headers['x-goog-api-key'])
    const body=JSON.parse(init.body)
    assert.equal(body.contents[0].parts.length,[3,3,4,4,6][keys.length-1])
    if(keys.length===5){
      const parts=body.contents[0].parts
      assert.deepEqual(parts.slice(0,5).map(part=>part.inline_data.data),[png(512),png(384),png(384),png(256),png(512)])
      assert.match(parts.at(-1).text,/3번 이미지는 캐릭터 원화/)
      assert.match(parts.at(-1).text,/1번 원본이 우선이다/)
      assert.match(parts.at(-1).text,/5번 이미지는 수정할 이전 시안/)
      assert.match(parts.at(-1).text,/귀 끝만 둥글게/)
    }
    const prompt=body.contents[0].parts.at(-1).text
    assert.ok(prompt.includes(keys.length===3?'평면 그림':'실물 인형'))
    assert.ok(body.generationConfig.responseModalities.includes('IMAGE'))
    return Response.json({candidates:[{content:{parts:[{inlineData:{mimeType:'image/png',data:'sample'}}]}}]})
  })
  const png=size=>{
    const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAAAAAAA','base64')
    bytes.writeUInt32BE(size,16);bytes.writeUInt32BE(size,20)
    return bytes.toString('base64')
  }
  for(const user of ['C','D']){
    const result=await run(user,{forUser:user,subject:png(512),style:png(384)})
    assert.deepEqual(await result.json(),{image:{mimeType:'image/png',data:'sample'}})
  }
  const base={forUser:'C',subject:png(512),style:png(384)}
  assert.equal((await run('C',{...base,detail:png(512)})).status,400)
  assert.equal((await run('C',{...base,sourceKind:'invalid'})).status,400)
  assert.equal((await run('C',{...base,sourceKind:'drawing',detail:png(256)})).status,200)
  assert.equal((await run('C',{...base,reference:png(256)})).status,400)
  assert.equal((await run('C',{...base,previous:png(512)})).status,400)
  assert.equal((await run('C',{...base,instructions:'가'.repeat(361)})).status,400)
  assert.equal((await run('C',{...base,reference:png(384)})).status,200)
  assert.equal((await run('C',{...base,reference:png(384),previous:png(512),detail:png(256),instructions:'귀 끝만 둥글게'})).status,200)
  assert.deepEqual(keys,['test-c','test-d','test-c','test-c','test-c'])
})

test('체험용 서울 날씨에는 현재 및 그 이후의 숫자 예보만 담는다',()=>{
 const current={time:900,weather_code:53,cloud_cover:71,precipitation:.25}
 const hourly={time:[0,3600,7200,10800],weather_code:[1,61,0,'<script>'],cloud_cover:[2,92,0,10],precipitation:[0,3,0,0]}
 assert.deepEqual(readings({current,hourly}),[[900,53,71,1],[3600,61,92,3],[7200,0,0,0]])
})

test('서울 예보는 Workers에서 지원하는 방식으로 요청하며 리디렉션은 따라가지 않는다',async t=>{
 const rows={current:{time:100,weather_code:71,cloud_cover:80,precipitation:1},hourly:{time:[]}}
 const seen=[]
 const native=globalThis.HTMLRewriter
 t.after(()=>{if(native)globalThis.HTMLRewriter=native;else delete globalThis.HTMLRewriter})
 globalThis.HTMLRewriter=class {
  on(selector,handler){this.handler=handler;return this}
  transform(response){
   this.handler.element({setAttribute:(key,value)=>response.headers.set(key,value)})
   return response
  }
 }
 const call=t.mock.method(globalThis,'fetch',async(url,init)=>{
  seen.push([new URL(url).hostname,init.redirect])
  return new Response(JSON.stringify(rows))
 })
 const page=()=>new Response('<div id="sky"></div>',{headers:{'content-type':'text/html'}})
 const result=await withSeoulSky(page())
 assert.deepEqual(seen,[['api.open-meteo.com','manual']])
 assert.equal(result.headers.get('data-seoul'),'[[100,71,80,4]]')
 const deferred=Promise.withResolvers()
 call.mock.mockImplementation(()=>deferred.promise)
 let write
 globalThis.HTMLRewriter=class {
  on(selector,handler){assert.equal(selector,'#trialForecast');this.handler=handler;return this}
  transform(response){
   write=this.handler.element({setAttribute:(key,value)=>response.headers.set(key,value)})
   return response
  }
 }
 const guest=page()
 const opened=withSeoulSky(guest,true)
 await Promise.resolve()
 assert.ok(write)
 assert.equal(guest.headers.has('data-seoul'),false)
 deferred.resolve(Response.json(rows))
 assert.equal(await opened,guest)
 await write
 assert.equal(guest.headers.get('data-seoul'),'[[100,71,80,4]]')
 call.mock.mockImplementation(async()=>new Response('',{status:302}))
 const original=page()
 assert.equal(await withSeoulSky(original),original)
 call.mock.mockImplementation(async()=>{throw Error('offline')})
 assert.equal(await withSeoulSky(original),original)
})

import {readFileSync} from 'node:fs'
import {trialDocument} from './trial-entry.js'
test('체험판은 게임 실행 전부터 로고와 로그인·초기화를 표시한다',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
 const page=trialDocument(html,'/trial-a.js','/trial-b.woff2')
 assert.match(page,/<header inert>.*Mino<span>Claw<\/span><small>체험<\/small>/s)
 assert.match(page,/id="studio"[^>]*>로그인<\/button><button id="resetTrial"/)
 assert.ok(page.includes('as="script" href="/trial-a.js"'))
 assert.ok(page.indexOf("toggleAttribute('data-ring'")>page.indexOf('id="model"'))
 assert.ok(page.indexOf("toggleAttribute('data-ring'")<page.indexOf('<script async'))
 assert.ok(page.includes('url(/trial-b.woff2)'))
 assert.ok(page.includes('<script async src="/trial-a.js"'))
 assert.ok(page.indexOf('id="trialForecast"')>page.indexOf('<script async'))
 assert.ok(!page.includes('src="game.js"'))
})

test('동시에 읽은 로그인과 기록의 계정이 다르면 저장 처리 전에 중단한다',()=>{
 const cloud={user:'D',revision:0,state:null}
 assert.throws(()=>bindProgress('C',cloud,()=>{}),/계정 변경/)
})

test('체험판에만 발로 차기 버튼 하나가 있고 다시보기 조작과 분리되어 있다',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
 const page=trialDocument(html,'/trial-a.js','/trial-b.woff2')
 assert.ok(!html.includes('id="kick"'))
 assert.equal(page.match(/id="kick"/g)?.length,1)
 assert.match(page,/<button type="button" id="kick">[^]*?발로 차기<\/span>\s*<\/button>/)
 assert.ok(!page.match(/<div id="replayActions"[^]*?<\/div>/)[0].includes('id="kick"'))
 assert.equal(page.match(/id="clawResult"/g)?.length,1)
})

test('관전 코드는 8자리이고 읽기만 허용하며 방을 닫거나 새로 만들면 만료된다',async t=>{
 const {sql,DB}=roomDatabase(t)
 function send(user,action,{id='',key='',code=''}={},seq=0,body,origin='https://example.test'){
  const request=new Request('https://example.test/api/rooms',{method:'POST',body,headers:{
   origin,'x-room-id':id,'x-room-key':key,'x-room-action':action,'x-room-code':code,
   'x-room-seq':String(seq),'content-type':'application/octet-stream','content-length':String(body?.length||0)
  }})
  return rooms({request,env:{DB},data:{session:{user}}})
 }
 assert.equal((await send('','create')).status,401)
 assert.equal((await send('C','create',{},0,undefined,'https://elsewhere.test')).status,403)
 const host=await (await send('C','create')).json()
 assert.match(host.code,/^[0-9]{8}$/)
 const stored=sql.prepare('SELECT * FROM minoclaw_rooms').get()
 assert.equal(stored.code_hash,await sha256Hex(host.code))
 assert.equal(stored.host_hash,await sha256Hex(host.key))
 assert.equal((await send('D','join',{code:'123'})).status,400)
 assert.equal((await send('D','join',{code:host.code==='00000000'?'11111111':'00000000'})).status,404)
 const guest=await (await send('D','join',{code:host.code})).json()
 assert.equal(guest.id,host.id);assert.notEqual(guest.key,host.key)
 assert.deepEqual(Object.keys(guest).sort(),['id','key'])
 assert.equal((await send('C','watch',guest)).status,404)
 assert.equal((await send('D','watch',guest)).status,204)
 assert.deepEqual(await (await send('C','ping',host)).json(),{viewers:1})
 const frame=new Uint8Array(1024).fill(56)
 assert.equal((await send('D','publish',guest,1,frame)).status,404)
 assert.equal((await send('D','publish',host,1,frame)).status,404)
 assert.equal((await send('C','publish',guest,1,frame)).status,404)
 assert.equal((await send('C','publish',host,1,new Uint8Array(150000))).status,400)
 await send('D','end',guest)
 assert.equal((await send('C','publish',host,2,frame)).status,200)
 await send('C','publish',host,1,new Uint8Array(1024))
 const response=await send('D','watch',guest)
 assert.equal(response.headers.get('x-room-seq'),'2')
 assert.deepEqual(new Uint8Array(await response.arrayBuffer()),frame)
 assert.equal((await send('D','watch',guest,2)).status,204)
 await send('D','leave',guest)
 assert.equal((await send('D','watch',guest)).status,404)
 const other=await (await send('D','join',{code:host.code})).json()
 const fresh=await (await send('C','create')).json()
 assert.equal((await send('D','watch',other)).status,404)
 assert.equal((await send('C','ping',host)).status,404)
 assert.equal((await send('D','join',{code:host.code})).status,404)
 const next=await (await send('D','join',{code:fresh.code})).json()
 await send('C','end',fresh)
 assert.equal((await send('D','watch',next)).status,404)
 const third=await (await send('C','create')).json()
 sql.exec('UPDATE minoclaw_rooms SET expires=0')
 assert.equal((await send('C','ping',third)).status,404)
 assert.equal((await send('D','join',{code:third.code})).status,404)
 for(let i=0;i<12;i++)await send('D','join',{code:third.code})
 assert.equal((await send('D','join',{code:third.code})).status,429)
})

test('느려지면 관전 전송 크기와 빈도부터 낮추고 충분히 빠르면 원래대로 보낸다',()=>{
 const fast=sampleBudget(16),medium=sampleBudget(40),slow=sampleBudget(100)
 assert.ok(fast.pixels>medium.pixels&&medium.pixels>slow.pixels)
 assert.ok(fast.interval<medium.interval&&medium.interval<slow.interval)
 assert.equal(sampleBudget(2000).interval,1000)
 assert.deepEqual(sampleBudget(16),fast)
})

function roomDatabase(t){
 const sql=new DatabaseSync(':memory:')
 t.after(()=>sql.close())
 const DB={
  prepare(query){
   let args=[]
   return {
    bind(...values){args=values.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v);return this},
    async first(){return sql.prepare(query).get(...args)??null},
    async run(){sql.prepare(query).run(...args)}
   }
  },
  batch:statements=>Promise.all(statements.map(s=>s.run()))
 }
 return {sql,DB}
}

test('회원·체험 간 관전은 새 코드만 허용하고 발차기는 상대 한 명에게만 전달한다',async t=>{
 const {DB,sql}=roomDatabase(t)
 const origin='https://example.test'
 const send=(user,action,ticket={},options={})=>{
  const anon=user.length===64
  const headers={origin,'x-room-action':action,'x-room-id':ticket.id??'','x-room-key':ticket.key??'',
   'x-room-code':action==='join'?ticket.code??'':'','x-room-scope':'shared',
   ...(anon?{'x-trial-guest':user}:{}),...options}
  const request=new Request(origin+'/api/'+(anon?'trial-':'')+'rooms',{method:'POST',headers})
  const ctx={request,env:{DB},data:anon?{}:{session:{user}},next:()=>trialRooms(ctx)}
  return anon?gate(ctx):rooms(ctx)
 }
 const visitor='a'.repeat(64),other='b'.repeat(64)
 assert.equal((await send(visitor,'create',{},{origin:'https://elsewhere.test'})).status,403)
 assert.equal((await send(visitor,'create',{},{cookie:'demo=test'})).status,403)
 assert.equal((await send(visitor,'create',{}, {'x-trial-guest':''})).status,403)
 const legacy=await (await send('C','create',{}, {'x-room-scope':''})).json()
 assert.equal((await send(visitor,'join',legacy)).status,404)
 const member=await (await send('C','create')).json()
 const ticket=await (await send(visitor,'join',member)).json()
 assert.equal(ticket.id,member.id)
 assert.equal((await send(other,'watch',ticket)).status,404)
 assert.equal((await send(visitor,'ping',member)).status,404)
 assert.equal((await send(visitor,'watch',ticket,{'x-room-kicks':'7'})).status,400)
 assert.equal((await send(visitor,'watch',ticket,{'x-room-kicks':'3'})).status,204)
 const ping=await send('C','ping',member,{'x-room-kicks':'2'})
 assert.match(ping.headers.get('x-room-hit'),/^\d+\.3$/)
 assert.deepEqual(await ping.json(),{viewers:1})
 assert.match((await send(visitor,'watch',ticket)).headers.get('x-room-hit'),/^\d+\.2$/)
 sql.exec('DELETE FROM minoclaw_room_kicks')
 const second=await (await send(other,'join',member)).json()
 await send('C','ping',member,{'x-room-kicks':'1'})
 assert.equal((await send(visitor,'watch',ticket)).headers.get('x-room-hit'),'')
 assert.equal((await send(other,'watch',second)).headers.get('x-room-hit'),'')
 await send('C','end',member)
 assert.equal((await send(visitor,'watch',ticket,{'x-room-kicks':'1'})).status,404)
 const trial=await (await send(other,'create')).json()
 assert.match(trial.code,/^\d{8}$/)
 const viewer=await (await send('D','join',trial)).json()
 assert.equal(viewer.id,trial.id)
 const another=await (await send(visitor,'join',trial)).json()
 assert.equal((await send(visitor,'watch',another)).status,204)
 assert.equal((await send('D','watch',viewer,{'x-room-kicks':'1'})).status,204)
 assert.match((await send(other,'ping',trial)).headers.get('x-room-hit'),/^\d+\.1$/)
 sql.exec('UPDATE minoclaw_room_kicks SET stamp=1')
 assert.equal((await send(other,'ping',trial)).headers.get('x-room-hit'),'')
 assert.equal((await send(other,'end',trial)).status,200)
 assert.equal((await send(visitor,'watch',another)).status,404)
 for(let i=1;i<11;i++)await send(String(i).repeat(64).slice(0,64),'join',trial)
 assert.equal((await send(other,'create')).status,429)
})
