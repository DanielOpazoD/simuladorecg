import type { ECGCase, Signal } from "../engine/types";
import type { rhythmClock, RhythmState } from "./rhythm-clock";

type Clock = ReturnType<typeof rhythmClock>;

export function rhythmCase(c: ECGCase) {
  return c.rhythm !== "sinus" || c.ectopy !== "none" || c.av !== "normal" ||
    c.conduction !== "normal" || c.hr < 60 || c.hr > 100 || c.presetId === "rsa" || c.variability >= .1;
}

/** All stops are absolute samples. Point the initial view into the event,
 * leaving its onset available as a separate, exact keyboard stop. */
export function rhythmStops(c: ECGCase, s: Signal, clock: Clock, end: number) {
  const sample = (t:number) => Math.round(t*s.fs);
  const p = clock.pWaves.filter(e=>e.start >= 0 && e.start <= end);
  const beats = s.events.beats.filter(b=>b.time >= 0 && sample(b.time) <= end);
  const spikes = s.events.spikes.map(sample).filter(i=>i>=0 && i<=end);
  const marks = [...new Set([0,...p.map(e=>e.start),...beats.map(b=>sample(b.time)),...spikes,end])].sort((a,b)=>a-b);
  const block = p.find((e,i)=>i>=3 && e.pathway === "blocked" && p.slice(i-3,i).every(a=>a.target!==null))
    ?? p.find(e=>e.pathway === "blocked");
  const atrium = p.find(e=>e.kind === "ectopic") ?? p.find(e=>e.kind === "retrograde") ??
    (c.av !== "normal" ? block : undefined);
  const q = beats.find(b=>b.kind === "pvc") ?? beats.find(b=>b.time >= 1.4) ?? beats[0];
  const target = atrium ? atrium.start + Math.round(.55 * (atrium.end-atrium.start)) :
    c.av === "first" && p[1]?.target != null ? Math.round(.3*p[1].start+.7*p[1].target) :
    q ? sample(q.time + (q.qrs ?? 0) * (c.conduction.includes("bbb") ? .72 : .42)) : sample(1.8);
  return { marks, spikes, start: Math.min(end,target) };
}

const ms = (t:number) => Math.round(t*1000) + " ms";

/** Captions describe the generator's calendar. No voltage-based inference. */
export function rhythmReading(c: ECGCase, s: Signal, clock: Clock, state: RhythmState) {
  const { beats } = s.events;
  const k = state.beatIndex, q = k === null ? undefined : beats[k];
  const p = state.atrialIndex === null ? null : clock.pWaves[state.atrialIndex];
  const rr = q && k ? "RR " + ms(q.time - beats[k-1].time) : "";
  const width = q?.qrs ? "QRS " + ms(q.qrs) : "";
  const interval = p && s.events.atria[p.index]?.pr;
  const pr = interval && p?.pathway === "conducted" && p.target !== null && p.target < 10*s.fs ?
    "PR " + ms(interval) : "";
  const duringP = state.a !== null && state.a <= 1;
  const duringQ = state.v !== null && state.v <= 1;
  let heading = duringQ ? "Activación ventricular" : duringP ? "Activación auricular" :
    state.av !== null ? "Conducción AV" : state.v !== null ? "Recuperación ventricular" : "Entre activaciones";
  let detail = "Cada punto marca el inicio de una activación. Sigue la línea desde la aurícula hasta el ventrículo.";
  let metric = pr || rr;

  if (c.rhythm === "asystole") {
    return {heading:"Sin actividad organizada",metric:"",detail:"El modelo no genera ondas P ni complejos QRS. Verifica la señal en otra derivación."};
  }
  if (c.rhythm === "vf") {
    return {heading:"Actividad ventricular caótica",metric:"",detail:"No hay complejos QRS organizados. Los cambios de color ilustran el desorden eléctrico de la fibrilación."};
  }
  if (c.rhythm === "af") {
    detail = "Las aurículas se activan de forma desorganizada. Compara los intervalos RR entre respuestas ventriculares sucesivas.";
    if (!duringQ) heading = "Respuesta ventricular irregular";
  } else if (c.rhythm === "flutter") {
    heading = duringQ ? "Respuesta ventricular" : "Actividad auricular continua";
    const cycles = q && k ? Math.round((q.time - beats[k-1].time)*c.atrialRate/60) : 0;
    metric = cycles ? cycles+"∶1 · "+rr : rr;
    detail = "Las ondas F mantienen su propio ciclo. Cuenta cuántas vueltas auriculares transcurren entre dos QRS.";
  } else if (c.rhythm === "paced") {
    heading = duringQ ? state.ventricular === "paced" ? "Captura ventricular" : "Activación ventricular" :
      duringP ? "Activación auricular" : "Estimulación " + c.pacing;
    detail = "Las marcas verticales indican estímulos. Solo una respuesta eléctrica del modelo activa la cámara correspondiente.";
  } else if (c.rhythm === "junctional") {
    if (duringP) heading = "P retrógrada";
    detail = "En este ejemplo la activación auricular sigue al inicio del QRS. Busca la P retrógrada en las derivaciones inferiores.";
  } else if (c.av === "complete" || c.rhythm === "vt") {
    heading = "Disociación AV";
    detail = c.av === "complete" ?
      "Las P y los complejos de escape siguen ritmos independientes. Una P cercana a un QRS puede coincidir por azar." :
      "Los ventrículos marcan el ritmo rápido. Las P siguen su propio ciclo y algunas quedan ocultas en el trazado.";
  } else if (c.rhythm === "torsades" || c.rhythm === "idioventricular") {
    heading = c.rhythm === "torsades" ? "Taquicardia polimórfica" : "Ritmo ventricular";
    detail = c.rhythm === "torsades" ?
      "Sigue el cambio de amplitud y polaridad en el ECG. La malla muestra cuándo se activa cada complejo, sin localizar su origen." :
      "Los complejos se originan en los ventrículos. Observa la duración del QRS en este ritmo.";
    metric = width;
  } else if (state.ventricular === "pvc" && (!p || !q || p.start <= Math.round(q.time*s.fs) || p.pathway !== "conducted")) {
    metric = rr || width;
    heading = duringQ ? "Extrasístole ventricular" : "Tras la extrasístole";
    detail = "El complejo prematuro se inicia en el ventrículo. Compara el intervalo de acoplamiento y la pausa con los ciclos vecinos.";
  } else if (p?.kind === "ectopic") {
    heading = "Extrasístole auricular";
    detail = "La activación auricular se adelanta. Sigue su conducción hasta el QRS y observa dónde empieza el ciclo siguiente.";
  } else if (c.av !== "normal" && c.av !== "first") {
    const blocked = p?.pathway === "blocked";
    heading = blocked ? "P no conducida" : pr ? "P conducida" : "Conducción AV";
    if (blocked) metric = "Sin QRS asociado";
    if (c.av === "mobitz1") {
      const stop = clock.pWaves.findIndex((e,i)=>i>=3 && e.pathway==="blocked" && e.start<10*s.fs);
      const values = stop<0 ? [] : clock.pWaves.slice(stop-3,stop)
        .filter(e=>e.target !== null).map(e=>Math.round(s.events.atria[e.index].pr!*1000));
      detail = "El PR se alarga" + (values.length===3 ? " ("+values.join(" → ")+" ms)" : "") +
        " hasta que una P queda sin respuesta ventricular. Después se reinicia la secuencia.";
    } else if (c.av === "mobitz2") detail = "Los PR conducidos son constantes. La cruz marca una P que no genera un complejo ventricular.";
    else if (c.av === "two_one") detail = "Solo una de cada dos P conduce. Este patrón por sí solo no distingue entre Mobitz I y II.";
    else detail = "Varias P consecutivas quedan sin respuesta ventricular. Cuenta las P entre dos QRS.";
  } else if (c.conduction !== "normal") {
    const right = c.conduction.startsWith("rbbb");
    metric = duringQ ? width : pr || width;
    if (c.conduction === "lbbb" || right) {
      if (duringQ) heading = "Activación tardía del " + (right ? "VD" : "VI");
      detail = "El ventrículo " + (right ? "derecho" : "izquierdo") + " se activa más tarde. " +
        (c.conduction.includes("_") ? "La malla ilustra el retraso de rama. Examina el componente fascicular en el eje QRS." :
        "Compara el final del QRS en V1 y V6.");
    } else {
      detail = c.conduction === "irbbb" ? "Compara el final del QRS en V1 y V6. La malla muestra la duración global del complejo." :
        c.conduction === "wpw" ? "Busca el inicio empastado del QRS. La malla muestra el tiempo global sin localizar una vía accesoria." :
        "Revisa el eje QRS para estudiar el componente fascicular. El corazón ilustra el tiempo global de activación.";
    }
  } else if (c.av === "first") {
    detail = "Cada P conduce al ventrículo. La distancia horizontal entre ambos puntos muestra la duración del PR.";
  } else {
    metric = rr || pr;
    detail = "Compara las distancias entre QRS sucesivos. Las líneas entre las dos filas muestran qué P conduce a cada ventrículo.";
  }
  return {heading,metric,detail};
}
