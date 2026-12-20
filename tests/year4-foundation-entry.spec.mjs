import {test,expect} from '@playwright/test';
async function setup(page,{year=4,eligible=true,unavailable=false,historical=false}={}){
 let logged=false;const calls=[];
 await page.addInitScript(()=>{window.FPT_V2_CONFIG={workerBaseUrl:'',networkTimeoutMs:500};});
 await page.route('**/api/v2/**',async route=>{const path=new URL(route.request().url()).pathname;const json=(b,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(b)});
 if(path==='/api/v2/auth/login'){logged=true;return json({ok:true,account:{firstName:'Synthetic'},accountLocked:false});}
 if(path==='/api/v2/student/home')return logged?json({ok:true,account:{firstName:'Synthetic',status:'active'},accountLocked:false,views:[{viewId:'english-year'+year+'-11plus',subject:'english',label:'Year '+year+' 11+',current:true,group:'current',lockedPreview:false,openLessonCount:3},...(historical?[{viewId:'english-year4-11plus',subject:'english',label:'Year 4 11+',current:false,group:'historical',lockedPreview:false,openLessonCount:3}]:[])]}):json({error:'AUTH_REQUIRED'},401);
 if(path==='/api/v2/student/vr/eligibility')return json({ok:true,eligible:year===5});
 return json({error:'NOT_FOUND'},404);});
 await page.route('**/year4-vr/api/eligibility',route=>{calls.push('year4 eligibility');return route.fulfill({status:unavailable?503:200,contentType:'application/json',body:JSON.stringify({ok:!unavailable,eligible})});});
 await page.goto('/');await page.getByLabel('Username').fill('synthetic');await page.getByRole('textbox',{name:'Password',exact:true}).fill('T1st');await page.getByRole('button',{name:'Log in',exact:true}).click();await page.getByRole('button',{name:/English/}).click();await expect(page.getByRole('heading',{name:'English',exact:true})).toBeVisible();return calls;
}
test('eligible Year 4 card leads only to the isolated same-origin learner',async({page})=>{await page.route('**/year4-vr/',route=>route.fulfill({status:200,body:'Synthetic Year 4 learner'}));const calls=await setup(page);const card=page.locator('[data-year4-foundation]');await expect(card).toHaveCount(1);await expect(card).toContainText('VR Foundation');await card.click();await expect(page).toHaveURL(/\/year4-vr\/$/);expect(calls).toEqual(['year4 eligibility']);});
for(const unavailable of [false,true])test('ineligible or disabled Year 4 stays hidden; lessons remain available '+unavailable,async({page})=>{await setup(page,{eligible:false,unavailable});await expect(page.getByRole('button',{name:/Year 4 11/})).toBeVisible();await expect(page.locator('[data-year4-foundation]')).toHaveCount(0);});
test('Year 5, including historical Year 4 access, retains Mastery and makes no Foundation request',async({page})=>{const calls=await setup(page,{year:5,historical:true});await expect(page.locator('[data-vr-mastery]')).toHaveCount(1);await expect(page.locator('[data-year4-foundation]')).toHaveCount(0);expect(calls).toEqual([]);});
