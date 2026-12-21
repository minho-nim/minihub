import {test,expect,type Page} from '@playwright/test';
// 2026-12-21 소유자 '빠른 메모도 메모 목록을 볼 수 있게, 이전 메모 열 수 있게 / 앱의 메모에서 직접 빠른 메모로 / 맨 위 고정도 뺄 수 있게'
async function bridge(page:Page,mode:'quick'|'main'){
 await page.addInitScript(mode=>{
  localStorage.setItem('minially-demo','1');localStorage.setItem('minially.version.seen','9.9.9');
  let prefs={zoomFactor:1,alwaysOnTop:false,quickOnTop:false,startOnLogin:false,closeToTray:true,autoDownload:true};const listeners=new Set<(value:unknown)=>void>(),off=()=>()=>{};const w=window as any;w.patches=[];
  const state=()=>({edge:null,window:{focused:true,maximized:false},version:'1.36.0',platform:'win32',preferences:prefs,update:{kind:'unsupported',version:'1.36.0',percent:0},shortcut:'Control+Alt+M',shortcutAvailable:true,canStartOnLogin:true});
  w.miniallyDesktop={mode,getState:async()=>state(),onState:(fn:(s:unknown)=>void)=>{listeners.add(fn);return()=>listeners.delete(fn);},onRefresh:off,onOpenNote:off,onPrepareClose:off,
   onQuickFocus:(fn:(id?:string)=>void)=>{w.quickFocus=fn;return()=>{};},notifySaved:()=>{},zoom:async()=>state(),windowAction:async()=>{},checkUpdate:async()=>state().update,
   updatePreferences:async(patch:object)=>{w.patches.push(patch);prefs={...prefs,...patch};listeners.forEach(fn=>fn(state()));return state();},
   showMain:async()=>{},showQuick:async(id?:string)=>{w.quickOpened=id;},hideQuick:async()=>{},openNote:async(id:string)=>{w.mainOpened=id;},edgeAttach:async()=>{},edgeUpdate:async()=>{},edgeDetach:async()=>{},edgeExpand:async()=>{}};
 },mode);
}
async function seed(page:Page){
 await page.evaluate(async()=>{const path='/src/db/indexedDB.ts',db=await import(path),now=Date.now();
  await db.saveNote({id:'plain-note',title:'',body:'회의 전에 확인할 것\n자료 세 장',folderId:'',tags:[],pinned:false,createdAt:now-5000,updatedAt:now-5000,richDocument:[{type:'paragraph',runs:[{text:'회의 전에 확인할 것'}]},{type:'paragraph',runs:[{text:'자료 세 장'}]}]});
  await db.saveNote({id:'rich-note',title:'굵은 글 메모',body:'아주 중요한 말',folderId:'',tags:[],pinned:false,createdAt:now-3000,updatedAt:now-3000,richDocument:[{type:'paragraph',runs:[{text:'아주 중요한 말',bold:true}]}]});
 });
}
for(const width of [360,460])test(`빠른 메모 ${width}px: 목록에서 이전 메모 열기·고치기, 서식 메모는 읽기만, 맨 위 고정 켜고 끄기`,async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.setViewportSize({width,height:600});await bridge(page,'quick');await page.goto('/?desktop=quick');await seed(page);await page.reload();
 const body=page.getByRole('textbox',{name:'빠른 메모 본문'});await expect(body).toBeEnabled();
 await page.getByRole('button',{name:'메모 목록'}).click();const list=page.getByRole('region',{name:'메모 목록'});await expect(list).toBeVisible();
 await expect(list.getByRole('button',{name:/굵은 글 메모/})).toBeVisible();await page.getByRole('searchbox',{name:'메모 찾기'}).fill('회의');await expect(list.getByRole('button',{name:/굵은 글 메모/})).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
 await list.getByRole('button',{name:/회의 전에 확인할 것/}).click();await expect(list).toBeHidden();await expect(body).toHaveValue('회의 전에 확인할 것\n자료 세 장');
 await body.press('Control+End');await body.pressSequentially(' 더');await expect(page.getByRole('status')).toContainText('저장됨');
 const saved=await page.evaluate(async()=>{const path='/src/db/indexedDB.ts',db=await import(path);return (await db.getAllNotes()).find((n:{id:string})=>n.id==='plain-note');});
 expect(saved.body).toBe('회의 전에 확인할 것\n자료 세 장 더');expect(saved.richDocument).toBeUndefined();
 await page.getByRole('button',{name:'메모 목록'}).click();await page.getByRole('button',{name:/굵은 글 메모/}).click();await expect(body).toHaveValue('아주 중요한 말');await expect(body).toHaveAttribute('readonly','');await expect(page.getByText('서식·표·사진이 있는 메모라 여기서는 읽기만 해요.')).toBeVisible();
 await page.getByRole('button',{name:'새 메모'}).click();await expect(body).toHaveValue('');await expect(body).not.toHaveAttribute('readonly','');
 await page.evaluate(()=>(window as any).quickFocus('plain-note'));await expect(body).toHaveValue('회의 전에 확인할 것\n자료 세 장 더');
 const pin=page.getByRole('button',{name:'맨 위 고정'});await expect(pin).toHaveAttribute('aria-pressed','false');await pin.click();await expect(pin).toHaveAttribute('aria-pressed','true');await pin.click();await expect(pin).toHaveAttribute('aria-pressed','false');
 expect(await page.evaluate(()=>(window as any).patches)).toEqual([{quickOnTop:true},{quickOnTop:false}]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);expect(errors).toEqual([]);
});
test('앱 메모에서 빠른 메모로 열기, 제목 줄에서 맨 위 고정 끄기',async({page})=>{
 await page.setViewportSize({width:1400,height:900});await bridge(page,'main');await page.goto('/');await seed(page);await page.reload();
 await page.getByRole('button',{name:'메모',exact:true}).filter({visible:true}).click();await page.getByText('굵은 글 메모').first().click();
 await page.getByRole('button',{name:'빠른 메모로'}).click();await expect.poll(()=>page.evaluate(()=>(window as any).quickOpened)).toBe('rich-note');
 const pin=page.getByRole('button',{name:'맨 위 고정'});await pin.click();await expect(pin).toHaveAttribute('aria-pressed','true');expect(await page.evaluate(()=>(window as any).patches)).toEqual([{alwaysOnTop:true}]);
});
