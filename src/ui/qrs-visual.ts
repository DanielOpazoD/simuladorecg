import { LEADS, type Lead } from "../engine/types";
import { esc, icon, options } from "./helpers";
import { openDialog } from "./dialog";
import type { LeadMapData } from "./lead-map-data";
import { suggestedPeer } from "./lead-map-pair";
import { caseWave, exampleWaves, type QrsWave } from "./qrs-visual-data";
import { waveRow, frontal, caseContextHtml } from "./qrs-visual-figures";
import "./qrs-visual.css";

interface View {
  data: LeadMapData;
  title: string;
  cabrera: boolean;
  lead?: Lead;
  peer?: Lead;
  example?: boolean;
}

function explain(pair:QrsWave[]) {
  if(pair.some(w=>w.sign==="uncertain")) return "Compara la forma de los QRS. En este registro se omiten el signo y las etiquetas.";
  if(pair.some(w=>w.sign==="small")) return "Hay poco voltaje en una de las derivaciones. El signo puede cambiar con pequeñas variaciones de la referencia.";
  const balance=pair.find(w=>w.sign==="balanced");
  if(balance) return `En ${balance.lead} las áreas por encima y por debajo de la línea de base casi se compensan.`;
  const [a,b]=pair;
  if(a.sign===b.sign) return `En ${a.lead} y ${b.lead} predomina el área por ${a.sign==="positive"?"encima":"debajo"} de la línea de base.`;
  const [up,down]=a.sign==="positive"?[a,b]:[b,a];
  return `El mismo QRS visto desde dos posiciones. En <b class="qv-up">${up.lead}</b> predomina el área de arriba y en <b class="qv-down">${down.lead}</b>, la de abajo.`;
}

function exampleContext() {
  return `<section class="qv-context">
    <p>En ambos ECG, <b>I es positiva</b> y <b>aVF negativa</b>. En este cuadrante, el QRS en II cambia de signo al cruzar −30°.</p>
    <div class="qv-row">${exampleWaves("II").map(w=>frontal(w,true)).join("")}</div>
    <details><summary>Ver I y aVF en los mismos ejemplos</summary>
      ${waveRow(exampleWaves("I"),true,"qvi",true)}
      ${waveRow(exampleWaves("aVF"),true,"qvf",true)}
      <p>La flecha gris señala el polo positivo de II (+60°). La línea discontinua es su perpendicular (−30°). La flecha de color indica el eje medio del modelo.</p>
    </details></section>`;
}

/** When called over Explorar, retain its mounted scene, active lead, clock,
 * and scroll position. Only the local comparison selectors can change here. */
export function showQrs(view:View, fromMap?:HTMLButtonElement) {
  const dialog=document.querySelector<HTMLDialogElement>("#dialog")!;
  const scroll=dialog.scrollTop;
  const content=dialog.querySelector<HTMLElement>("#dialog-content")!;
  if (!fromMap) openDialog("QRS y eje","");
  const previous=Array.from(content.children) as HTMLElement[];
  for(const el of previous) el.hidden=true;
  const host=document.createElement("section");
  host.id="qrs-visual";
  host.setAttribute("aria-label","QRS y eje frontal");
  content.append(host);
  const first=view.lead ?? "II";
  const leads=[first,view.peer && view.peer!==first ? view.peer : suggestedPeer(first)];
  let example=!!view.example, full=false;
  const button=(name:string,text:string)=>`<button type="button" data-qv="${name}">${text}</button>`;
  host.innerHTML=`<header>
      ${fromMap ? `<button type="button" data-qv="back" aria-label="Volver a Explorar">${icon("chevron")}<span>Volver</span></button>` : ""}
      <div class="qv-choice" role="group" aria-label="Origen del trazado">
        ${button("case","Este caso")}${button("axis","Eje en II")}
      </div>
      <button type="button" data-qv="close" aria-label="Cerrar">${icon("close")}</button>
    </header>
    <div class="qv-bar">
      <div class="qv-choice" role="group" aria-label="Encuadre">${button("zoom","QRS ampliado")}${button("full","Latido completo")}</div>
      <button type="button" data-qv="replay" aria-label="Repetir el sombreado" title="Repetir el sombreado">${icon("reset")}</button>
    </div>
    <div class="qv-source"></div>
    <div class="qv-row qv-picks">${leads.map((lead,i)=>`<select aria-label="${i?"Segunda":"Primera"} derivación" data-qv-lead="${i}">${options([...LEADS],lead)}</select>`).join("")}</div>
    <div class="qv-body"></div>`;
  const query=(s:string)=>host.querySelector<HTMLElement>(s)!;
  const body=query(".qv-body");
  const controls=Array.from(host.querySelectorAll("select"));
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const setMotion=()=>query("[data-qv=replay]").hidden=reduced.matches || !body.querySelector(".qv-fill");
  function render(){
    const show=example||!!view.data.strip;
    query(".qv-picks").hidden=example||!show;
    query(".qv-bar").hidden=!show;
    query(".qv-source").innerHTML=example ? "<b>Derivación II</b> <span>Dos ejemplos simulados</span>" :
      `<b>${esc(view.title)}</b>${show?" <span>Latido representativo</span>":""}`;
    for(const el of host.querySelectorAll<HTMLElement>(".qv-choice button"))
      el.setAttribute("aria-pressed",String(el.dataset.qv===(example?"axis":"case") || el.dataset.qv===(full?"full":"zoom")));
    if(!show){
      body.innerHTML=`<p role="status">${esc(view.data.caution || "No hay un QRS completo para comparar.")}</p>`;
      return;
    }
    controls.forEach((el,i)=>{el.value=leads[i]});
    const waves=example?exampleWaves("II"):leads.map(lead=>caseWave(view.data,lead)!);
    const info=example ? 'El segundo QRS es negativo porque la <b class="qv-down">S</b> ocupa más área que la <b class="qv-up">R</b>.' : explain(waves);
    const caution=example?"":[view.data.caution,view.cabrera&&leads.includes("aVR")?"Se muestra aVR convencional. El papel de Cabrera usa −aVR.":""].filter(Boolean).join(" ");
    body.innerHTML=`${waveRow(waves,full,"qvm")}
      <div role="status"><p class="qv-key">${info}</p>${caution?`<p class="qv-caution">${esc(caution)}</p>`:""}</div>
      ${example ? exampleContext() : caseContextHtml(view.data,waves)}`;
    setMotion();
  }

  function cleanup(){
    dialog.removeEventListener("close",cleanup);
    dialog.removeEventListener("cancel",cancel);
    reduced.removeEventListener("change",setMotion);
    host.remove();
    for(const el of previous) el.hidden=false;
  }
  function back(){
    cleanup();
    dialog.scrollTop=scroll;
    fromMap?.focus({preventScroll:true});
  }
  function cancel(e:Event){
    if(fromMap){e.preventDefault();back()}
  }
  controls.forEach((el,i)=>el.onchange=()=>{
    const next=el.value as Lead;
    if(leads[1-i]===next) leads[1-i]=leads[i];
    leads[i]=next;
    render();
  });
  host.onclick=e=>{
    const key=(e.target as Element).closest<HTMLElement>("[data-qv]")?.dataset.qv;
    if(!key)return;
    if(key==="close")return dialog.close();
    if(key==="back")return back();
    if(key==="replay"){
      for(const a of body.getAnimations({subtree:true})) a.cancel();
      const plot=query(".qv-row");
      plot.classList.add("restart");
      void plot.offsetWidth;
      plot.classList.remove("restart");
      return;
    }
    if(key==="case"||key==="axis") { example=key==="axis"; full=false; }
    else full=key==="full";
    render();
    dialog.scrollTop=0;
  };
  dialog.addEventListener("close",cleanup);
  dialog.addEventListener("cancel",cancel);
  reduced.addEventListener("change",setMotion);
  render();
  dialog.scrollTop=0;
  query(".qv-choice [aria-pressed=true]").focus({preventScroll:true});
}
