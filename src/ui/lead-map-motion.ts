import type { Beat, ECGCase, Signal } from "../engine/types";
import type { LeadMapStrip } from "./lead-map-data";
import { teachingContraction, teachingEchoCycle, teachingEchoScenario } from "./teaching-echo";

type Phase = "Antes del QRS" | "QRS" | "ST–T" | "Después del QRS";

export interface MotionFrame {
  index: number;
  /** Sample time in the recording (s) and time relative to QRS onset (ms). */
  time: number;
  ms: number;
  /** Frontal coordinates, clockwise from I, normalized once per strip. */
  x: number;
  y: number;
  magnitude: number;
  /** Instantaneous direction in degrees, never the model's mean QRS axis. */
  angle: number | null;
  phase: Phase;
  message: string;
  /** Clock progress (0–1) across associated PR, QRS and J to QT end.
   * A missing interval stays at zero. No spatial propagation is measured. */
  atrial: number;
  ventricular: number;
  repolarization: number;
  /** Illustrative mechanical envelope, independent of the acquired voltages. */
  contraction: number;
}

export interface LeadMotion {
  frames: MotionFrame[];
  stops: { index: number; label: Phase }[];
  fs: number;
  slowRate: number;
  peakMv: number;
  mechanical: boolean;
}

const progress = (i: number, start: number, end: number) =>
  Math.max(0, Math.min(1, (i - start) / (end - start)));

/** An atrial event must actually conduct to this QRS. Temporal proximity
 * alone would spuriously pair independent atria with an escape rhythm. */
function priorActivation(c: ECGCase, s: Signal, b: Beat): number | null {
  if (c.rhythm !== "sinus" || c.av === "complete" || b.kind !== "normal" || !b.pr || b.pr <= 0) return null;
  const events = s.events.atria.filter(a => a.conducted && a.kind === "sinus" && a.pr !== undefined && a.pr === b.pr &&
    Math.abs(a.time + a.pr - b.time) <= 1e-9);
  return events.length === 1 ? events[0].time : null;
}

/** Stop at a visible vector, not necessarily an R peak or T apex. A quiet
 * segment still has a useful midpoint even though it has no stable angle. */
function addStop(motion: LeadMotion, from: number, to: number) {
  if (from > to) return;
  let index = Math.floor((from + to) / 2), largest = 0;
  for (let i = from; i <= to; i++) {
    const frame = motion.frames[i];
    if (frame.angle !== null && frame.magnitude > largest) {
      largest = frame.magnitude;
      index = i;
    }
  }
  motion.stops.push({ index, label: motion.frames[index].phase });
}

/** Every frame uses the exact sample clock of the selected beat. Do not infer
 * the onset of T or the end of P from the stylized anatomical illustration. */
export function leadMotion(c: ECGCase, s: Signal, strip: LeadMapStrip): LeadMotion {
  const { fs, start, beatIndex, qrsStart, qrsEnd } = strip;
  const motion: LeadMotion = { frames: [], stops: [], fs, slowRate: 1 / 8, peakMv: 0, mechanical: false };
  const b = s.events.beats[beatIndex], next = s.events.beats[beatIndex + 1];
  const { I, II } = strip.leads, n = I.samples.length;
  const first = Math.round(start * fs), indexAt = (seconds: number) => Math.round(seconds * fs) - first;
  if (!b || c.rhythm === "vf" || c.rhythm === "asystole" ||
      !Number.isFinite(fs) || fs <= 0 || fs !== s.fs || !(first >= 0) || II.samples.length !== n ||
      !b.qrs || !(qrsStart > 0 && qrsEnd > qrsStart && qrsEnd < n) ||
      indexAt(b.time) !== qrsStart || indexAt(b.time + b.qrs) !== qrsEnd) return motion;

  // I = X and II = X/2 + √3 Y/2. The voltages already include acquisition
  // effects such as arm reversal. Applying a second reflection would undo it.
  const vectors = Array.from(I.samples, (mv, i) => {
    const x = mv - I.baseline, y = (2 * (II.samples[i] - II.baseline) - x) / Math.sqrt(3);
    return { x, y, norm: Math.hypot(x, y) };
  });
  const peak = vectors.reduce((max, v) => Math.max(max, v.norm), 0);
  if (!Number.isFinite(peak)) return motion;
  motion.peakMv = peak;
  // A display floor prevents a near-zero arrow from spinning with noise.
  // Neither this floor nor the relative scale is a diagnostic threshold.
  const floorMv = Math.max(.015, .035 * peak);
  const p = priorActivation(c, s, b);
  const pStart = p === null ? -1 : indexAt(p);
  const hasPr = pStart >= 0 && pStart < qrsStart;
  const qtEnd = b.qt === undefined ? -1 : indexAt(b.time + b.qt);
  const hasQt = c.rhythm !== "torsades" && qtEnd > qrsEnd && qtEnd < n &&
    (!next || indexAt(next.time) > qtEnd);

  // This single global envelope cannot represent regional wall motion.
  // Reuse the existing teaching echo's domain, RR clock and mechanical delay.
  const cycle = hasPr && hasQt && !c.artifacts.reversed && c.ischemia === "none" &&
    !s.events.spikes.length && teachingEchoScenario(c).available ? teachingEchoCycle(s, beatIndex) : null;
  motion.mechanical = !!cycle && b.qrs < cycle.rr;

  motion.frames = vectors.map(({ x, y, norm }, index): MotionFrame => {
    const ms = 1000 * (index - qrsStart) / fs;
    let phase: Phase, message: string;
    if (index < qrsStart) {
      phase = "Antes del QRS";
      message = hasPr && index >= pStart ? "El intervalo PR abarca la activación auricular y la conducción AV."
        : "Observa la señal que precede a la activación ventricular.";
    } else if (index <= qrsEnd) {
      phase = "QRS";
      message = "Los ventrículos se despolarizan. Sigue el cambio de dirección del vector.";
    } else if (hasQt && index <= qtEnd) {
      phase = "ST–T";
      message = "Del punto J al final de T se observa la repolarización ventricular.";
    } else {
      phase = "Después del QRS";
      message = hasQt ? "El cursor ha pasado el final del QT del modelo."
        : "Observa la señal posterior al QRS sin delimitar la onda T.";
    }
    return {
      index, time: (first + index) / fs, ms,
      x: peak ? x / peak : 0, y: peak ? y / peak : 0, magnitude: peak ? norm / peak : 0,
      angle: norm >= floorMv ? Math.atan2(y, x) * 180 / Math.PI : null,
      phase, message,
      atrial: hasPr ? progress(index, pStart, qrsStart) : 0,
      ventricular: progress(index, qrsStart, qrsEnd),
      repolarization: hasQt ? progress(index, qrsEnd, qtEnd) : 0,
      contraction: motion.mechanical && cycle ? teachingContraction(ms / 1000, cycle.rr) : 0,
    };
  });
  addStop(motion, hasPr ? pStart : 0, qrsStart - 1);
  addStop(motion, qrsStart, qrsEnd);
  addStop(motion, qrsEnd + 1, hasQt ? qtEnd : n - 1);
  return motion;
}
