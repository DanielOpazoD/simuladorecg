import { echoSpace, type EchoSlice } from "./echo-space";
import { icon } from "./helpers";

export function mountSweep(root:HTMLElement,scan:HTMLCanvasElement,move:(offset:number)=>void) {
  const bar=document.createElement("div");
  bar.className="eco-sweep";
  bar.hidden=true;
  bar.innerHTML=`<div class="eco-gestures" role="group" aria-label="Al arrastrar el corazón">
      <button type="button" data-eco-move title="Arrastra sobre el corazón o el eco para mover el plano" aria-pressed="true">${icon("plane")}Plano</button>
      <button type="button" data-eco-orbit title="Arrastra sobre el corazón para girarlo" aria-pressed="false">${icon("orbit")}Girar</button>
    </div>
    <span class="eco-end" aria-hidden="true">Base</span>
    <div class="eco-rail"><input aria-label="Desplazar el plano de corte" type="range" data-eco-offset min="-100" max="100" step="1" value="0"></div>
    <span class="eco-end" aria-hidden="true">Ápex</span>
    <span class="eco-position" aria-hidden="true"></span>
    <button type="button" data-eco-center title="Volver al corte central" aria-label="Volver al corte central">${icon("reset")}</button>`;
  root.querySelector(".lm-legend")!.before(bar);
  const drag=document.createElement("div");
  drag.className="eco-drag";
  drag.title="Arrastra para mover el plano";
  drag.hidden=true;
  root.querySelector(".lm-anatomy")!.append(drag);
  const slider=bar.querySelector("input")!;
  const label=bar.querySelector<HTMLElement>(".eco-position")!;
  const plane=bar.querySelector<HTMLButtonElement>("[data-eco-move]")!;
  const orbit=bar.querySelector<HTMLButtonElement>("[data-eco-orbit]")!;
  const reset=bar.querySelector<HTMLButtonElement>("[data-eco-center]")!;
  let rotating=false;
  function gesture(turn:boolean) {
    rotating=turn;
    drag.hidden=bar.hidden || rotating;
    orbit.setAttribute("aria-pressed",String(rotating));
    plane.setAttribute("aria-pressed",String(!rotating));
  }
  plane.onclick=()=>gesture(false);
  orbit.onclick=()=>gesture(true);
  reset.onclick=()=>move(0);
  slider.oninput=()=>move(slider.valueAsNumber/100);
  for(const surface of [drag,scan]) {
    let origin:{x:number;y:number;id:number;position:number;width:number;horizontal?:boolean}|undefined;
    surface.onpointerdown=e=>{
      if(e.button!==0 || !e.isPrimary || bar.hidden) return;
      surface.setPointerCapture(e.pointerId);
      origin={x:e.clientX,y:e.clientY,id:e.pointerId,position:slider.valueAsNumber,
        width:Math.max(130,surface.clientWidth)};
    };
    surface.onpointermove=e=>{
      if(!origin || origin.id!==e.pointerId || bar.hidden)return;
      const dx=e.clientX-origin.x,dy=e.clientY-origin.y;
      if(origin.horizontal===undefined) {
        if(Math.max(Math.abs(dx),Math.abs(dy))<2)return;
        origin.horizontal=Math.abs(dx)>=Math.abs(dy);
      }
      const value=origin.position+200*(origin.horizontal?dx:dy)/origin.width;
      move(Math.min(100,Math.max(-100,Math.round(value)))/100);
    };
    surface.onlostpointercapture=()=>{origin=undefined;};
    surface.ondblclick=()=>{if(!bar.hidden)move(0);};
  }
  return (slice:EchoSlice|null)=>{
    bar.hidden=!slice;
    drag.hidden=!slice || rotating;
    scan.classList.toggle("eco-draggable",!!slice);
    if(!slice) return;
    bar.querySelectorAll<HTMLElement>(".eco-end").forEach(el=>el.hidden=slice.view!=="PSAX");
    const {distance}=echoSpace(slice);
    slider.value=String(Math.round(slice.offset*100));
    const value=Math.abs(distance).toFixed(1).replace(".",",");
    const side=slice.view==="PSAX"?(distance<0?"hacia la base":"hacia el ápex"):"";
    const mm=(distance>0?"+":"−")+value+" mm";
    label.textContent=distance?mm:"Central";
    reset.disabled = !distance;
    label.title=distance?("Desplazamiento en el modelo "+mm+" "+side).trim():"Corte de referencia";
    slider.setAttribute("aria-valuetext",label.title);
    slider.title=slice.view==="PSAX"?"Base ← Centro → Ápex":"Desplazar en paralelo al plano de referencia";
  };
}
