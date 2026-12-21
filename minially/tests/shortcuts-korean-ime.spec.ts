import {test,expect} from '@playwright/test';
// 2026-12-21 소유자 '단축키도 잘 안돼': 한글 입력 상태(e.key='Process')에서도, 입력 칸에서 Esc로 나온 뒤에도 단축키가 돼야 한다
const press=(page:import('@playwright/test').Page,code:string,key='Process',shiftKey=false)=>page.evaluate(([code,key,shiftKey])=>document.body.dispatchEvent(new KeyboardEvent('keydown',{code,key,shiftKey:shiftKey==='1',keyCode:229,bubbles:true,cancelable:true})),[code,key,shiftKey?'1':'0']);
test('한글 입력 상태에서도 화면 이동 단축키가 된다',async({page})=>{
 await page.setViewportSize({width:1400,height:900});await page.goto('/');
 const tab=()=>page.locator('[aria-current="page"]').first();await expect(tab()).toContainText('캘린더');
 await press(page,'Digit3');await expect(tab()).toContainText('메모');
 await press(page,'Digit2');await expect(tab()).toContainText('할 일');
 await press(page,'Digit1');await expect(tab()).toContainText('캘린더');
 await press(page,'KeyN','ㅜ');await expect(page.getByRole('dialog',{name:'새 일정'})).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('dialog',{name:'새 일정'})).toBeHidden();
 await press(page,'Slash','?',true);await expect(page.getByRole('dialog',{name:'단축키'})).toBeVisible();await expect(page.getByText('Ctrl + 마우스 휠').or(page.getByText('입력 칸에서 나와 단축키 다시 쓰기'))).toBeVisible();await page.keyboard.press('Escape');
 await press(page,'Digit1','!',true);await expect(tab()).toContainText('캘린더');
});
test('메모 입력 칸에서 Esc를 누르면 나와서 단축키를 다시 쓸 수 있다',async({page})=>{
 await page.setViewportSize({width:1400,height:900});await page.goto('/');
 await expect(page.locator('[aria-current="page"]').first()).toContainText('캘린더');await page.getByRole('button',{name:'이전'}).waitFor();await page.waitForTimeout(500);await page.keyboard.press('3');await expect(page.locator('[data-shortcut="notes-new"]').first()).toBeVisible();await page.keyboard.press('n');const title=page.getByRole('textbox',{name:'메모 제목',exact:true});await expect(title).toBeFocused();
 await page.keyboard.press('Escape');await expect(title).not.toBeFocused();
 await page.keyboard.press('1');await expect(page.locator('[aria-current="page"]').first()).toContainText('캘린더');
});
