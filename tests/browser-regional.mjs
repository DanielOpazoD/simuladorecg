/** Exercise the production interface with the worker and the original sandbox
 * renderer. Read-only instrumentation observes messages, never drives playback. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { installWorkerTap, workerReplies, readTrace } from "./support/worker-tap.mjs";

const base=process.env.ECG_TEST_URL || "http://127.0.0.1:4173/";
const out=resolve(process.argv[2] || ".sites-runtime/regional");
await mkdir(out,{recursive:true});
const failures=[],results=[];
const factors={normal:1,hypo:.4,akinetic:0,dyskinetic:-.35};
const caption={normal:"Normal",hypo:"Hipocinesia",akinetic:"Acinesia",dyskinetic:"Discinesia"};
const shot=(page,name)=>page.screenshot({path:resolve(out,name+".png")});

async function open(browser,route,reduce=false) {
  const p=await browser.newPage({viewport:{width:1536,height:1024},reducedMotion:reduce?"reduce":"no-preference"});
  p.setDefaultTimeout(160000);
  p.on("pageerror",e=>failures.push(e.message));
  p.on("console",m=>{if(m.type()==="error")failures.push(m.text());});
  p.on("popup",()=>failures.push("Unexpected new tab"));
  await installWorkerTap(p);
  await p.addInitScript(()=>{
    if(window.parent!==window) window.addEventListener("message",e=>{
      if(e.data?.type==="mq:rhythm")window.lastFrame=e.data;
    });
  });
  await p.route("https://fonts.googleapis.com/**",r=>r.fulfill({body:"",contentType:"text/css"}));
  await p.goto(new URL(route,base).href,{waitUntil:"domcontentloaded"});
  await p.waitForSelector("#lm-time");
  return p;
}
const mode=p=>p.locator("[data-wm-mode][aria-pressed=true]").getAttribute("data-wm-mode");
const click=(p,key)=>p.locator("[data-wm-mode="+key+"]").click();
const state=p=>p.evaluate(()=>{
  const wave=document.querySelector(".lm-wave"), graph=document.querySelector(".wm-chart");
  const cursor=wave.querySelector(".lm-cursor"), dot=document.querySelector(".wm-point").getBoundingClientRect();
  const box=graph.getBoundingClientRect(), ecg=wave.getBoundingClientRect();
  const offset=Math.round(+wave.dataset.start*+wave.dataset.fs);
  return {i:+cursor.dataset.index,at:offset+ +cursor.dataset.index,
    sample:+graph.dataset.index,slider:+document.querySelector("#lm-time").value,
    x:dot.left+dot.width/2, xECG:ecg.left+ecg.width*cursor.transform.baseVal.getItem(0).matrix.e/wave.viewBox.baseVal.width,
    excursion:(32-48*(dot.top+dot.height/2-box.top)/box.height)/25,
    width:box.width,ecg:ecg.width,paths:[...wave.querySelectorAll(".lm-signal")].map(n=>n.getAttribute("d"))};
});
async function check(p,key,level,expected) {
  const s=await state(p);
  assert.equal(await mode(p),key);
  assert.equal(s.sample,s.i);
  assert.equal(s.slider,s.i);
  assert(Math.abs(s.x-s.xECG)<1);
  assert(Math.abs(s.width-s.ecg)<1);
  assert(Math.abs(s.excursion-factors[key]*level)<.004,"Unexpected sign or magnitude for "+key);
  if(expected) {
    assert.equal(s.at,expected.at);
    assert.deepEqual(s.paths,expected.paths);
  }
  return s;
}
async function fits(p) {
  assert.deepEqual(await p.evaluate(()=>["#dialog","#lm-panel",".lm-reading",".wm-track",".wm-key",".wm-controls","[data-wm-mode]"]
    .filter(sel=>Array.from(document.querySelectorAll(sel)).some(e=>e.scrollWidth>e.clientWidth+1))),[]);
}
function verifyTiming(t,s) {
  const b=t.events.beats.filter(b=>Math.round(b.time*t.fs)<=s.at).at(-1);
  const qrs=Math.round(b.time*t.fs);
  assert.equal((s.at-qrs)*1000/t.fs,280);
  return qrs;
}

async function fallback() {
  const browser=await chromium.launch({args:["--disable-webgl"]});
  try {
    const p=await open(browser,"?caso=inferior&explorar=III&comparar=aVL",true);
    const count=await workerReplies(p), t=await readTrace(p);
    assert.equal(await mode(p),"hypo");
    assert(await p.locator("[data-lm-play]").isDisabled());
    const j=await state(p);
    assert(t.events.beats.some(b=>Math.round((b.time+b.qrs)*t.fs)===j.at));
    await p.click("[data-wm-jump=peak]");
    const full=await check(p,"hypo",1);
    const qrs=verifyTiming(t,full);
    for(const key of Object.keys(factors)) {
      await click(p,key);
      await check(p,key,1,full);
      await p.click("[data-wm-jump=rest]");
      const rest=await check(p,key,0);
      assert.equal(rest.at,qrs);
      await p.locator("#lm-time").fill(String(rest.i+Math.round(.18*t.fs)));
      await check(p,key,.5);
      await p.click("[data-wm-jump=peak]");
      await check(p,key,1,full);
    }
    await p.click("[data-reel=aVL]");
    await p.click("[data-lm-view=axis]");
    assert.equal(await p.locator(".wm-controls").isVisible(),false);
    assert.equal(await p.locator(".wm-track").isVisible(),false);
    await p.click("[data-lm-view=heart]");
    await p.click("[data-lm-source=atlas]");
    await p.click("[data-lm-source=case]");
    assert.equal((await check(p,"dyskinetic",1)).at,full.at);
    await p.getByRole("button",{name:"Punto J",exact:true}).click();
    assert.equal((await state(p)).at,j.at);
    await p.click("[data-wm-jump=peak]");
    await shot(p,"Sin-WebGL");
    for(const width of [1366,1024,820,768,390,320]) {
      await p.setViewportSize({width,height:width===1366?768:844});
      await fits(p);
      await check(p,"dyskinetic",1);
    }
    assert.equal(await workerReplies(p),count);
    results.push({id:"inferior",j:j.at,qrs,peak:full.at,fs:t.fs,signalUnchanged:true,states:4});
    await p.close();
    for(const id of ["old_anterior","wellens_b","diffuse","sgarbossa","sinus"]) {
      const q=await open(browser,"?caso="+id+"&explorar=V2&movimiento=acinesia");
      if(id==="old_anterior"){
        verifyTiming(await readTrace(q),await check(q,"akinetic",1));
        await q.click("[data-lm-reset]");
        assert.equal(await q.locator("[data-lm-phase][aria-pressed=true]").innerText(),"QRS");
      } else assert.equal(await q.locator(".wm-controls,.wm-chart").count(),0);
      results.push({id,controls:await q.locator(".wm-controls").count()});
      await q.close();
    }
  } finally {await browser.close();}
}

async function scene() {
  const browser=await chromium.launch({args:process.env.ECG_MESA==="1"?
    ["--use-gl=angle","--use-angle=gl-egl","--enable-webgl","--ignore-gpu-blocklist"]:[]});
  try{
    const p=await open(browser,"?caso=anterior&explorar=V3&movimiento=discinesia");
    const count=await workerReplies(p), t=await readTrace(p);
    const start=await check(p,"dyskinetic",1), qrs=verifyTiming(t,start);
    const scene=p.locator("#lm-scene[data-ready=true]");
    await scene.waitFor();
    const frame=await (await scene.elementHandle()).contentFrame();
    const images=[];
    async function check3D(key,at,level) {
      const ms=1000*at/t.fs;
      await frame.waitForFunction(({key,ms})=>window.lastFrame?.perfusion?.motion===key &&
        window.lastFrame.t===ms && window.__ecg.st.t===ms && !window.__ecg.dirty,{key,ms});
      const msg=await frame.evaluate(()=>window.lastFrame);
      assert.equal(msg.perfusion.wall,"anterior");
      assert.equal(msg.perfusion.artery,"lad");
      assert(Math.abs(msg.squeeze-level)<1e-6);
      results.push({id:"anterior",key,ms,squeeze:msg.squeeze,layer:msg.perfusion.layer});
    }
    for(const key of ["dyskinetic","normal","hypo","akinetic"]){
      if(key!=="dyskinetic")await click(p,key);
      await check(p,key,1,start);
      await check3D(key,start.at,1);
      await fits(p);
      await shot(p,caption[key]);
      const pixels=await scene.screenshot();
      for(const other of images)assert(!pixels.equals(other),"Unchanged 3D image");
      images.push(pixels);
    }
    await p.click("[data-wm-jump=rest]");
    await check(p,"akinetic",0);
    await check3D("akinetic",qrs,0);
    await shot(p,"Reposo");
    await p.locator("#lm-time").fill(String(start.i-Math.round(.10*t.fs)));
    await check(p,"akinetic",.5);
    await check3D("akinetic",start.at-Math.round(.10*t.fs),.5);
    await p.click("[data-wm-jump=peak]");
    await click(p,"dyskinetic");
    await check3D("dyskinetic",start.at,1);
    await p.setViewportSize({width:390,height:844});
    await fits(p);
    await check(p,"dyskinetic",1);
    await shot(p,"Movil");
    await p.click("[data-layer=native]");
    await p.waitForSelector(".lm-heart[data-ready]");
    await check(p,"dyskinetic",1);
    await shot(p,"Esquema");
    const native=p.locator(".lm-heart");
    const a=await native.screenshot();
    await click(p,"normal");
    await check(p,"normal",1);
    const b=await native.screenshot();
    assert(!a.equals(b));
    await p.click("[data-layer=intero]");
    await check3D("normal",start.at,1);
    assert.equal(await workerReplies(p),count);
  }finally{await browser.close();}
}

try {
  if(process.env.ECG_ONLY!=="scene")await fallback();
  if(process.env.ECG_ONLY!=="fallback")await scene();
  assert.deepEqual(failures,[]);
  console.log("OK",results.length);
} finally {
  await writeFile(resolve(out,"regional-"+(process.env.ECG_ONLY||"all")+".json"),JSON.stringify({base,results,failures},null,2));
}
