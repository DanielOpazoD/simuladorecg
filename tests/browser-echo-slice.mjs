/** Real UI, signal worker and both WebGL renderers. Run against a build via
 * ECG_TEST_URL. Set ECG_MESA=1 for software EGL on Linux. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { installWorkerTap, workerReplies } from "./support/worker-tap.mjs";

const base=process.env.ECG_TEST_URL || "http://127.0.0.1:4173/";
const out=resolve(process.argv[2] || ".sites-runtime/echo-slice");
await mkdir(out,{recursive:true});
const args=process.env.ECG_MESA==="1"
  ? ["--use-gl=angle","--use-angle=gl-egl","--enable-webgl","--ignore-gpu-blocklist"]
  : ["--enable-unsafe-swiftshader"];
const browser=await chromium.launch({args});
const p=await browser.newPage({viewport:{width:1536,height:1024}});
const failures=[], results=[];
const hash=data=>createHash("sha256").update(data).digest("hex");
const scan=p.locator("canvas.eco-scan[data-source=volume]");
const mq=p.locator("#lm-scene[data-ready=true]");
const native=p.locator("canvas.lm-heart[data-ready=true]");
const surface=p.locator(".eco-drag");

async function drag(target,delta,held) {
  await target.scrollIntoViewIfNeeded();
  const {x,y,width,height}=await target.boundingBox();
  await p.mouse.move(x+width*.5,y+height*.5);
  await p.mouse.down();
  try {
    await p.mouse.move(x+width*(.5+delta),y+height*.5,{steps:3});
    if(held)await held();
  } finally {await p.mouse.up();}
}

async function clock() {
  const state=await scan.evaluate(c=>{
    const get=s=>document.querySelector(s);
    const wave=get(".lm-wave"), fs=Number(wave.dataset.fs);
    const i=Number(c.dataset.index);
    return {
      i,ms:1000*(Math.round(Number(wave.dataset.start)*fs)+i)/fs,
      cursor:Number(get(".lm-cursor").dataset.index),graph:Number(get(".wm-chart").dataset.index),
      player:Number(get("#lm-time").value),playing:get("[data-lm-play]").getAttribute("aria-pressed"),
      plane:c.dataset.plane,squeeze:Number(c.dataset.squeeze),motion:c.dataset.motion,
      offset:Number(c.dataset.offset),slider:get("[data-eco-offset]").valueAsNumber/100,
    };
  });
  const {i,ms,offset,slider,...rest}=state;
  assert(Number.isFinite(ms));
  assert.equal(slider,offset);
  assert.deepEqual(rest,{cursor:i,graph:i,player:i,playing:"false",
    plane:"PSAX",squeeze:1,motion:"dyskinetic"});
  return {i,ms,offset};
}

try {
  p.setDefaultTimeout(150000);
  p.on("pageerror",e=>failures.push(e.message));
  p.on("console",m=>{if(m.type()==="error")failures.push(m.text());});
  await installWorkerTap(p);
  await p.addInitScript(()=>{
    if(window.parent!==window)window.addEventListener("message",e=>{
      if(e.data?.type==="mq:rhythm")window.lastFrame=e.data;
    });
  });
  await p.route("https://fonts.googleapis.com/**",r=>r.fulfill({body:"",contentType:"text/css"}));
  await p.goto(new URL("?caso=anterior&explorar=V3&movimiento=discinesia&eco=PSAX",base).href,
    {waitUntil:"domcontentloaded"});
  await scan.waitFor();
  await mq.waitFor();
  const frame=await (await mq.elementHandle()).contentFrame();
  await p.click("[data-lm-options]");
  const peak=await clock(), replies=await workerReplies(p);
  assert.equal(peak.offset,0);

  async function check(layer,name) {
    const {i,ms,offset}=await clock();
    assert.equal(i,peak.i);
    assert.equal(ms,peak.ms);
    assert.equal(await p.locator("[data-layer="+layer+"]").getAttribute("aria-pressed"),"true");
    const model=layer==="intero"?mq:native;
    await model.waitFor();
    if(layer==="intero") {
      await frame.waitForFunction(({ms,offset})=>{
        const msg=window.lastFrame, data=document.querySelector("#stage").dataset;
        return msg?.mode==="intero" && msg.t===ms && msg.squeeze===1 &&
          msg.perfusion?.wall==="anterior" && msg.perfusion.motion==="dyskinetic" &&
          msg.slice?.view==="PSAX" && msg.slice.offset===offset &&
          data.sliceView==="PSAX" && Number(data.sliceOffset)===offset &&
          window.__ecg.st.t===ms && !window.__ecg.dirty;
      },{ms,offset});
    }
    const echo=hash(await scan.evaluate(c=>c.toDataURL()));
    const image=hash(await model.screenshot({path:resolve(out,layer+"-"+name+".png")}));
    const state={layer,name,i,ms,offset,echo,image};
    results.push(state);
    console.log(layer,name,offset,ms,"ms");
    return state;
  }

  for(const layer of ["intero","native"]) {
    if(layer==="native")await p.click("[data-layer=native]");
    await p.click("[data-eco-move]");
    const start=await check(layer,"central");
    assert.equal(start.offset,0);
    if(layer==="native")assert.equal(start.echo,results[0].echo);
    await drag(surface,.25,async()=>{
      // Read while the pointer is still captured. Updating on release is too late.
      const shifted=await check(layer,"barrido");
      assert(shifted.offset>.45 && shifted.offset<.55);
      assert.notEqual(shifted.echo,start.echo);
      assert.notEqual(shifted.image,start.image);
    });
    await p.click("[data-eco-center]");
    const reset=await check(layer,"reinicio");
    assert.equal(reset.offset,0);
    assert.equal(reset.echo,start.echo);
    assert.equal(reset.image,start.image);
    await p.click("[data-eco-orbit]");
    assert(await surface.isHidden());
    await drag(layer==="intero"?mq:native,-.2);
    const rotated=await check(layer,"giro");
    assert.equal(rotated.offset,0);
    assert.equal(rotated.echo,start.echo);
    assert.notEqual(rotated.image,start.image);
  }

  // MQ was hidden for this change. It must catch up on the first visible frame.
  await p.click("[data-eco-move]");
  await drag(surface,-.25);
  const last=await check("native","base");
  assert(last.offset<-.45);
  await p.click("[data-layer=intero]");
  const restored=await check("intero","vuelta");
  assert.equal(restored.offset,last.offset);
  assert.equal(restored.echo,last.echo);
  assert.equal(await workerReplies(p),replies);
  assert.deepEqual(failures,[]);
  console.log("OK",results.length,"checks at",peak.ms,"ms");
} catch(e) {
  failures.push(e.stack);
  await p.screenshot({path:resolve(out,"failure.png"),timeout:5000}).catch(()=>{});
  throw e;
} finally {
  await browser.close();
  await writeFile(resolve(out,"echo-slice.json"),JSON.stringify({base,results,failures},null,2));
}
