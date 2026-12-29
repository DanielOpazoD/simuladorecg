import { mountEcho } from "./echo-view";
import type { Perfusion } from "./coronary-case";
import type { EchoSlice } from "./echo-space";
import type { EchoView } from "./teaching-echo";
import type { LeadMapStrip } from "./lead-map-data";
import type { rhythmClock } from "./rhythm-clock";
import { motionPatterns, motionScale, type RegionalMotion } from "./wall-motion";

type Clock = ReturnType<typeof rhythmClock>;
type Seek = (index:number)=>void;

/** A qualitative trace of the input to the deformation, not an estimate of
 * strain. Absolute sample indices come from the same clock as both meshes. */
export function regionalTrace(strip:LeadMapStrip,clock:Clock) {
  const first=Math.round(strip.start*strip.fs);
  const samples=Float64Array.from(strip.leads.I.samples,(_,i)=>clock.at(first+i).squeeze);
  let peak=strip.qrsStart;
  for (let i=peak+1; i<samples.length; i++) if (samples[i]>samples[peak]) peak=i;
  return {samples,peak,rest:strip.qrsStart};
}

export function mountRegionalView(root:HTMLElement,strip:LeadMapStrip,clock:Clock,
    initial:RegionalMotion,choose:(mode:RegionalMotion)=>void,seek:Seek,
    wall:Perfusion["wall"],plane?:EchoView,onSlice?:(slice:EchoSlice|null)=>void) {
  const echo=mountEcho(root,wall,plane,onSlice);
  const {samples,peak,rest}=regionalTrace(strip,clock);
  const controls=document.createElement("div");
  controls.className="wm-controls";
  controls.innerHTML=`<div role="group" aria-label="Movimiento regional simulado" aria-describedby="wm-caution">
    ${(Object.keys(motionPatterns) as RegionalMotion[]).map(key=>
      `<button type="button" data-wm-mode="${key}">${motionPatterns[key].label}</button>`).join("")}
    </div><p class="wm-explanation" role="status"></p>
    <span id="wm-caution" class="sr-only">Ejemplos simulados. El ECG no determina el grado de movilidad de la pared.</span>`;
  root.querySelector(".lm-legend")!.before(controls);

  const track=document.createElement("div");
  track.className="wm-track";
  const x=(i:number)=>480*i/(samples.length-1);
  const y=(i:number,factor:number)=>32-25*samples[i]*factor;
  const path=(factor:number)=>Array.from(samples,(_,i)=>
    `${i?"L":"M"}${x(i).toFixed(2)} ${y(i,factor).toFixed(2)}`).join("");
  track.innerHTML=`<div class="wm-key">
      <span class="wm-target">Pared</span><span class="wm-reference">Normal</span>
      <button type="button" data-wm-jump></button>
    </div>
    <div class="wm-plot"><svg viewBox="0 0 480 48" preserveAspectRatio="none" class="wm-chart" role="img">
      <path class="wm-base" d="M0 32H480"/>
      <path class="wm-expected" d="${path(1)}"/>
      <path class="wm-current"/>
      <path class="wm-needle" d="M0 0V48"/>
    </svg><i class="wm-point" aria-hidden="true"></i></div>`;
  root.querySelector(".lm-strip")!.after(track);
  const chart=track.querySelector<SVGSVGElement>(".wm-chart")!;
  const needle=track.querySelector(".wm-needle")!, marker=track.querySelector<HTMLElement>(".wm-point")!;
  const jump=track.querySelector<HTMLButtonElement>("[data-wm-jump]")!;
  const choices=controls.querySelectorAll<HTMLButtonElement>("[data-wm-mode]");
  let mode=initial, index=rest;

  function reflect(i:number) {
    index=i;
    echo?.reflect(i,samples[i],mode);
    needle.setAttribute("transform",`translate(${x(i)} 0)`);
    marker.style.left=100*x(i)/480+"%";
    marker.style.bottom=(48-y(i,motionScale[mode]))*100/48+"%";
    chart.dataset.index=String(i);
    const target=i===peak?"rest":"peak";
    if (jump.dataset.wmJump!==target) {
      jump.dataset.wmJump=target;
      jump.textContent=i===peak?"Ver reposo":"Ver sístole";
      jump.title=i===peak?"Volver al inicio del QRS":"Ir al máximo acortamiento de la referencia simulada";
    }
  }
  function draw() {
    const {label,description}=motionPatterns[mode];
    controls.dataset.motion=mode;
    choices.forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.wmMode===mode)));
    controls.querySelector(".wm-explanation")!.textContent=description;
    track.querySelector(".wm-current")!.setAttribute("d",path(motionScale[mode]));
    track.querySelector<HTMLElement>(".wm-reference")!.hidden=mode==="normal";
    track.querySelector(".wm-target")!.textContent=mode==="normal"?"Movimiento normal simulado":label+" simulada";
    chart.setAttribute("aria-label",`Movimiento simulado. ${label}. ${description} Arriba, hacia dentro. Abajo, hacia fuera.`);
    reflect(index);
  }
  for(const button of choices) button.onclick=()=>{
    mode=button.dataset.wmMode as RegionalMotion;
    draw();
    choose(mode);
  };
  jump.onclick=()=>seek(index===peak ? rest : peak);
  function drag(e:PointerEvent) {
    const {left,width}=chart.getBoundingClientRect();
    if(width>0) seek((e.clientX-left)/width*(samples.length-1));
  }
  chart.onpointerdown=e=>{
    if (e.button!==0 || !e.isPrimary) return;
    chart.setPointerCapture(e.pointerId);
    drag(e);
  };
  chart.onpointermove=e=>{if(chart.hasPointerCapture(e.pointerId)) drag(e);};
  draw();
  return {
    peak,reflect,
    show(active:boolean,sequence:boolean) {
      echo?.show(active && !sequence);
      controls.hidden=!active;
      track.hidden=!active || sequence;
    },
  };
}
