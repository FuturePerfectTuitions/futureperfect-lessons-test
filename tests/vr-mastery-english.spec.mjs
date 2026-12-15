import { test, expect } from '@playwright/test';

function homePayload(howTo=false) {
  return {
    ok: true,
    account: { firstName: 'Ava', status: 'active', expiresOn: null },
    accountLocked: false,
    views: [
      { viewId:'maths-level3', subject:'maths', label:'L3', current:true, group:'current', lockedPreview:false, openLessonCount:4, lockedLessonCount:39 },
      { viewId:'maths-level2', subject:'maths', label:'L2', current:true, group:'current', lockedPreview:false, openLessonCount:38, lockedLessonCount:0 },
      { viewId:'english-year5', subject:'english', label:'Year 5', current:true, group:'current', lockedPreview:false, openLessonCount:3, lockedLessonCount:0 },
      ...(howTo?[{viewId:'special-vr-howto',subject:'english',label:'VR How To',current:true,group:'current',lockedPreview:false,openLessonCount:11}]:[])
    ]
  };
}

async function installApi(page, { eligibility = { status:200, body:{ eligible:true } }, logoutRetry = false, howTo=false, launch = { status:200, body:{ launchUrl:'https://vrquiz.futureperfect.education/launch?code=fixture' } } } = {}) {
  let loggedIn = false;
  const calls = [];
  await page.addInitScript(() => { window.FPT_V2_CONFIG = { workerBaseUrl:'', networkTimeoutMs:500 }; });
  await page.route('**/api/v2/**', async route => {
    const request = route.request();
    const url = new URL(request.url());
    calls.push(`${request.method()} ${url.pathname}`);
    const json = (body, status=200) => route.fulfill({ status, contentType:'application/json', body:JSON.stringify(body) });

    if (url.pathname === '/api/v2/student/home') return loggedIn ? json(homePayload(howTo)) : json({error:'AUTH_REQUIRED'},401);
    if (url.pathname === '/api/v2/auth/login' && request.method() === 'POST') {
      loggedIn = true;
      return json({ok:true,account:{firstName:'Ava'},accountLocked:false});
    }
    if (url.pathname === '/api/v2/auth/logout') { if(logoutRetry && calls.filter(c=>c==='POST /api/v2/auth/logout').length===1)return json({error:'VR_LOGOUT_RETRY'},503); loggedIn=false; return json({ok:true}); }
    if (url.pathname === '/api/v2/student/vr/eligibility') {
      if (eligibility.abort) return route.abort('failed');
      return json(eligibility.body || {}, eligibility.status || 200);
    }
    if (url.pathname === '/api/v2/student/vr/launch' && request.method() === 'POST') {
      return json(launch.body || {}, launch.status || 200);
    }
    if(url.pathname==='/api/v2/student/views/special-vr-howto/lessons')return json({ok:true,lessons:[{lessonId:'vr-howto:vr-howto-5',title:'Solving Synonyms',open:true,locked:false}]});
    if(url.pathname==='/api/v2/student/lessons/vr-howto%3Avr-howto-5')return json({ok:true,lesson:{lessonId:'vr-howto:vr-howto-5',title:'Solving Synonyms'},resources:[]});
    if (/^\/api\/v2\/student\/views\//.test(url.pathname)) return json({ok:true,view:{},lessons:[]});
    return json({error:'NOT_FOUND'},404);
  });
  return calls;
}

async function login(page) {
  await page.goto('/');
  await page.getByLabel('Username').fill('ava0101');
  await page.getByRole('textbox',{name:'Password',exact:true}).fill('L9in');
  await page.getByRole('button',{name:'Log in'}).click();
  await expect(page.getByRole('heading',{name:/Welcome/})).toBeVisible();
}

async function openMaths(page) {
  await page.getByRole('button',{name:/Maths/}).click();
  await expect(page.getByRole('heading',{name:'Maths'})).toBeVisible();
  await expect(page.getByRole('button',{name:/L3/})).toBeVisible();
}

async function openEnglish(page) {
  await page.getByRole('button',{name:/English/}).click();
  await expect(page.getByRole('heading',{name:'English'})).toBeVisible();
  await expect(page.getByRole('button',{name:/Year 5/})).toBeVisible();
}
test('eligible card appears only inside English; safe launch ends at VR website', async ({page}) => {
  const calls=await installApi(page);
  await page.route('https://vrquiz.futureperfect.education/launch?*',route=>route.fulfill({status:200,body:'Synthetic launch'}));
  await login(page);await openEnglish(page);
  const card=page.locator('[data-vr-mastery]');await expect(card).toHaveCount(1);await expect(card).toContainText('VR Mastery');
  await page.getByRole('button',{name:'Back to Subjects'}).click();await openMaths(page);
  await expect(page.locator('[data-vr-mastery]')).toHaveCount(0);
  await page.getByRole('button',{name:'Back to Subjects'}).click();await openEnglish(page);
  await card.click();await expect(page).toHaveURL('https://vrquiz.futureperfect.education/launch?code=fixture');
  expect(calls).toContain('POST /api/v2/student/vr/launch');
});
test('ineligible or unavailable VR does not break English',async ({page})=>{
  await installApi(page,{eligibility:{status:200,body:{eligible:false}}});await login(page);await openEnglish(page);
  await expect(page.locator('[data-vr-mastery]')).toHaveCount(0);await expect(page.getByRole('button',{name:/Year 5/})).toBeVisible();
});
test('wrong launch origin fails closed',async ({page})=>{
  await installApi(page,{launch:{status:200,body:{launchUrl:'https://quiz.futureperfect.education/launch?code=fixture'}}});await login(page);await openEnglish(page);
  const card=page.locator('[data-vr-mastery]');await expect(card).toHaveCount(1);await card.click();await expect(card).toContainText('unavailable');await expect(page.getByRole('heading',{name:'English'})).toBeVisible();
});

test('VR logout journal failure retains portal and gives actionable retry', async ({page})=>{await installApi(page,{logoutRetry:true});await login(page);await page.getByRole('button',{name:'Log out'}).click();await expect(page.getByRole('alert')).toContainText('Secure logout could not be confirmed');await expect(page.getByRole('heading',{name:/Welcome/})).toBeVisible();await page.getByRole('button',{name:'Log out'}).click();await expect(page.getByRole('button',{name:'Log in'})).toBeVisible();});

test('VR How To deep link reads authenticated exact entitled lesson',async({page})=>{const calls=await installApi(page,{howTo:true});await page.goto('/?vrHowTo=vr-howto-5');await page.getByLabel('Username').fill('ava0101');await page.getByRole('textbox',{name:'Password',exact:true}).fill('L9in');await page.getByRole('button',{name:'Log in'}).click();await expect(page.getByRole('heading',{name:'Solving Synonyms'})).toBeVisible();expect(calls).toContain('GET /api/v2/student/views/special-vr-howto/lessons');expect(calls).toContain('GET /api/v2/student/lessons/vr-howto%3Avr-howto-5');});
