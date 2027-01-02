import {test,expect} from '@playwright/test';
for(const plus of [false,true]) test('ICE sheets are in-class resources and keys remain protected '+(plus?'11+':'standard'),async({page})=>{
  const viewId=plus?'english-year5-11plus':'english-year5';
  const view={viewId,label:plus?'Year 5 11+':'Year 5',subject:'english',group:'current',current:true,openLessonCount:1,lockedLessonCount:0,lockedPreview:false};
  const lesson={lessonId:'Y5E3',displayLessonId:plus?'Y5T1EE02':'Y5T1E02',title:'Figures of Speech',open:true,locked:false,accessMode:'full',order:1};
  const pair=(ice,extra=false)=>{
    const name=(ice?'ICE':'Homework')+' Y5T1E02 Figures of Speech'+(extra?' 11+':'');
    const meta={presentationGroup:extra?'elevenplus-homework':'core-homework',presentationScopes:[extra?'elevenPlus':'core']};
    const id=ice?'ice':extra?'ext':'hw';
    return [{...meta,type:'homework',resourceId:id,displayName:name+(ice?'':' Homework')+'.pdf'},{...meta,type:'answer-pack',resourceId:id+'-key',displayName:'Answer Pack '+name+'.pdf',protected:true}];
  };
  const resources=[...pair(false),...pair(true),...(plus?pair(false,true):[])];
  const calls=[];
  await page.route('**/api/**',async route=>{
    const {pathname,searchParams}=new URL(route.request().url());
    const send=data=>route.fulfill({status:200,json:{ok:true,...data}});
    calls.push(pathname);
    if(pathname==='/api/v2/student/home')return send({account:{firstName:'Sample',status:'active'},views:[view]});
    if(pathname==='/api/v2/student/views/'+viewId+'/lessons')return send({view,lessons:[lesson]});
    if(pathname==='/api/v2/student/lessons/Y5E3'&&searchParams.get('viewId')===viewId)return send({view,lesson,resourcesIncluded:true,resources});
    return send({eligible:false});
  });
  await page.goto(process.env.ICE_LIVE_URL || '/');
  await page.locator('[data-subject="english"]').click();
  await page.locator('[data-view="'+viewId+'"]').click();
  await page.locator('[data-lesson="Y5E3"]').click();
  const ice=page.locator('[data-resource-section="core-ice"]');
  await expect(ice.getByText('During the lesson')).toBeVisible();
  await expect(ice.getByRole('heading',{name:'ICE Sheets (In-Class Exercises)'})).toBeVisible();
  await ice.getByRole('button',{name:'View'}).click();
  await expect(ice.getByText('Complete in class')).toBeVisible();
  await expect(ice.getByText('Protected Answer Pack')).toBeVisible();
  await expect(ice.locator('a')).toHaveCount(1);
  await expect(ice.locator('a')).toHaveAttribute('href','/api/v2/student/lessons/Y5E3/resources/ice/open?viewId='+viewId);
  await expect(page.locator('[data-resource-section="core-homework"]')).not.toContainText('ICE Y5');
  await expect(page.locator('[data-resource-section="elevenplus-homework"]')).toHaveCount(plus?1:0);
  await expect(page.locator('[data-direct-resource="ice-key"]')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
  await ice.locator('[data-answer="ice-key"]').click();
  await expect(page.getByRole('dialog').getByLabel('Answer Pack password',{exact:true})).toBeVisible();
  expect(calls.some(path=>path.includes('/resources/ice-key'))).toBe(false);
});

for (const early of [true,false]) test('Legacy ICE labels, VR and permissions '+(early?'early':'full'),async({page})=>{
  const viewId='english-year4-11plus';
  const view={viewId,label:'Year 4 11+',subject:'english',group:'current',current:true,openLessonCount:1,lockedLessonCount:0,lockedPreview:false};
  const lesson={lessonId:'Y4E9',displayLessonId:'Y4T1EE09',title:'Pronouns',description:'Bring the PreLesson Sheets.',open:true,locked:false,accessMode:early?'prelesson-only':'full',order:1};
  const resources=[
    {type:'prelesson',resourceId:'core',displayName:'Y4T1E09 PreLesson Sheets Pronouns.pdf',presentationGroup:'core-prelesson'},
    {type:'prelesson',resourceId:'vr',displayName:'FAR310725Y5T3EE16VRP01.pdf',presentationGroup:'vr-prelesson',presentationScopes:['vr']},
    {type:'prelesson',resourceId:'ext',displayName:'11+ PreLesson Sheet',presentationGroup:'elevenplus-prelesson',presentationScopes:['elevenPlus']}
  ];
  if(!early) resources.push(
    {type:'homework',resourceId:'new',displayName:'ICE Y4T1E09 Practice.pdf',presentationGroup:'core-homework'},
    {type:'answer-pack',resourceId:'key',displayName:'Answer Pack PreLesson Sheets',presentationGroup:'core-prelesson',protected:true},
    {type:'homework',resourceId:'hw',displayName:'Homework',presentationGroup:'core-homework'}
  );
  const writes=[];
  await page.route('**/api/**',async route=>{
    const req=route.request();
    if(req.method()!=='GET') writes.push(req.method());
    const {pathname}=new URL(req.url());
    const send=data=>route.fulfill({status:200,json:{ok:true,...data}});
    if(pathname==='/api/v2/student/home') return send({account:{firstName:'Sample',status:'active'},views:[view]});
    if(pathname==='/api/v2/student/views/'+viewId+'/lessons') return send({view,lessons:[lesson]});
    if(pathname==='/api/v2/student/lessons/Y4E9') return send({view,lesson,resourcesIncluded:true,resources});
    return send({eligible:false});
  });
  await page.goto(process.env.ICE_LIVE_URL || '/');
  await page.locator('[data-subject="english"]').click();
  await page.locator('[data-view="'+viewId+'"]').click();
  await page.locator('[data-lesson="Y4E9"]').click();
  await expect(page.getByRole('heading',{name:'ICE Sheets (In-Class Exercises)',exact:true})).toHaveCount(1);
  await expect(page.getByRole('heading',{name:'11+ ICE Sheets',exact:true})).toBeVisible();
  await expect(page.getByText('ICE Sheets only',{exact:true})).toHaveCount(early?1:0);
  await expect(page.locator('.resource-sections')).not.toContainText(/Pre[ -]?Lesson|Before the lesson/i);
  await page.locator('#lesson-description-toggle').click();
  await expect(page.getByText('Bring the ICE Sheets.')).toBeVisible();
  for(const key of ['core-ice','elevenplus-ice','verbal-reasoning']) await page.locator('[data-resource-toggle="'+key+'-body"]').click();
  await expect(page.getByText('VR ICE Sheets',{exact:true})).toBeVisible();
  await expect(page.getByText('FAR310725Y5T3EE16VRP01.pdf',{exact:true})).toBeVisible();
  await expect(page.getByText('ICE Y4T1E09 Pronouns.pdf',{exact:true})).toBeVisible();
  await expect(page.locator('[data-direct-resource="core"]')).toHaveAttribute('href','/api/v2/student/lessons/Y4E9/resources/core/open?viewId='+viewId);
  await expect(page.locator('[data-answer]')).toHaveCount(early?0:1);
  await expect(page.locator('[data-direct-resource="hw"]')).toHaveCount(early?0:1);
  await expect(page.locator('[data-direct-resource="key"]')).toHaveCount(0);
  if(!early){
    await page.locator('[data-answer="key"]').click();
    await expect(page.getByRole('dialog').getByLabel('Answer Pack password',{exact:true})).toBeVisible();
  }
  expect(writes).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
});
