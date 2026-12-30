import type { Lead } from "../engine/types";
import type { LeadMapData } from "./lead-map-data";
import references from "./qrs-reference.json";

export type QrsSign = "positive" | "negative" | "balanced" | "small" | "uncertain";
export interface QrsWave {
  lead: Lead;
  fs: number;
  q: number;
  j: number;
  mv: readonly number[];
  axis: number | null;
  sign: QrsSign;
  marks: { name: string; index: number }[];
  fullMarks?: { name: string; index: number }[];
}

type Input = Omit<QrsWave, "sign" | "marks">;

/** Integrate all samples in the model window. Thresholds below are guards
 * for legibility of a teaching overlay, never clinical decision criteria. */
export function describeQrs(input: Input, usable: boolean): QrsWave {
  const { mv, q, j } = input;
  const marks: QrsWave["marks"] = [];
  const result = (sign: QrsSign) => ({ ...input, marks, sign });
  if (!usable) return result("uncertain");
  let above = 0, below = 0, peak = 0;
  for (let n = q; n <= j; n++) {
    above += Math.max(0, mv[n]);
    below += Math.max(0, -mv[n]);
    peak = Math.max(peak, Math.abs(mv[n]));
  }
  if (peak < .05) return result("small");
  const total = above + below;
  const sign = Math.abs(above - below) < Math.max(.1 * total, .015 * (j - q + 1))
    ? "balanced" : above > below ? "positive" : "negative";

  // Annotate simple deflections only. A purely negative complex is not an S.
  const lobes: number[] = [];
  const floor = Math.max(.035, .08 * peak);
  for (let n = q; n <= j; n++) {
    if (Math.abs(mv[n]) < floor) continue;
    const last = lobes.length - 1;
    if (last < 0 || mv[lobes[last]] * mv[n] < 0) lobes.push(n);
    else if (Math.abs(mv[n]) > Math.abs(mv[lobes[last]])) lobes[last] = n;
  }
  const shape = lobes.map(n => mv[n] > 0 ? "+" : "-").join("");
  const names: Record<string, string[]> = { "+":["R"], "+-":["R","S"], "-+":["Q","R"], "-+-":["Q","R","S"] };
  if (names[shape] && lobes.every(n => n > q && n < j)) {
    lobes.forEach((index, i) => marks.push({ name:names[shape][i], index }));
  }
  return result(sign);
}

// Frozen, baseline-relative strips from the original II demonstration.
// The regression test regenerates them with the independent teaching presets.
export function exampleWaves(lead: "I" | "II" | "aVF"): QrsWave[] {
  return references.map((d,i) => {
    const wave = describeQrs({lead, axis:d.axis, q:d.q, j:d.j, fs:d.fs, mv:d[lead]},true);
    // Reviewed peaks of the two fixed strips only. Never infer P or T in the active case.
    if (lead === "II") wave.fullMarks = [
      { name:"P", index:i === 0 ? 76 : 62 },
      { name:"QRS", index:i === 0 ? 141 : 136 },
      { name:"T", index:i === 0 ? 258 : 255 },
    ];
    return wave;
  });
}

export function caseWave(data: LeadMapData, lead: Lead): QrsWave | null {
  const s = data.strip;
  if (!s) return null;
  const t = s.leads[lead];
  const usable = !data.reversed && t.positiveMv !== null && t.negativeMv !== null;
  return describeQrs({
    lead, fs:s.fs, mv:Array.from(t.samples, value => value - t.baseline),
    q:s.qrsStart, j:s.qrsEnd, axis:usable ? data.axis : null,
  },usable);
}

/** Shared time window and gain for an entire row. A wider QRS expands the
 * window, including the J point. No per-channel normalization or smoothing. */
export function commonFrame(waves: QrsWave[], full: boolean) {
  const { fs } = waves[0];
  const from = Math.max(...waves.map(w => -w.q));
  const to = Math.min(...waves.map(w => w.mv.length - 1 - w.q));
  const end = Math.max(...waves.map(w => w.j - w.q));
  const margin = Math.round(.064 * fs);
  const start = full ? from : Math.max(from, -margin);
  const stop = full ? to : Math.min(to, end + margin);
  let hi = 0, lo = 0;
  for (const w of waves) {
    for (let n = w.q + start; n <= w.q + stop; n++) {
      hi = Math.max(hi, w.mv[n]);
      lo = Math.min(lo, w.mv[n]);
    }
  }
  const step = [0.1, 0.2, 0.5, 1, 2, 5].find(v => (hi-lo)/v <= 20) ?? 10;
  const pad = Math.max(.12, (hi-lo)*.2);
  const top = Math.max(.46, hi+pad), bottom = Math.max(.46, -lo+pad);
  return {start,stop,top,bottom,step,fs,ms:full ? 40 : 20};
}
