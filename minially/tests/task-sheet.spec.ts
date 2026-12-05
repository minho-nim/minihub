import {test,expect,type Page} from '@playwright/test';
// 할 일 ⋯: 휴대폰은 아래 시트(제목·큰 버튼 3개·따로 떨어진 삭제), 데스크톱은 작은 메뉴(시안 A)
const seed=async(page:Page)=>{await page.route('**/fonts.googleapis.com/**',r=>r.abort());await page.goto('/',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'일정 등록',exact:true}).waitFor();await page.evaluate(async()=>{const path='/src/db/indexedDB.ts',datePath='/src/utils/dateHelpers.ts',d=await import(path),today=(await import(datePath)).getTodayDateString();await d.importAllData({tasks:[{id:'s1',title:'시트로 여는 할 일',dueDate:today,status:'todo',priority:'medium'}],schedules:[]});window.dispatchEvent(new Event('preset-groups-changed'));});await page.getByRole('button',{name:'할 일',exact:true}).filter({visible:true}).first().click();await expect(page.getByText('시트로 여는 할 일',{exact:true})).toBeVisible();};
test.describe('휴대폰',()=>{
 test.use({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 test('아래 시트로 열고 완료·닫기',async({page})=>{
  // 글꼴 주소는 시험에서 막아 두므로 그 실패(ERR_FAILED)는 뺀다
  const errors:string[]=[];page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED'))errors.push(m.text());});
  await seed(page);const row=page.locator('[data-task-id="s1"]');
  await expect(row.getByRole('button',{name:'시트로 여는 할 일 날짜 변경',exact:true})).toHaveText(/오늘/);
  await row.getByRole('button',{name:'시트로 여는 할 일 더보기',exact:true}).tap();
  const sheet=page.getByRole('dialog',{name:'시트로 여는 할 일 더보기 메뉴',exact:true});await expect(sheet).toBeVisible();
  await expect(sheet.getByText('시트로 여는 할 일',{exact:true})).toBeVisible();
  for(const name of ['일정으로 등록','날짜 바꾸기','완료','삭제'])expect((await sheet.getByRole('button',{name,exact:true}).boundingBox())!.height).toBeGreaterThanOrEqual(52);
  const box=(await sheet.boundingBox())!;expect(Math.round(box.y+box.height)).toBe(844);expect(box.width).toBe(390);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:'test-results/task-sheet-mobile.png'});
  await sheet.getByRole('button',{name:'닫기',exact:true}).tap();await expect(sheet).toHaveCount(0);
  await row.getByRole('button',{name:'시트로 여는 할 일 더보기',exact:true}).tap();await sheet.getByRole('button',{name:'완료',exact:true}).tap();await expect(sheet).toHaveCount(0);
  await expect(page.getByRole('button',{name:'완료 1개',exact:true})).toBeVisible();
  expect(errors).toEqual([]);
 });
});
test('데스크톱은 작은 메뉴(완료는 왼쪽 동그라미로)',async({page})=>{
 await page.setViewportSize({width:1400,height:900});await seed(page);const row=page.locator('[data-task-id="s1"]');
 await row.getByRole('button',{name:'시트로 여는 할 일 더보기',exact:true}).click();
 const menu=page.getByLabel('시트로 여는 할 일 더보기 메뉴',{exact:true});await expect(menu).toBeVisible();await expect(page.getByRole('dialog',{name:'시트로 여는 할 일 더보기 메뉴'})).toHaveCount(0);
 await expect(menu.getByRole('button',{name:'날짜 바꾸기',exact:true})).toBeVisible();await expect(menu.getByRole('button',{name:'완료',exact:true})).toHaveCount(0);
 await page.screenshot({path:'test-results/task-sheet-desktop.png'});
});
