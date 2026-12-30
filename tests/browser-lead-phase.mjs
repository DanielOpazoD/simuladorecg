/** ECG Lab's final acquired samples, the SVG time axis and the isolated
 * MQ engine are independent observations. Never set a renderer clock here. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { installWorkerTap, readTrace, waitForReply, workerReplies } from "./support/worker-tap.mjs";
import { chooseCatalogPreset } from "./support/catalog-navigation.mjs";

const url = process.env.ECG_TEST_URL || "http://127.0.0.1:4173/";
const out = resolve(process.argv[2] || ".sites-runtime/latido");
await mkdir(out,{recursive:true});
const errors=[], warnings=[], events=[];
const capture = (page,name) => page.screenshot({path:resolve(out,name+".png")});
const read = async (browser, path) => {
  const page = await browser.newPage({viewport:{width:1536,height:1024}});
  page.setDefaultTimeout(150_000);
  page.on("console",m=>{
    if (m.type()==="error") errors.push(m.text());
    if (m.type()==="warning") warnings.push(m.text());
  });
  page.on("pageerror",e=>errors.push(e.message));
  page.context().on("page",()=>errors.push("Unexpected second page"));
  await page.route("https://fonts.googleapis.com/**", route=>route.fulfill({body:"",contentType:"text/css"}));
  await installWorkerTap(page);
  const target = new URL(path,url).href;
  await page.goto(target,{waitUntil:"domcontentloaded"});
  await waitForReply(page,0);
  assert.match(await page.title(),/ECG Lab/);
  assert.equal(page.url(),target);
  assert.equal(await page.locator("vite-error-overlay").count(),0);
  await page.locator("#lm-panel").waitFor();
  assert.equal(await page.locator(".lm-reel button").count(),12);
  return page;
};
const fits = async page => {
  const over = await page.evaluate(()=>["#lead-map","#lm-panel","#dialog",".lm-reel",".lm-selection",".lm-reading"]
    .filter(sel=>{const e=document.querySelector(sel); return e.scrollWidth>e.clientWidth+1;}));
  assert.deepEqual(over,[]);
};

async function samples(page,trace) {
  const svg = await page.locator(".lm-wave").evaluate(w=>({
    start:Number(w.dataset.start),fs:Number(w.dataset.fs),unit:Number(w.dataset.unit),
    w:w.viewBox.baseVal.width,h:w.viewBox.baseVal.height,
    lines:Array.from(w.querySelectorAll(".lm-signal"),p=>p.getAttribute("d")),
    index:Number(w.querySelector(".lm-cursor").dataset.index),
    dots:Array.from(w.querySelectorAll("circle"),p=>Number(p.getAttribute("cy"))),
    mini:Array.from(document.querySelectorAll("[data-reel]"),b=>[b.dataset.reel,b.querySelector("path").getAttribute("d"),Number(b.querySelector("circle").getAttribute("cy"))]),
  }));
  assert.equal(svg.fs,trace.fs);
  const at = t => Math.round(t*trace.fs);
  const first=at(svg.start), qrs=trace.events.beats.find(b=>at(b.time)===first+at(.24));
  const path = d=>d.split(/[ML,\s]+/).filter(Boolean).map(Number);
  const n=path(svg.lines[0]).length/2;
  const excursion = key => {
    const row=trace.leads[key];
    const ref=row.slice(at(qrs.time-.04),at(qrs.time-.02)+1);
    const avg=ref.reduce((sum,v)=>sum+v,0)/ref.length;
    return row.slice(first,first+n).map(mv=>mv-avg);
  };
  const peak=Math.max(...svg.mini.flatMap(([key])=>excursion(key).map(Math.abs)));
  const check = (key,d,cy,base,w,gain) => {
    const coords=path(d), row=excursion(key);
    assert.equal(coords.length,n*2);
    for(let i=0;i<n;i++) {
      assert(Math.abs(coords[i*2]-i*w/(n-1))<=.0051);
      assert(Math.abs(coords[i*2+1]-(base-row[i]*gain))<=.0051);
    }
    assert(Math.abs(cy-(base-row[svg.index]*gain))<1e-6);
  };
  for(const [key,d,cy] of svg.mini) check(key,d,cy,27,84,23/peak);
  for(const [i,key] of ["V1","V6"].entries())
    check(key,svg.lines[i],svg.dots[i],(1+2*i)*svg.h/4,svg.w,svg.w/(n-1)*trace.fs*.04/svg.unit);
  events.push({samples:n,leads:svg.mini.length,sharedCursor:svg.index,compared:["V1","V6"]});
  return {first,qrs,at};
}

async function fallback(){
  const browser=await chromium.launch({args:["--disable-webgl"]});
  try {
    const p=await read(browser,"?explorar=V1&comparar=V6");
    await p.locator(".lm-heart").waitFor({state:"hidden"});
    await samples(p,await readTrace(p));
    for(const [width,height] of [[320,568],[390,844],[768,1024],[844,390],[1280,720]]) {
      await p.setViewportSize({width,height});
      await fits(p);
    }
    await p.keyboard.press("Escape");
    await p.locator("#dialog").waitFor({state:"hidden"});
    await p.locator('[data-reading-segment="7"]').click();
    const lead=await p.locator("#lead-explorer").getAttribute("data-lead");
    await p.locator(".lens-playhead").press("ArrowRight");
    const time=Number(await p.locator("#lead-explorer").getAttribute("data-playhead-time"));
    assert(time>0);
    await p.locator(".lm-from-paper").click();
    await p.locator("#lm-heart-lead").waitFor();
    assert.equal(await p.locator("#lm-heart-lead").inputValue(),lead);
    const shown=await p.locator(".lm-wave").evaluate(w=>Number(w.dataset.start)+Number(w.querySelector(".lm-cursor").dataset.index)/Number(w.dataset.fs));
    assert(Math.abs(time-shown)<=.001001);
    events.push({fromLens:lead,time,shown});
    await p.locator('[data-action="close-dialog"]').click();
    await p.locator('[data-finding="Progresión de R precordial"]').click();
    await p.locator('[data-action="lead-map"]').click();
    assert.equal(await p.locator("#lm-heart-lead").inputValue(),"V1");
    assert.equal(await p.locator("#lm-peer").inputValue(),"V6");
    await p.locator('[data-action="close-dialog"]').click();
    for(const id of ["af","vf"]){
      const count=await workerReplies(p);
      await chooseCatalogPreset(p,id);
      await waitForReply(p,count);
      await p.locator('[data-action="lead-map"]').click();
      assert.equal(await p.locator('#lm-scene[src*="escena=caso"],[data-layer=valvole]').count(),0);
      assert.equal(await p.locator(".rh-wave").count(),1);
      assert.equal(await p.locator(".rh-ladder [data-p]").count(),0);
      if(id==="af") {
        await p.click("[data-lm-compare]");
        assert.equal(await p.locator("[data-lm-test]").count(),0);
      } else {
        assert.equal(await p.locator(".lm-wave,.rh-ladder,[data-rh-view]").count(),0);
        assert.match(await p.locator(".rh-lesson").innerText(),/sin|No hay complejos QRS/);
      }
      await p.locator('[data-action="close-dialog"]').click();
      events.push({rhythm:id});
    }
  }finally{await browser.close();}
}

async function scene(){
  const browser=await chromium.launch({args:process.env.ECG_MESA==="1" ?
    ["--use-gl=angle","--use-angle=gl-egl","--enable-webgl","--ignore-gpu-blocklist"]:[]});
  try {
    const p=await read(browser,"?explorar=II");
    const count=await workerReplies(p),trace=await readTrace(p);
    const v=p.locator("#lm-scene[data-ready=true]");
    await v.waitFor();
    const f=await (await v.elementHandle()).contentFrame();
    assert(await f.evaluate(()=>window.__ecg.R.info.render.triangles>0 && !window.__ecg.st.play));
    await fits(p);
    await capture(p,"Latido");
    await p.click('[data-reel="V1"]');
    await p.click("[data-lm-compare]");
    assert.equal(await p.locator("#lm-peer").inputValue(),"V6");
    const {first,qrs,at}=await samples(p,trace);
    await f.waitForFunction(()=>window.__ecg.st.lead==="V1");
    await capture(p,"Comparar");
    const saved = await p.locator("#lm-time").inputValue();
    await p.click("[data-lm-qrs]");
    assert.deepEqual(await p.locator(".qv-picks select").evaluateAll(nodes=>nodes.map(el=>el.value)),["V1","V6"]);
    await p.click("[data-qv=back]");
    assert.equal(await p.locator("#lm-time").inputValue(),saved);
    assert.equal(await (await v.elementHandle()).contentFrame(),f);
    const anchors=[[qrs.time-qrs.pr,48],[qrs.time,220],[qrs.time+qrs.qrs,306],[qrs.time+qrs.qt,592]];
    for(const [seconds,ms] of anchors){
      const index=at(seconds)-first;
      await p.locator("#lm-time").fill(String(index));
      await f.waitForFunction(t=>window.__ecg.st.t===t && !window.__ecg.st.play,ms);
      assert.equal(Number(await p.locator(".lm-cursor").getAttribute("data-index")),index);
      if (ms === 306) assert.equal(await p.locator("#lm-time").inputValue(),String(index));
      events.push({index,mqMs:ms});
    }
    await p.click("[data-lm-compare]");
    await p.click("[data-lm-options]");
    await p.click("[data-layer=valvole]");
    await f.waitForFunction(()=>window.__ecg.st.mode==="valvole" && window.__ecg.st.t===592);
    await p.click("[data-lm-phase]:last-child");
    await f.waitForFunction(()=>window.__ecg.st.t>306 && window.__ecg.st.t<592);
    await capture(p,"Valvulas");
    await p.setViewportSize({width:390,height:844});
    await p.click("[data-layer=spaccato]");
    await p.click("[data-lm-phase]:nth-child(2)");
    await f.waitForFunction(()=>window.__ecg.st.mode==="spaccato" && window.__ecg.st.t>220 && window.__ecg.st.t<306);
    await fits(p);
    await capture(p,"Movil");
    await p.click("[data-lm-compare]");
    await capture(p,"Movil-comparar");
    assert.equal(await workerReplies(p),count);
    await f.locator("#stage").focus();
    await p.keyboard.press("Escape");
    await p.locator("#dialog").waitFor({state:"hidden"});
    // A dialog becomes hidden before the asynchronous close event disposes
    // its contents. Assert actual removal of both owners after that event.
    await p.locator("#lead-map").waitFor({state:"detached",timeout:10_000});
    assert.equal(await p.locator("#lm-scene").count(),0);
    assert(f.isDetached());
    events.push({sameSignal:true,closed:true});
  }finally{await browser.close();}
}

try {
  if(process.env.ECG_ONLY!=="scene") await fallback();
  if(process.env.ECG_ONLY!=="fallback") await scene();
  assert.deepEqual(errors,[]);
} finally {
  await writeFile(resolve(out,"report.json"),JSON.stringify({url,events,errors,warnings},null,2));
}
console.log(JSON.stringify({passed:true,events,errors,warnings}));
