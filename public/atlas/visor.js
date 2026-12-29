/* Adaptación del visor de MQ1995 para ECG Lab, 2026-12-29.
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Only presentation and navigation change. All anatomy, ECG rendering,
 * movement, timing, projections and phase descriptions come from MQ1995. */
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
    const action = document.createElement('div');
    action.id = 'mq-orbit';
    action.append(byId('n-centro'), byId('b-eti'));
    document.querySelector('.stage').append(action);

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
    }
  }, true);
  // MQ installs its public viewer after the asynchronous mesh, shaders and
  // example are ready. Wait for its first draw before exposing the controls.
  function start() {
    if (byId('load-t')?.textContent.includes('WebGL')) return failed();
    if (byId('load') || !window.__ecg) return setTimeout(start, 80);
    try { present(window.__ecg); }
    catch (error) { console.error(error); failed(); }
  }
  start();
})();
