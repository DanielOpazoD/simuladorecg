import { PRECORDIAL_LEADS } from "../engine/lead-registry";
import { LIMB_ANGLES, type LimbLead, type LeadMapData } from "./lead-map-data";
import { degrees } from "./lead-map-figures";
import { caseWave, commonFrame, type QrsWave, type QrsSign } from "./qrs-visual-data";

const signs: Record<QrsSign, [string, string]> = {
  positive: ["↑ QRS positivo","Más área por encima"],
  negative: ["↓ QRS negativo","Más área por debajo"],
  balanced: ["Áreas similares","Se compensan"],
  small: ["Señal pequeña","Signo incierto"],
  uncertain: ["Solo trazado","Referencia incierta"],
};

type Frame = ReturnType<typeof commonFrame>;
const fixed = (n:number) => n.toFixed(3);
function graph(w:QrsWave, f:Frame, id:string, zoom:boolean) {
  const {start,stop,top,bottom,fs,step,ms} = f;
  const x = (i:number) => (i-w.q-start) * 1000 / (fs*ms);
  const y = (i:number) => (top - w.mv[i]) / step;
  const width = x(w.q+stop), height = (top+bottom)/step, base = top/step;
  const path = (a:number,b:number) => {
    const points:string[] = [];
    for (let i=a; i<=b; i++) points.push(fixed(x(i))+","+fixed(y(i)));
    return "M"+points.join("L");
  };
  const qrs = path(w.q,w.j);
  const shaded = w.sign !== "uncertain" && w.sign !== "small";
  const labels = zoom ? w.marks : (w.fullMarks ?? []);
  const marks = labels.map(m=>{
    const i = m.index;
    return `<span aria-hidden="true" class="qv-mark ${w.mv[i]>0?"above":"below"}"
      style="left:${100*x(i)/width}%;top:${100*y(i)/height}%">${m.name}</span>`;
  }).join("");
  // Two clips split even a sloping segment at its intersection with the baseline.
  const halves = (["up","down"] as const).map(side=>`<g class="qv-${side}" clip-path="url(#${id}-${side})">
    <path class="qv-fill" d="${qrs}L${x(w.j)},${base}H${x(w.q)}Z"/>
    <path class="qv-line" d="${qrs}"/></g>`).join("");
  return `<div class="qv-paper" data-lead="${w.lead}" data-start="${start}" data-end="${stop}">
    <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img"
     aria-label="Derivación ${w.lead}. ${signs[w.sign][0]}. ${labels.map(m=>m.name).join(", ")}">
     <defs>
       <pattern id="${id}-grid" width="1" height="1" x="${x(w.q)}" y="${base}" patternUnits="userSpaceOnUse">
         <path d="M0 1V0H1" fill="none" class="qv-grid" stroke-width=".09"/>
       </pattern>
       <clipPath id="${id}-up"><rect width="${width}" height="${base}"/></clipPath>
       <clipPath id="${id}-down"><rect y="${base}" width="${width}" height="${height-base}"/></clipPath>
     </defs>
     <rect width="100%" height="100%" fill="url(#${id}-grid)"/>
     <path class="qv-base" d="M0 ${base}H${width}"/>
     <path class="qv-line qv-wave" d="${path(w.q+start,w.q+stop)}"/>
     ${shaded ? halves : ""}
    </svg>${marks}</div>`;
}

export function waveRow(waves:QrsWave[], full:boolean, id:string, compact=false) {
  const f=commonFrame(waves,full);
  const content=waves.map((w,i)=>{
    const [heading,why]=signs[w.sign];
    return `<div class="qv-channel" data-sign="${w.sign}">
      ${compact ? `<b>${w.lead}</b>` : `<div class="qv-heading"><b>${heading}</b><span>${why}</span></div>`}
      ${graph(w,f,id+i,!full && !compact)}</div>`;
  }).join("");
  const label=`${f.ms} ms × ${String(f.step).replace(".",",")} mV por división`;
  return `<div class="qv-row ${compact?"qv-mini":full?"qv-full":"qv-zoom"}" aria-label="${label}"
      style="--channels:${waves.length}">${content}</div>${compact?"":`<div class="qv-scale"><span>Línea de base</span><span>${label}</span></div>`}`;
}

export function frontal(w:QrsWave,example:boolean) {
  if (!(w.lead in LIMB_ANGLES) || w.axis === null) return "";
  const angle=LIMB_ANGLES[w.lead as LimbLead];
  const pole=degrees(angle), axis=degrees(w.axis);
  const rad=angle*Math.PI/180;
  const labelX=69*Math.cos(rad), labelY=69*Math.sin(rad)+5;
  const anchor=Math.abs(labelX)<10?"middle":labelX<0?"end":"start";
  return `<div class="qv-dial" data-sign="${w.sign}">
    <svg viewBox="-106 -86 212 172" role="img" aria-label="Eje medio del modelo ${axis}. Polo positivo de ${w.lead} a ${pole}.">
      <circle r="58"/><path d="M-58 0H58M0 -58V58" class="qv-cross"/>
      <path class="qv-perp" transform="rotate(${angle-90})" d="M-58 0H62"/>
      <g transform="rotate(${angle})"><path class="qv-pole" d="M-58 0H58"/><path fill="var(--muted)" d="M61 0l-10 4v-8Z"/></g>
      <text x="${labelX}" y="${labelY}" text-anchor="${anchor}" font-weight="700">${w.lead}</text>
      ${example?'<text x="68" y="5">I</text><text x="0" y="77" text-anchor="middle">aVF</text><text x="55" y="-34">−30°</text><text x="65" y="65">+60°</text>':""}
      <g transform="rotate(${w.axis})" fill="currentColor">
        <path d="M0 -2.5H43V-6L56 0 43 6V2.5H0Z"/><circle r="4"/>
      </g>
    </svg>
    <div>${example ? `<b>${axis}</b><span>${w.axis < -30 ? "Desviación izquierda":"Eje habitual"}</span>` :
      `<b>${w.lead} · ${pole}</b><span>Polo positivo</span>`}</div>
  </div>`;
}

export function caseContextHtml(data:LeadMapData, pair:QrsWave[]) {
  if (pair.some(w=>w.sign==="uncertain")) return "";
  const chest = pair.filter(w => PRECORDIAL_LEADS.includes(w.lead));
  if (chest.length) {
    const waves=PRECORDIAL_LEADS.map(l=>caseWave(data,l)!);
    return `<section class="qv-context"><h3>De V1 a V6</h3>
      ${waveRow(waves,false,"qvc",true)}
      <p>Las precordiales miran el corazón en el plano horizontal. Su polaridad no determina el eje frontal.</p>
    </section>`;
  }
  if(data.axis===null)return "";
  return `<section class="qv-context"><h3>Eje frontal del modelo · ${degrees(data.axis)}</h3>
    <div class="qv-row">${pair.map(w=>frontal(w,false)).join("")}</div>
    <p>La flecha de color mantiene el mismo eje. La gris señala el polo positivo de cada derivación.</p></section>`;
}
