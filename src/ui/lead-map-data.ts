import { referenceForMeasurement } from "../engine/reference";
import { LEADS, type ECGCase, type Lead, type Measurement, type Signal } from "../engine/types";
import { ST_LENS } from "../render/st-lens";
import { acquiredModelAxis } from "./acquired-model-axis";
import { representativeBeat } from "./beat-selection";
import { dominantBeats } from "./structured-description";
import { teachingBeats } from "./teaching-signal";

/** Positive poles, clockwise from the patient's left. The map uses conventional
 * aVR even when the paper shows the reversed Cabrera view (−aVR). */
export const LIMB_ANGLES = { I: 0, II: 60, III: 120, aVR: -150, aVL: -30, aVF: 90 } as const;
export type LimbLead = keyof typeof LIMB_ANGLES;

/** Unit vector projected on a unit axis. Not a voltage or a peak prediction. */
export function projection(axis: number, lead: LimbLead): number {
  const value = Math.cos((axis - LIMB_ANGLES[lead]) * Math.PI / 180);
  return Math.abs(value) < 1e-12 ? 0 : value;
}

export interface LeadMapTrace {
  /** Simultaneous final samples in mV, without polarity or gain adjustments. */
  samples: Float64Array;
  baseline: number;
  /** Signed excursions from the pre-QRS reference. They may include Q or R′. */
  positiveMv: number | null;
  negativeMv: number | null;
}

export interface LeadMapStrip {
  beatIndex: number;
  /** Absolute sample time in seconds. QRS indices are relative, inclusive. */
  start: number;
  fs: number;
  qrsStart: number;
  qrsEnd: number;
  /** Common absolute extent relative to the local baseline, in mV. */
  maxMv: number;
  leads: Record<Lead, LeadMapTrace>;
}

export interface LeadMapData {
  axis: number | null;
  reversed: boolean;
  caution: string | null;
  strip: LeadMapStrip | null;
}

/** A measured beat index is not a model index. Use the existing audit pairing
 * only to locate the requested beat. The model owns the QRS limits, as for ST.
 * Prefer the same population as the clinical reading in mixed rhythms. */
function chooseBeat(s: Signal, m?: Measurement | null, selectedBeat?: number, time?: number): number | undefined {
  const length = s.leads.I?.length;
  if (!length || !Number.isFinite(s.fs) || s.fs <= 0 ||
      LEADS.some(lead => s.leads[lead]?.length !== length)) return undefined;
  const beats = s.events.beats;
  const dominant = new Set(dominantBeats(s));
  const candidates = teachingBeats(s).filter(i => {
    const b = beats[i];
    if (!dominant.has(i) || !b.qrs || !Number.isFinite(b.qrs) || b.qrs <= 0) return false;
    const from = b.time + ST_LENS.prFromS, until = b.time + b.qrs;
    return !beats.some((other, j) =>
      i !== j && other.time <= until && other.time + (other.qrs ?? 0) >= from);
  });
  if (time !== undefined && Number.isFinite(time)) {
    // Prefer the eligible complex containing the visible magnifier cursor.
    // A late T is often nearer the next QRS than its own onset.
    const inside = candidates.filter(i => {
      const b = beats[i];
      return time >= b.time-(b.pr??0) && time <= b.time+(b.qt??b.qrs!);
    });
    if (inside.length === 1) return inside[0];
    return candidates.sort((a,b) => Math.abs(beats[a].time-time)-Math.abs(beats[b].time-time))[0];
  }
  if (m?.beats.length) {
    const selected = m.beats[selectedBeat ?? representativeBeat(m, 10)];
    const target = referenceForMeasurement(s, m).pairs.find(p => p.measured === selected)?.source;
    if (target) {
      const closest = candidates.sort((a, b) =>
        Math.abs(beats[a].time - target.time) - Math.abs(beats[b].time - target.time));
      return closest[0];
    }
  }
  return candidates[Math.floor(candidates.length / 2)];
}

function acquiredStrip(s: Signal, beatIndex: number, quantify: boolean): LeadMapStrip | null {
  const fs = s.fs, length = s.leads.I.length;
  const beats = s.events.beats, b = beats[beatIndex], prev = beats[beatIndex - 1], next = beats[beatIndex + 1];
  const at = (t: number) => Math.round(t * fs);
  // Include the conducted P and the end of QT when available. In a short cycle
  // stop at the neighbouring complex rather than attributing it to this beat.
  const first = Math.max(0, at(b.time - Math.max(.24, (b.pr ?? 0) + .06)),
    prev ? at(prev.time + (prev.qrs ?? 0)) + 1 : 0);
  const last = Math.min(length - 1, Math.ceil(10 * fs) - 1,
    at(b.time + Math.max(.48, (b.qt ?? 0) + .08)), next ? at(next.time) - 1 : length - 1);
  const qrsStart = at(b.time) - first, qrsEnd = at(b.time + b.qrs!) - first;
  const p0 = at(b.time + ST_LENS.prFromS) - first, p1 = at(b.time + ST_LENS.prToS) - first;
  if (!(p0 >= 0 && p0 <= p1 && p1 < qrsStart && qrsStart < qrsEnd && qrsEnd <= last - first)) return null;

  const leads = {} as Record<Lead, LeadMapTrace>;
  let maxMv = 0;
  for (const lead of LEADS) {
    const samples = s.leads[lead].slice(first, last + 1);
    let baseline = 0;
    for (let i = p0; i <= p1; i++) baseline += samples[i];
    baseline /= p1 - p0 + 1;
    let up = 0, down = 0;
    for (let i = 0; i < samples.length; i++) {
      const mv = samples[i] - baseline;
      if (!Number.isFinite(mv)) return null;
      maxMv = Math.max(maxMv, Math.abs(mv));
      if (i >= qrsStart && i <= qrsEnd) {
        up = Math.max(up, mv);
        down = Math.min(down, mv);
      }
    }
    leads[lead] = { samples, baseline, positiveMv: quantify ? up : null, negativeMv: quantify ? down : null };
  }
  return maxMv > 0 ? { beatIndex, start: first / fs, fs, qrsStart, qrsEnd, maxMv, leads } : null;
}

export function leadMapData(c: ECGCase, s: Signal, m?: Measurement | null, selectedBeat?: number, time?: number): LeadMapData {
  const { displayed, reversed } = acquiredModelAxis(c, s);
  if (c.rhythm === "vf" || c.rhythm === "asystole" || !s.events.beats.length)
    return { axis: null, reversed, caution: "No hay un QRS organizado para comparar.", strip: null };

  const polymorphic = c.rhythm === "torsades";
  const axis = polymorphic ? null : displayed;
  const notes: string[] = [];
  if (reversed) notes.push("Brazos invertidos. La inversión refleja el eje del registro sin cambiar el eje cardíaco.");
  if (polymorphic) notes.push("El QRS cambia entre latidos. No hay un eje único.");
  else if (axis === null) notes.push("El modelo no define un eje QRS para este registro.");

  const i = chooseBeat(s, m, selectedBeat, time);
  const limit = i === undefined ? null : amplitudeLimit(c, s, i);
  const strip = i === undefined ? null : acquiredStrip(s, i, !limit && !polymorphic);
  if (!strip) notes.push("Falta un complejo completo común a las doce derivaciones.");
  else if (!polymorphic && limit) notes.push(limit);
  else if (s.events.beats[strip.beatIndex].kind === "normal" && s.events.beats.some(b => b.kind === "pvc"))
    notes.push("Se muestra un latido sin extrasístole ventricular.");
  if (strip && time !== undefined) {
    const cursor = Math.round((time-strip.start)*s.fs);
    if (!(cursor >= 0 && cursor < strip.leads.I.samples.length))
      notes.push("El instante de la lupa queda fuera del latido disponible. Se muestra su QRS.");
  }
  return { axis, reversed, caution: notes.join(" ") || null, strip };
}

/** Avoid presenting a number when the local reference or QRS can be obscured.
 * Preserve the acquired samples in all of these cases. */
function amplitudeLimit(c: ECGCase, s: Signal, i: number): string | null {
  const a = c.artifacts, b = s.events.beats[i], prev = s.events.beats[i - 1];
  const from = b.time + ST_LENS.prFromS;
  if (a.baseline > 0 || a.muscle > 0 || a.mains > 0 || a.loose > 0)
    return "Los artefactos pueden alterar la amplitud de los picos.";
  if (c.rhythm === "flutter" || c.rhythm === "af")
    return "La actividad auricular puede modificar la referencia previa al QRS.";
  if (b.kind === "paced" || s.events.spikes.some(t => t >= from && t <= b.time + b.qrs!))
    return "Las espículas de estimulación pueden alterar los picos.";
  if (prev && prev.qt !== undefined && prev.time + prev.qt >= from)
    return "La onda T previa puede modificar la referencia del QRS.";
  return null;
}
