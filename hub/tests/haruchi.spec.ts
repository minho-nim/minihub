import { test, expect } from '@playwright/test';
import { CODE_C } from '../playwright.config';

test('하루치 요약은 나만 화면에서 요청하고 숨길 수 있다', async ({page}) => {
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  let count=0;
  await page.route('**/api/haruchi', async r=>{
    count++;
    expect(r.request().postDataJSON()).toEqual({action:'summary',user:'C'});
    await r.fulfill({json:{linked:true,remaining:44500,pending:1,week:false}});
  });
  await page.goto('/');
  await page.getByLabel('로그인 코드').fill(CODE_C);
  await page.getByRole('button',{name:'로그인',exact:true}).click();
  await page.getByRole('button',{name:'나만',exact:true}).click();
  const panel=page.getByRole('region',{name:'내 하루치'});
  await expect(panel).toBeVisible();
  expect(count).toEqual(0);
  await panel.getByText('요약 보기').click();
  await expect(panel).toContainText('44,500원 남음');
  await expect(panel).toContainText('등록 대기 1건');
  for(const width of [1400,400,390]){
    await page.setViewportSize({width,height:850});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(process.env.HARUCHI_SHOTS)await panel.screenshot({path:process.env.HARUCHI_SHOTS+'/hub-'+width+'.png'});
  }
  await panel.getByText('숨기기').click();
  await expect(panel).not.toContainText('44,500');
  await page.getByRole('button',{name:'두 사람 같이',exact:true}).click();
  await expect(panel).toHaveCount(0);
  expect(errors).toEqual([]);
});
