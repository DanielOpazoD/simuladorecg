import { reveal, showAdjust, chooseTool } from "./support/study-controls.mjs";
/** Simplification contracts: layout, source preservation and no signal work for reading. */
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import {installWorkerTap,workerReplies} from './support/worker-tap.mjs';
import {chooseCatalogPreset} from './support/catalog-navigation.mjs';
const out=resolve(process.argv[2]??'../ECG-QA/essential-reading');await mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[],errors=[];let active,failure;
const ready=p=>p.locator('#signal-loading').waitFor({state:'hidden'});
const paper=p=>p.locator('#ecg').evaluate(e=>({pixels:e.toDataURL(),x:e.getBoundingClientRect().x+scrollX,y:e.getBoundingClientRect().y+scrollY,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}));
async function source(p){await chooseTool(p,'about');await p.getByText('Referencias y atribución',{exact:true}).click();assert.equal(await p.locator('.information-content > details').count(),3);}
async function close(p){await p.keyboard.press('Escape');await p.locator('#dialog').waitFor({state:'hidden'});}
try{
 for(const view of [{width:1440,height:900},{width:1280,height:720},{width:390,height:844},{width:320,height:568},{width:844,height:390},{width:1280,height:900,dark:true,text:200},{width:320,height:844,text:200}]){
  const page=active=await browser.newPage({viewport:{width:view.width,height:view.height},reducedMotion:'reduce'});
  await installWorkerTap(page);page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(dark=>localStorage.setItem('ecglab-theme',dark?'dark':'light'),!!view.dark);
  await page.goto(process.env.ECG_TEST_URL??'http://127.0.0.1:4173/');await ready(page);await page.evaluate(()=>document.fonts.ready);
  if(view.text){
   await page.addStyleTag({content:':root{font-size:200%!important}'});
   // The existing ResizeObserver schedules the new paper fit after 90 ms.
   // Read the baseline after that redraw, rather than comparing the old canvas to the new layout.
   await page.evaluate(()=>new Promise(r=>setTimeout(r,150)));
  }
  assert.equal(await page.locator('[data-key=acquisition]').count(),0);
  assert.equal(await page.locator('.view-options [data-key=acquisition],.view-options [data-action=teaching]').count(),0);
  assert.equal(await page.locator('[data-action=teaching]').count(),0);
  assert.equal(await page.locator('#structured-description dt,#structured-description dl,#structured-description h3').count(),0);
  await reveal(page,'.reading-more');
  const prose=page.locator('#structured-description .reading-prose');assert.equal(await prose.count(),1);assert(await prose.isVisible());
  const description=await prose.evaluate(p=>{const r=p.parentElement.getBoundingClientRect(),b=p.getBoundingClientRect();return {x:b.x,left:r.left,right:b.right,limit:r.right,overflow:p.scrollWidth-p.clientWidth,text:p.innerText};});
  assert(description.x>=description.left-1&&description.right<=description.limit+1&&description.overflow<=1,JSON.stringify(description));
  for(const figure of ['144','84','397'])assert(!description.text.includes(figure),'Header figure '+figure+' repeated in the prose');
  const replies=await workerReplies(page);
  assert.equal(await page.locator('#adjust,#inspector,#exploration-context').count(),0);
  await showAdjust(page);
  // The editor refits the visible paper on wide screens. Measure stability
  // after that resize, retaining the worker count taken before opening it.
  await page.waitForFunction(()=>document.querySelector('#quick-adjust').checkVisibility());
  await page.evaluate(()=>new Promise(r=>setTimeout(r,150)));
  const before=await paper(page);
  const hitboxes=await page.locator('#quick-adjust input:visible,#quick-adjust select:visible').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().height));
  assert(hitboxes.every(h=>h>=44));
  await page.locator('#quick-adjust').scrollIntoViewIfNeeded();await page.screenshot({path:resolve(out,`adjust-${view.width}-${view.text??100}.png`)});
  assert.deepEqual(await paper(page),before);assert.equal(await workerReplies(page),replies);
  if(view.width===1440){
   await chooseCatalogPreset(page,'anterior');await ready(page);
   const compact=page.locator('#omi-sheet');
   assert.equal(await compact.locator('h3,.omi-note,details').count(),0);
   assert.deepEqual(await compact.locator('dt').allTextContents(),['Escenario','Clave de lectura','Cuidado']);
   const context=await compact.locator('.omi-sheet-escenario p').allTextContents(),caution=await compact.locator('.omi-sheet-cuidado p').allTextContents();
   const image=await paper(page),n=await workerReplies(page);
   await source(page);assert.equal(await page.locator('#dialog .omi-note').count(),3);
   const full=await page.locator('#dialog .omi-sheet').innerText();context.concat(caution).forEach(t=>assert(full.includes(t)));
   assert(await page.locator('#dialog .omi-sheet').getByText('ECG',{exact:true}).isVisible());
   await close(page);assert.deepEqual(await paper(page),image);assert.equal(await workerReplies(page),n);
   await reveal(page,'.reading-more');
   await page.locator('#structured-description [data-action=st-reference]').click();
   assert.equal(await page.locator('.dialog-head .st-reference-actions').count(),0);
   await page.locator('#dialog [data-action=st-zoom]').click();await page.locator('.st-zoom').waitFor();await close(page);
   assert(await page.locator('#structured-description [data-action=st-reference]').evaluate(e=>document.activeElement===e));
   assert.deepEqual(await paper(page),image);assert.equal(await workerReplies(page),n);
   await showAdjust(page);
   await page.locator('#quick-adjust [data-key=hr]').press('ArrowRight');await ready(page);
   assert(await page.locator('[data-action=reset]').isEnabled());assert(!/Exploración personalizada/.test(await page.locator('#case-title').innerText()));assert.equal(await compact.locator('.omi-sheet').count(),0);
   await source(page);assert.equal(await page.locator('#dialog .omi-sheet').count(),0);await close(page);
   await chooseCatalogPreset(page,'anterior');await ready(page);const current=await page.evaluate(()=>window.__ecgTap.last.ecg);await page.locator('#file-input').setInputFiles({name:'reversed.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...current,artifacts:{...current.artifacts,reversed:true}}))});await ready(page);
   assert.equal(await compact.locator('.omi-sheet').count(),0);await source(page);assert.equal(await page.locator('#dialog .omi-sheet').count(),0);await close(page);
   await page.getByRole('button',{name:'Practicar',exact:true}).click();await ready(page);
   assert.equal(await compact.locator('.omi-sheet').count(),0);await source(page);assert.equal(await page.locator('#dialog .omi-sheet').count(),0);await close(page);
   assert.equal(await page.locator('[data-key=acquisition]').count(),1);
   assert.equal(await page.locator('.view-options [data-key=acquisition]').count(),1);
   assert.equal(await page.locator('#inspector [data-key=acquisition]').count(),0);
   await page.locator('#quiz-panel [data-answer]').first().click();
   assert.equal(await page.locator('[data-key=acquisition]').count(),1);
   assert.equal(await page.locator('.view-options [data-key=acquisition]').count(),1);
   const quizReplies=await workerReplies(page);
   await page.getByRole('button',{name:'Leer',exact:true}).click();
   assert.equal(await page.locator('[data-key=acquisition]').count(),0);
   assert.equal(await workerReplies(page),quizReplies,'Leaving practice removes its temporary control without generation');
   // After answered practice, the next case exposes only the retained six-field editor.
   await page.getByRole('button',{name:'Practicar',exact:true}).click();await ready(page);
   await page.locator('#quiz-panel [data-answer]').first().click();
   await page.getByRole('button',{name:'Leer',exact:true}).click();
   await chooseCatalogPreset(page,'sinus');await ready(page);
   await showAdjust(page);
   const conduction=page.locator('#quick-adjust [data-key=conduction]');await conduction.selectOption('rbbb');await ready(page);
   assert(await page.locator('#quiz-panel').isHidden());
   assert.equal(await page.locator('[data-key=acquisition]').count(),0);
   results.push({sourceGates:['unaltered','custom','reversed','quiz'],sourceNotesPreserved:true,stZoomReturnsFocus:true});
  }
  results.push({view,columnsAligned:true,secondaryActionsDoNotOverlap:true,paperUnchanged:true});await page.close();
 }
 assert.deepEqual(errors,[]);
}catch(e){failure=String(e.stack??e);if(active&&!active.isClosed())await active.screenshot({path:resolve(out,'failure.png')}).catch(()=>{});}
finally{await browser.close();await writeFile(resolve(out,'results.json'),JSON.stringify({results,errors,failure,passed:!failure},null,2));}
console.log(JSON.stringify({passed:!failure,cases:results.length,failure,evidence:out}));if(failure)process.exitCode=1;
