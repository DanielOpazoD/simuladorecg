import { chooseTool } from "./support/study-controls.mjs";
/** Inline education: native interactions, lifecycle, source and paper preservation. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {chromium} from 'playwright';
import {chooseCatalogPreset} from './support/catalog-navigation.mjs';
import {installWorkerTap,readTrace,workerReplies,waitForReply} from './support/worker-tap.mjs';
const out=resolve(process.argv[2]??'../ECG-QA/inline-reading');await mkdir(dirname(out),{recursive:true});await mkdir(out);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const browser=await chromium.launch({args:["--disable-webgl"]}),results=[],errors=[];let failure,active;
const url=process.env.ECG_TEST_URL??'http://127.0.0.1:4173/';
const paper=p=>p.locator('#ecg').evaluate(e=>{const b=e.getBoundingClientRect();return {x:b.x+scrollX,y:b.y+scrollY,w:b.width,h:b.height,png:e.toDataURL()};});
try{
 for(const view of [{width:1440,height:900},{width:1280,height:720},{width:390,height:844,dark:true},{width:320,height:568}]){
  const page=active=await browser.newPage({viewport:{width:view.width,height:view.height},reducedMotion:'no-preference'});page.setDefaultTimeout(15000);await installWorkerTap(page);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(dark=>{localStorage.setItem('ecglab-acquisition','ideal');localStorage.setItem('ecglab-theme',dark?'dark':'light');},!!view.dark);
  await page.goto(url);await page.locator('#signal-loading').waitFor({state:'hidden'});
  assert(await page.locator('#reading-education').isVisible());assert(await page.locator('#reading-lesson').isHidden());
  assert.equal(await page.locator('[data-action=teaching],#teaching-root,[data-teach]').count(),0);
  for(const id of view.width===1440?['anterior','inferior','inferior_lcx']:['anterior']){
   await chooseCatalogPreset(page,id);await page.locator('#signal-loading').waitFor({state:'hidden'});
   const root=page.locator('#reading-lesson');
   const open=root.locator('[data-action=wall-echo]');
   await open.waitFor();
   assert.equal(await root.getAttribute('data-kind'),'integrated');
   assert.equal(await root.locator('button').count(),1);
   assert.match(await root.innerText(),/ilustrativa/);
   const order=await page.evaluate(()=>{
     const text=document.querySelector('#reading-education'),action=document.querySelector('#reading-lesson');
     return !!(text.compareDocumentPosition(action)&Node.DOCUMENT_POSITION_FOLLOWING)
       && text.getBoundingClientRect().bottom<=action.getBoundingClientRect().top+1;
   });
   assert(order,'Electrical explanation precedes the echo action');
   const before=hash(await readTrace(page,{seconds:65})),replies=await workerReplies(page),initial=await paper(page);
   await chooseTool(page,'theme');await chooseTool(page,'theme');
   await open.click();
   const slider=page.locator('#lm-time'),play=page.locator('[data-lm-play]');
   await page.locator('.eco-scan').waitFor();
   assert.equal(await play.getAttribute('aria-pressed'),'false');
   const end=await slider.getAttribute('max');
   assert(Number(end)>0);
   await slider.press('End');assert.equal(await slider.inputValue(),end);
   await slider.press('Home');assert.equal(await slider.inputValue(),'0');
   await play.click();await page.waitForFunction(()=>+document.querySelector('#lm-time').value>1);
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.locator('[data-lm-play]:disabled').waitFor();
   assert.equal(await play.getAttribute('aria-pressed'),'false');
   await slider.press('End');assert.equal(await slider.inputValue(),end);
   await slider.press('Home');
   await page.emulateMedia({reducedMotion:'no-preference'});
   await page.locator('[data-lm-play]:enabled').waitFor();
   await page.screenshot({path:resolve(out,`${id}-${view.width}-reading.png`)});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.keyboard.press('Escape');await page.locator('#lead-map').waitFor({state:'detached'});
   assert.deepEqual(await paper(page),initial);
   assert.equal(hash(await readTrace(page,{seconds:65})),before);assert.equal(await workerReplies(page),replies);
   if(view.width===320){
    await page.addStyleTag({content:'html {font-size:200% !important}'});await root.scrollIntoViewIfNeeded();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Text 200%: no page overflow');
    const r=await open.boundingBox();assert(r.height>=44&&r.width>=100);
    await page.screenshot({path:resolve(out,'320-text-200.png')});
   }
   results.push({id,view,sourceHash:before,sourceAndMeasuresPreserved:true,paperStable:true,explicitMotion:true,reducedMotion:true,electricalFirst:true});
  }
  // Unsupported cases have neither empty diagrams nor a notice asking for more settings.
  for(const id of view.width===1440?['sinus','af','av1','lbbb']:['af']){
   await chooseCatalogPreset(page,id);await page.locator('#signal-loading').waitFor({state:'hidden'});
   assert.equal(await page.locator('.lesson-echo').count(),0);if(id!=='av1')assert(await page.locator('#reading-lesson').isHidden());
   else assert(await page.evaluate(()=>!!(document.querySelector('#reading-lesson').compareDocumentPosition(document.querySelector('#structured-description'))&Node.DOCUMENT_POSITION_FOLLOWING)),'AV ladder keeps its place before the table');
  }
  if(view.width===1440){
   await chooseCatalogPreset(page,'anterior');await page.locator('#signal-loading').waitFor({state:'hidden'});
   await page.locator('[data-action=wall-echo]').click();await page.locator('[data-lm-play]').click();
   await page.locator('[data-lm-play][aria-pressed=true]').waitFor();
   await page.keyboard.press('Escape');await page.locator('#lead-map').waitFor({state:'detached'});
   await chooseCatalogPreset(page,'af');await page.locator('#signal-loading').waitFor({state:'hidden'});
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   assert(await page.locator('#reading-lesson').isHidden());assert.equal(await page.locator('#reading-lesson').getAttribute('data-kind'),null);
   await chooseCatalogPreset(page,'anterior');await page.locator('#signal-loading').waitFor({state:'hidden'});
   const c=(await readTrace(page)).case;c.phase='chronic';
   const loadCase=async()=>{
    const replies=await workerReplies(page);
    await page.evaluate(hash=>{location.hash=hash;},'#case='+Buffer.from(JSON.stringify(c)).toString('base64url'));
    await waitForReply(page,replies);
    return (await readTrace(page)).case;
   };
   assert.equal((await loadCase()).phase,'chronic');
   await page.locator('[data-action=wall-echo]').click();
   await page.locator('.eco-scan').waitFor();
   assert.match(await page.locator('#lead-map').innerText(),/no fecha el infarto ni identifica la arteria previa/);
   assert(await page.locator('[data-co-layer=artery]').isDisabled());
   await page.keyboard.press('Escape');await page.locator('#lead-map').waitFor({state:'detached'});
   c.phase='acute';c.artifacts.reversed=true;
   assert.equal((await loadCase()).artifacts.reversed,true);
   assert(await page.locator('#reading-lesson').isHidden());
   await page.locator('[data-action=practice]').click();await page.locator('#signal-loading').waitFor({state:'hidden'});
   assert.equal(await page.locator('#reading-education').textContent(),'');assert.equal(await page.locator('#reading-lesson').textContent(),'');assert.equal(await page.locator('#reading-lesson').getAttribute('data-kind'),null);
   await page.getByRole('button',{name:'Leer',exact:true}).click();results.push({practiceConcealed:true,reversedExcluded:true,chronicNoCulprit:true});
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
}catch(e){failure=String(e.stack??e);await active?.screenshot({path:resolve(out,'failure.png')}).catch(()=>{});}
finally{await browser.close();await writeFile(resolve(out,'results.json'),JSON.stringify({passed:!failure,results,errors,failure},null,2));}
console.log(JSON.stringify({passed:!failure,results:results.length,errors,failure,evidence:out}));if(failure)process.exitCode=1;
