/** Exercise the original MQ1995 renderer in the same reading dialog.
 * Only the controls drive playback. The embedded renderer exposes the
 * current frame, view and lead, independently of the surrounding UI. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';
import { installWorkerTap, waitForReply, workerReplies } from './support/worker-tap.mjs';

const url = process.env.ECG_TEST_URL || 'http://127.0.0.1:4173/';
const out = resolve(process.argv[2] || '.sites-runtime/mq-atlas');
await mkdir(dirname(out), { recursive: true });
await mkdir(out);
const browser = await chromium.launch({
  headless: true,
  args: process.env.ECG_MESA === '1'
    ? ['--use-gl=angle', '--use-angle=gl-egl', '--enable-webgl', '--ignore-gpu-blocklist'] : [],
});
const results = [], errors = [], warnings = [];
let active, failure;

async function currentCase(page) {
  return {
    replies: await workerReplies(page),
    selected: await page.locator('#lm-heart-lead').inputValue(),
    index: await page.locator('#lm-time').inputValue(),
    cursor: await page.locator('.lm-wave .lm-cursor').getAttribute('data-index'),
    wave: await page.locator('.lm-signal').getAttribute('d'),
  };
}

async function inspectAtlas(page, width, expectedLead) {
  const dialog = page.locator('dialog[open]#dialog');
  const viewer = dialog.locator('iframe#lm-atlas-frame');
  await dialog.locator('iframe#lm-atlas-frame[data-ready=true]').waitFor();
  const frame = await (await viewer.elementHandle()).contentFrame();
  assert(frame);
  await frame.waitForFunction(() => window.__ecg?.disegni > 0 && !document.querySelector('#load'));
  assert.equal(new URL(frame.url()).origin, new URL(url).origin);
  assert.equal(await frame.locator('html').getAttribute('lang'), 'es');
  const stage = frame.locator('canvas#stage'), lead = frame.locator('#der');
  await stage.waitFor();
  await frame.locator('canvas#strip').waitFor();
  assert(await stage.evaluate(canvas => {
    const { R, st } = window.__ecg;
    return st.mode === 'spaccato' && R.domElement === canvas && R.info.render.triangles > 0 &&
      !R.getContext().isContextLost() && canvas.width > 0 && canvas.height > 0;
  }), 'The original WebGL renderer drew the cutaway scene');
  assert.equal(await lead.inputValue(), expectedLead);
  assert.equal(await frame.evaluate(() => window.__ecg.st.lead), expectedLead);

  // Pause using the real transport immediately after two new WebGL frames,
  // even on software renderers where a second click can take seconds.
  const start = await frame.evaluate(() => ({ t: window.__ecg.st.t, count: window.__ecg.disegni }));
  assert(await frame.locator('#play').isVisible());
  await page.screenshot({ path: resolve(out, 'initial-' + width + '.png') });
  await frame.locator('#play').click();
  await frame.waitForFunction(({ t, count }) => {
    const { st, disegni } = window.__ecg;
    if (!st.play || st.t === t || disegni <= count + 1) return false;
    document.getElementById('play').click();
    return true;
  }, start);
  const time = await frame.evaluate(() => window.__ecg.st.t);
  assert.notEqual(time, start.t);
  assert.equal(await frame.evaluate(() => window.__ecg.st.play), false);
  await page.screenshot({ path: resolve(out, 'cutaway-' + width + '.png') });

  await lead.selectOption('V6');
  assert.equal(await frame.evaluate(() => window.__ecg.st.lead), 'V6');
  await frame.locator('button[data-mq-mode=valvole]').click();
  await frame.waitForFunction(() => window.__ecg.st.mode === 'valvole');
  assert.equal(await frame.evaluate(() => window.__ecg.st.t), time);
  const views = ['triangolo', 'cerchio', 'sezione', 'cuore'];
  for (const view of views) {
    const previous = await frame.evaluate(() => window.__ecg.disegni);
    await frame.locator('button[data-mq-view=' + view + ']').click();
    await frame.waitForFunction(({ previous, view }) => {
      const { st, disegni } = window.__ecg;
      return disegni > previous && (st.dis || '') === (view === 'cuore' ? '' : view);
    }, { previous, view });
    assert.equal(await frame.evaluate(() => window.__ecg.st.t), time, 'Preserve the paused instant in ' + view);
    assert(await frame.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), view);
    assert(await dialog.evaluate(d => d.scrollWidth <= d.clientWidth + 2), 'No dialog overflow');
    if (view === 'sezione') await page.screenshot({ path: resolve(out, 'chest-' + width + '.png') });
  }
  if (width > 800) {
    await frame.locator('#mq-example').selectOption('fa');
    await frame.waitForFunction(() => window.__ecg.SC.id === 'fa' && !document.querySelector('#mq-example').disabled);
    await frame.locator('#mq-example').selectOption('normale');
    await frame.waitForFunction(() => window.__ecg.SC === window.__ecg.NORM);
  }
  await dialog.locator('[data-lm-source=case]').click();
  await viewer.waitFor({ state: 'detached' });
  assert(frame.isDetached(), 'Release the atlas document and its animation loop');
  return { expectedLead, views, pausedMs: time, renderer: true, playback: true };
}

try {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    const { width } = viewport, mobile = width === 390;
    const page = active = await browser.newPage({ viewport, hasTouch: mobile });
    page.setDefaultTimeout(120_000);
    page.context().on('page', () => errors.push('Unexpected additional tab'));
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
      if (message.type() === 'warning') warnings.push(message.text());
    });
    // Prove that the atlas works without access to the public website.
    await page.route(/^https?:/, route => {
      const target = new URL(route.request().url());
      if (target.origin === new URL(url).origin) return route.continue();
      if (target.hostname === 'fonts.googleapis.com') return route.fulfill({ contentType: 'text/css', body: '' });
      errors.push('Off-site request to ' + target.origin);
      return route.abort();
    });
    await installWorkerTap(page);
    await page.addInitScript(theme => {
      if (window === window.top) localStorage.setItem('ecglab-theme', theme);
    }, mobile ? 'dark' : 'light');
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await waitForReply(page, 0);
    const initialUrl = page.url();
    await page.locator('[data-action=lead-map]').click();
    if (mobile) await page.locator('#lm-heart-lead').selectOption('V4');
    await page.locator('[data-lm-phase]').filter({ hasText: /^QRS$/ }).click();
    const before = await currentCase(page);
    assert.equal(before.index, before.cursor);
    assert(Number(before.index) > 0);
    assert.equal(await page.locator('iframe#lm-atlas-frame').count(), 0, 'Load only on demand');
    await page.locator('#dialog [data-lm-source=atlas]').click();
    const report = await inspectAtlas(page, width, mobile ? 'V4' : 'D2');
    await page.locator('#lm-time').waitFor();
    assert.deepEqual(await currentCase(page), before, 'The clinical trace and sample selection survive the visit');
    assert.equal(page.url(), initialUrl);
    assert.equal(page.context().pages().length, 1);
    await page.keyboard.press('Escape');
    await page.locator('#dialog').waitFor({ state: 'hidden' });
    results.push({ ...viewport, ...report, clinicalCasePreserved: true, singleTab: true });
    await page.close();
  }
  assert.deepEqual(errors, []);
} catch (error) {
  failure = String(error.stack || error);
  if (active && !active.isClosed()) await active.screenshot({ path: resolve(out, 'failure.png') }).catch(() => {});
} finally {
  await browser.close();
  await writeFile(resolve(out, 'results.json'), JSON.stringify({ url, results, errors, warnings, failure, clinicalValidation: false }, null, 2));
}
if (failure) { console.error(failure); process.exitCode = 1; }
else console.log(JSON.stringify({ passed: true, cases: results.length, evidence: out }));
