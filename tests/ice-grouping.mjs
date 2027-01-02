import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const text=fs.readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
const body=text.slice(text.indexOf('function resourceOpenPath('),text.indexOf('function toggleVideo('));
const root={innerHTML:''}, el={addEventListener(){}};
const sandbox={root,state:{lesson:{lessonId:'Y5E2'}},activeLessonViewId:()=>'english-year5',apiUrl:String,escapeHtml:String,enc:encodeURIComponent,shell:String,backButton:()=>'',bindShell(){},document:{querySelector:()=>el,querySelectorAll:()=>[]}};
vm.runInNewContext(body,sandbox);
const make=(type,displayName,resourceId,presentationGroup='core-homework',scope='core')=>Object.freeze({type,displayName,resourceId,presentationGroup,presentationScopes:[scope],protected:type==='answer-pack'});
const r=[
 make('homework','Homework Y5T1E01 Settings Homework.pdf','writing'),
 make('answer-pack','Answer Pack Homework Y5T1E01 Settings.pdf','writing-key'),
 make('homework','ICE Y5T1E01 Settings.pdf','exercise'),
 make('answer-pack','Answer Pack ICE Y5T1E01 Settings.pdf','exercise-key'),
 make('homework','ICE Y5T1E01 Extension.pdf','extension','elevenplus-homework','elevenPlus'),
 make('answer-pack','Answer Pack ICE Y5T1E01 Extension.pdf','extension-key','elevenplus-homework','elevenPlus'),
 make('prelesson','PreLesson age check','pre','core-prelesson'),
 make('homework','ICE Y5T1E01 Listening.pdf','verbal','vr-homework','vr'),
 make('homework','Homework Y5T1E01 Settings 11+ Homework.pdf','plus','elevenplus-homework','elevenPlus'),
 make('prelesson','ICE Y5T1E01 Desk.pdf','desk','core-prelesson'),
 make('homework','Ice cream.pdf','writing-2'),
 make('answer-pack','Answer Pack ICE Y5T1E01 Listening.pdf','verbal-key','vr-homework','vr')
];
const groups=sandbox.groupLessonResources(r);
for(const [group,names]of Object.entries({
 'core-homework':['writing','writing-key','writing-2'],'core-ice':['exercise','exercise-key','pre','desk'],
 'elevenplus-ice':['extension','extension-key'],'elevenplus-homework':['plus'],
 'vr-homework':['verbal','verbal-key']
}))assert.deepEqual([...groups.get(group)].map(i=>i.resourceId),names);
assert.equal([...groups.values()].flat().length,r.length);
const html=(resources,accessMode='full')=>{
 sandbox.renderLesson({resources,resourcesIncluded:accessMode!=='locked',lesson:{lessonId:'Y5E2',displayLessonId:'Y5T1E01',title:'Settings',accessMode,locked:accessMode==='locked'}});
 return root.innerHTML;
};
let s=html(r);
assert.match(s,/During the lesson<\/p><h2>ICE Sheets \(In-Class Exercises\)/);
assert.match(s,/data-resource-toggle="core-ice-body" aria-controls="core-ice-body" aria-expanded="false"/);
assert.match(s,/ICE Y5T1E01 Settings.pdf<\/span><span class="resource-kind">Complete in class/);
assert.match(s,/lessons\/Y5E2\/resources\/exercise\/open\?viewId=english-year5/);
assert.match(s,/Answer Pack ICE Y5T1E01 Settings.pdf<\/span><span class="resource-kind">Protected Answer Pack/);
for(const key of ['writing-key','exercise-key','extension-key','verbal-key']){
 assert.equal(s.split('data-answer="'+key+'"').length,2);assert(!s.includes('/resources/'+key+'/'));assert(!s.includes('data-direct-resource="'+key+'"'));
}
assert.equal(s.split('data-direct-resource="exercise"').length,2);
assert(!s.slice(s.indexOf('id="core-homework-body"'),s.indexOf('id="elevenplus-ice-body"')).includes('ICE Y5T1E01 Settings.pdf'));
assert(!html([r[0],r[1]]).includes('core-ice'));
assert(html([r[6]],'prelesson-only').includes('core-ice'));
assert(!html([],'locked').includes('core-ice'));
assert(!html(r.slice(0,4)).includes('elevenplus-ice'));
assert(html([r[6]],'prelesson-only').includes('ICE Sheets only'));
assert.doesNotMatch(html(r), /PreLesson|Before the lesson/i);
assert.equal(sandbox.iceWording('1 Pre-Lesson Sheet and 2 Pre Lesson Sheets'), '1 ICE Sheet and 2 ICE Sheets');
assert.equal(sandbox.resourceLabel({displayName:'Y5T1E09 PreLesson Sheets Diary Writing.pdf'}), 'ICE Y5T1E09 Diary Writing.pdf');
assert.equal(sandbox.resourceLabel({displayName:'Y4T1E04 Answer Pack 11+ PreLesson Sheet Commas.pdf'}), 'Answer Pack ICE Y4T1E04 11+ Commas.pdf');
assert.equal(sandbox.resourceLabel({displayName:'FAR310725Y5T3EE16VRP01.pdf'}), 'FAR310725Y5T3EE16VRP01.pdf');
for (const year of [1,2,3,4,5,6]) for (const subject of ['maths','english']) {
  const view = subject+'-year'+year;
  sandbox.activeLessonViewId=()=>view;
  const rows=Object.freeze([
    make('prelesson','PreLesson Sheets','old','core-prelesson'),
    make('answer-pack','Answer Pack PreLesson Sheets','key','core-prelesson'),
    make('homework','ICE Y5T1E09 Diary Writing.pdf','new'),
    make('prelesson','11+ PreLesson Sheet','extra','elevenplus-prelesson','elevenPlus'),
    make('prelesson','FAR310725Y5T3EE16VRP01.pdf','verbal','vr-prelesson','vr'),
    make('prelesson','Pre Lesson Sheet','fallback',''),
    make('answer-pack','Answer Pack','fallback-key','')
  ]);
  const out=html(rows);
  assert.equal(out.split('data-resource-section="core-ice"').length,2);
  assert.match(out, /11\+ ICE Sheets/);
  assert.match(out, /VR ICE Sheets/);
  assert.doesNotMatch(out,/pre[ -]?lesson|Before the lesson/i);
  for (const row of rows) {
    assert.equal(out.split((row.protected?'data-answer':'data-direct-resource')+'="'+row.resourceId+'"').length,2);
    assert.equal(out.includes('/resources/'+row.resourceId+'/open?viewId='+view),!row.protected);
  }
  const early=html([rows[0],rows[4]],'prelesson-only');
  assert.match(early,/ICE Sheets only/);
  assert.doesNotMatch(early,/data-answer=|homework|elevenplus-ice/);
  assert.doesNotMatch(html([],'locked'),/data-direct-resource|data-answer=|ICE Sheets only/);
}
console.log('PASS ICE sheet grouping, permission-filtered views, protected answers, VR and homework separation');
