/** The diagrams and the acquired beat change together. Checking the real
 * dialog independently also guards against leaking an unanswered exercise. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';
import { installWorkerTap, readTrace, waitForReply, workerReplies } from './support/worker-tap.mjs';

const url = process.env.ECG_TEST_URL || 'http://127.0.0.1:4173/';
const out = resolve(process.argv[2] || '.sites-runtime/lead-map');
await mkdir(dirname(out), { recursive: true });
await mkdir(out);
const browser = await chromium.launch({ headless: true });
const results = [], errors = [], warnings = [];
let active, failure;

const views = {
  axis: ['I', 'II', 'III', 'aVR', 'aVL', 'aVF'],
  triangle: ['I', 'II', 'III'],
  chest: ['V1', 'V2', 'V3', 'V4', 'V5', 'V6'],
};
const digest = value => createHash('sha256').update(value).digest('hex');
async function snapshot(page) {
  return {
    replies: await workerReplies(page),
    trace: digest(JSON.stringify(await readTrace(page))),
    paper: digest(await page.locator('#ecg').evaluate(canvas => canvas.toDataURL())),
  };
}

/** Recover the waveform from the rendered SVG. The worker's final samples
 * and event calendar, not the UI module, are the independent reference. */
async function checkWave(panel, lead, trace, clock) {
  const view = await panel.locator('svg.lm-wave').evaluate(svg => {
    const qrs = svg.querySelector('rect');
    return {
      start: Number(svg.dataset.start), fs: Number(svg.dataset.fs), unit: Number(svg.dataset.unit),
      lead: svg.dataset.lead, w: svg.viewBox.baseVal.width, h: svg.viewBox.baseVal.height,
      x: qrs.x.baseVal.value, width: qrs.width.baseVal.value,
      d: svg.querySelector('path.lm-signal').getAttribute('d'),
    };
  });
  const { start, fs, unit, w, h, x, width, d } = view;
  assert.equal(view.lead, lead);
  assert.equal(fs, trace.fs);
  assert(start >= 0 && start < 10 && unit > 0 && Number.isFinite(unit));
  assert(d && !/NaN|Infinity/.test(d), 'Finite trace');
  const coords = d.split(/[ML,\s]+/).filter(Boolean).map(Number);
  const count = coords.length / 2;
  assert(Number.isInteger(count) && count > 2);
  const current = { start, fs, unit, count, x, width };
  if (!clock.reference) clock.reference = current;
  assert.deepEqual(current, clock.reference, 'Shared sample window, QRS and scale across all diagrams');
  const at = t => Math.round(t * fs), first = at(start), dx = w / (count - 1);
  const event = trace.events.beats.find(b => at(b.time) === first + Math.round(x / dx));
  assert(event && at(event.time + event.qrs) === first + Math.round((x + width) / dx), 'Model QRS highlighted');
  clock.middleQrs = Math.round((x + width / 2) / dx);
  const values = trace.leads[lead], baseline = values.slice(at(event.time - .04), at(event.time - .02) + 1);
  const level = baseline.reduce((sum, mv) => sum + mv, 0) / baseline.length;
  const pxPerMv = dx * fs * .04 / unit;
  // Coordinates are printed to two decimal places in SVG user units.
  for (let i = 0; i < count; i++) {
    assert(Math.abs(coords[2 * i] - i * dx) <= .0051, 'Sample timing for ' + lead);
    const expected = h / 2 - (values[first + i] - level) * pxPerMv;
    assert(Math.abs(coords[2 * i + 1] - expected) <= .0051, 'Worker sample ' + (first + i) + ' for ' + lead);
  }
  return d;
}

async function checkCursor(map, index) {
  assert.equal(await map.locator('#lm-time').inputValue(), String(index));
  const cursor = map.locator('svg.lm-wave g.lm-cursor');
  // A vertical SVG line can have zero geometric width yet a visible stroke.
  await cursor.waitFor({ state: 'attached' });
  assert.equal(await cursor.getAttribute('data-index'), String(index), 'Cursor aligned to the selected sample');
  assert(await cursor.evaluate(g => getComputedStyle(g).display !== 'none' && getComputedStyle(g).visibility === 'visible'));
}

async function checkHeart(page, width, trace, clock, reduced) {
  const map = page.locator('#lead-map'), panel = map.locator('#lm-panel');
  assert.equal(await map.locator('#lm-tab-heart').getAttribute('aria-selected'), 'true');
  assert.equal(await panel.getAttribute('aria-labelledby'), 'lm-tab-heart');
  // This suite checks the lightweight native shader. The separate phase
  // suite exercises the original embedded MQ1995 scene.
  await panel.locator('[data-layer=native]').click();
  const canvas = panel.locator('canvas.lm-heart[data-ready=true]');
  await canvas.waitFor();
  const play = map.locator('[data-lm-play]'), slider = map.locator('input#lm-time');
  assert.equal(await play.getAttribute('aria-pressed'), 'false');
  assert.equal(await play.isDisabled(), reduced);
  assert(await slider.isEnabled(), 'Manual stepping remains available with reduced motion');
  const select = panel.locator('select#lm-heart-lead');
  const leads = [...views.axis, ...views.chest];
  const options = await select.locator('option').evaluateAll(nodes => nodes.map(n => n.value));
  assert.deepEqual(options.sort(), [...leads].sort());
  assert.equal(await panel.locator('button[data-map-lead]').count(), 0);
  for (const lead of leads) {
    await select.selectOption(lead);
    await checkWave(panel, lead, trace, clock);
  }
  assert.deepEqual(await slider.evaluate(s => [s.min, s.max, s.step]),
    ['0', String(clock.reference.count - 1), '1']);
  // Compare the canvas alone, not the changing caption, time or cursor.
  const rest = digest(await canvas.screenshot());
  const box = await panel.locator('.lm-wave').boundingBox();
  await page.mouse.move(box.x + box.width * .3, box.y + box.height / 2);
  await page.mouse.down();
  assert(Math.abs(Number(await slider.inputValue()) / (clock.reference.count - 1) - .3) < .01);
  await page.mouse.move(box.x + box.width + 5, box.y + box.height / 2);
  await page.mouse.up();
  await checkCursor(map, clock.reference.count - 1);
  await slider.fill(String(clock.middleQrs));
  await checkCursor(map, clock.middleQrs);
  assert.notEqual(digest(await canvas.screenshot()), rest, 'Electrical activity changes the rendered heart');
  await slider.press('ArrowRight');
  await checkCursor(map, clock.middleQrs + 1);
  await map.locator('[data-lm-reset]').click();
  assert(await map.locator('svg.lm-wave g.lm-cursor').evaluateAll(nodes =>
    nodes.every(g => getComputedStyle(g).display === 'none' || getComputedStyle(g).visibility === 'hidden')));
  if (!reduced) {
    await play.click();
    assert.equal(await play.getAttribute('aria-pressed'), 'true');
    await page.waitForFunction(() => document.querySelector('#lm-time').valueAsNumber > 1);
    await play.click();
    assert.equal(await play.getAttribute('aria-pressed'), 'false');
    await checkCursor(map, Number(await slider.inputValue()));
  }
  await slider.fill(String(clock.middleQrs));
  await checkCursor(map, clock.middleQrs);
  await page.locator('#dialog').evaluate(d => { d.scrollTop = 0; });
  await page.screenshot({ path: resolve(out, 'heart-' + width + '.png') });
}

async function checkView(page, name, width, trace, clock) {
  const map = page.locator('#lead-map'), panel = map.locator('#lm-panel');
  const tab = 'lm-tab-' + name;
  assert.equal(await map.locator('[role=tab][aria-selected=true]').getAttribute('id'), tab);
  assert.equal(await map.locator('#' + tab).getAttribute('aria-controls'), 'lm-panel');
  assert.equal(await panel.getAttribute('aria-labelledby'), tab);
  await checkCursor(map, clock.middleQrs);
  if (name === 'triangle') {
    const diagram = panel.locator('.lm-figure'), slider = map.locator('#lm-time');
    // Use a visible QRS vector even if the exact temporal midpoint happens
    // to be isoelectric on both limb leads.
    await map.locator('[data-lm-phase]').filter({ hasText: /^QRS$/ }).click();
    const qrs = await diagram.innerHTML();
    await slider.press('Home');
    await checkCursor(map, 0);
    assert.notEqual(await diagram.innerHTML(), qrs, 'Instantaneous projections follow the selected sample');
    await slider.fill(String(clock.middleQrs));
    await checkCursor(map, clock.middleQrs);
  }
  const keys = views[name], diagram = '.lm-figure g[data-map-lead]', buttons = 'button[data-map-lead]';
  for (const selector of [diagram, buttons]) {
    const labels = await panel.locator(selector).evaluateAll(nodes => nodes.map(n => n.dataset.mapLead));
    assert.deepEqual(labels.sort(), [...keys].sort(), 'Every displayed lead has both controls');
  }
  const chosen = selector => panel.locator(selector + '[aria-pressed=true]').getAttribute('data-map-lead');
  const first = await chosen(buttons);
  assert.equal(await chosen(diagram), first);
  const wave = panel.locator('svg.lm-wave path.lm-signal');
  await wave.waitFor();
  const seen = new Set();
  // Visit all the other leads and finish on the original one. Re-query after
  // every selection because both the drawing and the controls can be replaced.
  const sequence = [...keys.filter(l => l !== first), first];
  for (const [i, lead] of sequence.entries()) {
    const selector = '[data-map-lead="' + lead + '"]';
    if (i % 3 === 2) await panel.locator('button' + selector).click();
    else await panel.locator('.lm-figure g' + selector).press(i % 3 === 0 ? 'Enter' : 'Space');
    assert.equal(await chosen(buttons), lead, 'HTML choice follows the diagram');
    assert.equal(await chosen(diagram), lead, 'Diagram follows the HTML choice');
    await checkCursor(map, clock.middleQrs);
    const d = await checkWave(panel, lead, trace, clock);
    assert(!seen.has(d), 'Different leads must show different waveforms');
    seen.add(d);
  }
  assert(await map.evaluate(root => root.scrollWidth <= root.clientWidth + 2), 'No horizontal overflow');
  await page.locator('#dialog').evaluate(d => { d.scrollTop = 0; });
  await page.screenshot({ path: resolve(out, name + '-' + width + '.png') });
}

async function checkPractice(page) {
  // Reuse the current sinus case. Hiding the map must not depend on the
  // generator receiving a different preset or the dialog never having opened.
  await page.evaluate(() => {
    const native = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = values => {
      if (!(values instanceof Uint32Array) || values.length !== 2) return native(values);
      crypto.getRandomValues = native;
      return values.fill(0);
    };
  });
  await page.getByRole('button', { name: 'Practicar', exact: true }).click();
  const answer = page.locator('.quiz-choices [data-answer=sinus]:enabled');
  await answer.waitFor();
  assert.equal(await page.locator('[data-action=lead-map]:visible:enabled').count(), 0);
  const count = await workerReplies(page);
  await page.evaluate(async () => {
    const button = document.createElement('button');
    button.dataset.action = 'lead-map';
    document.body.append(button);
    button.click();
    button.remove();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  assert.equal(await page.locator('#dialog').evaluate(d => d.open), false, 'Conceal even direct action');
  assert.equal(await workerReplies(page), count);
  await answer.click();
  await page.locator('.practice-feedback').waitFor();
  await page.locator('[data-action=lead-map]:visible').click();
  await page.locator('#lead-map').waitFor();
  await page.locator('#dialog [data-action=close-dialog]').click();
  await page.getByRole('button', { name: 'Salir de práctica' }).click();
}

try {
  for (const { width, height } of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const reduced = width === 390;
    const page = active = await browser.newPage({ viewport: { width, height }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text());
      if (message.type() === 'warning') warnings.push(message.text());
    });
    await installWorkerTap(page);
    await page.addInitScript(theme => { if (window === window.top) localStorage.setItem('ecglab-theme', theme); }, width === 390 ? 'dark' : 'light');
    await page.goto(url);
    assert.match(await page.title(), /ECG/i);
    await waitForReply(page, 0);
    const opener = page.locator('[data-action=lead-map]:visible'), dialog = page.locator('#dialog');
    await opener.scrollIntoViewIfNeeded();
    const before = await snapshot(page), trace = await readTrace(page), clock = {};
    await opener.click();
    const map = dialog.locator('#lead-map');
    await map.waitFor();
    const ids = await map.locator('[role=tab]').evaluateAll(tabs => tabs.map(t => t.id));
    assert.deepEqual([...ids].sort(), ['heart', ...Object.keys(views)].map(name => 'lm-tab-' + name).sort());
    await checkHeart(page, width, trace, clock, reduced);
    const start = ids.indexOf('lm-tab-heart');
    for (let i = 0; i < ids.length; i++) {
      const next = ids[(start + i + 1) % ids.length];
      await map.locator('[role=tab][aria-selected=true]').press('ArrowRight');
      assert.equal(await page.evaluate(() => document.activeElement?.id), next);
      if (next !== 'lm-tab-heart') await checkView(page, next.slice('lm-tab-'.length), width, trace, clock);
      else {
        assert.equal(await map.locator('#lm-tab-heart').getAttribute('aria-selected'), 'true');
        await checkCursor(map, clock.middleQrs);
      }
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert(await opener.evaluate(e => document.activeElement === e), 'Focus restored after Escape');
    await opener.click();
    await map.locator('#lm-tab-chest').click();
    await map.locator('.lm-figure g[data-map-lead=V6]').click();
    assert.equal(await map.locator('button[data-map-lead=V6]').getAttribute('aria-pressed'), 'true');
    await dialog.locator('[data-action=close-dialog]').click();
    await dialog.waitFor({ state: 'hidden' });
    assert(await opener.evaluate(e => document.activeElement === e), 'Focus restored after close');
    assert.deepEqual(await snapshot(page), before, 'Map activity preserves samples, worker count and paper');
    await checkPractice(page);
    assert.equal(await page.locator('vite-error-overlay').count(), 0);
    results.push({ width, height, tabs: ids, clock: clock.reference, keyboard: true, sampleOracle: true,
      reducedMotion: reduced, manualCursor: true, heartPixelsChanged: true, playback: reduced ? 'disabled' : 'verified',
      paperAndTraceUnchanged: true, practiceProtected: true });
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
