import {test,expect} from '@playwright/test';

for(const width of [390,400,1400]) test(`날짜·일정 글씨는 가운데, 휴일 관련 사용자 제목은 일반 일정으로 표시 · ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.clock.install({time:new Date('2026-02-16T09:00:00+09:00')});
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/fonts.googleapis.com/**',r=>r.abort());
  await page.goto('/');await page.getByRole('button',{name:'일정 등록',exact:true}).waitFor();
  await page.evaluate(async()=>{
    const path='/src/db/indexedDB.ts';const db=await import(path);
    await db.importAllData({categories:[{id:'cat',name:'업무',color:'#60A5FA'}],schedules:[
      {id:'normal',title:'휴일',date:'2026-02-19',category:'cat',completed:false},
      {id:'holiday-work',title:'휴일 근무',date:'2026-02-20',category:'cat',completed:false},
      {id:'holiday',title:'설날 준비',date:'2026-02-17',category:'cat',completed:false},
      {id:'period',title:'휴일 점검',date:'2026-02-19',endDate:'2026-02-20',category:'cat',completed:false,startTime:'10:00'},
    ]});
  });
  await page.reload();await page.getByRole('button',{name:'일정 등록',exact:true}).waitFor();
  const cell=(date:string)=>page.locator(`[data-swipe-current] [data-calendar-date="${date}"]`);
  for(const date of ['2026-02-16','2026-02-17','2026-02-19']){
    const dateBox=(await cell(date).boundingBox())!,numBox=(await cell(date).locator('[data-date-number]').boundingBox())!;
    expect(Math.abs(numBox.x+numBox.width/2-dateBox.x-dateBox.width/2)).toBeLessThanOrEqual(1);
  }
  // 제목에 휴일 관련 단어가 있어도 날짜의 공휴일 정보와 섞이지 않는다.
  await expect(cell('2026-02-19')).not.toHaveAttribute('data-holiday');
  await expect(cell('2026-02-19').locator('[data-holiday-name]')).toHaveCount(0);
  await expect(cell('2026-02-17')).toHaveAttribute('data-holiday','설날');
  await expect(cell('2026-02-17').locator('[data-holiday-name]')).toHaveText('설날');
  const title=cell('2026-02-19').locator('[data-span-caption]').filter({hasText:'휴일'}).filter({hasNotText:'점검'});
  // 원문 전체가 들어가는 짧은 제목의 실제 글자 중심을 잰다. 말줄임된 글자 범위는 중심 측정에 쓰지 않는다.
  expect(await title.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  const centered=await title.evaluate(el=>{
    const range=document.createRange();range.selectNodeContents(el);const ink=range.getBoundingClientRect(),cell=el.closest('[data-calendar-date]')!.getBoundingClientRect();
    return Math.abs(ink.x+ink.width/2-cell.x-cell.width/2);
  });
  expect(centered).toBeLessThanOrEqual(2); // 왼쪽 카테고리 선 3px는 그대로 유지
  await expect(title).not.toHaveCSS('color','rgb(217, 83, 79)');
  const longTitle=cell('2026-02-20').locator('[data-span-caption]').filter({hasText:'휴일 근무'});
  await expect(longTitle).toHaveText('휴일 근무');await expect(longTitle).toHaveCSS('text-overflow','ellipsis');
  await expect(longTitle).not.toHaveCSS('color','rgb(217, 83, 79)');
  await expect(cell('2026-02-20')).not.toHaveAttribute('data-holiday');
  await expect(cell('2026-02-20').locator('[data-holiday-name]')).toHaveCount(0);
  await expect(cell('2026-02-17').locator('[data-span-caption]').filter({hasText:'설날 준비'})).not.toHaveCSS('color','rgb(217, 83, 79)');
  const first=cell('2026-02-19').locator('[data-span="2"]').filter({visible:true}),last=cell('2026-02-20').locator('[data-span="2"]').filter({visible:true});
  const startBox=(await first.boundingBox())!,endBox=(await last.boundingBox())!;
  const ink=await first.locator('[data-span-caption]').evaluate(el=>{const range=document.createRange();range.selectNodeContents(el);const r=range.getBoundingClientRect();return {x:r.x,width:r.width};});
  expect(Math.abs(ink.x+ink.width/2-(startBox.x+endBox.x+endBox.width)/2)).toBeLessThanOrEqual(3);
  await page.screenshot({path:`test-results/calendar-centered-${width}.png`,fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole('button',{name:'주간',exact:true}).click();
  await expect(page.locator('[data-week-band="period"]')).toHaveCSS('text-align','center');
  const weekCard=page.locator('[data-week-schedule="normal"]');
  await expect(weekCard).toContainText('휴일');await expect(weekCard).toHaveCSS('text-align','center');
  await expect(weekCard).not.toHaveCSS('color','rgb(217, 83, 79)');
  await expect(cell('2026-02-19')).not.toHaveAttribute('data-holiday');
  await page.screenshot({path:`test-results/calendar-centered-week-${width}.png`,fullPage:true});
  expect(errors).toEqual([]);
});
