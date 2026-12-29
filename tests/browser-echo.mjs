/** Production UI, real signal worker and actual MQ1995 iframe. Navigation and
 * playback use only user controls. Run against a build via ECG_TEST_URL. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { installWorkerTap, readTrace, workerReplies } from "./support/worker-tap.mjs";

const base=process.env.ECG_TEST_URL || "http://127.0.0.1:4173/";
const only=process.env.ECG_ONLY || "all";
assert(["fallback","scene","all"].includes(only));
const out=resolve(process.argv[2] || ".sites-runtime/echo");
await mkdir(out,{recursive:true});
const failures=[], results=[];
const scan="canvas.eco-scan";
const modes=["normal","hypo","akinetic","dyskinetic"];
const shot=(p,name)=>p.screenshot({path:resolve(out,name+".png")});
const view=(p,key)=>p.click("[data-lm-view="+key+"]");
const mode=(p,key)=>p.click("[data-wm-mode="+key+"]");
const plane=(p,key)=>p.click("[data-eco-plane="+key+"]");
const jump=(p,key)=>p.click("[data-wm-jump="+key+"]");

async function open(browser,query,reduced=false,truncated=false) {
  const p=await browser.newPage({viewport:{width:1536,height:1024},reducedMotion:reduced?"reduce":"no-preference"});
  p.setDefaultTimeout(90000);
  p.on("pageerror",e=>failures.push([query,e.message]));
  p.on("console",m=>{if(m.type()==="error")failures.push([query,m.text()]);});
  p.on("popup",()=>failures.push([query,"Unexpected new tab"]));
  await installWorkerTap(p);
  await p.addInitScript(()=>{
    if(window.parent!==window) window.addEventListener("message",e=>{
      if(e.data?.type==="mq:rhythm")window.lastFrame=e.data;
    });
  });
  await p.route("https://fonts.googleapis.com/**",r=>r.fulfill({body:"",contentType:"text/css"}));
  if(truncated)await p.route("**/anatomy/rodero-mean.runs",r=>r.fulfill({body:Buffer.of(0,1)}));
  await p.goto(new URL(query,base).href,{waitUntil:"domcontentloaded"});
  await p.waitForSelector("#lm-time");
  if(!truncated && await p.locator(scan).isVisible())await p.waitForSelector(scan+"[data-source=volume]");
  return p;
}

// Read all the clocks in one task so advancing playback cannot race the checks.
async function check(p,expected={}) {
  const f=await p.evaluate(sel=>{
    const get=s=>document.querySelector(s);
    const c=get(sel), data=c.dataset, wave=get(".lm-wave");
    const fs=+wave.dataset.fs, i=+get(".lm-cursor").dataset.index;
    const offset=Math.round(+wave.dataset.start*fs);
    return {
      visible:c.getBoundingClientRect().width>0,tab:get("[data-lm-view][aria-selected=true]").dataset.lmView,
      i,at:offset+i,fs,slider:+get("#lm-time").value,graph:+get(".wm-chart").dataset.index,
      index:+data.index,squeeze:+data.squeeze,plane:data.plane,motion:data.motion,target:data.target,
      selected:get("[data-eco-plane][aria-pressed=true]").dataset.ecoPlane,
      mode:get("[data-wm-mode][aria-pressed=true]").dataset.wmMode,
      guides:get("[data-eco-guides]").getAttribute("aria-pressed"),
      paths:[...wave.querySelectorAll(".lm-signal")].map(n=>n.getAttribute("d")),
    };
  },scan);
  assert(f.visible);
  assert.equal(f.tab,"echo");
  assert.equal(f.slider,f.i);
  assert.equal(f.graph,f.i);
  assert.equal(f.index,f.i);
  assert.equal(f.selected,f.plane);
  assert.equal(f.mode,f.motion);
  assert(f.squeeze>=0 && f.squeeze<=1);
  for (const [k,v] of Object.entries(expected)) {
    if(k==="squeeze")assert(Math.abs(f[k]-v)<1e-6,"squeeze "+f[k]+" expected "+v);
    else assert.deepEqual(f[k],v,k);
  }
  return f;
}
async function qrsAtPeak(p,peak) {
  const trace=await readTrace(p,{seconds:0});
  assert.equal(peak.fs,trace.fs);
  const starts=trace.events.beats.map(b=>Math.round(b.time*trace.fs));
  const qrs=starts.filter(n=>n<=peak.at).at(-1);
  assert.equal(1000*(peak.at-qrs)/trace.fs,280);
  return qrs;
}
async function fits(p) {
  const selectors=[".eco-sweep","#dialog","#lm-panel",".lm-reading",".wm-track",".wm-controls","[data-eco-plane]"];
  assert.deepEqual(await p.evaluate(list=>list.filter(sel=>[...document.querySelectorAll(sel)]
    .some(e=>e.scrollWidth>e.clientWidth+1)),selectors),[]);
}
async function image(p) {
  const png=await p.locator(scan).evaluate(c=>{
    if(!c.width || !c.height || !c.getContext("2d"))throw Error("No echo pixels");
    return c.toDataURL("image/png");
  });
  return createHash("sha256").update(png).digest("hex");
}

// Without guide marks, grades must actually change the image in systole,
// converge at QRS onset and remain indistinguishable outside the plane.
async function compare(p,peak,qrs,inPlane) {
  const rest=new Set(), systole=new Set();
  for(const motion of modes) {
    await mode(p,motion);
    const fixed={motion,plane:peak.plane,target:String(inPlane),paths:peak.paths,guides:"false"};
    await check(p,{...fixed,at:peak.at,squeeze:1});
    systole.add(await image(p));
    await jump(p,"rest");
    await check(p,{...fixed,at:qrs,squeeze:0});
    rest.add(await image(p));
    await jump(p,"peak");
    await check(p,{...fixed,at:peak.at,squeeze:1});
  }
  assert.equal(rest.size,1,"Grades must coincide at rest");
  assert.equal(systole.size,inPlane?4:1,"Unexpected grade effect at systole");
  assert(!systole.has([...rest][0]),"The reference wall must move");
  return {rest:rest.size,systole:systole.size};
}

async function fallback(browser) {
  const p=await open(browser,"?caso=inferior&explorar=III&comparar=aVL&movimiento=hipocinesia",true);
  const replies=await workerReplies(p);
  assert(await p.locator("[data-lm-play]").isDisabled());
  assert.equal(await p.locator("[data-lm-view=echo]").count(),1,"Missing Echo tab on inferior case");
  assert.equal(await p.evaluate(()=>document.createElement("canvas").getContext("webgl2")===null),true);
  assert(!(await p.locator(scan).isVisible()));
  await view(p,"echo");
  await p.waitForSelector(scan+"[data-source=volume]");
  await plane(p,"A2C");
  const peak=await check(p,{plane:"A2C",target:"true",motion:"hypo",squeeze:1,guides:"true"});
  assert.equal(peak.paths.length,2);
  const qrs=await qrsAtPeak(p,peak);
  await shot(p,"Eco-sin-WebGL");
  await p.click("[data-eco-guides]");
  const counts=await compare(p,peak,qrs,true);
  const offset=p.locator("[data-eco-offset]");
  for(const v of ["PSAX","A4C","PLAX","A2C"]) {
    await plane(p,v);
    const center=await image(p);
    assert.equal(await offset.inputValue(),"0");
    const positions=new Set([center]);
    for(const [key,n] of [["ArrowRight",1],["Home",-100],["End",100]]) {
      await offset.press(key);
      await check(p,{at:peak.at,paths:peak.paths,plane:v,squeeze:1});
      assert.equal(await offset.inputValue(),String(n));
      assert.equal(await p.locator(scan).getAttribute("data-offset"),String(n/100));
      positions.add(await image(p));
    }
    assert.equal(positions.size,4,"Distinct tissue at adjacent and extreme positions in "+v);
    await p.click("[data-eco-center]");
    assert.equal(await image(p),center,"Return to reference plane in "+v);
  }
  await offset.fill("46");
  const previous=await image(p);
  await view(p,"heart");
  assert(!(await offset.isVisible()));
  await view(p,"echo");
  assert.equal(await offset.inputValue(),"46");
  assert.equal(await image(p),previous);
  await p.click("[data-eco-center]");
  results.push({keyboard:true,distinctPositionsPerPlane:4,reversible:true});
  for(const [ms,squeeze] of [[80,0],[180,.5],[280,1],[380,.5],[480,0]]) {
    const at=qrs+ms*peak.fs/1000;
    await p.locator("#lm-time").fill(String(peak.i-peak.at+at));
    await check(p,{at,squeeze,paths:peak.paths});
  }
  await jump(p,"peak");
  await p.click("[data-eco-guides]");
  const fixed={at:peak.at,paths:peak.paths,motion:"dyskinetic",squeeze:1};
  for(const v of ["heart","axis","chest"]) {
    await view(p,v);
    assert(!(await p.locator(scan).isVisible()));
    await view(p,"echo");
    await check(p,fixed);
  }
  await p.click("[data-lm-source=atlas]");
  assert(!(await p.locator(scan).isVisible()));
  await p.click("[data-lm-source=case]");
  await check(p,fixed);
  await p.click("[data-lm-compare]");
  assert.equal((await check(p,{at:peak.at})).paths.length,1);
  await p.click("[data-lm-compare]");
  await check(p,fixed);
  await p.click("[data-reel=aVL]");
  assert.equal((await check(p,{at:peak.at})).paths.length,2);
  for(const width of [1366,1024,820,768,390,320]) {
    await p.setViewportSize({width,height:width===1366?768:844});
    await fits(p);
    await check(p,{at:peak.at});
  }
  await shot(p,"Eco-320");
  assert.equal(await workerReplies(p),replies);
  results.push({id:"inferior",fs:peak.fs,qrs,peak:peak.at,distinctFrames:counts,reduced:true});
  await p.close();

  const offline=await open(browser,"?caso=anterior&explorar=V3&movimiento=hipocinesia&eco=A2C",true,true);
  await offline.getByText("Esquema fijo · Sin volumen",{exact:true}).waitFor();
  assert(!await offline.locator("[data-eco-offset]").isVisible());
  await check(offline,{motion:"hypo",plane:"A2C",target:"true",squeeze:1});
  await jump(offline,"rest");
  await check(offline,{motion:"hypo",plane:"A2C",squeeze:0});
  results.push({truncatedVolume:"fixed scheme",sweepHidden:true});
  await offline.close();

  for(const [id,v] of [["anterior","A2C"],["lateral","A4C"],["posterior","PLAX"],["inferior_lcx","PSAX"],
      ["old_inferior","PSAX"],["old_anterior","A2C"],["rv_infarct","A4C"]]) {
    const page=await open(browser,"?caso="+id+"&explorar=V2&movimiento=acinesia&eco="+v);
    const full=await check(page,{plane:v,motion:"akinetic",target:"true",squeeze:1});
    const onset=await qrsAtPeak(page,full);
    const result={id,plane:v,fs:full.fs,qrs:onset,peak:full.at};
    if(id==="rv_infarct") {
      await shot(page,"Eco-VD");
      await plane(page,"A2C");
      const outside=await check(page,{plane:"A2C",target:"false",at:full.at,paths:full.paths});
      await shot(page,"Eco-fuera-de-plano");
      await page.click("[data-eco-guides]");
      result.outside=await compare(page,outside,onset,false);
      await page.click("[data-eco-return]");
      await check(page,{plane:"A4C",target:"true",at:full.at,paths:full.paths,guides:"false"});
      assert(await page.locator("[data-eco-plane=A4C]").evaluate(b=>b===document.activeElement));
      result.inside=await compare(page,full,onset,true);
      await plane(page,"PSAX");
      const rv=await check(page,{plane:"PSAX",target:"true",at:full.at,paths:full.paths});
      result.shortAxis=await compare(page,rv,onset,true);
      await page.click("[data-eco-guides]");
      await shot(page,"Eco-VD-PSAX");
    }
    results.push(result);
    await page.close();
  }
  for(const id of ["wellens_b","diffuse","sgarbossa","sinus"]) {
    const page=await open(browser,"?caso="+id+"&explorar=V2&movimiento=discinesia&eco=A2C");
    assert.equal(await page.locator("[data-lm-view=echo],canvas.eco-scan").count(),0);
    results.push({id,eligible:false});
    await page.close();
  }
}

async function scene(browser) {
  const p=await open(browser,"?caso=anterior&explorar=V3&movimiento=discinesia&eco=A2C");
  p.setDefaultTimeout(160000);
  const replies=await workerReplies(p);
  const peak=await check(p,{motion:"dyskinetic",plane:"A2C",squeeze:1,guides:"true",target:"true"});
  const qrs=await qrsAtPeak(p,peak);
  const iframe=p.locator("#lm-scene[data-ready=true]");
  await iframe.waitFor();
  const frame=await (await iframe.elementHandle()).contentFrame();
  async function synced(expected) {
    const f=await check(p,expected);
    const ms=1000*f.at/f.fs;
    await frame.waitForFunction(({ms,motion})=>window.lastFrame?.perfusion?.motion===motion &&
      window.lastFrame.t===ms && window.__ecg.st.t===ms && !window.__ecg.dirty,{ms,motion:f.motion});
    const msg=await frame.evaluate(()=>window.lastFrame);
    assert.equal(msg.perfusion.wall,"anterior");
    assert.equal(msg.perfusion.artery,"lad");
    assert(Math.abs(msg.squeeze-f.squeeze)<1e-6);
    results.push({id:"anterior",plane:f.plane,motion:f.motion,ms,squeeze:f.squeeze});
    return f;
  }
  for(const v of ["A2C","A4C","PLAX","PSAX"]) {
    await plane(p,v);
    await synced({plane:v,at:peak.at,paths:peak.paths,squeeze:1,target:"true"});
    await fits(p);
    await shot(p,"Eco-"+v);
  }
  await plane(p,"A2C");
  for(const motion of modes) {
    await mode(p,motion);
    await synced({motion,at:peak.at,paths:peak.paths,squeeze:1});
  }
  await jump(p,"rest");
  await synced({at:qrs,squeeze:0});
  await shot(p,"Eco-reposo");
  const wave=p.locator(".lm-wave");
  await wave.scrollIntoViewIfNeeded();
  const box=await wave.boundingBox(), end=Number(await p.locator("#lm-time").getAttribute("max"));
  const halfway=peak.i-.1*peak.fs;
  await p.mouse.move(box.x+box.width*.25,box.y+box.height*.5);
  await p.mouse.down();
  await p.mouse.move(box.x+box.width*halfway/end,box.y+box.height*.5,{steps:3});
  await p.mouse.up();
  const scrub=await synced({paths:peak.paths});
  assert(Math.abs(scrub.i-halfway)<=1 && Math.abs(scrub.squeeze-.5)<.02);
  await p.selectOption("[data-lm-speed]","0.125");
  // Pause on the first changed sample. Two remote clicks can be several
  // seconds apart on software WebGL, restarting an already finished clip.
  const playback=await p.evaluate(()=>new Promise(resolve=>{
    const button=document.querySelector("[data-lm-play]"),slider=document.querySelector("#lm-time");
    const i=Number(slider.value);
    const observer=new MutationObserver(()=>{
      if(Number(slider.value)===i)return;
      observer.disconnect();
      const playing=button.getAttribute("aria-pressed")==="true";
      if(playing)button.click();
      resolve({playing,paused:button.getAttribute("aria-pressed")==="false"});
    });
    observer.observe(slider,{attributes:true,attributeFilter:["aria-valuetext"]});
    button.click();
    setTimeout(()=>{observer.disconnect();resolve(null);},10000);
  }));
  assert.deepEqual(playback,{playing:true,paused:true});
  const paused=await synced({paths:peak.paths});
  assert(paused.i>scrub.i && paused.i<end);
  assert(paused.i-scrub.i<=Math.ceil(.032*peak.fs));
  assert.equal(await p.locator("[data-lm-play]").getAttribute("aria-pressed"),"false");
  results.push({id:"anterior",advanceMs:(paused.i-scrub.i)*1000/peak.fs,paused:true});
  await jump(p,"peak");
  await synced({at:peak.at,squeeze:1});
  await p.setViewportSize({width:390,height:844});
  await fits(p);
  await check(p,{at:peak.at,paths:peak.paths});
  await shot(p,"Eco-movil");
  await p.setViewportSize({width:320,height:844});
  await fits(p);
  await check(p,{at:peak.at,paths:peak.paths});
  await shot(p,"Eco-3D-320");
  await p.setViewportSize({width:1536,height:1024});
  await p.click("[data-lm-options]");
  if(!(await p.locator("[data-layer=native]").isVisible()))await view(p,"heart");
  await p.click("[data-layer=native]");
  if(!(await p.locator(scan).isVisible()))await view(p,"echo");
  const native=p.locator(".lm-heart[data-ready]");
  await native.waitFor();
  await check(p,{at:peak.at,motion:"dyskinetic"});
  await shot(p,"Eco-Rodero");
  const before=await native.screenshot();
  await mode(p,"normal");
  await check(p,{at:peak.at,motion:"normal",paths:peak.paths});
  assert(!before.equals(await native.screenshot()),"Rodero image did not change");
  assert.equal(await workerReplies(p),replies);
  results.push({id:"anterior",nativeChanged:true,signalUnchanged:true});
}

try {
  for(const test of [fallback,scene]) {
    if(only!=="all" && only!==test.name)continue;
    const args=test===fallback?["--disable-webgl"]:process.env.ECG_MESA==="1"?
      ["--use-gl=angle","--use-angle=gl-egl","--enable-webgl","--ignore-gpu-blocklist"]:[];
    const browser=await chromium.launch({args});
    try { await test(browser); } finally { await browser.close(); }
  }
  assert.deepEqual(failures,[]);
  console.log("OK",results.length);
} catch(error) {
  failures.push(error.stack);
  throw error;
} finally {
  await writeFile(resolve(out,"echo-"+only+".json"),JSON.stringify({base,results,failures},null,2));
}
