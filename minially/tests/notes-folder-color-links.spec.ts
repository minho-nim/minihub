import {test,expect} from '@playwright/test';
// 시안 3A: 폴더 색 화면 + 링크 미리보기 카드(제목은 서버가 공개 페이지에서 글자로만, 이 기기에만 기억)
for(const width of [1400,400])test(`메모 폴더 색 화면과 링크 미리보기 카드 ${width}`,async({page})=>{
 const asked:string[]=[];
 await page.route('**/api/sync**',route=>route.fulfill({json:{seq:0,changes:[]}}));
 await page.route('**/api/link-preview',async route=>{const body=route.request().postDataJSON();asked.push(body.url);expect(route.request().headers().authorization).toBe('Bearer TESTCODE0000000');
  await route.fulfill(body.url.includes('fail')?{status:422,json:{error:'x'}}:{json:{title:'오사카 도톤보리 맛집 10곳',description:'<img src=x onerror=alert(1)> 줄 서는 집',site:'네이버 블로그',url:body.url}});});
 await page.addInitScript(()=>localStorage.setItem('minially-sync-v1',JSON.stringify({code:'TESTCODE0000000',lastSeq:0,shadow:{}})));
 await page.setViewportSize({width,height:860});await page.goto('/');await page.getByRole('button',{name:'일정 등록',exact:true}).waitFor();
 await page.evaluate(async()=>{const path='/src/db/indexedDB.ts',db=await import(path);await db.saveNoteFolder({id:'trip',name:'오사카 여행',keywords:[],isUserManaged:true});await db.saveNote({id:'n1',title:'숙소·맛집',body:'체크인 3시\n맛집 https://blog.naver.com/osaka/1).\n안 열리는 곳 https://fail.example.com/x',folderId:'trip',tags:[],pinned:false,createdAt:1,updatedAt:1});});
 await page.reload();await page.getByRole('button',{name:'메모',exact:true}).filter({visible:true}).click();
 const side=page.getByRole('complementary',{name:'메모 분류'});
 await side.getByRole('button',{name:/오사카 여행/}).click();
 await page.getByRole('button',{name:'폴더 설정',exact:true}).click();
 const modal=page.getByRole('dialog',{name:'메모 분류 수정',exact:true});
 await modal.getByRole('radiogroup',{name:'폴더 색'}).getByRole('radio',{name:'하늘'}).click();
 await expect(modal.getByRole('radio',{name:'하늘'})).toHaveAttribute('aria-checked','true');
 await modal.getByRole('button',{name:'분류 저장'}).click();await expect(modal).toHaveCount(0);
 const workspace=page.locator('section.notes-workspace');
 await expect(workspace).toHaveAttribute('data-folder-color','sky');
 await expect(side.locator('[data-folder-dot="sky"]')).toHaveCount(1);
 expect(await page.locator('.notes-list').evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(235, 244, 252)');
 const saved=await page.evaluate(async()=>{const path='/src/db/indexedDB.ts';return(await (await import(path)).getNoteFolders()).find((f:{id:string})=>f.id==='trip');});
 expect(saved.color).toBe('sky');
 // 메모를 열면 링크가 카드로(끝 ')' '.'는 뗌), 읽어 온 제목·사이트, 못 읽은 곳은 주소로
 await page.getByRole('region',{name:'메모 목록'}).or(page.getByLabel('메모 목록')).getByText('숙소·맛집').first().click();
 const cards=page.getByRole('list',{name:'메모 속 링크'});
 await expect(cards.getByRole('link',{name:/오사카 도톤보리 맛집 10곳/})).toBeVisible();
 await expect(cards.getByRole('link',{name:/오사카 도톤보리 맛집 10곳/})).toHaveAttribute('href','https://blog.naver.com/osaka/1');
 await expect(cards.getByRole('link',{name:/오사카 도톤보리 맛집 10곳/})).toHaveAttribute('rel','noopener noreferrer');
 await expect(cards).toContainText('<img src=x onerror=alert(1)> 줄 서는 집');
 await expect(cards.locator('img')).toHaveCount(0);
 await expect(cards.getByRole('link',{name:/fail\.example\.com/})).toContainText('붙여 넣은 링크');
 expect(asked.sort()).toEqual(['https://blog.naver.com/osaka/1','https://fail.example.com/x']);
 // 다시 열면 이 기기에 기억한 제목을 바로 쓴다(성공한 곳은 다시 묻지 않음)
 await page.reload();await page.getByRole('button',{name:'메모',exact:true}).filter({visible:true}).click();await side.getByRole('button',{name:/오사카 여행/}).click();
 await page.getByLabel('메모 목록').getByText('숙소·맛집').first().click();
 await expect(page.getByRole('list',{name:'메모 속 링크'}).getByRole('link',{name:/오사카 도톤보리 맛집 10곳/})).toBeVisible();
 await page.waitForTimeout(1500);
 expect(asked.filter(url=>url.includes('naver')).length).toBe(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:`test-results/notes-folder-color-${width}.png`});
});
