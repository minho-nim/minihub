import {test, expect} from '@playwright/test';

for (const width of [390, 400, 1400]) test(`기간 제목은 띠 전체 너비로 읽고 마지막 날을 누르면 그 날짜가 열린다 · ${width}px`, async ({page}) => {
  await page.setViewportSize({width,height:900});
  await page.clock.install({time:new Date('2026-12-07T09:00:00+09:00')});
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/fonts.googleapis.com/**',route=>route.abort());
  await page.goto('/');await page.getByRole('button',{name:'일정 등록',exact:true}).waitFor();
  await page.evaluate(async()=>{
    const path='/src/db/indexedDB.ts';const db=await import(path);
    await db.importAllData({categories:[{id:'cat',name:'업무',color:'#CF8FA8'}],schedules:[
      {id:'hospital',title:'충북대병원 일정',date:'2026-12-07',endDate:'2026-12-08',category:'cat',completed:false},
      {id:'crossweek',title:'주말을 지나 이어지는 긴 기간 일정 제목입니다',date:'2026-12-11',endDate:'2026-12-14',category:'cat',completed:false},
      {id:'overlap',title:'겹치는 중요 기간 일정',date:'2026-12-07',endDate:'2026-12-09',category:'cat',completed:false,isImportant:true,startTime:'10:00'},
      {id:'single',title:'별도의 하루 일정입니다',date:'2026-12-10',category:'cat',completed:false},
    ]});
  });
  await page.reload();
  const cell=page.locator('[data-calendar-date="2026-12-07"]');
  const chip=cell.locator('[data-span="2"]').filter({visible:true});
  await expect(chip).toHaveCount(1);
  // 실제 글자가 그려질 수 있는 너비를 계산한다. DOM 텍스트의 존재만 검사하면 잘림을 놓친다.
  const geometry=await chip.evaluate(el=>{
    const text=Array.from(el.querySelectorAll('*')).find(e=>e.textContent==='충북대병원 일정')??el;
    const range=document.createRange();range.selectNodeContents(text);
    const ink=range.getBoundingClientRect();let left=ink.left,right=ink.right;
    for(let e:Element|null=text;e;e=e.parentElement){
      if(['hidden','clip','auto','scroll'].includes(getComputedStyle(e).overflowX)){
        const box=e.getBoundingClientRect();left=Math.max(left,box.left);right=Math.min(right,box.right);
      }
    }
    return {ink:ink.width,painted:right-left};
  });
  expect(geometry.painted).toBeGreaterThanOrEqual(geometry.ink-1);
  const month=page.locator('.calendar-month-grid').filter({has:page.locator('[data-calendar-date]')});
  // 주 경계에서는 제목이 다시 나타나되 그 주의 마지막 날짜 밖으로 넘지 않는다.
  for(const date of ['2026-12-11','2026-12-13']){
    const part=page.locator(`[data-calendar-date="${date}"] [data-span-caption]`).filter({hasText:'주말을 지나'}).filter({visible:true});
    await expect(part).toHaveCount(1);const box=(await part.boundingBox())!,grid=(await month.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(grid.x);expect(box.x+box.width).toBeLessThanOrEqual(grid.x+grid.width+1);
    const last=page.locator(`[data-calendar-date="${date==='2026-12-11'?'2026-12-12':'2026-12-14'}"]`);
    expect(box.x+box.width).toBeLessThanOrEqual((await last.boundingBox())!.x+(await last.boundingBox())!.width+1);
  }
  await page.screenshot({path:`test-results/period-title-${width}.png`,fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  // 2일째 띠 위를 눌러도 첫날의 확장된 제목이 터치를 가로채면 안 된다.
  if(width<600){
    const second=page.locator('[data-calendar-date="2026-12-08"] [data-span="2"]').filter({visible:true});
    await second.click();
    const sheet=page.getByRole('dialog',{name:'날짜별 일정',exact:true});await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('heading',{name:'2026년 12월 8일 (화)',exact:true})).toBeVisible();
    await expect(sheet.getByRole('button',{name:'충북대병원 일정 수정',exact:true})).toBeVisible();
  }else{
    await chip.click();await expect(page.getByRole('dialog',{name:'일정 수정',exact:true})).toBeVisible();
  }
  expect(errors).toEqual([]);
});
