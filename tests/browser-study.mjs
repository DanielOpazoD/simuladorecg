/** Study modes, practice disclosure and echo hand-off. Run against a production build. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { installWorkerTap, workerReplies } from "./support/worker-tap.mjs";

const base = process.env.ECG_TEST_URL ?? "http://127.0.0.1:4173/";
const out = resolve(process.argv[2] ?? ".sites-runtime/study");
await mkdir(out, {recursive:true});
const browser = await chromium.launch({args:["--disable-webgl"]});
const page = await browser.newPage({viewport:{width:1440,height:900}});
page.setDefaultTimeout(60000);
const errors = [];
page.on("pageerror", e => errors.push(e.message));
await page.route("https://fonts.googleapis.com/**", r => r.fulfill({body:"",contentType:"text/css"}));
await installWorkerTap(page);
// Control just the exercise draw. Observe actual generated signals, answers and accessibility tree.
await page.addInitScript(() => {
  const rng = crypto.getRandomValues.bind(crypto);
  let id = 0;
  crypto.getRandomValues = a => {
    rng(a);
    if (a instanceof Uint32Array && a.length === 5) a[0] = id++;
    return a;
  };
});
const el = s => page.locator(s);
const act = a => el(`[data-action="${a}"]`).first().click();
const ready = () => el("#signal-loading").waitFor({state:"hidden"});
const screenshot = name => page.screenshot({path:resolve(out,name+".png"),fullPage:true});
const size = width => page.setViewportSize({width,height:width<600 ? 844 : 900});
const fits = async () => assert(await page.evaluate(() => {
  const d = document.querySelector("#dialog");
  return document.documentElement.scrollWidth <= innerWidth + 1 && (!d.open || d.scrollWidth <= d.clientWidth + 1);
}),"Unexpected horizontal scroll outside the ECG");
const cases = ["sinus","af","flutter","wenckebach","complete","rbbb","lbbb","inferior","vt","bigeminy","av1","anterior","vvi","wellens_b"];
const demonstrations = [
  ["anterior","V3","A2C"],["inferior","III","A2C"],["lateral","V5","A4C"],
  ["posterior","V2","PLAX"],["inferior_lcx","V6","PSAX"],["old_inferior","III","A2C"],
  ["old_anterior","V2","A2C"],["rv_infarct","V1","A4C"],
];
try {
  await page.goto(base);
  await ready();
  assert(await el("#quick-adjust").isHidden());
  await screenshot("leer");
  const initial = await workerReplies(page);
  await el(".measurements summary").focus();
  await page.keyboard.press("Enter");
  await act("automatic");
  assert(await el("#automatic-overlay").isVisible());
  await el(".measurements summary").click();
  await act("automatic");
  await el(".measurements summary").click();
  await act("caliper");
  assert(await el("#caliper-editor").isVisible());
  await page.keyboard.press("c");
  await act("adjust");
  assert(await el("#quick-adjust").isVisible());
  assert.match(await el("#quick-adjust").innerText(), /Eje objetivo/);
  await act("adjust");
  assert.equal(await workerReplies(page), initial);
  for (const width of [320,390,768,820,1024,1280]) {
    await size(width); await fits();
    if (width === 390) {
      await act("catalog");
      await el("#case-search").fill("anterior");
      await el("[data-preset=anterior]").first().click();
      await ready();
      await act("jump-lead");
      assert.match(await el(":focus").getAttribute("aria-label"), /V3/);
      await screenshot("móvil");
      await act("sheet-start");
      assert.equal(await el("#canvas-wrap").evaluate(e=>e.scrollLeft),0);
      await act("jump-lead");
    }
  }
  await size(390);
  for (const [i,id] of cases.entries()) {
    if (i === 3) await size(1440);
    if (i === 7 || i === 11) { await el(".utilities summary").click(); await act("theme"); }
    await act(i ? "quiz" : "practice");
    await ready();
    await fits();
    assert.equal(await el("#canvas-wrap").evaluate(e=>e.scrollLeft),0);
    const before = await workerReplies(page);
    for (const selector of ["#catalog","#metrics","#diagnosis-navigation","#quick-adjust",".reading-guide","#reading-overlay","#automatic-overlay","#case-prompt"]) {
      assert(await el(selector).isHidden(), id+" revealed "+selector);
    }
    assert(await el("[data-action=lead-map]").isDisabled());
    assert.equal(await el(".quiz-choices button:enabled").count(),4);
    assert(await el("#quiz-panel").evaluate(e => e.getBoundingClientRect().top >= document.querySelector("#ecg").getBoundingClientRect().bottom-1));
    const a11y = await page.locator("body").ariaSnapshot();
    assert.doesNotMatch(a11y,/Biblioteca de patrones|Ramas y fascículos|Marcapasos|Isquemia y ST|Buscar caso|Eje objetivo|Qué comprobar|Eje QRS|Valores del modelo/);
    assert.match(a11y,/Interpreta este ECG/);
    await el(".quiz-hint summary").click();
    assert(await el(".quiz-hint p").first().isVisible());
    if (i === 0 || id === "vvi" || id === "vt") await screenshot("práctica-"+id);
    const answer = i%2 === 0 ? el(`[data-answer="${id}"]`) : el(`[data-answer]:not([data-answer="${id}"])`).first();
    await answer.click();
    assert.equal(await el(".correct").getAttribute("data-answer"),id);
    assert.equal(await el(".incorrect").count(),i%2);
    assert(await el(".practice-feedback").isVisible());
    assert(await el(".quiz-detail ul").isHidden());
    if (id === "anterior" || id === "vvi") await screenshot("revisión-"+id);
    await act("review-trace");
    assert(await el("#reading-overlay").isVisible());
    assert.match(await el(":focus").getAttribute("aria-label"),/Ampliar/);
    assert.equal(await workerReplies(page),before);
    console.log("Práctica", id);
  }
  await act("read");
  assert(await el("#catalog").isVisible());
  assert(await el("#quiz-panel").isHidden());
  assert(await el("[data-action=wall-echo]").count() === 0);
  for (const [id,lead,plane] of demonstrations) {
    await page.goto(new URL("?caso="+id,base).href);
    await ready();
    const before = await workerReplies(page);
    assert(await el("[data-action=wall-echo]").isVisible(), id+" missing direct eco");
    assert.equal(await el(".lesson-echo").count(),0);
    await act("wall-echo");
    assert.equal(await el("#lm-heart-lead").inputValue(),lead);
    assert(await el(`[data-eco-plane=${plane}][aria-pressed=true]`).isVisible());
    await fits();
    if (id==="anterior") {
      const time = await el("#lm-time").inputValue();
      await el("[data-eco-plane=PSAX]").click();
      await el("[data-eco-offset]").press("ArrowRight");
      assert.match(await el(".eco-position").textContent(),/mm/);
      assert.equal(await el("#lm-time").inputValue(),time);
      assert(await el("#lm-tab-axis").isHidden());
      await el("[data-lm-maps]").click();
      await el("#lm-tab-axis").click();
      assert.equal(await el("#lm-tab-axis").getAttribute("aria-selected"),"true");
      await el("#lm-tab-heart").click();
      assert(await el(".lm-phases").isHidden());
      await el("[data-lm-options]").click();
      assert(await el(".lm-phases").isVisible());
    }
    await page.keyboard.press("Escape");
    assert.equal(await workerReplies(page),before);
    console.log("Eco",id,lead,plane);
  }
  assert.deepEqual(errors,[]);
  console.log("OK",cases.length,"ejercicios y",demonstrations.length,"casos focales");
} catch (e) {
  await screenshot("failure").catch(()=>{});
  console.error(errors);
  throw e;
} finally { await browser.close(); }
