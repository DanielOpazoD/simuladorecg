/** Check the clinical view against the final signal worker, including the
 * separate MQ1995 renderer. No test-only controls in the shipped app. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { installWorkerTap, workerReplies, readTrace } from "./support/worker-tap.mjs";

const base = process.env.ECG_TEST_URL || "http://127.0.0.1:4173/";
const out = resolve(process.argv[2] || ".sites-runtime/coronarias");
await mkdir(out,{recursive:true});
const results=[], failures=[];
const capture=(p,name)=>p.screenshot({path:resolve(out,name+".png")});
const fits=async p=>assert.deepEqual(await p.evaluate(()=>["#dialog","#lm-panel",".lm-reading",".co-key",".lm-selection",".lm-select-row",".co-finding",".lm-reel"]
  .filter(sel=>{const e=document.querySelector(sel);return e && e.scrollWidth>e.clientWidth+1;})),[]);
async function open(browser,id,lead,pair="") {
  const p=await browser.newPage({viewport:{width:1536,height:1024}});
  p.setDefaultTimeout(150000);
  p.on("pageerror",e=>failures.push(e.message));
  p.on("console",m=>{ if(m.type()==="error") failures.push(m.text()); });
  p.on("popup",()=>failures.push("Unexpected new tab"));
  await installWorkerTap(p);
  await p.addInitScript(()=>{
    if(window.parent!==window) window.addEventListener("message",e=>{
      if(e.data?.type==="mq:rhythm") window.lastFrame=e.data;
    });
  });
  await p.route("https://fonts.googleapis.com/**",r=>r.fulfill({body:"",contentType:"text/css"}));
  await p.goto(new URL("?caso="+id+"&explorar="+lead+(pair?"&comparar="+pair:""),base).href,{waitUntil:"domcontentloaded"});
  await p.locator("#lm-time").waitFor();
  await fits(p);
  return p;
}
const sample=p=>p.locator(".lm-wave").evaluate(w=>Math.round(+w.dataset.start*+w.dataset.fs)+Number(w.querySelector(".lm-cursor").dataset.index));
async function checkST(p,t,after=false) {
  const i=await sample(p), {fs,leads}=t;
  const at=seconds=>Math.round(seconds*fs);
  const b=t.events.beats.find(b=>at(b.time+b.qrs+(after ? .06 : 0))===i);
  assert(b,"Cursor at sampled J or J+60");
  const j=b.time+b.qrs;
  const observed=await p.locator("[data-co-value]").evaluateAll(nodes=>nodes.map(n=>[n.dataset.coValue,n.textContent]));
  assert.equal(observed.length,12);
  for(const [lead,text] of observed) {
    const mean=(a,z)=>{const arr=leads[lead].slice(at(a),at(z)+1);return arr.reduce((x,y)=>x+y,0)/arr.length;};
    const value=(after?leads[lead][i]:mean(j,j+.01))-mean(b.time-.04,b.time-.02);
    const display=Number(text.replace(",",".").replace("−","-"));
    assert(text && Math.abs(display-value)<=.0050001,lead+" "+text+" / "+value);
    if(await p.locator("#lm-heart-lead,#lm-peer").evaluateAll((opts,k)=>opts.some(o=>o.value===k),lead))
      assert((await p.locator(".co-measure").innerText()).includes(text));
  }
  return i;
}

async function fallback(){
  const browser=await chromium.launch({args:["--disable-webgl"]});
  try {
    for(const [id,lead,wall,artery,focus] of [
      ["inferior","III","inferior","rca"],["inferior_lcx","V6","posterolateral","lcx"],
      ["posterior","V2","posterior","lcx"],["diffuse","V5","diffuse","none"],
      ["wellens_a","V3","anterior","lad","ST–T"],["old_inferior","III","inferior","none","QRS"],
      ["sgarbossa","V6","none","none"],["pericarditis","V4"],
    ]) {
      const p=await open(browser,id,lead);
      const count=await workerReplies(p), t=await readTrace(p);
      const key=p.locator(".co-key");
      if(!wall) {
        assert.equal(await key.count(),0);
      } else {
        assert.equal(await key.getAttribute("data-wall"),wall);
        assert.equal(await key.getAttribute("data-artery"),artery);
        assert.equal(await p.locator("[data-lm-phase][aria-pressed=true]").innerText(),focus??"Punto J");
        const start=await sample(p);
        if(!focus) {
          await checkST(p,t);
          await p.waitForSelector(".co-distribution span");
          await p.click("[data-lm-compare]");
          assert.equal(await sample(p),start);
          if(id==="inferior") {
            assert.equal(await p.locator("#lm-peer").inputValue(),"aVL");
            assert.equal(await p.locator("[data-reel=aVL]").getAttribute("data-co-role"),"mirror");
          }
          await p.getByRole("button",{name:"J + 60",exact:true}).click();
          const next=await checkST(p,t,true);
          if(id==="posterior") {
            await p.selectOption(".co-swap select","rca");
            assert.equal(await key.getAttribute("data-artery"),"rca");
            assert.equal(await sample(p),next);
            await capture(p,"Posterior-sin-WebGL");
          }
          if(id==="inferior"){
            await p.click("[data-reel=aVL]");
            assert.equal(await p.locator("#lm-peer").inputValue(),"III");
            await p.click("[data-lm-view=axis]");
            assert.equal(await key.isVisible(),false);
            assert.equal(await p.locator("[data-co-value]").count(),0);
            await p.click("[data-lm-view=heart]");
            await p.click("[data-lm-source=atlas]");
            await p.click("[data-lm-source=case]");
            assert.equal(await sample(p),next);
            await checkST(p,t,true);
          }
          for(const width of [1024,820,390,320]){
            await p.setViewportSize({width,height:844});
            await fits(p);
          }
        }
      }
      assert.equal(await workerReplies(p),count);
      results.push({id,lead,wall,artery,focus,signalUnchanged:true});
      await p.close();
    }
  }finally{await browser.close();}
}

async function scene(){
  const browser=await chromium.launch({args:process.env.ECG_MESA==="1"?
    ["--use-gl=angle","--use-angle=gl-egl","--enable-webgl","--ignore-gpu-blocklist"]:[]});
  try{
    const p=await open(browser,"anterior","V3"), t=await readTrace(p);
    const count=await workerReplies(p), start=await checkST(p,t);
    const element=p.locator("#lm-scene[data-ready=true]");
    await element.waitFor();
    assert.equal(await element.getAttribute("sandbox"),"allow-scripts");
    const frame=await (await element.elementHandle()).contentFrame();
    async function check(layer,index) {
      assert.equal(await sample(p),index);
      const ms=1000*index/t.fs;
      await frame.waitForFunction(({ms,layer})=>window.lastFrame?.perfusion?.layer===layer &&
          window.__ecg.st.t===ms && !window.__ecg.dirty,{ms,layer});
      const {perfusion,mode,t:time}=await frame.evaluate(()=>window.lastFrame);
      assert.equal(mode,"intero");
      assert.equal(time,ms);
      assert.equal(perfusion.wall,"anterior");
      assert.equal(perfusion.artery,"lad");
      results.push({id:"anterior",ms,perfusion,mode});
    }
    await check("both",start);
    assert.equal(await frame.locator("#n-centro").isVisible(),false);
    assert(await frame.evaluate(()=>window.__ecg.heart.children.some(
      n=>n.geometry?.attributes.aCoronary?.count===5240 && n.material.customProgramCacheKey().endsWith("-coronary"))));
    await capture(p,"Anterior");
    await p.click("[data-co-layer=wall]");
    await check("artery",start);
    await p.click("[data-co-layer=artery]");
    await check("off",start);
    await p.click("[data-co-reset]");
    await check("both",start);
    await p.click("[data-lm-compare]");
    await p.getByRole("button",{name:"J + 60",exact:true}).click();
    const next=await checkST(p,t,true);
    await check("both",next);
    await fits(p);
    await capture(p,"Comparar");
    await p.setViewportSize({width:390,height:844});
    await fits(p);
    await capture(p,"Movil");
    await p.click("[data-layer=native]");
    await p.waitForSelector(".lm-heart[data-ready]");
    await fits(p);
    assert.equal(await sample(p),next);
    await capture(p,"Esquema");
    assert.equal(await workerReplies(p),count);
  }finally{await browser.close();}
}
try{
  if(process.env.ECG_ONLY!=="scene")await fallback();
  if(process.env.ECG_ONLY!=="fallback")await scene();
  assert.deepEqual(failures,[]);
  console.log("OK",results.length);
}finally{
  await writeFile(resolve(out,"coronary-"+(process.env.ECG_ONLY||"all")+".json"),JSON.stringify({base,results,failures},null,2));
}
