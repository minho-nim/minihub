import {test,expect} from '@playwright/test';
for(const width of [390,400,1400])test(`가장자리 메모 ${width}px: 같은 편집기·작은 도구·좌우 이동·고정·해제`,async({page},testInfo)=>{
 await page.setViewportSize({width,height:900});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  const saved=localStorage.getItem('edge-note-test');let edge=saved?JSON.parse(saved):null;const listeners=new Set<(value:unknown)=>void>();
  const state=()=>({edge,window:{focused:true,maximized:false},version:'1.34.13',platform:'win32',preferences:{zoomFactor:1,alwaysOnTop:false,startOnLogin:false,closeToTray:true,autoDownload:true},update:{kind:'unsupported',version:'1.34.13',percent:0},shortcut:'Control+Alt+M',shortcutAvailable:true,canStartOnLogin:true});
  const emit=()=>listeners.forEach(fn=>fn(state()));const off=()=>()=>{};
  (window as any).miniallyDesktop={mode:saved?'edge':'main',getState:async()=>state(),onState:(fn:(s:unknown)=>void)=>{listeners.add(fn);return()=>listeners.delete(fn);},onRefresh:off,onOpenNote:off,onPrepareClose:off,onQuickFocus:off,notifySaved:()=>{},zoom:async()=>state(),windowAction:async()=>{},checkUpdate:async()=>state().update,
   edgeAttach:async(noteId:string)=>{edge={noteId,side:'right',pinned:false,expanded:true};localStorage.setItem('edge-note-test',JSON.stringify(edge));emit();},
   edgeUpdate:async(patch:unknown)=>{edge={...edge,...patch as object};emit();},edgeExpand:async()=>{edge={...edge,expanded:true};emit();},edgeDetach:async()=>{(window as any).edgeDetached=true;},openNote:async(id:string)=>{(window as any).edgeOpened=id;}};
 });
 await page.goto('/');await page.getByRole('button',{name:'메모',exact:true}).filter({visible:true}).click();await page.getByRole('button',{name:/^(새 메모|첫 메모 쓰기)$/}).click();await page.getByRole('textbox',{name:'메모 제목',exact:true}).fill('업무 메모 '.repeat(18));await page.getByRole('textbox',{name:'메모 본문',exact:true}).fill('회의 전에 확인할 내용\n자료 준비와 할 일을 같은 메모에 기록해요.');await expect(page.getByRole('status',{name:'메모 저장 상태'})).toHaveText('저장됨');expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);await page.screenshot({path:testInfo.outputPath(`main-${width}.png`)});
 await page.getByRole('button',{name:'화면 가장자리에 붙이기',exact:true}).click();await page.reload();if(width===1400)await page.setViewportSize({width:420,height:640});
 await expect(page.getByRole('textbox',{name:'메모 본문',exact:true})).toContainText('회의 전에 확인할 내용');await expect(page.getByRole('navigation',{name:'하단 메뉴'})).toBeHidden();expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);
 await page.getByRole('button',{name:'펼친 상태 고정',exact:true}).click();await expect(page.getByRole('button',{name:'펼친 상태 고정',exact:true})).toHaveAttribute('aria-pressed','true');await page.getByRole('button',{name:'왼쪽 가장자리에 붙이기',exact:true}).click();await expect(page.getByRole('button',{name:'오른쪽 가장자리에 붙이기',exact:true})).toBeVisible();await page.screenshot({path:testInfo.outputPath(`edge-${width}.png`)});
 await page.getByRole('button',{name:'전체 창에서 메모 열기',exact:true}).click();expect(await page.evaluate(()=>(window as any).edgeOpened)).toBeTruthy();await page.getByRole('button',{name:'가장자리 붙이기 해제',exact:true}).click();expect(await page.evaluate(()=>(window as any).edgeDetached)).toBe(true);expect(errors).toEqual([]);
});
