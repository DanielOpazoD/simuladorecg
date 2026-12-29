import { LEADS, type ECGCase, type Signal } from "../engine/types";
import { fromPreset, presetById } from "../presets/catalog";
import type { LeadMapStrip } from "./lead-map-data";

// The electrical bands of MQ1995's "normale" scene, in its own milliseconds.
// See docs/latido-en-fase.md. The SA node fires before the visible P wave.
const mq = { p: 48, qrs: 220, j: 306, endT: 592, last: 859 };

function referencePhysiology(c: ECGCase) {
  const a = c.artifacts;
  if (a.reversed || a.baseline !== 0 || a.muscle !== 0 || a.mains !== 0 || a.loose !== 0 || c.notch !== 0 ||
      (c.filter !== "diagnostic" && c.filter !== "off") || !(c.hr >= 60 && c.hr <= 100)) return false;

  // The rate control changes the case ID to "custom". Compare the actual
  // configuration, leaving the name, display settings and source ECG intact.
  const reference = fromPreset(presetById("sinus")!);
  const keys = [
    "seed", "rhythm", "av", "conduction", "activationModel", "ventricularSource",
    "ischemia", "overload", "electrolyte", "ectopy", "variability", "respiratoryRate",
    "pr", "qrs", "qtc", "axis", "pAxis", "tAxis", "naturalPAxis", "naturalTAxis",
    "pAmp", "qrsAmp", "tAmp", "transition", "septalQ",
  ] as const;
  return keys.every(key => c[key] === reference[key]);
}

/** Map a complete, isolated sinus beat to a reference animation. Only
 * electrical boundaries are linked. Never change the local ECG clock, infer
 * valve timing or align an R peak to the atlas vector. */
export function phaseLink(c: ECGCase, s: Signal, strip: LeadMapStrip) {
  const { fs, beatIndex, qrsStart, qrsEnd } = strip;
  if (!referencePhysiology(c) || s.events.spikes.length || !Number.isFinite(fs) || fs <= 0 || fs !== s.fs)
    return null;
  const first = Math.round(strip.start * fs), last = strip.leads.I.samples.length - 1;
  if (!(first >= 0 && first / fs === strip.start && (first + last) / fs < s.duration) ||
      LEADS.some(lead => {
        const row = strip.leads[lead].samples;
        return row.length !== last + 1 ||
          row.some((mv, i) => !Number.isFinite(mv) || mv !== s.leads[lead][first + i]);
      })) return null;

  const { beats, atria } = s.events;
  const beat = beats[beatIndex], prev = beats[beatIndex - 1], next = beats[beatIndex + 1];
  const at = (t: number) => Math.round(t * fs) - first;
  if (beat?.kind !== "normal" || beat.pr !== c.pr / 1000 || beat.qrs !== c.qrs / 1000 ||
      beat.qt === undefined || at(beat.time) !== qrsStart || at(beat.time + beat.qrs) !== qrsEnd ||
      prev?.kind !== "normal" || !prev.qt || !(at(prev.time + prev.qt) < 0) ||
      next?.kind !== "normal" || !next.pr || !(at(next.time - next.pr) > last)) return null;

  const local = atria.filter(a => at(a.time) >= 0 && at(a.time) <= last);
  const a = local[0];
  if (local.length !== 1 || a.kind !== "sinus" || !a.conducted || a.pr !== beat.pr ||
      Math.abs(a.time + a.pr - beat.time) > 1e-9) return null;
  const p = at(a.time), endT = at(beat.time + beat.qt);
  if (!(0 < p && p < qrsStart && qrsStart < qrsEnd && qrsEnd < endT && endT < last)) return null;

  // Margins use elapsed time wherever it fits inside the same atlas cycle.
  // Scale only the margin that would otherwise wrap into a neighbouring beat.
  const samples = [0, p, qrsStart, qrsEnd, endT, last];
  const times = [Math.max(0, mq.p - p * 1000 / fs), mq.p, mq.qrs, mq.j, mq.endT,
    Math.min(mq.last, mq.endT + (last - endT) * 1000 / fs)];
  return {
    time(index: number) {
      if (!Number.isInteger(index) || index < 0 || index > last) throw new RangeError("Muestra fuera de la tira");
      const to = samples.findIndex(sample => sample >= index);
      if (samples[to] === index) return times[to];
      const f = (index - samples[to - 1]) / (samples[to] - samples[to - 1]);
      return times[to - 1] + f * (times[to] - times[to - 1]);
    },
  };
}
