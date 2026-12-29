import { LEADS, type ECGCase, type Lead, type Signal } from "../engine/types";
import { icon, options } from "./helpers";
import { mountReel, tracePath } from "./lead-map-figures";
import { rhythmReading, rhythmStops } from "./rhythm-reading";
import type { rhythmClock, RhythmState } from "./rhythm-clock";
import "./rhythm-strip.css";

type Clock = ReturnType<typeof rhythmClock>;
const W = 600;
const decimal = (value:number) => String(value).replace(".",",");
const seconds = (sample:number, fs:number) => (sample/fs).toFixed(3).replace(".",",")+" s";

function slice(s: Signal, first: number, last: number, maxMv: number) {
  const leads = {} as Record<Lead,{samples:Float64Array; baseline:number}>;
  for (const key of LEADS) leads[key] = { samples:s.leads[key].subarray(first,last+1), baseline:0 };
  return {leads,maxMv};
}

/** Only links from the same event calendar as the 3D scene. A line can
 * enter/leave the visible interval. A cropped QRS is never a blocked P. */
function ladder(c: ECGCase, s: Signal, clock: Clock, from: number, to: number, spikes: number[]) {
  const x = (i:number) => W*(i-from)/(to-from);
  const visible = (i:number) => i>=from && i<=to;
  const paths:string[] = [], dots:string[] = [];
  for (const p of clock.pWaves) {
    if (p.start > to || (p.target ?? p.start) < from) continue;
    const left = x(p.start);
    if (p.target !== null) paths.push(`<path class="rh-link" d="M${left} 11L${x(p.target)} 37"/>`);
    if (!visible(p.start)) continue;
    dots.push(`<circle data-p="${p.start}" data-path="${p.pathway}" cx="${left}" cy="11" r="4.4"/>`);
    if (p.pathway === "blocked") paths.push(`<path class="rh-block" d="M${left} 12v10m-4 0l8 8m0-8l-8 8"/>`);
  }
  for (const b of s.events.beats) {
    const i = Math.round(b.time*s.fs);
    if (visible(i)) dots.push(`<circle class="rh-v" data-qrs="${i}" cx="${x(i)}" cy="37" r="4.7"/>`);
  }
  for (const i of spikes) if (visible(i)) paths.push(`<path class="rh-spike" d="M${x(i)} 17v14"/>`);
  // Illustrate continuous atrial activity, never discretize AF into simulated P waves.
  if (c.rhythm === "flutter" || c.rhythm === "af") {
    const flutter = c.rhythm === "flutter";
    paths.push(`<path class="rh-continuous" d="M0 11H${W}"/>`);
    if (flutter) {
      let prev = clock.at(from).a;
      for (let i=from+1; i<=to; i++) {
        const phase = clock.at(i).a;
        if (phase !== null && prev !== null && phase < prev)
          dots.push(`<path class="rh-f" d="M${x(i)-3} 14l3-7 3 7"/>`);
        prev = phase;
      }
    }
  }
  return `<svg class="rh-ladder" viewBox="0 0 ${W} 48" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 11H${W}M0 37H${W}" stroke="var(--line)"/>
    ${paths.join("")}${dots.join("")}
    <path class="rh-guide" d="M0 0v48"/>
  </svg>`;
}

function graph(c: ECGCase, s: Signal, clock: Clock, window: ReturnType<typeof slice>,
    from: number, to: number, spikes: number[], keys: Lead[], peak: number) {
  const step = W * .04*s.fs / (to-from);
  const h = keys.length === 1 ? 156 : 200, base = h / (2*keys.length);
  const unit = [.05,.1,.15,.2,.25,.3,.4,.5,.6,.8,1,1.5,2,5].find(n=>n*(base-6)>=step*peak)
    ?? Math.ceil(step*peak/(base-6));
  const gain = step/unit;
  const grid = (space:number) => {
    let d = "";
    for (let i=0; i<=W+.001; i+=space) d+="M"+i+" 0V"+h;
    keys.forEach((_,j)=>{
      const zero = base*(1+2*j);
      d+="M0 "+zero+"H"+W;
      for (let i=space; i<base; i+=space) d+=`M0 ${zero-i}H${W}M0 ${zero+i}H${W}`;
    });
    return d;
  };
  const rail = c.rhythm !== "asystole" && c.rhythm !== "vf";
  const html = `<svg class="rh-wave" data-start="${from}" data-end="${to}" data-unit="${unit}" viewBox="0 0 ${W} ${h}" role="img"
    aria-label="${keys.join(" y ")} de ${seconds(from,s.fs)} a ${seconds(to,s.fs)}. Arrastra para recorrer el ECG.">
    <path d="${grid(step)}" fill="none" stroke="var(--lm-grid)" stroke-width=".7"/>
    <path d="${grid(5*step)}" fill="none" stroke="var(--lm-major)" stroke-width="1"/>
    ${keys.map((key,j)=>`<path class="rh-signal" fill="none" stroke="var(--ink)" stroke-linejoin="round" stroke-width="1.6"
      vector-effect="non-scaling-stroke" d="${tracePath(window,key,W,base*(1+2*j),gain)}"/>
      ${keys.length>1?`<text class="rh-lead" x="7" y="${j*h/2+20}">${key}</text>`:""}`).join("")}
    <g class="rh-cursor"><path class="rh-guide" d="M0 0V${h}"/>
      ${keys.map(()=>'<circle r="5"/>').join("")}
    </g>
    </svg>${rail?ladder(c,s,clock,from,to,spikes):""}`;
  return { html, base, gain, unit, rail };
}

/** One sample drives ECG, miniatures, both hearts and the reading. Navigation
 * pages the 4 s excerpt without moving it under a finger during scrubbing. */
export function mountRhythm(host: HTMLElement, reelHost: HTMLElement, c: ECGCase, s: Signal, clock: Clock,
    time: number | undefined, onFrame: (state: RhythmState)=>void) {
  const {fs} = s, end = Math.min(s.leads.I.length, Math.floor(Math.min(10,s.duration)*fs))-1;
  const span = Math.min(end, Math.round(4*fs));
  const {marks,spikes,start} = rhythmStops(c,s,clock,end);
  const amplitude = LEADS.map(k=>s.leads[k].subarray(0,end+1).reduce((a,v)=>Math.max(a,Math.abs(v)),.3));
  const abort = new AbortController(), events = {signal:abort.signal};
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const dialog = host.closest("dialog")!;
  const find = <T extends Element=HTMLElement>(sel:string) => host.querySelector<T>(sel)!;
  let keys: Lead[] = [], sample = time !== undefined && time>=0 && time<=end/fs ? Math.round(time*fs) : start;
  let from = 0, to = -1, raf = 0, previous = 0, position = 0;
  let reel:ReturnType<typeof mountReel>, windowData:ReturnType<typeof slice>;
  let move: (index:number)=>void;
  const hasEvents = marks.length>2;
  host.innerHTML = `<div class="rh-graph"></div>
    <div class="rh-key"><span></span><span></span></div>
    <div class="lm-transport rh-controls" role="group" aria-label="Recorrido del ritmo">
      <button type="button" data-rh-play></button>
      <input id="rh-time" type="range" min="0" max="${end}" step="1" aria-label="Tiempo en el registro de ${(end+1)/fs} segundos">
      <output for="rh-time" aria-live="off"></output>
      <select aria-label="Velocidad del ritmo">${options([[.125,"⅛×"],[.25,"¼×"],[.5,"½×"],[1,"1×"]],.5)}</select>
    </div>
    <div class="rh-steps">
      <button type="button" data-rh-prev aria-label="${hasEvents?"Evento anterior":"Retroceder un segundo"}">${icon("chevron")}</button>
      <button type="button" data-rh-anchor title="Volver al instante destacado">${icon("reset")}${hasEvents?"Instante clave":"Volver al inicio"}</button>
      <button type="button" data-rh-next aria-label="${hasEvents?"Evento siguiente":"Avanzar un segundo"}">${icon("chevron")}</button>
    </div>
    <div class="lm-note rh-lesson"><div><h3></h3><span></span></div><p></p><small hidden></small></div>`;
  const plot = find(".rh-graph"), speed = find<HTMLSelectElement>("select");
  const slider = find<HTMLInputElement>("#rh-time"), timeText = find<HTMLOutputElement>("output");
  const play = find<HTMLButtonElement>("[data-rh-play]"), prev = find<HTMLButtonElement>("[data-rh-prev]");
  const next = find<HTMLButtonElement>("[data-rh-next]");
  const heading = find(".rh-lesson h3"), metric = find(".rh-lesson span"), guide = find(".rh-lesson p");
  const caution = find(".rh-lesson small");
  const set = (element: HTMLElement, value:string) => { if (element.textContent !== value) element.textContent=value; };

  function draw() {
    const peak = Math.max(...keys.map(k=>amplitude[LEADS.indexOf(k)]));
    const {html,base,gain,unit,rail} = graph(c,s,clock,windowData,from,to,spikes,keys,peak);
    plot.innerHTML = html;
    const key = find(".rh-key span");
    key.innerHTML = rail ? `<b>${c.rhythm==="flutter"?"F":"A"}</b> Aurícula <b class="rh-v">V</b> Ventrículo` :
      `${decimal(from/fs)} – ${decimal(to/fs)} s`;
    set(find(".rh-key span:last-child"),"1 cuadro = 40 ms × "+decimal(unit)+" mV");
    const cursor = find<SVGGElement>(".rh-cursor"), railLine = plot.querySelector(".rh-ladder .rh-guide");
    const dots = cursor.querySelectorAll("circle");
    move = index => {
      const transform = "translate("+W*index/span+" 0)";
      cursor.setAttribute("transform",transform);
      railLine?.setAttribute("transform",transform);
      dots.forEach((dot,j)=>dot.setAttribute("cy",String(base*(1+2*j)-gain*windowData.leads[keys[j]].samples[index])));
    };
  }
  function page() {
    from = Math.min(end-span,Math.max(0,Math.round((sample-span*(c.av === "mobitz1" || c.av === "mobitz2" ? .74 : .5))/fs)*fs));
    to = from+span;
    windowData = slice(s,from,to,Math.max(...amplitude));
    reel = mountReel(reelHost,windowData);
    reel.select(keys[0],keys[1]);
    draw();
  }
  function show(index:number) {
    sample = Math.max(0,Math.min(end,Math.round(index)));
    if (sample<from || sample>to) page();
    const state = clock.at(sample);
    const info = rhythmReading(c,s,clock,state);
    set(heading,info.heading);
    set(metric,info.metric);
    set(guide,info.detail);
    slider.valueAsNumber = sample;
    slider.style.setProperty("--progress",100*sample/end+"%");
    timeText.value = seconds(sample,fs);
    slider.setAttribute("aria-valuetext",[timeText.value,info.heading,info.metric].filter(Boolean).join(", "));
    prev.disabled = sample===0;
    next.disabled = sample===end;
    move(sample-from);
    reel.move({index:sample-from});
    onFrame(state);
  }
  function updatePlay() {
    play.disabled = reduced.matches;
    play.title = reduced.matches ? "Movimiento reducido. Usa el control de tiempo." : raf ? "Pausar" : "Reproducir el ritmo";
    play.setAttribute("aria-label",play.title);
    play.setAttribute("aria-pressed",String(!!raf));
    play.innerHTML=icon(raf?"pause":"play");
  }
  function pause() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    updatePlay();
  }
  function seek(index:number) { pause(); show(index); }
  function tick(now:number) {
    if (!raf || !dialog.open || !host.isConnected || host.hidden || document.hidden || reduced.matches) return pause();
    // In a slow WebGL scene, slow the lesson down instead of skipping a whole P or QRS.
    position+=Math.min(40,Math.max(0,now-previous)*Number(speed.value))*fs/1000;
    previous=Math.max(now,previous);
    if(position>=end) return seek(end);
    raf=requestAnimationFrame(tick);
    if (Math.floor(position)!==sample) show(Math.floor(position));
  }
  play.onclick = () => {
    if (raf || reduced.matches) return pause();
    if (sample>=end) show(0);
    position=sample;
    previous=performance.now();
    raf=requestAnimationFrame(tick);
    updatePlay();
  };
  slider.onpointerdown = pause;
  slider.oninput = () => seek(slider.valueAsNumber);
  prev.onclick = () => seek(hasEvents ? marks.filter(m=>m<sample).at(-1)??0 : sample-fs);
  next.onclick = () => seek(hasEvents ? marks.find(m=>m>sample)??end : sample+fs);
  find("[data-rh-anchor]").onclick = () => { to=-1; seek(hasEvents?start:0); };
  function scrub(event:PointerEvent) {
    const {left,width} = plot.getBoundingClientRect();
    const local = Math.max(0,Math.min(1,(event.clientX-left)/width))*span;
    if ((event.target as Element).closest(".rh-ladder") && event.type==="pointerdown") {
      const near = marks.filter(m=>m>=from && m<=to).sort((a,b)=>Math.abs(a-from-local)-Math.abs(b-from-local))[0];
      if (near!==undefined && Math.abs(near-from-local) < 9*span/width) return seek(near);
    }
    seek(from+local);
  }
  plot.onpointerdown = event=>{
    if (event.button || !event.isPrimary) return;
    plot.setPointerCapture(event.pointerId);
    scrub(event);
  };
  plot.onpointermove = event=>{ if(plot.hasPointerCapture(event.pointerId)) scrub(event); };
  document.addEventListener("visibilitychange",()=>{ if(document.hidden) pause(); },events);
  reduced.addEventListener("change",pause,events);
  updatePlay();
  return {
    select(lead:Lead,peer:Lead|undefined,warning:string) {
      keys=peer ? [lead,peer] : [lead];
      set(caution,warning);
      caution.hidden=!warning;
      if (to>=0) { reel.select(lead,peer); draw(); }
      show(sample);
    },
    get current() { return clock.at(sample); },
    pause, invalidate() { pause(); to=-1; }, dispose() { pause(); abort.abort(); },
  };
}
