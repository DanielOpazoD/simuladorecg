import { wallNames, type Perfusion } from "./coronary-case";
import { echoPlane, echoViews } from "./echo-planes";
import { echoSection } from "./echo-geometry";
import { echoDisplay } from "./echo-scan";
import { mountSweep } from "./echo-sweep";
import type { EchoSlice } from "./echo-space";
import { heartCloud, loadHeartVolume, volumeSection } from "./echo-volume";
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
export function mountEcho(root:HTMLElement, wall:Perfusion["wall"], initial?:EchoView,
    onSlice?:(slice:EchoSlice|null)=>void) {
  const example=echoPlane(wall,"A2C");
  if(!example) return null;
  let view=initial??example.preferred, guides=true;
  const anchor=root.querySelector(".lm-legend")!;
  anchor.insertAdjacentHTML("beforebegin",`
    <div class="eco-planes" role="group" aria-label="Plano ecocardiográfico" hidden>
      ${echoViews.map(v=>`<button type="button" data-eco-plane="${v}" title="${ECHO_VIEWS[v].name}"
        aria-label="${titles[v]} · ${v} · ${ECHO_VIEWS[v].name}">${titles[v]}<small>${v}</small></button>`).join("")}
    </div>
    <div class="eco-field" hidden>
      <canvas class="eco-scan" role="img" aria-describedby="eco-status">Eco simulada</canvas>
      <span class="eco-id"><b></b><span>Preparando corte…</span></span>
      <button type="button" data-eco-guides title="Mostrar u ocultar las guías del eco" aria-label="Guías del eco">${icon("eye")}<span>Guías</span></button>
      <p class="eco-error" hidden>Eco no disponible en este equipo.</p>
    </div>
    <div class="eco-key" id="eco-status" role="status" hidden>
      <span class="eco-focus"></span>
      <span class="eco-expected">Normal</span>
      <button type="button" data-eco-return>Ver ${titles[example.preferred]} ${icon("chevron")}</button>
    </div>`);
  const find=<T extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<T>(s)!;
  const size = document.createElement("div");
  size.className = "eco-size";
  size.setAttribute("role","group");
  size.setAttribute("aria-label","Ampliar una imagen");
  size.innerHTML = `<button type="button" data-size="both" aria-pressed="true">Ambos</button>
    <button type="button" data-size="heart" aria-pressed="false">Ampliar corazón</button>
    <button type="button" data-size="echo" aria-pressed="false">Ampliar eco</button>`;
  find(".lm-diagram").before(size);
  for (const button of size.querySelectorAll("button")) button.onclick = () => {
    root.dataset.size = button.dataset.size;
    size.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
  };
  const field=find(".eco-field"), planes=find(".eco-planes"), key=find(".eco-key");
  const scan=find<HTMLCanvasElement>(".eco-scan"), show=find<HTMLButtonElement>("[data-eco-guides]");
  const buttons=planes.querySelectorAll<HTMLButtonElement>("[data-eco-plane]");
  const link=find<HTMLButtonElement>("[data-eco-return]");
  let plane=echoPlane(wall,view)!;
  let display:ReturnType<typeof echoDisplay>|undefined;
  let mode:RegionalMotion="normal", squeeze=0, last="", active=false;

  let cloud:Float32Array|undefined, volume:Float32Array|undefined, loading=false, offset=0;
  let description="";
  const sweep=mountSweep(root,scan,value=>{
    if(!active || !cloud || offset===value)return;
    offset=value;
    sync();
    draw();
  });
  function sync() {
    const slice=active && cloud && display?{view,offset}:null;
    scan.dataset.offset=String(offset);
    sweep(slice);
    onSlice?.(slice);
  }
  function load() {
    if(loading || cloud || !display)return;
    loading=true;
    scan.dataset.source="loading";
    find(".eco-id span").textContent="Preparando corte…";
    loadHeartVolume().then(labels=>{
      if(!root.isConnected)return;
      cloud=heartCloud(labels,wall);
      volume=new Float32Array(scan.width*scan.height);
      find(".eco-id span").textContent="Eco simulada";
      sync();
      draw();
    },()=>{
      loading=false;
      find(".eco-id span").textContent="Esquema fijo · Sin volumen";
      scan.dataset.source="scheme";
    });
  }
  function describe(visible:boolean) {
    const keyText=[view,!!offset,mode,guides,visible,!!cloud].join("/");
    if(keyText===description)return;
    description=keyText;
    for(const button of buttons) button.setAttribute("aria-pressed",String(button.dataset.ecoPlane===view));
    show.setAttribute("aria-pressed",String(guides));
    key.classList.toggle("eco-marked",visible && guides);
    find(".eco-focus").textContent=!visible?"Fuera de plano":offset
      ? (wall==="rv"?"Pared libre del VD":wallNames[wall]) : plane.label;
    find(".eco-expected").hidden=!visible || !guides || mode==="normal";
    link.hidden=visible;
    find(".eco-id b").textContent=titles[view];
    scan.dataset.plane=view;
    scan.dataset.source=cloud?"volume":loading?"loading":"scheme";
    scan.dataset.target=String(visible);
    scan.dataset.motion=mode;
    const detail=visible?motionPatterns[mode].description:"La región queda fuera del corte. Prueba "+titles[plane.preferred]+".";
    const position=offset?"Corte paralelo desplazado.":ECHO_VIEWS[view].caption;
    scan.setAttribute("aria-label",`Eco simulada. ${ECHO_VIEWS[view].name}. ${position} ${detail}`);
  }
  function draw() {
    if(!active) return;
    const token=[view,offset,mode,squeeze,guides,!!cloud].join("/");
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
    if(cloud && volume) {
      const {section,reference}=volumeSection(cloud,{view,offset},mode,squeeze,volume,wall==="rv");
      // A short tangential return at the edge of a canonical window
      // does not establish a diagnostic view of the requested wall.
      const visible=!!section.bands.length && (!!offset || plane.rv || !!plane.affected.length);
      if(!visible)section.bands=[];
      describe(visible);
      display(section,guides,visible?reference:undefined,volume);
      return;
    }
    describe(!!plane.affected.length || plane.rv);
    const compare=guides && mode!=="normal" && squeeze>0 && scan.dataset.target==="true";
    display(echoSection(view,plane,mode,squeeze),guides,
      compare?echoSection(view,plane,"normal",squeeze):undefined);
  }
  function select(next:EchoView) {
    view=next;
    offset=0;
    plane=echoPlane(wall,view)!;
    sync();
    draw();
  }
  for(const button of buttons) button.onclick=()=>select(button.dataset.ecoPlane as EchoView);
  link.onclick=()=>{
    select(example.preferred);
    find(`[data-eco-plane=${view}]`).focus({preventScroll:true});
  };
  show.onclick=()=>{guides=!guides;draw();};
  return {
    show(visible:boolean) {
      const next=visible && root.hasAttribute("data-eco");
      if(active===next)return;
      active=next;
      planes.hidden=key.hidden=field.hidden=!active;
      if(active) { draw(); load(); }
      sync();
    },
    reflect(index:number,level:number,pattern:RegionalMotion) {
      if(!active) return;
      mode=pattern;
      squeeze=level;
      scan.dataset.squeeze=String(level);
      scan.dataset.index=String(index);
      draw();
    },
  };
}
