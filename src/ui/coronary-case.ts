import type { ECGCase, Lead, Signal } from "../engine/types";
import { learnedIschemiaArtery } from "../engine/realistic/ischemia";
import { noConductedBeats, usesRealisticBase } from "../engine/realistic/scope";
import { fromPreset, presetById } from "../presets/catalog";
import { ST_LENS } from "../render/st-lens";
import type { LeadMapStrip } from "./lead-map-data";
import type { RegionalMotion } from "./wall-motion";
import { teachingEchoCycle } from "./teaching-echo";
import { readStDistribution } from "./st-distribution";

/** Presentation only. Never derive a coronary vessel from a voltage or the selected lead. */
export interface Perfusion {
  wall: "anterior" | "inferior" | "posterolateral" | "lateral" | "posterior" | "rv" | "diffuse" | "none";
  artery: "lad" | "rca" | "lcx" | "none";
  phase: "acute" | "chronic" | "risk";
  layer: "both" | "wall" | "artery" | "off";
  reset: number;
  motion?: RegionalMotion;
}
type Vessel = Exclude<Perfusion["artery"],"none">;
export const arteryNames = { lad:"Descendente anterior", rca:"Coronaria derecha", lcx:"Circunfleja" };
export const wallNames = {
  anterior:"Pared anterior", inferior:"Pared inferior", lateral:"Pared lateral",
  posterolateral:"Posterolateral", posterior:"Pared posterior", rv:"Ventrículo derecho",
  diffuse:"Subendocardio", none:"Sin foco definido",
};

export interface CoronaryCase {
  wall: Perfusion["wall"];
  phase: Perfusion["phase"];
  vessels: Vessel[];
  relation: "model" | "possible" | "none";
  primary: Lead[];
  mirror: Lead[];
  pair: [Lead, Lead];
  focus: "qrs" | "j" | "t";
  teaching: string;
  context: string;
}

const anterior:Lead[] = ["V1","V2","V3","V4"];
const inferior:Lead[] = ["II","III","aVF"];
const lateral:Lead[] = ["I","aVL","V5","V6"];

export function coronaryPlan(c:ECGCase):CoronaryCase|null {
  const kind=c.ischemia;
  if (kind==="none" || c.rhythm==="vf" || c.rhythm==="asystole" || noConductedBeats(c)) return null;
  // The acquired old-infarction populations do not encode an angiographic culprit.
  if (c.phase==="chronic") {
    const front=kind==="anterior";
    if (!usesRealisticBase(c)) return null;
    return {
      phase:"chronic", wall:front?"anterior":"inferior", vessels:[], relation:"none",
      primary:front?["V1","V2","V3"]:inferior, mirror:[],
      pair:front?["V2","V3"]:["III","aVF"], focus:"qrs",
      teaching:front?"Busca complejos QS o pérdida de R en V1–V3.":"Compara la onda Q en III y aVF con la de II.",
      context:"El ECG no fecha el infarto ni identifica la arteria previa.",
    };
  }
  if (c.st<=0 || (c.tAmp<=0 && (kind==="wellens_a" || kind==="wellens_b" || kind==="de_winter"))) return null;
  const modeled=usesRealisticBase(c) && learnedIschemiaArtery(c)!==null;
  const base = {phase:"acute", focus:"j", relation:"possible"} as const;
  const relation = modeled ? "model" : "possible";
  const context = modeled ? "La arteria está definida en la simulación." : "La irrigación puede variar entre personas.";
  switch(kind) {
    case "anterior":return {...base,wall:"anterior",vessels:["lad"],relation,
      primary:anterior,mirror:inferior,pair:["V3","III"],
      teaching:"Sigue el ST de V2 a V4 y busca cambios recíprocos en las inferiores.",context};
    case "inferior_rca":return {...base,wall:"inferior",vessels:["rca"],relation,
      primary:inferior,mirror:["aVL","I"],pair:["III","aVL"],
      teaching:"Compara II, III y aVF con aVL. Una desviación opuesta del ST puede ser recíproca.",context};
    case "inferior_lcx": {
      // The textbook STAFF example is posterolateral. Do not extrapolate this
      // distribution to a different seed, or to the classical inferior vector.
      const example = modeled && c.seed===fromPreset(presetById("inferior_lcx")!).seed;
      return example ? {...base,wall:"posterolateral",vessels:["lcx"],relation,
        primary:["V5","V6","I","aVL"],mirror:["V1","V2","V3"],pair:["V6","V2"],
        teaching:"Contrasta V5–V6 con el reflejo posterior en V1–V3. Revisa también II y III.",context}
        : {...base,wall:modeled?"none":"inferior",vessels:["lcx"],relation,
          primary:[...inferior,"V5","V6"],mirror:[],pair:["II","V6"],
          teaching:"Compara II y III con V5–V6. La distribución cambia según la anatomía y el caso.",
          context:modeled?"La Cx está definida. La extensión regional es incierta.":context};
    }
    case "lateral":return {...base,wall:"lateral",vessels:["lcx","lad"],primary:lateral,mirror:["III"],pair:["V5","III"],
      teaching:"Revisa I, aVL y V5–V6 frente a III.",context:"Puede depender de una marginal de la Cx o una diagonal de la DA."};
    case "posterior":return {...base,wall:"posterior",vessels:["lcx","rca"],primary:[],mirror:["V1","V2","V3"],pair:["V2","V3"],
      teaching:"V1–V3 ven el reflejo de la pared posterior. V7–V9 no están registradas.",context:"La irrigación depende de la dominancia."};
    case "rv":return {...base,wall:"rv",vessels:["rca"],primary:["V1",...inferior],mirror:[],pair:["V1","III"],
      teaching:"V1 aporta una pista junto a II, III y aVF. Faltan las derivaciones derechas V3R–V4R.",context:"Una lesión proximal de la CD puede afectar al VD."};
    case "subendo":case "diffuse":return {...base,wall:"diffuse",vessels:[],relation:"none",
      primary:["II","V4","V5","V6"],mirror:["aVR"],pair:["V5","aVR"],
      teaching:"Compara el ST de II y V4–V6 con aVR.",context:"El patrón difuso no identifica una arteria ni confirma por sí solo lesión de tronco."};
    case "wellens_a":case "wellens_b":return {...base,phase:"risk",wall:"anterior",vessels:["lad"],
      primary:["V2","V3"],mirror:[],pair:["V2","V3"],focus:"t",
      teaching:kind==="wellens_a"?"Busca la T bifásica en V2–V3, con la porción final negativa.":"Busca T negativas profundas y simétricas en V2–V3.",
      context:"La asociación con la DA requiere contexto clínico."};
    case "de_winter":return {...base,phase:"risk",wall:"anterior",vessels:["lad"],
      primary:["V2","V3","V4","V5","V6"],mirror:[],pair:["V3","V4"],
      teaching:"Sigue el ST ascendente desde J hasta las T prominentes en las precordiales.",context:"La DA es una asociación, sin localización exacta."};
    case "sgarbossa":return c.conduction==="lbbb" && c.qrs>=120 ? {...base,wall:"none",vessels:[],relation:"none",
      primary:lateral,mirror:[],pair:["V6","V1"],teaching:"En BRI, compara el sentido del ST con el QRS en cada derivación.",
      context:"La concordancia por sí sola no localiza la arteria."}:null;
    case "pericarditis":return null;
  }
}

// This selects a demonstration, never an echocardiographic finding. A focal
// example is necessary even when the coronary family is known (e.g. LCx).
function regionalExample(c:ECGCase,s:Signal,strip:LeadMapStrip,info:CoronaryCase) {
  if (info.phase==="risk" || info.wall==="none" || info.wall==="diffuse" ||
      c.rhythm!=="sinus" || c.ectopy!=="none" || c.av!=="normal" || c.conduction!=="normal" ||
      c.overload!=="none" || c.electrolyte!=="none" || c.artifacts.reversed ||
      c.activationModel && c.activationModel!=="template" || s.events.spikes.length) return false;
  const cycle=teachingEchoCycle(s,strip.beatIndex);
  return !!cycle && s.events.beats[strip.beatIndex].qrs! < cycle.rr;
}

export function coronaryCase(c:ECGCase,s:Signal,strip:LeadMapStrip|null,example?:RegionalMotion) {
  const info=coronaryPlan(c);
  if (!info || !strip || s.events.beats[strip.beatIndex]?.kind!=="normal") return null;
  const {fs,start,qrsStart,qrsEnd,beatIndex}=strip;
  const b=s.events.beats[beatIndex];
  const offset=Math.round(start*fs);
  const at=(seconds:number)=>Math.round(seconds*fs)-offset;
  const last=strip.leads.I.samples.length-1;
  const endT=Math.min(last, at(b.time+(b.qt??b.qrs!)));
  const j60=at(b.time+b.qrs!+ST_LENS.j60S);
  const endST=at(b.time+b.qrs!+ST_LENS.windowS);
  const qrs = qrsStart+Math.round((qrsEnd-qrsStart)*.32);
  const t = qrsEnd+Math.round((endT-qrsEnd)*.65);
  const stops = [
    {index:qrs,label:"QRS"}, {index:qrsEnd,label:"Punto J"},
    ...(j60<=last && j60<endT ? [{index:j60,label:"J + 60"}] : []),
    ...(t>j60 ? [{index:t,label:"ST–T"}] : []),
  ];
  const focus = info.focus==="qrs"?qrs:info.focus==="t" && t>qrsEnd?t:qrsEnd;
  const a=c.artifacts;
  const noisy = a.baseline>0 || a.muscle>0 || a.loose>0 || a.mains>0;
  const alert = a.reversed ? "Brazos invertidos. La relación anatómica de las derivaciones de miembros cambia."
    : noisy ? "Los artefactos pueden alterar la lectura del ST."
    : c.filter==="monitor" || c.filter==="aggressive" ? "El filtro puede modificar el ST." : "";
  const st = readStDistribution(s,beatIndex);
  // A generated pre-QRS reference can be contaminated or absent in mixed rhythms.
  const reference = !a.reversed && !noisy && c.rhythm==="sinus" && c.av!=="complete" && st && endST<=last;
  const rows = reference ? st.rows : [];
  const initial:Perfusion = {
    ...(regionalExample(c,s,strip,info) ? {motion:example??"hypo"} : {}),
    wall:info.wall, artery:info.vessels[0]??"none",phase:info.phase,reset:0,
    layer:info.wall==="none" ? info.vessels.length?"artery":"off" : info.vessels.length?"both":"wall",
  };
  return {info,initial,stops,focus,alert,rows,j60,endST,endT,reversed:a.reversed,
    role(lead:Lead) {
      return a.reversed || info.wall==="none" && c.ischemia!=="sgarbossa" ? "context" :
        info.primary.includes(lead)?"primary":info.mirror.includes(lead)?"mirror":"context";
    },
    peer(lead:Lead) { return info.pair[0]===lead ? info.pair[1] : info.pair[0]; },
  };
}
export type CoronaryMap = NonNullable<ReturnType<typeof coronaryCase>>;
