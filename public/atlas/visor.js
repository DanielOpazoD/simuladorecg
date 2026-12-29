/* Adaptación del visor de MQ1995 para ECG Lab, 2026-12-29.
 * SPDX-License-Identifier: GPL-3.0-or-later
 * The atlas keeps MQ1995's controls and clock. The embedded case scene
 * selects individual frames of the original normal animation. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const send = state => {
    // No case or personal data in either direction. This sandbox emits
    // only three fixed status messages to the window that embeds it.
    if (parent !== window) parent.postMessage('mq:' + state, '*');
  };
  function failed() {
    send('failed');
    if (parent === window) document.body.textContent = 'Para ver el atlas se necesita WebGL 2.';
  }
  const settings = new URLSearchParams(location.hash.slice(1));
  const caseScene = settings.get('escena') === 'caso';
  if (caseScene) document.documentElement.dataset.scene = 'case';
  const themes = ['chiaro', 'scuro'];
  const theme = themes.includes(settings.get('tema')) ? settings.get('tema') : 'chiaro';
  const views = [
    ['cuore', 'Corazón', 'M12 21 4 13C-3 5 7-1 12 6c5-7 15-1 8 7z'],
    ['triangolo', 'Einthoven', 'M2 4h20L12 21z'],
    ['cerchio', 'Eje QRS', 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM1 12h22M12 1v22'],
    ['sezione', 'Precordiales', 'M2 12h4l3-8 5 16 3-8h5'],
  ];
  const modes = [['spaccato', 'Corte'], ['intero', 'Exterior'], ['trasparente', 'Transparente'], ['valvole', 'Válvulas']];
  const hints = {
    triangolo: 'Compara I, II y III en el mismo instante. La suma de I y III da II.',
    cerchio: 'Compara el vector instantáneo con el eje del QRS más cercano, estimado con I y aVF.',
    sezione: 'Sigue la progresión de R de V1 a V6. En este corte se proyectan los seis electrodos a la misma altura.',
  };
  const icon = d => '<svg viewBox="0 0 24 24" class="i" aria-hidden="true"><path d="' + d + '"/></svg>';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function mountOrbit() {
    const action = document.createElement('div');
    action.id = 'mq-orbit';
    action.append(byId('n-centro'), byId('b-eti'));
    document.querySelector('.stage').append(action);
  }

  // Use the original anatomical anchors and visibility checks. One group
  // per view keeps narrow case panels readable. Full labels stay in Atlas.
  function sceneLabels(engine) {
    const names = new Map([
      ['Nodo senoatriale', 'Nodo SA'], ['Nodo atrioventricolare', 'Nodo AV'],
      ['Fascio di Bachmann', 'Bachmann'], ['Fibre di Purkinje', 'Purkinje'],
      ['Branca destra', 'Rama der.'], ['Branca sinistra', 'Rama izq.'],
      ['Atrio destro', 'AD'], ['Atrio sinistro', 'AI'], ['Setto interventricolare', 'Tabique IV'],
      ['Ventricolo destro', 'VD'], ['Ventricolo sinistro', 'VI'],
      ['Auricola destra', 'Orejuela der.'], ['Auricola sinistra', 'Orejuela izq.'],
      ['Valvola mitrale', 'Mitral'], ['Valvola tricuspide', 'Tricúspide'],
      ['Valvola aortica', 'Aórtica'], ['Valvola polmonare', 'Pulmonar'],
    ]);
    for (const label of engine.ETIS) {
      if (!names.has(label.n)) continue;
      label.d.textContent = names.get(label.n);
      label.w = 0;
    }
    const button = byId('b-eti');
    function show(enabled) {
      const mode = engine.st.mode;
      const group = mode === 'valvole' ? 'valvole' : mode === 'intero' ? 'camere' : 'conduzione';
      engine.usaEti(enabled ? [group] : [], false);
    }
    button.onclick = () => show(!engine.etiOn.size);
    window.addEventListener('keydown', event => {
      if (event.code !== 'KeyL' || event.altKey || event.ctrlKey || event.metaKey) return;
      event.stopImmediatePropagation();
      if (!event.repeat) button.click();
    }, true);
    return () => show(engine.etiOn.size > 0);
  }

  // No waveform, measurements or case identifiers cross the frame boundary.
  // The time belongs to the MQ model. External controls always select a
  // paused frame and the renderer paints the latest request on its next tick.
  function presentScene(engine) {
    const { st, SC, NORM, heart, cond, setView, setMode, setLead, redraw } = engine;
    if (SC !== NORM || SC.L !== 860 || settings.get('ritmo') !== 'normale') return failed();
    const leads = new Set(Array.from(byId('der').options, option => option.value));
    const validTime = t => Number.isFinite(t) && t >= 0 && t < SC.L;
    const stage = byId('stage');
    byId('app').dataset.map = 'cuore';
    stage.setAttribute('aria-label', 'Corazón sinusal de referencia. Arrastra para girar o usa las teclas Q y E.');
    stage.tabIndex = 0;
    mountOrbit();
    stage.addEventListener('webglcontextlost', failed);
    engine.play(false);
    engine.usaTema(theme);
    // The synthetic vector, its projection and electrodes describe the
    // atlas ECG, not the case. Leave only anatomy, conduction and lighting.
    for (const layer of heart.parent.children) {
      if (layer !== heart && layer !== cond.g && !layer.isLight)
        layer.traverse(node => node.layers.disableAll());
    }
    const refreshLabels = sceneLabels(engine);
    function perspective(mode) {
      if (mode === 'intero' || mode === 'trasparente') setView('cuore');
      setMode(mode);
      refreshLabels();
    }
    if (st.dis || st.body || st.eye || st.mode === 'intero' || st.mode === 'trasparente') setView('cuore');
    refreshLabels();
    if (!validTime(st.t)) st.t = 0;
    window.addEventListener('message', event => {
      if (parent === window || event.source !== parent || event.origin !== location.origin) return;
      const msg = event.data;
      if (msg?.type !== 'mq:scene' || !validTime(msg.t) || !leads.has(msg.lead) ||
          !modes.some(([name]) => name === msg.mode)) return;
      if (st.mode !== msg.mode) perspective(msg.mode);
      if (st.lead !== msg.lead) setLead(msg.lead);
      if (st.t !== msg.t) {
        st.t = msg.t;
        redraw();
      }
    });
    redraw();
    // Do not expose the old vector from MQ's initial, unfiltered paint.
    requestAnimationFrame(() => send('ready'));
  }

  function present(engine) {
    const { st, setLead, setMode, setView, play } = engine;
    const app = byId('app'), dock = byId('dock');
    const row = document.createElement('div');
    row.id = 'mq-views';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Vistas del atlas');
    row.innerHTML = views.map(([key, name, path]) =>
      '<button type="button" data-mq-view="' + key + '">' + icon(path) + name + '</button>').join('');
    app.prepend(row);

    const tools = document.createElement('div');
    tools.id = 'mq-tools';
    tools.innerHTML = '<div id="mq-modes" role="group" aria-label="Anatomía">' +
      modes.map(([key, name]) => '<button type="button" data-mq-mode="' + key + '">' + name + '</button>').join('') +
      '</div><div id="mq-key"><span>Frente eléctrico</span><span>Despolarización</span><span>Repolarización</span></div>';
    app.append(tools);
    mountOrbit();

    // Keep MQ's own controls and listeners, including the canvas timeline,
    // keyboard stepping, the original voltage and the original time scale.
    const controls = dock.querySelector('.ctl');
    const head = document.createElement('div');
    head.id = 'mq-head';
    head.innerHTML = '<select aria-label="Ritmo de ejemplo del atlas" id="mq-example"></select>';
    head.append(controls.querySelector('.deriva'));
    dock.prepend(head);
    const example = byId('mq-example');
    for (const b of document.querySelectorAll('#lista .voce')) {
      const option = new Option(b.querySelector('b').textContent, b.dataset.id);
      example.add(option);
      if (b.getAttribute('aria-pressed') === 'true') example.value = option.value;
    }
    const progress = document.createElement('div');
    progress.id = 'mq-time';
    progress.append(byId('time'), byId('ms'), byId('lead-v'));
    dock.append(progress, controls);
    const teaching = document.createElement('section');
    teaching.id = 'mq-teaching';
    teaching.setAttribute('aria-labelledby', 'mq-phase');
    teaching.innerHTML = '<button type="button" id="mq-toggle" aria-controls="mq-extra"></button><h3 id="mq-phase"></h3><p id="mq-detail"></p><p id="mq-extra"></p>';
    dock.append(teaching);
    const phase = byId('mq-phase'), detail = byId('mq-detail'), extra = byId('mq-extra');
    // MQ moves this element between phase rows. While replacing a rhythm
    // the node can be detached for a frame. Keep the original references.
    const [electrical, mechanical] = byId('fase').querySelectorAll('span');
    const valveState = byId('val'), toggle = byId('mq-toggle');
    toggle.onclick = () => {
      teaching.classList.toggle('alternate');
      teaching.scrollTop = 0;
      update();
    };
    const fits = (view, lead) => view === 'triangolo' ? ['D1','D2','D3'].includes(lead)
      : view === 'cerchio' ? !lead.startsWith('V') : view === 'sezione' ? lead.startsWith('V') : true;
    const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    const state = (el, active) => el.setAttribute('aria-pressed', String(active));
    let heartMode = st.dis ? 'spaccato' : st.mode, lastState = '', lastLabel = '';
    function update() {
      const view = st.dis || 'cuore';
      const key = [view, st.mode, st.play, st.lead, engine.SC.id].join('/');
      if (lastState !== key) {
        lastState = key;
        if (!st.dis) heartMode = st.mode;
        app.dataset.map = view;
        row.querySelectorAll('button').forEach(b => state(b, b.dataset.mqView === view));
        tools.querySelectorAll('button').forEach(b => state(b, b.dataset.mqMode === st.mode));
        for (const option of byId('der').options)
          option.hidden = option.disabled = !fits(view, option.value);
        byId('mq-modes').hidden = !!st.dis;
        byId('mq-key').hidden = !!st.dis || st.mode === 'valvole';
        byId('b-eti').hidden = !!st.dis;
        byId('play').setAttribute('aria-pressed', String(st.play));
      }
      const label = byId('b-leggi').firstElementChild.textContent;
      if (lastLabel !== label) {
        lastLabel = label;
        teaching.scrollTop = 0;
      }
      setText(phase, label || 'Ciclo cardíaco');
      const valves = !st.dis && st.mode === 'valvole';
      // MQ updates the explanation only on pause. Never carry an earlier
      // phase description into active playback.
      const liveHint = 'Pausa el trazado para leer qué ocurre en esta fase del ciclo.';
      setText(detail, hints[view] || (valves ? valveState.textContent : st.play ? liveHint : electrical.textContent));
      setText(extra, st.play ? '' : st.dis ? byId('lead-x').textContent : mechanical.textContent);
      toggle.hidden = !extra.textContent;
      if (toggle.hidden) teaching.classList.remove('alternate');
      const alternate = teaching.classList.contains('alternate');
      setText(toggle, alternate ? (st.dis ? 'Guía' : valves ? 'Válvulas' : 'Eléctrica')
        : (st.dis ? 'Polaridad' : 'Mecánica'));
      toggle.setAttribute('aria-expanded', String(alternate));
    }
    const observer = new MutationObserver(update);
    for (const id of ['ms', 'fase', 'b-leggi', 'lead-x']) {
      observer.observe(byId(id), { subtree:true, characterData:true, childList:true });
    }
    const toggleView = (view) => {
      if (view === 'cuore') {
        setView('cuore');
        setMode(heartMode);
      } else {
        if (!fits(view, st.lead)) setLead(view === 'sezione' ? 'V1' : 'D2');
        setView(view);
      }
      update();
    };
    row.querySelectorAll('button').forEach(b => b.onclick = () => toggleView(b.dataset.mqView));
    tools.querySelectorAll('button').forEach(b => b.onclick = () => {
      const mode = b.dataset.mqMode;
      if (mode === 'intero' || mode === 'trasparente') setView('cuore');
      setMode(mode);
      update();
    });
    example.onchange = async () => {
      example.disabled = true;
      play(false);
      try {
        await engine.scegli(example.value, false);
        if (!st.dis) toggleView('cuore');
        update();
      } catch { failed(); }
      finally { example.disabled = false; }
    };
    // The numeric shortcuts in the full-screen app switch to perspectives
    // outside this four-view layout. Keep the compact navigation consistent.
    window.addEventListener('keydown', event => {
      if (event.ctrlKey || event.altKey || event.metaKey || /INPUT|SELECT/.test(event.target.tagName)) return;
      if (/^\d$/.test(event.key)) {
        event.stopImmediatePropagation();
        const view = views[Number(event.key)-1];
        if (view) toggleView(view[0]);
      }
    }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden) play(false); });
    reduced.addEventListener('change', () => { if (reduced.matches) play(false); });
    byId('stage').addEventListener('webglcontextlost', failed);
    engine.usaTema(theme);
    engine.redraw();
    update();
    send('ready');
  }

  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      send('back');
    } else if (caseScene && ((event.key === ' ' && event.target.tagName !== 'BUTTON') ||
               (!event.metaKey && !event.ctrlKey && !event.altKey &&
               (/^\d$/.test(event.key) || event.key.startsWith('Arrow'))))) {
      // The surrounding case owns playback, stepping and map selection.
      event.stopImmediatePropagation();
      event.preventDefault();
    }
  }, true);
  if (caseScene) window.addEventListener('hashchange', event => event.stopImmediatePropagation(), true);
  // MQ installs its public viewer after the asynchronous mesh, shaders and
  // example are ready. Wait for its first draw before exposing the controls.
  function start() {
    if (byId('load-t')?.textContent.includes('WebGL')) return failed();
    if (byId('load') || !window.__ecg) return setTimeout(start, 80);
    try {
      if (caseScene) presentScene(window.__ecg);
      else present(window.__ecg);
    }
    catch (error) { console.error(error); failed(); }
  }
  start();
})();
