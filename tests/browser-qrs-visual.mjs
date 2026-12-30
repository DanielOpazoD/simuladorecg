/** Exercise the production UI. No interception or replacement of signal data. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { installWorkerTap, workerReplies, waitForReply, readTrace } from "./support/worker-tap.mjs";

const base=process.env.ECG_TEST_URL ?? "http://127.0.0.1:4173/";
const out=resolve(process.argv[2] ?? ".sites-runtime/qrs");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:["--disable-webgl"]});
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
page.setDefaultTimeout(30000);
const errors=[];
page.on("pageerror",e=>errors.push(e.message));
await page.route("https://fonts.googleapis.com/**",r=>r.fulfill({body:"",contentType:"text/css"}));
await installWorkerTap(page);
const loc=s=>page.locator(s);
const act=k=>loc(`[data-qv="${k}"]`).tap();
const move=async url=>{await page.goto(new URL(url,base).href,{waitUntil:"domcontentloaded"});await waitForReply(page,0)};
const size=async(width,height)=>{await page.setViewportSize({width,height});await page.waitForTimeout(180)};
const shot=async name=>{
  await page.waitForTimeout(200);
  const dims=await page.evaluate(()=>{
    const d=document.querySelector("#dialog");
    const rects=[...document.querySelectorAll(".qv-body>.qv-row .qv-paper")].map(el=>el.getBoundingClientRect());
    return {doc:document.documentElement.scrollWidth-innerWidth,dlg:d.open?d.scrollWidth-d.clientWidth:0,
      bottom:rects.length?Math.round(Math.max(...rects.map(r=>r.bottom))):0,h:innerHeight};
  });
  console.log(name,dims);
  await page.screenshot({path:resolve(out,name+".png")});
  assert(dims.doc<=1&&dims.dlg<=1&&dims.bottom<=dims.h);
};
const selects=loc(".qv-picks select");
const pair=()=>selects.evaluateAll(els=>els.map(e=>e.value));
const key=s=>page.keyboard.press(s);
try {
  await move("?caso=sinus");
  const total=await workerReplies(page);
  await shot("leer");
  await loc("#case-prompt").tap();
  await loc("#qrs-visual").waitFor();
  await shot("eje");
  const marks=await loc(".qv-mark").allTextContents();
  assert.deepEqual(marks,["R","R","S"]);
  assert.equal(await loc(".qv-dial").count(),2);
  await act("full");await loc(".qv-context summary").tap();
  assert.deepEqual(await loc(".qv-mark").allTextContents(),["P","QRS","T","P","QRS","T"]);
  await shot("latido");
  await loc(".qv-context summary").tap();
  await act("zoom");
  await size(320,660);await shot("eje320");
  await size(1440,900);await shot("eje1440");
  await act("case");await shot("limb");
  const trace=await readTrace(page);
  const channels=Object.keys(trace.leads);
  assert.equal(channels.length,12);
  const observed=[];
  for(const key of channels){
    await selects.nth(0).selectOption(key);
    const [lead,peer]=await pair();
    assert.equal(lead,key);assert.notEqual(lead,peer);
    const svg=loc(".qv-body>.qv-row .qv-paper").first();
    assert.equal(await svg.getAttribute("data-lead"),key);
    const series=await svg.evaluate(g=>{
      const v=g.querySelector("svg").viewBox.baseVal;
      const coords=g.querySelector(".qv-wave").getAttribute("d").slice(1).split("L").map(row=>row.split(",").map(Number));
      const baseline=g.querySelector(".qv-base").getAttribute("d").split("H")[0].slice(3);
      return {coords,baseline:+baseline,start:+g.dataset.start,end:+g.dataset.end,w:v.width,
        step:+document.querySelector(".qv-scale span:last-child").textContent.split(" × ")[1].split(" ")[0].replace(",",".")};
    });
    assert.equal(series.coords.length,series.end-series.start+1);
    // Every rendered sample must match one and the same acquired complex.
    const values=trace.leads[key];
    const matches=trace.events.beats.map((b,i)=>{
      const q=Math.round(b.time*trace.fs);
      const a=Math.round((b.time-.04)*trace.fs),z=Math.round((b.time-.02)*trace.fs);
      const ref=values.slice(a,z+1).reduce((s,y)=>s+y,0)/(z-a+1);
      return series.coords.every(([x,y],n)=>Math.abs(x-n*1000/(trace.fs*20))<.00051 &&
        Math.abs((series.baseline-y)*series.step-values[q+series.start+n]+ref)<.00051*series.step)?i:-1;
    }).filter(i=>i>=0);
    assert(matches.length,key+" must match the signal");
    observed.push(matches);
  }
  assert(observed[0].some(i=>observed.every(set=>set.includes(i))));
  await selects.nth(0).selectOption('V1'); await selects.nth(1).selectOption('V6');
  assert.equal(await loc(".qv-dial").count(),0);assert.equal(await loc(".qv-mini .qv-paper").count(),6);
  await shot("chest");
  await size(390,844);await shot("chest390");
  await act("full");await shot("chestFull");
  await act("axis");await act("case");
  assert.deepEqual(await pair(),["V1","V6"]);
  await key("Escape");
  assert.equal(await workerReplies(page),total);
  await loc("[data-action=lead-map]").click();
  await loc("[data-reel=V1]").click();
  await loc("[data-lm-compare]").click();
  const index=await loc("#lm-time").inputValue();
  await loc("[data-lm-qrs]").click();
  assert.deepEqual(await pair(),["V1","V6"]);
  await shot("fromMap");
  await act("axis");await act("back");
  assert.equal(await loc("#lm-time").inputValue(),index);
  assert.equal(await loc("#lm-heart-lead").inputValue(),"V1");
  assert(await loc("[data-lm-qrs]").evaluate(el=>el===document.activeElement));
  await loc("[data-lm-qrs]").click();await key("Escape");
  assert(await loc("#lead-map").isVisible());await key("Escape");
  assert.equal(await workerReplies(page),total);
  await loc("[data-action=practice]").click();
  await loc("[data-answer]:enabled").first().waitFor();
  assert(await loc("#case-prompt").isHidden());assert(await loc("[data-action=lead-map]").isDisabled());
  await page.emulateMedia({reducedMotion:"reduce"});
  await move("?qrs=eje");
  assert(await loc("[data-qv=replay]").isHidden());
  await act("close");await loc("[data-action=theme]").evaluate(e=>e.click());
  await loc("#case-prompt").tap();await shot("theme");
  await act("close");
  for(const caso of ["af","vvi","vf","asystole","rbbb","anterior"]){
    await move("?caso="+caso+"&qrs=V1&comparar=V6");
    await loc("#qrs-visual").waitFor();await shot(caso);
    if(["vf","asystole"].includes(caso))assert.equal(await loc(".qv-paper").count(),0);
    if(["af","vvi"].includes(caso))assert.equal(await loc(".qv-fill,.qv-mark").count(),0);
    await act("close");
  }
  await size(320,660);await move("?caso=anterior&explorar=V3&movimiento=hipocinesia&eco=A2C");
  await loc("#lm-tab-echo").waitFor();
  await shot("eco");
  await loc("[data-lm-qrs]").click();await shot("fromEco");
  await act("back");assert.equal(await loc("#lm-tab-echo").getAttribute("aria-selected"),"true");
  assert.deepEqual(errors,[]);console.log("OK · 12 derivaciones, 2 ejemplos, mapa, práctica y eco");
}finally{await browser.close()}
