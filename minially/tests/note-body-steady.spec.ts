// 2026-12-21 소유자 '미니어리 메모 화면 누를 때 안 누를 때 위아래가 흔들려': 본문을 누르고 떼도 본문 자리가 그대로
import {test,expect} from '@playwright/test';
for(const width of [400,1400])test(`메모 본문을 누르고 떼도 본문이 위아래로 움직이지 않는다 ${width}`,async({page})=>{
 await page.setViewportSize({width,height:900});
 await page.goto('/');await page.getByRole('button',{name:'메모',exact:true}).filter({visible:true}).click();await page.getByRole('button',{name:/^(새 메모|첫 메모 쓰기)$/}).click();
 const body=page.getByRole('textbox',{name:'메모 본문',exact:true});
 await body.click();await body.pressSequentially('첫 줄');
 const top=async()=>(await body.boundingBox())!.y;
 const focused=await top();
 await page.getByRole('textbox',{name:/제목/}).first().click();
 await page.waitForTimeout(200);
 expect(Math.abs(await top()-focused)).toBeLessThan(1);
 await body.click();await page.waitForTimeout(200);
 expect(Math.abs(await top()-focused)).toBeLessThan(1);
});
