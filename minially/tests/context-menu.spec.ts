import {test,expect} from '@playwright/test';
// 2026-12-21 소유자 '우클릭 동작으로 편의성 개선도': 날짜·일정·할 일·메모를 오른쪽 클릭하면 바로 하기 메뉴가 뜬다
test('오른쪽 클릭 메뉴: 날짜에 일정 추가, 메모 고정·휴지통, 키보드로 고르기·Esc 닫기',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:1400,height:900});await page.goto('/');
 const d=new Date(),pad=(n:number)=>String(n).padStart(2,'0'),today=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const cell=page.locator(`[data-calendar-date="${today}"]`).first();await cell.click({button:'right'});
 const menu=page.getByRole('menu');await expect(menu).toBeVisible();await expect(menu.getByRole('menuitem')).toHaveText(['일정 추가','이 날 일정 보기','일정 전체 복사','여러 날짜 등록']);
 await expect(menu.getByRole('menuitem',{name:'일정 추가'})).toBeFocused();await page.keyboard.press('Escape');await expect(menu).toBeHidden();
 await cell.click({button:'right'});await menu.getByRole('menuitem',{name:'일정 추가'}).click();await expect(page.getByRole('dialog',{name:'새 일정'})).toBeVisible();await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'메모',exact:true}).filter({visible:true}).click();await page.getByRole('button',{name:/^(새 메모|첫 메모 쓰기)$/}).click();await page.getByRole('textbox',{name:'메모 제목',exact:true}).fill('오른쪽 클릭 메모');await page.waitForTimeout(800);
 const row=page.locator('[data-note-row]').filter({hasText:'오른쪽 클릭 메모'});await row.click({button:'right'});
 await page.keyboard.press('ArrowDown');await expect(menu.getByRole('menuitem',{name:'목록 위에 고정'})).toBeFocused();await page.keyboard.press('Enter');
 await expect(page.getByRole('button',{name:'메모 고정 해제'})).toBeVisible();
 await row.click({button:'right'});await menu.getByRole('menuitem',{name:'휴지통으로'}).click();await expect(row).toHaveCount(0);
 await expect(menu).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBe(0);expect(errors).toEqual([]);
});
