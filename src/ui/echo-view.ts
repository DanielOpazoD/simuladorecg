import type { Perfusion } from "./coronary-case";
import { echoPlane, echoViews } from "./echo-planes";
import { echoSection } from "./echo-geometry";
import { echoDisplay } from "./echo-scan";
import { icon } from "./helpers";
import { ECHO_VIEWS, type EchoView } from "./teaching-echo";
import { motionPatterns, type RegionalMotion } from "./wall-motion";

const titles:Record<EchoView,string>={
  A4C:"4 cámaras", A2C:"2 cámaras", PLAX:"Eje largo", PSAX:"Eje corto",
};
export function echoFromQuery(value:string|null) {
  return echoViews.find(v=>v===value?.toUpperCase());
}

/** The host owns the only player. A change of plane or overlay can paint
 * immediately even while paused, without touching the selected ECG sample. */
export function mountEcho(root:HTMLElement, wall:Perfusion["wall"], initial?:EchoView) {
  const example=echoPlane(wall,"A2C");
  if(!example) return null;
  let view=initial??example.preferred, guides=true;
  const anchor=root.querySelector(".lm-legend")!;
  anchor.insertAdjacentHTML("beforebegin",`
    <div class="eco-planes" role="group" aria-label="Plano ecocardiográfico" hidden>
      ${echoViews.map(v=>`<button type="button" data-eco-plane="${v}" title="${ECHO_VIEWS[v].name}"
        aria-label="${v} · ${ECHO_VIEWS[v].name}">${v}</button>`).join("")}
    </div>
    <div class="eco-field" hidden>
      <canvas class="eco-scan" role="img" aria-describedby="eco-status">Eco simulada</canvas>
      <span class="eco-id"><b></b>Eco simulada</span>
      <button type="button" data-eco-guides title="Mostrar u ocultar las guías del eco" aria-label="Guías del eco">${icon("eye")}<span>Guías</span></button>
      <p class="eco-error" hidden>Eco no disponible en este equipo.</p>
    </div>
    <div class="eco-key" id="eco-status" role="status" hidden>
      <span class="eco-focus"></span>
      <span class="eco-expected">Normal</span>
      <button type="button" data-eco-return>Ver ${example.preferred} ${icon("chevron")}</button>
    </div>`);
  const find=<T extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<T>(s)!;
  const field=find(".eco-field"), planes=find(".eco-planes"), key=find(".eco-key");
  const scan=find<HTMLCanvasElement>(".eco-scan"), show=find<HTMLButtonElement>("[data-eco-guides]");
  const buttons=planes.querySelectorAll<HTMLButtonElement>("[data-eco-plane]");
  const link=find<HTMLButtonElement>("[data-eco-return]");
  let plane=echoPlane(wall,view)!;
  let display:ReturnType<typeof echoDisplay>|undefined;
  let mode:RegionalMotion="normal", squeeze=0, last="", active=false;

  function describe() {
    plane=echoPlane(wall,view)!;
    const visible=plane.affected.length>0 || plane.rv;
    for(const button of buttons) button.setAttribute("aria-pressed",String(button.dataset.ecoPlane===view));
    show.setAttribute("aria-pressed",String(guides));
    key.classList.toggle("eco-marked",visible && guides);
    find(".eco-focus").textContent=plane.label;
    find(".eco-expected").hidden=!visible || !guides || mode==="normal";
    link.hidden=visible;
    find(".eco-id b").textContent=titles[view];
    scan.dataset.plane=view;
    scan.dataset.target=String(visible);
    scan.dataset.motion=mode;
    const detail=visible?motionPatterns[mode].description:"La región queda fuera del corte. Prueba "+plane.preferred+".";
    scan.setAttribute("aria-label",`Eco simulada. ${ECHO_VIEWS[view].name}. ${ECHO_VIEWS[view].caption} ${detail}`);
  }
  function draw() {
    if(!active) return;
    const token=[view,mode,squeeze,guides].join("/");
    if(token===last) return;
    last=token;
    if(display===undefined) {
      display=echoDisplay(scan);
      if(!display) {
        find(".eco-error").hidden=false;
        show.disabled=true;
      }
    }
    if(!display) return;
    const compare=guides && mode!=="normal" && squeeze>0 && scan.dataset.target==="true";
    display(echoSection(view,plane,mode,squeeze),guides,
      compare?echoSection(view,plane,"normal",squeeze):undefined);
  }
  function select(next:EchoView) {
    view=next;
    describe();
    draw();
  }
  for(const button of buttons) button.onclick=()=>select(button.dataset.ecoPlane as EchoView);
  link.onclick=()=>{
    select(example.preferred);
    find(`[data-eco-plane=${view}]`).focus({preventScroll:true});
  };
  show.onclick=()=>{guides=!guides;describe();draw();};
  describe();
  return {
    show(visible:boolean) {
      active=visible && root.hasAttribute("data-eco");
      planes.hidden=key.hidden=field.hidden=!active;
    },
    reflect(index:number,level:number,pattern:RegionalMotion) {
      if(!active) return;
      if(mode!==pattern) { mode=pattern; describe(); }
      squeeze=level;
      scan.dataset.squeeze=String(level);
      scan.dataset.index=String(index);
      draw();
    },
  };
}
