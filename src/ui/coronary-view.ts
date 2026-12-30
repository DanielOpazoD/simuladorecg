import type { Lead } from "../engine/types";
import type { MotionFrame } from "./lead-map-motion";
import type { LeadMapStrip } from "./lead-map-data";
import { arteryNames, wallNames, type CoronaryMap, type Perfusion } from "./coronary-case";
import type { EchoSlice } from "./echo-space";
import type { EchoView } from "./teaching-echo";
import { mountRegionalView } from "./regional-view";
import type { rhythmClock } from "./rhythm-clock";
import type { RegionalMotion } from "./wall-motion";
import { webglAvailable } from "./lead-map-heart";
import { esc, icon } from "./helpers";


function signed(n:number) {
  const rounded=Number(n.toFixed(2));
  return (rounded===0?"":rounded>0?"+":"−")+Math.abs(rounded).toFixed(2).replace(".",",");
}

function layerPicker(host:HTMLElement, data:CoronaryMap, onChange:(p:Perfusion)=>void) {
  const {info,initial}=data;
  const alternate = info.vessels.length>1;
  const vessel = initial.artery!=="none";
  const wall = initial.wall!=="none";
  const wallLabel = info.phase==="chronic"?"Infarto antiguo":info.phase==="risk"?"Zona en riesgo":"Territorio";
  const arteryLabel = info.relation==="possible"?"Arteria posible":vessel?"Arteria del caso":"Arteria";
  const choice=alternate ? `<label class="co-swap">${icon("chevron")}
      <select aria-label="Explorar otra arteria posible">${info.vessels.map(v=>
        `<option value="${v}">${arteryNames[v]}</option>`).join("")}</select></label>`:"";
  host.setAttribute("role","group");
  host.setAttribute("aria-label","Capas del mapa coronario");
  host.innerHTML=`<button type="button" data-co-layer="wall" ${wall?"":"disabled"} title="Mostrar u ocultar territorio">
      <span>${wallLabel}</span><strong>${wallNames[info.wall]}</strong></button>
    <div class="co-artery"><button type="button" data-co-layer="artery" ${vessel?"":"disabled"} title="Mostrar u ocultar arteria">
      <span>${arteryLabel}</span><strong>${initial.artery==="none"?info.wall==="diffuse"?"Sin vaso único":"Indeterminada":arteryNames[initial.artery]}</strong></button>${choice}</div>
    ${wall||vessel?`<button type="button" data-co-reset title="Centrar el territorio y restaurar las capas" aria-label="Centrar el territorio y restaurar las capas">${icon("reset")}</button>`:""}`;
  const territory=host.querySelector<HTMLButtonElement>("[data-co-layer=wall]")!;
  const artery=host.querySelector<HTMLButtonElement>("[data-co-layer=artery]")!;
  const select=host.querySelector("select");
  let showWall=wall,showArtery=vessel, state=initial;
  function update() {
    state={...state,layer:showWall ? showArtery?"both":"wall" : showArtery?"artery":"off"};
    territory.setAttribute("aria-pressed",String(showWall));
    artery.setAttribute("aria-pressed",String(showArtery));
    if (state.artery!=="none") artery.querySelector("strong")!.textContent=arteryNames[state.artery];
    host.dataset.wall=state.wall;
    host.dataset.artery=state.artery;
    host.dataset.layer=state.layer;
    onChange(state);
  }
  territory.onclick=()=>{showWall=!showWall;update();};
  artery.onclick=()=>{showArtery=!showArtery;update();};
  if(select) select.onchange=()=>{
    const next=info.vessels.find(a=>a===select.value);
    if (!next) return;
    state={...state,artery:next};
    showArtery=true;
    update();
  };
  const reset=host.querySelector<HTMLButtonElement>("[data-co-reset]");
  if(reset) reset.onclick=()=>{
    state={...state,reset:state.reset+1};
    showArtery=vessel; showWall=wall;
    update();
  };
  update();
  return (motion:RegionalMotion)=>{ state={...state,motion}; update(); };
}

/** Keep the ECG path and gain untouched. The bands show intervals on the
 * common sample clock. The dashed segment is the strip's pre-QRS level. */
function annotate(strip:LeadMapStrip, container:HTMLElement, map:CoronaryMap, pair:boolean) {
  const wave=container.querySelector<SVGSVGElement>(".lm-wave")!;
  const {width,height}=wave.viewBox.baseVal;
  const x=(index:number)=>width*index/(strip.leads.I.samples.length-1);
  const end=strip.leads.I.samples.length-1;
  const {qrsStart,qrsEnd}=strip, {focus}=map.info;
  const from=focus==="qrs"?qrsStart:qrsEnd;
  const to=focus==="qrs"?qrsEnd:focus==="t"?map.endT:Math.min(end,map.endST);
  const label=focus==="qrs"?"QRS":focus==="t"?"ST–T":to===map.endST?"ST · primeros 80 ms":"ST";
  const band=wave.querySelector("rect")!;
  band.setAttribute("x",String(x(from)));
  band.setAttribute("width",String(x(to)-x(from)));
  band.setAttribute("fill","var(--co-shade)");
  const leadLabel=wave.dataset.lead;
  wave.setAttribute("aria-label",`ECG de ${leadLabel}${pair?" y derivación comparada":""}. Intervalo resaltado: ${label}.`);
  container.querySelector("figcaption span")!.textContent=label;
  if (!map.rows.length || focus!=="j") return;
  const base=height/(pair?4:2);
  const line=(y:number)=>`M${x(Math.max(0,qrsStart-.06*strip.fs))} ${y}H${x(Math.min(end,map.endST+.08*strip.fs))}`;
  const path=document.createElementNS("http://www.w3.org/2000/svg","path");
  path.setAttribute("class","co-reference");
  path.setAttribute("d",line(base)+(pair?line(3*base):""));
  wave.querySelector(".lm-signal")!.before(path);
}

export function mountCoronary(root:HTMLElement, data:CoronaryMap, strip:LeadMapStrip,
    clock:ReturnType<typeof rhythmClock>, seek:(n:number)=>void, change:(p:Perfusion)=>void, plane?:EchoView,
    onSlice?:(slice:EchoSlice|null)=>void) {
  const {info,rows}=data;
  const header=root.querySelector<HTMLElement>(".co-key")!;
  const reading=root.querySelector<HTMLElement>(".lm-reading")!;
  const reel=root.querySelector<HTMLElement>(".lm-reel")!;
  const note=reading.querySelector<HTMLElement>(":scope > .lm-note")!;
  const live=root.querySelector("#lm-live")!;
  let lead:Lead=info.pair[0], other:Lead|undefined;
  let last="", caution="";
  const setMotion=layerPicker(header,data,change);
  const regional=data.initial.motion && mountRegionalView(root,strip,clock,data.initial.motion,setMotion,seek,info.wall,plane,onSlice);
  if (!webglAvailable(root)) {
    for (const layer of header.querySelectorAll<HTMLButtonElement>("[data-co-layer]")) {
      layer.disabled=true;
      layer.removeAttribute("title");
    }
  }
  const chart=document.createElement("div");
  chart.className="co-distribution";
  root.querySelector(".lm-native")!.append(chart);

  // An alternative if WebGL is unavailable. Use one zero and scale for
  // all leads and both measurement points. Never fill in a missing value.
  const scale=Math.max(.1,...rows.flatMap(r=>[Math.abs(r.j0??0),Math.abs(r.j60??0)]));
  function distribution(point:"j0"|"j60",name:string) {
    if(info.focus!=="j" || !rows.length) return;
    chart.innerHTML=`<div aria-label="Distribución del ST en ${name}, en milivoltios">${rows.map(r=>{
      const n=r[point];
      const height=n===null?0:Math.abs(n)*49/scale;
      const text=n===null?"Sin medida":signed(n)+" mV";
      return `<span data-co-role="${data.role(r.lead)}" class="${r.lead===lead || r.lead===other?"is-selected":""}" title="${r.lead} · ${text}" aria-label="${r.lead} · ${text}">
        <i style="height:${height}%;top:${n!==null && n>0?50-height:50}%"></i><b>${r.lead}</b></span>`;
    }).join("")}</div><small>${name} · ±${signed(scale).slice(1)} mV</small>`;
  }

  function select(active:boolean,sequence:boolean,first:Lead,second:Lead|undefined,warning:string) {
    header.hidden=!active;
    regional?.show(active,sequence);
    last="";
    lead=first;other=second;caution=warning;
    root.toggleAttribute("data-coronary",active && !sequence);
    reel.querySelectorAll("[data-co-value]").forEach(el=>el.remove());
    for(const button of reel.querySelectorAll<HTMLButtonElement>("[data-reel]")){
      const key=button.dataset.reel as Lead;
      button.setAttribute("aria-label","Explorar "+key);
      delete button.dataset.coRole;
      if(!active || sequence) continue;
      const role=data.role(key);
      button.dataset.coRole=role;
      const hint=role==="primary"?" · Grupo de interés":role==="mirror"?" · Posible cambio recíproco":"";
      if (hint) button.setAttribute("aria-label","Explorar "+key+hint);
    }
    if(!active || sequence) return;
    annotate(strip,reading,data,!!other);
    if (info.focus==="j" && rows.length) {
      for(const row of rows) {
        const marker=document.createElement("small");
        marker.dataset.coValue=row.lead;
        reel.querySelector(`[data-reel="${row.lead}"]`)!.append(marker);
      }
    }
    live.textContent=`${wallNames[info.wall]}. ${lead}${other?" y "+other:""}. ${info.teaching} ${caution}`;
  }

  function reflect(frame:MotionFrame|null) {
    if(frame) regional?.reflect(frame.index);
    const index=frame?.index, after=index===data.j60;
    const atJ=index===strip.qrsEnd;
    const point=after?"j60":"j0";
    const name=after?"J + 60 ms":"J";
    const token=[lead,other,after,atJ].join("/");
    if(token===last) return;
    last=token;
    const show=info.focus==="j" || atJ || after;
    const names=other?[lead,other]:[lead];
    const values=names.map(key=>{
      const n=rows.find(r=>r.lead===key)?.[point];
      return n==null?"":(other?key+" ":"")+signed(n);
    }).filter(Boolean);
    const role=data.role(lead);
    distribution(point,name);
    const heading=role==="mirror"?info.wall==="posterior"?"Vista indirecta":"Posible cambio recíproco":
      role==="context"?"Derivación de contexto":info.phase==="chronic"?"Huella del infarto":
      info.focus==="t"?"Repolarización anterior":info.wall==="diffuse"?"Distribución difusa":
      info.wall==="none"?"Concordancia del ST":info.wall==="rv"?"Afectación del VD":wallNames[info.wall];
    const value=values.length && show ? `<span class="co-measure" title="${after?"Valor a 60 ms de J":"Media de los primeros 10 ms desde J"} respecto de la referencia pre-QRS">${name} &nbsp; ${values.join(" · ")} mV</span>`:"";
    const lesson=data.reversed?"La pared representada pertenece al caso original.":info.teaching;
    const missing=show&&!rows.length&&!caution?"Sin referencia fiable para cuantificar el ST.":"";
    const warning=[caution,missing].filter(Boolean).join(" ");
    const groups=info.primary.length && info.mirror.length && !data.reversed
      ? `<span data-group="primary" title="Derivaciones de interés">${info.primary.join(" · ")}</span>
        <span data-group="mirror" title="Posibles cambios recíprocos">Espejo · ${info.mirror.join(" · ")}</span>`
      : "";
    const context=regional && info.relation==="model" && !data.reversed
      ? "El ECG no determina la motilidad de la pared." : info.context;
    note.innerHTML=`<div class="co-finding">${groups?`<h3 class="co-groups">${groups}</h3>`:`<h3 data-group="${role}">${heading}</h3>`}${value}</div>
      <p>${esc(lesson)} ${esc(context)}</p>${warning?`<p class="lm-caution">${esc(warning)}</p>`:""}`;
    if(info.focus==="j") {
      for(const row of rows) {
        const el=reel.querySelector<HTMLElement>(`[data-co-value="${row.lead}"]`);
        if(el && row[point]!==null) {
          el.textContent=signed(row[point]);
          el.title=`${row.lead} · ${name} · ${el.textContent} mV`;
        }
      }
    }
  }
  return {select,reflect,peak:regional?.peak};
}
