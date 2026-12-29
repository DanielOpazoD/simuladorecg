import { teachingContraction } from "./wall-motion";
import { flutterPatient } from "../engine/realistic/atrial-flutter";
import { usesRealisticBase } from "../engine/realistic/scope";
import type { AtrialEvent, Beat, ECGCase, Signal } from "../engine/types";

export type Profile = "normal" | "rbbb" | "lbbb" | "pvc" | "vt" | "af" | "flutter" | "vf" | "asystole" | "retrograde";

export interface RhythmState {
  /** Absolute acquired time, in milliseconds. */
  t: number;
  /** Activation 0…1, recovery 1…2. Flutter uses 0…1 for a full F cycle. */
  a: number | null;
  v: number | null;
  /** These labels and indices describe the latest event, even during rest. */
  atrial: AtrialEvent["kind"] | "stimulated" | "flutter" | "af" | "none";
  ventricular: Beat["kind"] | "vf" | "none";
  pathway: "conducted" | "blocked" | "independent" | "none";
  /** 0…1 along an explicitly associated PR. */
  av: number | null;
  branch: "normal" | "rbbb" | "lbbb" | "none";
  /** Unitless teaching envelopes. */
  squeeze: number;
  kick: number;
  beatIndex: number | null;
  atrialIndex: number | null;
}

function branchFor(c: ECGCase): RhythmState["branch"] {
  switch (c.conduction) {
    case "normal": case "lbbb": return c.conduction;
    case "rbbb": case "rbbb_lafb": case "rbbb_lpfb": return "rbbb";
    default: return "none"; // No complete branch map for IRBBB, isolated fascicular block or pre-excitation.
  }
}

function modelProfile(c: ECGCase): Profile {
  switch (c.rhythm) {
    case "vf": case "asystole": case "af": case "flutter": return c.rhythm;
    case "junctional": return "retrograde";
    case "vt": case "idioventricular": case "torsades": return "vt";
    case "paced": if (c.pacing !== "AAI") return "normal"; break;
    case "sinus":
      if (c.av === "complete" && c.escape === "ventricular") return "vt";
      if (c.ectopy !== "none" && c.ectopy !== "pac") return "pvc";
  }
  const branch = branchFor(c);
  return branch === "none" ? "normal" : branch;
}

// Same tolerance as engine/event-calendar.ts, before rounding to samples.
// Never infer a connection from the nearest visible QRS.
function response(c: ECGCase, p: AtrialEvent, beats: Beat[]): { pathway: RhythmState["pathway"]; qrs?: number } {
  if (p.kind === "retrograde" || c.rhythm === "vt" || (c.rhythm === "sinus" && c.av === "complete") ||
      (c.rhythm === "paced" && c.pacing === "DDD")) return { pathway: "independent" };
  if (!p.conducted) return { pathway: "blocked" };
  if (p.pr && p.pr > 0) {
    const expected = p.time + p.pr;
    const matches = beats.filter(b => Math.abs(b.time - expected) <= 1e-9);
    if (matches.length === 1 && matches[0].kind === "normal" && matches[0].pr === p.pr)
      return { pathway: "conducted", qrs: matches[0].time };
  }
  // A conducted P can outlive the end of the recording.
  return { pathway: "none" };
}

function flutterPhase(c: ECGCase, first: Beat | undefined) {
  const rate = c.atrialRate, cycle = 60 / rate;
  if (usesRealisticBase(c)) {
    if (!first?.qrs) return () => null;
    // QRS centres are separated by integer F cycles, including alternating 2:1 and 3:1 conduction.
    const zero = first.time + first.qrs / 2 - flutterPatient(c.seed).qrsPhase * cycle;
    return (seconds: number) => (((seconds - zero) / cycle % 1) + 1) % 1;
  }
  // Historical F kernel in engine/signal.ts runs from the beginning of its 4 s warm-up.
  return (seconds: number) => ((seconds + 4) * rate / 60) % 1;
}

function latest<T extends { start: number }>(list: T[], sample: number) {
  let left = 0, right = list.length;
  while (left < right) {
    const mid = (left + right) >>> 1;
    if (list[mid].start <= sample) left = mid + 1;
    else right = mid;
  }
  return left ? list[left - 1] : null;
}

function phase(sample: number, start: number, end: number, recovery: number) {
  if (sample <= end && end > start) return (sample - start) / (end - start);
  if (sample <= recovery && recovery > end) return 1 + (sample - end) / (recovery - end);
  return null;
}

function smooth(from: number, to: number, ms: number) {
  const x = Math.min(1, Math.max(0, (ms - from) / (to - from)));
  return x * x * (3 - 2 * x);
}

// Adapted from MQ1995 ritmi.js, meccanica (see docs/reloj-ritmo.md).
// Its P starts at 48 ms. Each ventricular envelope is reset by the next actual QRS.
function atrialMotion(ms: number) {
  const z = ms + 48;
  return smooth(115, 185, z) - smooth(195, 275, z);
}
function ventricularMotion(ms: number, nextRR: number) {
  const release = Math.min(437, Math.max(200, .74 * nextRR));
  return smooth(30, 92, ms) * (1 - smooth(94 + (release - 90) * .77, release - 4, ms));
}

/** Absolute sample indices. No wall clock, voltage delineation, repetition or interpolation across pauses. */
export function rhythmClock(c: ECGCase, s: Signal, regional = false) {
  const { fs } = s, { beats, atria } = s.events;
  const length = Math.min(s.leads.I.length, Math.floor(Math.min(s.duration, 10) * fs));
  const sampleOf = (time: number) => Math.round(time * fs);
  const ms = (samples: number) => samples * 1000 / fs;
  const profile = modelProfile(c), branch = branchFor(c);
  const stimulated = c.rhythm === "paced" && c.pacing !== "VVI";
  // In pre-excitation the P-QRS association does not specify the AV node/His timing.
  const showAV = c.conduction !== "wpw";
  const flutter = c.rhythm === "flutter" ? flutterPhase(c, beats[0]) : null;

  const pWaves = atria.map((p, index) => {
    const { pathway, qrs } = response(c, p, beats);
    // P offset is not in Signal. Use the illustrative kernel lengths, capped for short PRs.
    const width = p.kind === "ectopic" ? .075 : Math.min(.095, p.pr ? p.pr - .012 : .095);
    return {
      index, kind: p.kind, pathway, target: qrs === undefined ? null : sampleOf(qrs),
      start: sampleOf(p.time), end: sampleOf(p.time + width), fade: sampleOf(p.time + .227),
    };
  });

  function complex(b: Beat, index: number | null, next?: Beat) {
    const start = sampleOf(b.time);
    return {
      index, kind: b.kind, start,
      j: sampleOf(b.time + (b.qrs ?? 0)), end: sampleOf(b.time + (b.qt ?? b.qrs ?? 0)),
      period: next ? next.time - b.time : b.rr,
      nextRR: next ? ms(sampleOf(next.time) - start) : Infinity,
    };
  }
  const complexes = beats.map((b, i) => complex(b, i, beats[i + 1]));
  // Only a QRS crossing the left boundary is published by the generator.
  const tail = s.leadingQrs?.at(-1);
  if (tail) complexes.unshift(complex(tail, null, beats[0]));

  function at(sample: number): RhythmState {
    if (!Number.isSafeInteger(sample) || sample < 0 || sample >= length)
      throw new RangeError("Muestra fuera de la tira de ritmo");
    const p = latest(pWaves, sample), q = latest(complexes, sample);
    const a = flutter ? flutter(sample / fs) : p ? phase(sample, p.start, p.end, p.fade) : null;
    const v = q ? phase(sample, q.start, q.j, q.end) : null;
    return {
      t: ms(sample), a, v,
      atrial: p ? (stimulated ? "stimulated" : p.kind) : profile === "af" || profile === "flutter" ? profile : "none",
      ventricular: q?.kind ?? (profile === "vf" ? "vf" : "none"),
      pathway: p?.pathway ?? "none",
      av: showAV && p && p.target !== null && p.target > p.start && sample <= p.target
        ? (sample - p.start) / (p.target - p.start) : null,
      // Preserve the same tissue map through T. The renderer lights fibres only up to J.
      branch: q?.kind === "normal" && v !== null ? branch : "none",
      // Only focal, uncomplicated teaching cycles use the longer echo
      // envelope. The other scenes retain the MQ1995 rhythm mechanics.
      squeeze: !q ? 0 : regional ? teachingContraction((sample-q.start)/fs,q.period)
        : ventricularMotion(ms(sample - q.start), q.nextRR),
      kick: p ? atrialMotion(ms(sample - p.start)) : 0,
      beatIndex: q?.index ?? null,
      atrialIndex: p?.index ?? null,
    };
  }
  return { profile, at, pWaves };
}
