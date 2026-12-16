import {test,expect,type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
async function fixture(page:Page){return Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1300;c.height=420;const ctx=c.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='black';ctx.font='64px monospace';ctx.fillText('MEETING',55,100);ctx.fillText('2026-12-24 15:30',55,210);ctx.fillText('ROOM A',55,320);return Array.from(Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]),c=>c.charCodeAt(0)));}));}
test('실제 OCR: 한국어·영어 엔진이 기기에서 읽고 외부 OCR CDN을 호출하지 않는다',async({page})=>{
 const requests:string[]=[];page.on('request',r=>requests.push(r.url()));await page.goto('/');const bytes=await fixture(page);
 const result=await page.evaluate(async(data:number[])=>{const path='/src/utils/photoOcr.ts';return(await import(path)).readLocalOcr('data:image/png;base64,'+btoa(String.fromCharCode(...data)),new AbortController().signal,()=>{});},[...bytes]);
 expect(result.text).toContain('2026-12-24');expect(result.text).toContain('15:30');expect(result.confidence).toBeGreaterThan(70);expect(result.needsVision).toBe(false);expect(requests.some(r=>/cdn.jsdelivr|tessdata.projectnaptha/.test(r))).toBe(false);
});
for(const width of [390,400,1400])test(`OCR 원문→텍스트 AI·원문 수정·사진 보완·선택 등록 ${width}px`,async({page},info)=>{
 await page.setViewportSize({width,height:900});await page.addInitScript(()=>localStorage.setItem('minially-sync-v1',JSON.stringify({code:'TESTOCRCODE00001',schemaVersion:3,lastSeq:0,shadow:{}})));
 await page.route('**/api/sync**',r=>r.fulfill({json:{seq:0,records:[]}}));const sent:any[]=[];
 await page.route('**/api/photo-schedule',async route=>{const p=route.request().postDataJSON();sent.push(p);const day=p.text.includes('12-25')?'2026-12-25':'2026-12-24';await route.fulfill({json:{transcript:p.text,events:[{title:'회의',date:day,start:'15:30',end:null,location:'ROOM A',memo:'',source:p.text.split('\n').find((l:string)=>l.includes('2026'))??'2026-12-24 15:30',uncertain:false}]}});});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');const png=await fixture(page);await page.getByRole('button',{name:'일정 등록',exact:true}).click();await page.getByRole('button',{name:'글·사진으로 일정 넣기',exact:true}).click();const dialog=page.getByRole('dialog',{name:'글·사진으로 일정 넣기'});
 await dialog.getByLabel('일정이 적힌 사진').setInputFiles([{name:'meeting.png',mimeType:'image/png',buffer:png},...(width===390?[{name:'bad.png',mimeType:'image/png',buffer:Buffer.from('bad')}]:[])]);await expect(dialog.getByRole('heading',{name:'찾은 일정 1개'})).toBeVisible({timeout:60000});expect(sent[0]).toMatchObject({ocr:true});expect(sent[0].image).toBeUndefined();expect(sent[0].text).toContain('2026-12-24');
 await dialog.locator('summary').filter({hasText:'원문 확인·수정'}).click();await dialog.getByRole('textbox',{name:'사진 1 읽은 원문',exact:true}).fill('MEETING\n2026-12-25 15:30\nROOM A');await expect(dialog.getByRole('button',{name:'1개 등록',exact:true})).toBeDisabled();await dialog.getByRole('button',{name:'수정한 원문으로 다시 분석',exact:true}).click();await expect(dialog.getByLabel('날짜',{exact:true})).toHaveValue('2026-12-25');expect(sent[1].image).toBeUndefined();
 await dialog.getByRole('button',{name:'이 사진을 Gemini로 보완',exact:true}).click();await expect(dialog.locator('summary')).toContainText('사진으로 보완');expect(sent[2].image).toMatch(/^data:image\/jpeg;base64,/);expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);await page.screenshot({path:info.outputPath(`ocr-${width}.png`)});expect(errors).toEqual([]);
 await dialog.getByRole('button',{name:'1개 등록',exact:true}).click();await expect(dialog).toHaveCount(0);
});

test('실제 한국어 예약 글씨를 읽어 날짜·시간·장소를 보존한다',async({page})=>{
 await page.goto('/');const data=readFileSync(new URL('./fixtures/ocr-korean.png',import.meta.url)).toString('base64');
 const result=await page.evaluate(async(data:string)=>{const path='/src/utils/photoOcr.ts';return(await import(path)).readLocalOcr('data:image/png;base64,'+data,new AbortController().signal,()=>{});},data);
 expect(result.text.replace(/\s/g,'')).toContain('회의예약');expect(result.text.replace(/\s/g,'')).toContain('강남역');expect(result.text).toMatch(/2026.*12.*24/s);expect(result.text).toContain('30');
});

test('수정 원문 재분석은 후보가 없어도 사진을 자동으로 다시 보내지 않는다',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('minially-sync-v1',JSON.stringify({code:'TESTOCRCODE00001',schemaVersion:3,lastSeq:0,shadow:{}})));await page.route('**/api/sync**',r=>r.fulfill({json:{seq:0,records:[]}}));const sent:any[]=[];await page.route('**/api/photo-schedule',r=>{sent.push(r.request().postDataJSON());return r.fulfill({json:{events:[]}});});await page.goto('/');
 await page.evaluate(async()=>{const path='/src/utils/ocrSchedule.ts';return(await import(path)).analyzeOcrDocument({id:'edited',text:'수정한 메모',image:'data:image/png;base64,AA==',mode:'ocr',reason:'',error:'',dirty:true,events:[]},'2026-12-01',false,new AbortController().signal,false);});expect(sent.length).toBe(1);expect(sent[0].image).toBeUndefined();
});
