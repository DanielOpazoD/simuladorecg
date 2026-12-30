/** Validate the acquired waveform and the independent, sandboxed 3D renderer
 * against the worker output. All controls are driven from the host UI. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { installWorkerTap, workerReplies, readTrace } from "./support/worker-tap.mjs";

const base = process.env.ECG_TEST_URL || "http://127.0.0.1:4173/";
const out = resolve(process.argv[2] || ".sites-runtime/ritmo");
await mkdir(out,{recursive:true});
const failures=[], results=[];
const report = {base,results,failures};
async function open(browser,id) {
  const p = await browser.newPage({viewport:{width:1536,height:1024}});
  p.setDefaultTimeout(150000);
  p.on("pageerror",e=>failures.push(e.message));
  p.on("console",m=>{ if(m.type()==="error") failures.push(m.text()); });
  p.on("popup",()=>failures.push("Unexpected new tab"));
  await installWorkerTap(p);
  await p.route("https://fonts.googleapis.com/**",r=>r.fulfill({body:"",contentType:"text/css"}));
  await p.goto(new URL("?caso="+id+"&explorar=II",base).href,{waitUntil:"domcontentloaded"});
  await p.locator("#rh-time").waitFor();
  return p;
}
const index = async p=>Number(await p.locator("#rh-time").inputValue());
const capture = (p,label)=>p.screenshot({path:resolve(out,label+".png")});
const fits = async p=>assert.deepEqual(await p.evaluate(()=>["#dialog","#lm-panel",".rh-reading",".lm-selection",".lm-select-row",".rh-toggle"]
  .filter(sel=>{const e=document.querySelector(sel);return e && e.scrollWidth>e.clientWidth+1;})),[]);

async function checkTrace(p,t) {
  const {fs,leads}=t;
  const i=await index(p);
  const svg=await p.locator(".rh-wave").evaluate(w=>({
    from:+w.dataset.start,to:+w.dataset.end,unit:+w.dataset.unit,
    paths:[...w.querySelectorAll(".rh-signal")].map(el=>el.getAttribute("d")),
    cursor:w.querySelector(".rh-cursor").transform.baseVal.getItem(0).matrix.e,
    height:w.viewBox.baseVal.height,width:w.viewBox.baseVal.width,
    dots:[...w.querySelectorAll(".rh-cursor circle")].map(el=>+el.getAttribute("cy")),
    keys:["#lm-heart-lead","#lm-peer"].map(sel=>document.querySelector(sel)?.value).filter(Boolean),
  }));
  assert.equal(svg.to-svg.from,4*fs);
  assert(Math.abs(svg.cursor-svg.width*(i-svg.from)/(svg.to-svg.from))<.001);
  assert.equal(svg.keys.length,svg.paths.length);
  const zero=svg.height/(2*svg.keys.length), gain=svg.width*.04*fs/(svg.to-svg.from)/svg.unit;
  for (const [k,key] of svg.keys.entries()) {
    const values=svg.paths[k].split(/[ML,\s]+/).filter(Boolean).map(Number);
    assert.equal(values.length,2*(svg.to-svg.from+1));
    const y=n=>zero*(2*k+1)-leads[key][n]*gain;
    assert(Math.abs(svg.dots[k]-y(i))<1e-6);
    for(let j=svg.from;j<=svg.to;j++){
      assert(Math.abs(values[2*(j-svg.from)+1]-y(j))<.0051);
    }
  }
  const grid = await p.locator("[data-qrs]").evaluateAll(nodes=>nodes.map(n=>+n.dataset.qrs));
  assert.deepEqual(grid,t.events.beats.map(b=>Math.round(b.time*fs)).filter(j=>j>=svg.from&&j<=svg.to));
}

async function fallback(){
  const browser=await chromium.launch({args:["--disable-webgl"]});
  try {
    for (const id of ["wenckebach","complete_v","af","flutter3","pvc","vf","asystole","rbbb"]) {
      const p=await open(browser,id);
      const t=await readTrace(p), count=await workerReplies(p);
      assert.equal(t.case.presetId,id);
      const at=await index(p);
      const label=await p.locator(".rh-lesson h3").innerText();
      await checkTrace(p,t);
      if(id==="wenckebach") {
        assert.equal(label,"P no conducida");
        const blocked=Number(await p.locator('[data-path="blocked"]').first().getAttribute("data-p"));
        assert(at>blocked && at<blocked+.1*t.fs);
        assert.equal(await p.locator(".rh-link").count()>=3,true);
        await p.click("[data-rh-prev]");
        assert.equal(await index(p),blocked);
        await p.click("[data-rh-next]");
        assert(await index(p)>blocked);
        await p.click("[data-rh-anchor]");
        assert.equal(await index(p),at);
        await p.click('[data-rh-view="beat"]');
        await p.locator(".lm-wave").waitFor();
        await p.click('[data-rh-view="sequence"]');
        assert.equal(await index(p),at);
        await p.click('[data-lm-view="axis"]');
        await p.click('[data-lm-view="heart"]');
        await checkTrace(p,t);
        await p.click('[data-lm-source="atlas"]');
        await p.click('[data-lm-source="case"]');
        assert.equal(await index(p),at);
        await p.locator("#rh-time").press("End");
        assert.equal(await index(p),t.fs*10-1);
        await checkTrace(p,t);
        await p.locator("#rh-time").press("Home");
        await p.click("[data-rh-play]");
        await p.waitForFunction(()=>document.querySelector("#rh-time").valueAsNumber>10);
        await p.click("[data-rh-play]");
        assert.equal(await p.locator("[data-rh-play]").getAttribute("aria-pressed"),"false");
        await p.emulateMedia({reducedMotion:"reduce"});
        await p.waitForFunction(()=>document.querySelector("[data-rh-play]").disabled);
        await p.click("[data-rh-anchor]");
      }
      if(id==="complete_v") assert.equal(await p.locator(".rh-link,.rh-block").count(),0);
      if(["af","flutter3","vf","asystole"].includes(id)) assert.equal(await p.locator("[data-p]").count(),0);
      if(id==="flutter3") assert((await p.locator(".rh-f").count())>10);
      if(id==="pvc") assert.equal(label,"Extrasístole ventricular");
      if(["vf","asystole"].includes(id)) assert.equal(await p.locator(".rh-ladder,[data-rh-view]").count(),0);
      await p.click("[data-lm-compare]");
      await p.selectOption("#lm-heart-lead","V1");
      assert.equal(await index(p),at);
      await checkTrace(p,t);
      assert.equal(await p.locator("[data-reel]").count(),12);
      await p.click('[data-reel="V6"]');
      await checkTrace(p,t);
      if(id==="wenckebach") for(const width of [1024,820,390,360,320]) {
        await p.setViewportSize({width,height:844});
        await fits(p);
        if(width===320)await capture(p,"Ajuste");
      }
      assert.equal(await workerReplies(p),count);
      await p.click('[data-action="close-dialog"]');
      await p.locator("#lead-map").waitFor({state:"detached"});
      results.push({id,at,label,signalUnchanged:true});
      await p.close();
    }
  }finally{await browser.close();}
}
async function scene(){
  const browser=await chromium.launch({args:process.env.ECG_MESA==="1"?
    ["--use-gl=angle","--use-angle=gl-egl","--enable-webgl","--ignore-gpu-blocklist"]:[]});
  try{
    const p=await open(browser,"wenckebach"), t=await readTrace(p);
    const count=await workerReplies(p);
    const start=await index(p);
    const element=p.locator("#lm-scene[data-ready=true]");
    await element.waitFor();
    assert.equal(await element.getAttribute("sandbox"),"allow-scripts");
    assert.match(await element.getAttribute("src"),/escena=ritmo/);
    assert.equal(await p.locator("[data-layer=valvole]").count(),0);
    const frame=await (await element.elementHandle()).contentFrame();
    const observe=async()=>{
      const i=await index(p), ms=1000*i/t.fs;
      await frame.waitForFunction(ms=>window.__ecg.st.t===ms && !window.__ecg.dirty,ms);
      const state=await frame.evaluate(()=>{
        const {SC,st,NORM}=window.__ecg, ev=SC.ev();
        return {normal:SC===NORM,t:st.t,play:st.play,a:ev.a.length,v:ev.v.length,cond:SC.cond(),mech:SC.mech()};
      });
      assert.equal(state.normal,false);
      assert.equal(state.t,ms);
      assert.equal(state.play,false);
      results.push({id:"MQ1995",...state});
      return state;
    };
    const stopped=await observe();
    assert.equal(stopped.a,1);
    assert.equal(stopped.v,0);
    assert.equal(stopped.cond[1],-999);
    assert.equal(stopped.mech.v,1);
    await checkTrace(p,t);
    await capture(p,"Wenckebach");
    const b=t.events.beats.filter(b=>b.time<start/t.fs).at(-1);
    await p.locator("#rh-time").fill(String(Math.round((b.time+.5*b.qrs)*t.fs)));
    const q=await observe();
    assert.equal(q.v,1);
    assert(q.cond[2]>0 && q.cond[3]>0);
    assert(q.mech.v<1);
    await capture(p,"Conducido");
    await p.click("[data-rh-anchor]");
    assert.deepEqual(await observe(),stopped);
    await p.setViewportSize({width:390,height:844});
    await fits(p);
    await capture(p,"Movil");
    assert.equal(await workerReplies(p),count);
    await p.click('[data-action="close-dialog"]');
    await p.locator("#lead-map").waitFor({state:"detached"});
    assert(frame.isDetached());
  }finally{await browser.close();}
}
try {
  if(process.env.ECG_ONLY!=="scene") await fallback();
  if(process.env.ECG_ONLY!=="fallback") await scene();
  assert.deepEqual(failures,[]);
} finally {
  await writeFile(resolve(out,"rhythm-"+(process.env.ECG_ONLY||"all")+".json"),JSON.stringify(report,null,2));
}
console.log(JSON.stringify(report));
