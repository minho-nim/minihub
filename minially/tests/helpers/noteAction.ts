import {type Page} from '@playwright/test';
/** 모바일의 부차적 메모 작업은 더보기에서, PC에서는 헤더에서 고른다. */
export async function noteAction(page:Page,name:string){
 let button=page.getByRole('button',{name,exact:true});
 if(!await button.isVisible()){await page.getByRole('button',{name:'메모 더보기',exact:true}).click();button=page.getByRole('button',{name,exact:true});}
 await button.click();
}
