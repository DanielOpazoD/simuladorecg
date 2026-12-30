import { reveal, showAdjust, chooseTool } from "./support/study-controls.mjs";
/** Menu geometry and contextual reading against the actual built application. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {installWorkerTap,workerReplies,waitForReply} from './support/worker-tap.mjs';
const out=resolve(process.argv[2]??'../ECG-QA/view-simplification');await mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[],errors=[];let active,failure;
const url=process.env.ECG_TEST_URL??'http://127.0.0.1:4173/';
const ready=p=>p.locator('#signal-loading').waitFor({state:'hidden'});
const geometry=p=>p.evaluate(()=>{const b=document.querySelector('#canvas-wrap').getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,scrollY,doc:document.documentElement.scrollHeight};});
async function importCase(page,c){const n=await workerReplies(page);await page.locator('#file-input').setInputFiles({name:'case.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(c))});await waitForReply(page,n);}
// Closing is asynchronous: the close event is a later task and the focus return a microtask after it; compare only once settled.
const armClose=p=>p.evaluate(()=>{const d=document.querySelector('#dialog');window.__dialogClose={fired:false,done:new Promise(r=>d.addEventListener('close',()=>{window.__dialogClose.fired=true;queueMicrotask(()=>requestAnimationFrame(()=>r()));},{once:true}))};});
async function settleClose(p,action){await armClose(p);await action();const hiddenFirst=await p.evaluate(()=>!document.querySelector('#dialog').open&&!window.__dialogClose.fired);await p.evaluate(()=>window.__dialogClose.done);return hiddenFirst;}
try {
 for(const viewport of [{width:1440,height:900},{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:844,height:390}]){
  const page=active=await browser.newPage({viewport,reducedMotion:'reduce'});await installWorkerTap(page);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await ready(page);await page.evaluate(()=>document.fonts.ready);
  const c=await page.evaluate(()=>window.__ecgTap.last.ecg);assert.equal(c.view.format,'3x4+1');assert.equal(c.acquisition,'ideal');
  assert.equal(await page.locator('#reading-details > h3').innerText(),'Qué comprobar');
  assert(await page.getByRole('region',{name:'Lectura del ECG',exact:true}).isVisible());
  await reveal(page,'.reading-more');
  assert(await page.locator('#structured-description').isVisible());assert.equal(await page.locator('#reading-details > summary,[data-action=present-30]').count(),0);
  assert.equal(await page.locator('#inspector .control-limits').count(),0);
  assert.equal(await page.locator('#structured-description dt,#structured-description dl,#structured-description h3').count(),0);
  assert(!(await page.locator('#structured-description').innerText()).includes('Ref. ST'));
  assert.equal(await page.locator('#trace-calibration').evaluate(e=>getComputedStyle(e).textAlign),'right');
  assert.equal(await page.locator('[data-mode=rhythm],[data-action=annotations],[data-key=filter],.view-settings,.view-aids').count(),0);
  await page.locator('.reading-more summary').click();await page.evaluate(()=>scrollTo(0,0));
  const before=await geometry(page),pixels=await page.locator('#ecg').evaluate(e=>e.toDataURL()),n=await workerReplies(page);
  await page.locator('.paper-menu > summary').click();
  assert.deepEqual(await geometry(page),before,'Opening Vista must not move the ECG or extend the page');
  const menu=await page.locator('.view-options').evaluate(e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,overflow:e.scrollHeight-e.clientHeight};});
  assert(menu.x>=0&&menu.y>=0&&menu.right<=viewport.width+1&&menu.bottom<=viewport.height+1,JSON.stringify(menu));assert(menu.overflow<=1,'No scrolling inside Vista at standard sizes');
  assert.deepEqual(await page.locator('[data-key="view.format"] option').evaluateAll(es=>es.filter(e=>!e.disabled).map(e=>e.value)),['3x4+1','6x2','12x1']);
  assert.equal(await page.locator('.view-tabs [role=tab]').count(),2);
  await page.screenshot({path:resolve(out,`vista-${viewport.width}.png`)});
  await page.keyboard.press('Escape');assert.deepEqual(await geometry(page),before);
  assert.equal(await page.locator('#ecg').evaluate(e=>e.toDataURL()),pixels);assert.equal(await workerReplies(page),n);
  await page.locator('#ecg').focus();await page.keyboard.press('r');assert.equal(await page.locator('[data-mode=paper]').getAttribute('aria-selected'),'true');assert.equal(await workerReplies(page),n);
  await reveal(page,'.reading-more');
  const reference=page.getByRole('button',{name:'Referencia del ST',exact:true});await reference.scrollIntoViewIfNeeded();
  const beforeReference=await geometry(page);await reference.click();await page.locator('#dialog').waitFor({state:'visible'});const openReference=await geometry(page);
  assert.match(await page.locator('#dialog').innerText(),/V2–V3.*2 mm.*varón/);
  const dialog=await page.locator('#dialog').evaluate(e=>({scroll:e.scrollHeight-e.clientHeight,h:e.getBoundingClientRect().height}));
  assert(dialog.scroll<=1&&dialog.h<=viewport.height,'The reference is a short note without scrolling');
  await page.screenshot({path:resolve(out,`reference-${viewport.width}.png`)});
  const closeAsync=await settleClose(page,()=>page.keyboard.press('Escape'));await page.locator('#dialog').waitFor({state:'hidden'});
  assert(await reference.evaluate(e=>document.activeElement===e));assert.deepEqual(await geometry(page),beforeReference,JSON.stringify({viewport,beforeReference,openReference,closeAsync}));
  assert.equal(await page.locator('#ecg').evaluate(e=>e.toDataURL()),pixels);assert.equal(await workerReplies(page),n);
  if(viewport.width===1440){
   // Only the six authorized controls remain, with applicability checked per rhythm.
   for(const [rhythm,hidden,visible]of [
    ['sinus',[],['hr','pr','axis','qrs','conduction','qtc']],['af',['pr'],['hr','qrs']],
    ['flutter',['hr','pr'],['qrs','conduction']],['vt',['pr','axis','conduction','qrs','qtc'],['hr']],
    ['vf',['hr','pr','qrs','qtc','axis','conduction'],[]],['asystole',['hr','pr','qrs','qtc','axis','conduction'],[]]
   ]){
    await importCase(page,{...c,rhythm});
    await showAdjust(page);
    const fields=await page.locator('#quick-adjust [data-key]').evaluateAll(es=>es.filter(e=>e.checkVisibility()).map(e=>({key:e.dataset.key,disabled:e.disabled})));
    assert(fields.every(e=>!e.disabled));const seen=new Set(fields.map(e=>e.key));
    hidden.forEach(key=>assert(!seen.has(key),rhythm+' hides '+key));visible.forEach(key=>assert(seen.has(key),rhythm+' retains '+key));
    assert.equal(await page.locator('#adjust,#inspector').count(),0);results.push({rhythm,visible:[...seen]});
   }
   await importCase(page,c);await showAdjust(page);await page.locator('#quick-adjust').scrollIntoViewIfNeeded();
   await page.locator('#toast.visible').waitFor({state:'hidden'});await page.screenshot({path:resolve(out,'adjust-desktop.png')});
   results.push({adjustHeight:await page.locator('#quick-adjust').evaluate(e=>e.getBoundingClientRect().height)});
   await chooseTool(page,'about');await page.getByText('Cómo se genera este ECG',{exact:true}).click();
   assert.match(await page.locator('#dialog').innerText(),/Límites del modelo/);assert(await page.locator('#dialog #amplitude-note').isVisible());
   assert.equal(await page.locator('.information-content > details').count(),3);
   await page.keyboard.press('Escape');await page.locator('#dialog').waitFor({state:'hidden'});
   // Import compatibility is deliberately broader than the three offered layouts.
   const legacy={...c,view:{...c.view,format:'3x4+3'},filter:'monitor',acquisition:'realistic'};await importCase(page,legacy);
   const actual=await page.evaluate(()=>window.__ecgTap.last.ecg);assert.equal(actual.view.format,legacy.view.format);assert.equal(actual.filter,'monitor');assert.equal(actual.acquisition,'realistic');
   assert.equal(await page.locator('[data-key="view.format"] option:checked').getAttribute('disabled'),'');
   await page.evaluate(()=>localStorage.setItem('ecglab-acquisition','realistic'));await page.reload();await ready(page);assert.equal(await page.evaluate(()=>window.__ecgTap.last.ecg.acquisition),'realistic');
  }
  results.push({viewport,menu,stablePaper:true,closeAsync});await page.close();
 }
 assert.deepEqual(errors,[]);
}catch(e){failure=String(e.stack??e);if(active&&!active.isClosed())await active.screenshot({path:resolve(out,'failure.png')}).catch(()=>{});}
finally{await browser.close();await writeFile(resolve(out,'results.json'),JSON.stringify({passed:!failure,results,errors,failure},null,2));}
console.log(JSON.stringify({passed:!failure,cases:results.length,failure,evidence:out}));if(failure)process.exitCode=1;
