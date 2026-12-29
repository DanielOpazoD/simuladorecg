import type { MotionFrame } from "./lead-map-motion";
import { LEADS, type Lead } from "../engine/types";
import { LIMB_ANGLES, projection, type LeadMapStrip, type LimbLead } from "./lead-map-data";

type Point = [number, number];
const move = ([x, y]: Point, angle: number, length: number): Point => {
  const radians = angle * Math.PI / 180;
  return [x + length * Math.cos(radians), y + length * Math.sin(radians)];
};
const xy = ([x, y]: Point) => `${x.toFixed(2)} ${y.toFixed(2)}`;
export function degrees(value: number) {
  const n = Math.round(value);
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}°`;
}

function pole(lead: LimbLead, [x,y]: Point, chosen: boolean) {
  return `<g transform="translate(${x} ${y})" class="lm-pole" role="button" tabindex="0"
    data-map-lead="${lead}" aria-label="${lead}, ${degrees(LIMB_ANGLES[lead])}" aria-pressed="${chosen}">
    <circle r="23" fill="transparent"/><circle r="17" class="lm-ring"/>
    <text y="5" font-size="15" font-weight="650">${lead}</text></g>`;
}

function vector(center: Point, axis: number | null, radius: number) {
  if (axis === null) return "";
  if (radius < 14) return `<path d="M${xy(center)}L${xy(move(center,axis,radius))}" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/>`;
  return `<g aria-hidden="true" transform="translate(${xy(center)}) rotate(${axis})" fill="var(--accent)">
    <path d="M0 -2H${radius - 14}v-4L${radius} 0l-14 6v-4H0Z"/>
    <circle r="4" stroke="var(--surface)" stroke-width="1.5"/></g>`;
}

export function wheelSvg(axis: number | null, lead: LimbLead) {
  const center: Point = [210, 159], r = 100;
  const at = (angle: number, length: number) => move(center, angle, length);
  const angles = Array.from({length:12}, (_,i) => i * 30 - 150);
  const ticks = Array.from({length:72}, (_,i) => {
    const a = i * 5;
    return `M${xy(at(a, r))}L${xy(at(a, r - (i % 3 ? 3 : 7)))}`;
  }).join("");
  const spokes = angles.map(a => {
    const [x,y] = at(a, a === 90 ? 153 : a === -90 ? 119 : 158);
    const positive = a === LIMB_ANGLES[lead];
    const hasLead = Object.values<number>(LIMB_ANGLES).includes(a);
    const label = hasLead || a === -90 ? [x,y] : at(a, a === 180 ? 133 : 124);
    return `<path d="M${xy(center)}L${xy(at(a, r))}" stroke="${positive ? "var(--accent)" : "var(--muted)"}"
      stroke-width="${positive ? 1.8 : 1}" opacity="${positive ? 1 : .5}"/>
      <text x="${label[0]}" y="${label[1] + 4}" font-size="14" fill="var(--muted)">${a === 180 ? "±180°" : degrees(a)}</text>`;
  }).join("");
  const labels = (Object.keys(LIMB_ANGLES) as LimbLead[])
    .map(l => pole(l, at(LIMB_ANGLES[l], 120), l === lead)).join("");
  return `<svg class="lm-figure" viewBox="34 8 352 318" role="group" aria-label="Sistema hexaxial. El sector sombreado va de −30° a +90° en adultos." text-anchor="middle">
    <g aria-hidden="true">
      <path d="M${xy(center)}L${xy(at(-30,r))}A${r} ${r} 0 0 1 ${xy(at(90,r))}Z" fill="var(--lm-mint)"/>
      <circle cx="210" cy="159" r="${r}" fill="none" stroke="var(--muted)" stroke-width="1.3"/>
      <path d="${ticks}" stroke="var(--muted)"/>${spokes}
    </g><g class="lm-mean">${vector(center, axis, 94)}</g><g class="lm-instant" aria-hidden="true"></g>${labels}</svg>`;
}

export const BIPOLAR = ["I", "II", "III"] as const;
export type Bipolar = typeof BIPOLAR[number];

// Each side has its own zero at the midpoint. Orthogonal projection of
// the tip onto the side gives a signed length from that midpoint.
const middle: Point = [210, 134], r = 81;
const sideNormal = [-90,150,30];
function components(axis: number | null, selected: Bipolar, scale: number) {
  if (axis === null) return "";
  const tip = move(middle,axis,scale);
  return BIPOLAR.map((lead, i) => {
    const mid = move(middle,sideNormal[i],r), active = lead === selected;
    const foot = move(mid,LIMB_ANGLES[lead],projection(axis,lead) * scale);
    const color = active ? "var(--accent)" : "var(--muted)";
    return `<path d="M${xy(tip)}L${xy(foot)}" stroke="${color}" stroke-opacity=".7" stroke-dasharray="4 4" fill="none"/>
      <path d="M${xy(mid)}L${xy(foot)}" stroke="${color}" stroke-width="${active?6:3}" stroke-linecap="round"/>
      <circle cx="${foot[0]}" cy="${foot[1]}" r="${active?5:3}" fill="${color}"/>`;
  }).join("") + vector(middle,axis,scale);
}

export function animateVector(svg: SVGSVGElement, lead: Lead, frame: MotionFrame | null) {
  const target = svg.querySelector<SVGGElement>(".lm-instant")!;
  const triangle = svg.classList.contains("lm-triangle");
  svg.querySelector<SVGGElement>(".lm-mean")!.setAttribute("opacity", !frame ? "1" : triangle ? "0" : ".22");
  target.innerHTML = !frame ? "" : triangle ? components(frame.angle,lead as Bipolar,frame.magnitude * 71)
    : vector([210,159],frame.angle,frame.magnitude*94);
}

export function triangleSvg(axis: number | null, selected: Bipolar) {
  const center = middle;
  const left = move(center, -150, r * 2), right = move(center, -30, r * 2), bottom = move(center, 90, r * 2);
  const sides = BIPOLAR.map((lead, i) => {
    const angle = LIMB_ANGLES[lead], normal = sideNormal[i], mid = move(center, normal, r);
    const sign = (v: number) => {
      const [x,y] = move(move(mid, angle, v * 103), normal, 15);
      return `<text x="${x}" y="${y+5}" fill="var(--muted)" font-size="18">${v < 0 ? "−" : "+"}</text>`;
    };
    return `<g aria-hidden="true">${sign(-1)}${sign(1)}
      <path d="M${xy(move(mid,normal,-6))}L${xy(move(mid,normal,6))}" stroke="var(--muted)"/>
      </g>${pole(lead,move(mid,normal,27),lead === selected)}`;
  }).join("");
  const corner = ([x,y]: Point, label: string) => `<circle cx="${x}" cy="${y}" r="5" fill="var(--ink)"/>
    <text x="${x}" y="${y < 100 ? y-24 : y+23}" font-size="14" fill="var(--muted)">${label}</text>`;
  return `<svg class="lm-figure lm-triangle" viewBox="0 0 420 326" role="group" aria-label="Triángulo de Einthoven. Los segmentos sobre los lados son las proyecciones del vector desde el punto medio." text-anchor="middle">
    <path d="M${xy(left)}L${xy(right)}L${xy(bottom)}Z" fill="var(--lm-tint)" stroke="var(--control-ring)" stroke-width="1.5"/>
    ${corner(left,"Brazo derecho")}${corner(right,"Brazo izquierdo")}${corner(bottom,"Pierna izquierda")}
    ${sides}<g class="lm-mean" aria-hidden="true">${components(axis,selected,71)}</g>
    <g class="lm-instant" aria-hidden="true"></g></svg>`;
}

const decimal = (n: number) => String(n).replace(".",",");

type Traces = { maxMv: number; leads: Record<Lead, {samples: Float64Array; baseline: number}> };
export function tracePath(strip: Traces, lead: Lead, width: number, zero: number, gain: number) {
  const { samples, baseline } = strip.leads[lead];
  return Array.from(samples, (mv,i) => {
    const x = i * width / (samples.length-1);
    return `${i?"L":"M"}${x.toFixed(2)} ${(zero-(mv-baseline)*gain).toFixed(2)}`;
  }).join("");
}

/** One gain across the row. The twelve small charts retain every sample
 * even when the viewport is too narrow to distinguish each point. */
export function mountReel(container: HTMLElement, strip: Traces) {
  const gain = 23 / strip.maxMv, end = strip.leads.I.samples.length-1;
  container.innerHTML = LEADS.map(lead => `<button type="button" data-reel="${lead}" aria-label="Explorar ${lead}">
    <span>${lead}</span><svg viewBox="0 0 84 54" preserveAspectRatio="none" aria-hidden="true">
      <path stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" fill="none" vector-effect="non-scaling-stroke"
        d="${tracePath(strip,lead,84,27,gain)}"/>
      <circle r="2.6" fill="var(--accent)" stroke="var(--surface)" stroke-width=".7"/>
    </svg></button>`).join("");
  const buttons = container.querySelectorAll<HTMLButtonElement>("button");
  const dots = Array.from(buttons,button=>button.querySelector("circle")!);
  return {
    select(lead:Lead, peer?:Lead) {
      buttons.forEach((b,i) => {
        b.setAttribute("aria-pressed",String(LEADS[i]===lead));
        b.classList.toggle("is-peer", LEADS[i]===peer);
      });
    },
    move(frame:Pick<MotionFrame,"index">|null) {
      container.classList.toggle("tracked", !!frame);
      if (!frame) return;
      const x = String(84 * frame.index / end);
      dots.forEach((dot,i) => {
        const row = strip.leads[LEADS[i]];
        dot.setAttribute("cx",x);
        dot.setAttribute("cy",String(27-(row.samples[frame.index]-row.baseline)*gain));
      });
    },
  };
}

export function stripHtml(strip: LeadMapStrip, lead: Lead, peer?: Lead) {
  const { samples, positiveMv, negativeMv } = strip.leads[lead];
  const w = 480, h = peer ? 216 : 168, base = peer ? h/4 : h/2;
  // One visible reference per channel, common gain and sample window.
  const x = (i:number) => w * i / (samples.length - 1);
  const step = x(.04 * strip.fs);
  const minimum = strip.maxMv * step / (base - 8);
  const unit = [.1,.2,.25,.3,.4,.5,.6,.8,1,1.5,2,5].find(mv => mv >= minimum) ?? Math.ceil(minimum);
  const divisions = step >= 23 ? 4 : 2;
  const grid = (k:number) => {
    let d = "";
    for (let i=0; i*step<=w; i+=k) d += `M${i*step} 0V${h}`;
    for (const zero of peer ? [base,3*base] : [base]) {
      d += `M0 ${zero}H${w}`;
      for (let i=k; i*step<=base; i+=k) d += `M0 ${zero+i*step}H${w}M0 ${zero-i*step}H${w}`;
    }
    return d;
  };
  const onset = x(strip.qrsStart), width = x(strip.qrsEnd) - onset;
  const peaks = positiveMv !== null && negativeMv !== null
    ? ` Desviación máxima hacia arriba ${positiveMv.toFixed(2).replace(".",",")} mV y hacia abajo ${Math.abs(negativeMv).toFixed(2).replace(".",",")} mV respecto a la referencia previa al QRS.` : "";
  const trace = (key: Lead,zero:number) => `<path d="${tracePath(strip,key,w,zero,step/unit)}" class="lm-signal" stroke="var(--ink)" stroke-width="1.9" stroke-linejoin="round" fill="none" vector-effect="non-scaling-stroke"/>`;
  const label = (key:Lead,top:number)=>`<text x="9" y="${top+18}" fill="var(--ink)" font-weight="650" font-size="15">${key}</text>`;
  const point = `<circle r="4.1" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.4"/>`;
  return `<figure class="lm-trace">
    <svg viewBox="0 0 ${w} ${h}" class="lm-wave" data-lead="${lead}" data-unit="${unit}" data-start="${strip.start}" data-fs="${strip.fs}" role="img" aria-label="Latido de ${lead}${peer ? " y "+peer+" a la misma escala" : ""} desde ${decimal(strip.start)} s. QRS del modelo resaltado.${peer ? "" : peaks}">
      <rect x="${onset}" y="0" width="${width}" height="${h}" fill="var(--lm-mint)"/>
      <path d="${grid(1 / divisions)}" stroke="var(--lm-grid)" stroke-width=".65" fill="none"/>
      <path d="${grid(5 / divisions)}" stroke="var(--lm-major)" stroke-width=".85" fill="none"/>
      ${trace(lead,base)}
      ${peer ? label(lead,0)+label(peer,h/2)+trace(peer,3*base)+`<path d="M0 ${h/2}H480" stroke="var(--lm-major)"/>` : ""}
      <g class="lm-cursor" visibility="hidden" aria-hidden="true">
        <path stroke="var(--accent)" d="M0 0V${h}" stroke-width="1.25" opacity=".75"/>
        ${point}${peer ? point : ""}
      </g>
    </svg>
    <figcaption><span>QRS del modelo</span><span>1 cuadro = ${40 / divisions} ms × ${decimal(unit / divisions)} mV</span></figcaption>
  </figure>`;
}

export function moveCursor(wave: SVGSVGElement, strip: LeadMapStrip, lead: Lead, frame: MotionFrame | null, peer?:Lead) {
  const cursor = wave.querySelector<SVGGElement>(".lm-cursor")!;
  cursor.setAttribute("visibility",frame ? "visible" : "hidden");
  if (!frame) return;
  const { width,height } = wave.viewBox.baseVal;
  const step = width / (strip.leads[lead].samples.length-1);
  const base = height / (peer ? 4 : 2);
  cursor.dataset.index = String(frame.index);
  cursor.setAttribute("transform",`translate(${step*frame.index} 0)`);
  cursor.querySelectorAll("circle").forEach((point,i) => {
    const {samples,baseline} = strip.leads[i && peer ? peer : lead];
    const y = (1 + 2*i)*base - (samples[frame.index]-baseline) * step*strip.fs*.04/Number(wave.dataset.unit);
    point.setAttribute("cy",String(y));
  });
}
