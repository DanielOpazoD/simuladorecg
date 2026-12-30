import { describe, expect, it } from "vitest";
import { flutterPatient } from "../src/engine/realistic/atrial-flutter";
import { synthesize } from "../src/engine/signal";
import type { ECGCase, Signal } from "../src/engine/types";
import { fromPreset, presetById } from "../src/presets/catalog";
import { rhythmClock } from "../src/ui/rhythm-clock";

const presets = new Map<string, Signal>();

function example(id: string, changes: Partial<ECGCase> = {}, duration = 10) {
  const c = { ...fromPreset(presetById(id)!), ...changes };
  const preset = duration === 10 && !Object.keys(changes).length;
  const s = (preset && presets.get(id)) || synthesize(c, duration);
  if (preset) presets.set(id, s);
  const sample = (seconds: number) => Math.round(seconds * s.fs);
  return { c, s, sample, ...rhythmClock(c, s) };
}

describe("Reloj 3D por eventos adquiridos", () => {
  it.each([
    "sinus", "brady", "tachy", "rsa", "af", "af_fast", "af_slow", "flutter", "flutter3", "svt", "junctional",
    "pac", "pvc", "couplet", "bigeminy", "trigeminy", "vt", "torsades", "aivr", "idioventricular",
    "av1", "wenckebach", "mobitz2", "av21", "highav", "complete", "complete_v",
    "rbbb", "irbbb", "lbbb", "lafb", "lpfb", "bifascicular", "bifascicular_pr", "wpw", "aai", "vvi", "ddd",
  ])("respeta cada P, QRS, J y fin de T de %s, incluso al retroceder", id => {
    const { s, at, sample } = example(id);
    const { beats, atria } = s.events;
    const length = s.leads.I.length;
    for (let i = beats.length - 1; i >= 0; i--) {
      const b = beats[i], start = sample(b.time), j = sample(b.time + b.qrs!), end = sample(b.time + b.qt!);
      const limit = i + 1 < beats.length ? sample(beats[i + 1].time) : length;
      if (start >= length) continue;
      expect(at(start)).toMatchObject({ beatIndex: i, v: 0, ventricular: b.kind, squeeze: 0, t: 1000 * start / s.fs });
      if (start > 0) expect(at(start - 1).beatIndex).toBe(i === 0 ? null : i - 1);
      if (j < limit) expect(at(j).v).toBe(1);
      if (end < limit) expect(at(end).v).toBe(2);
      if (end + 1 < limit) expect(at(end + 1).v).toBeNull();
      if (b.kind !== "normal") expect(at(start).branch).toBe("none");
      if (start + 50 < limit) expect(at(start + 50).squeeze).toBeGreaterThan(0);
    }
    for (const [i, p] of atria.entries()) {
      const start = sample(p.time);
      if (start >= length) continue;
      expect(at(start)).toMatchObject({ atrialIndex: i, a: 0, kick: 0 });
      if (start > 0) expect(at(start - 1).atrialIndex).toBe(i === 0 ? null : i - 1);
    }
  });

  it.each([
    ["av1", [260], 0], ["wenckebach", [160, 240, 280], 1], ["mobitz2", [180, 180, 180], 1],
    ["av21", [180], 1], ["highav", [180], 2],
  ] as const)("distingue prolongación, bloqueo y pausa en %s", (id, pr, dropped) => {
    const { at, s, sample } = example(id);
    const { atria } = s.events;
    const pattern = [...pr, ...Array<number>(dropped).fill(0)];
    const observed = atria.slice(0, -1).map(p => {
      const start = sample(p.time), frame = at(start);
      if (frame.pathway === "blocked") {
        expect(frame.av).toBeNull();
        expect(at(start + sample(.14))).toMatchObject({ kick: 1, squeeze: 0, v: null, branch: "none" });
        expect(at(sample(p.time + .4)).beatIndex).toBe(frame.beatIndex);
        return 0;
      }
      const target = sample(p.time + p.pr!);
      expect(frame).toMatchObject({ pathway: "conducted", av: 0 });
      expect(at((target + start) / 2).av).toBe(.5);
      expect(at(target)).toMatchObject({ v: 0, av: 1, branch: id === "mobitz2" ? "rbbb" : "normal" });
      expect(at(target + 1).av).toBeNull();
      return (target - start) * 1000 / s.fs;
    });
    // The visible strip can start anywhere in a group.
    expect(pattern.some((_, k) => observed.every((value, i) => value === pattern[(i + k) % pattern.length]))).toBe(true);
  });

  it.each(["complete", "complete_v", "vt", "svt", "junctional"])("evita el PR aparente de %s", id => {
    const { at, s, sample, c } = example(id);
    expect(s.events.atria.length).toBeGreaterThan(0);
    for (const p of s.events.atria) {
      expect(at(sample(p.time))).toMatchObject({
        pathway: "independent", av: null, atrial: c.rhythm === "junctional" ? "retrograde" : "sinus",
      });
    }
    expect(s.events.beats.every(b => at(sample(b.time)).av === null)).toBe(true);
  });

  it("conserva una P y un escape simultáneos sin enlazarlos", () => {
    const { c, s, sample } = example("complete_v");
    const b = s.events.beats[1];
    const { at } = rhythmClock(c, { ...s, events: { ...s.events, atria: [{ time: b.time, kind: "sinus", conducted: false }] } });
    expect(at(sample(b.time))).toMatchObject({ a: 0, v: 0, av: null, pathway: "independent", branch: "none" });
    expect(at(sample(b.time) + 70)).toMatchObject({ kick: 1, squeeze: 1 });
  });

  it("rechaza asociaciones aparentes por redondeo, PR discordante, ambigüedad o borde", () => {
    const { c, s, sample } = example("sinus");
    const p = s.events.atria[1];
    const b = s.events.beats.find(q => Math.abs(q.time - p.time - p.pr!) < 1e-9)!;
    for (const beats of [[], [{ ...b, time: b.time + .00001 }], [{ ...b, pr: undefined }], [b, b]]) {
      const { at } = rhythmClock(c, { ...s, events: { beats, atria: [p], spikes: [] } });
      expect(at(sample(p.time))).toMatchObject({ pathway: "none", av: null });
    }
  });

  it("conserva el PR propio de la extrasístole auricular y la pausa tras una pareja ventricular", () => {
    const pac = example("pac"), p = pac.s.events.atria.find(p => p.kind === "ectopic")!;
    expect(pac.at(pac.sample(p.time))).toMatchObject({ atrial: "ectopic", av: 0 });
    expect(pac.at(pac.sample(p.time + p.pr!))).toMatchObject({ av: 1, v: 0, ventricular: "normal" });
    const { at, s, sample, profile } = example("couplet");
    expect(profile).toBe("pvc");
    const i = s.events.beats.findIndex((b, i, bs) => b.kind === "pvc" && bs[i + 1]?.kind === "pvc");
    for (const b of s.events.beats.slice(i, i + 2)) {
      expect(at(sample(b.time))).toMatchObject({ v: 0, branch: "none", av: null, ventricular: "pvc" });
    }
    expect(at(sample(s.events.beats[i + 1].time + .5))).toMatchObject({ v: null, squeeze: 0 });
  });

  it.each(["af", "af_slow", "af_fast"])("sigue el RR irregular de %s sin inventar sístole auricular", id => {
    const { at, s } = example(id);
    expect(new Set(s.events.beats.map(b => b.rr)).size).toBeGreaterThan(1);
    for (let i = 0; i < s.leads.I.length; i += 37)
      expect(at(i)).toMatchObject({ atrial: "af", a: null, atrialIndex: null, kick: 0, av: null });
  });

  it.each(["fixed", "2-3", "3-4"] as const)("mantiene la fase F del generador en flutter %s", flutterPattern => {
    const { at, s, c } = example("flutter", { flutterPattern, atrialRate: 273 });
    const cycle = 60 / c.atrialRate;
    // Reference uses the first QRS before removal of the warm-up (signal.ts).
    const zero = .4 + c.qrs / 2000 - flutterPatient(c.seed).qrsPhase * cycle;
    for (let i = 0; i < s.leads.I.length; i += 37) {
      const state = at(i);
      expect(state).toMatchObject({ atrial: "flutter", atrialIndex: null, kick: 0, av: null });
      expect(state.a).toBeCloseTo(((4 + i / s.fs - zero) / cycle) % 1, 10);
    }
  });

  it("sigue la fase F desde el calentamiento de la base clásica", () => {
    const { at, c, s } = example("flutter", { atrialRate: 279, conduction: "lpfb" });
    for (const i of [0, 1, 173, 1237, 4999]) {
      expect(at(i).a).toBeCloseTo(((4 + i / s.fs) * c.atrialRate / 60) % 1, 10);
    }
  });

  it.each(["vf", "asystole", "vvi"])("no organiza sístoles en %s sin captura", id => {
    const { at, s } = example(id, id === "vvi" ? { pacingBehavior: "demand-no-capture", intrinsicRate: 0 } : {});
    if (id === "vvi") expect(s.events.spikes.length).toBeGreaterThan(0);
    for (let i = 0; i < s.leads.I.length; i += 17)
      expect(at(i)).toMatchObject({
        atrial: "none", ventricular: id === "vf" ? "vf" : "none", a: null, v: null, av: null,
        kick: 0, squeeze: 0, branch: "none", beatIndex: null, atrialIndex: null,
      });
  });

  it("distingue conducción nativa en AAI, estímulo ventricular en DDD y escape en VVI", () => {
    for (const id of ["aai", "ddd"]) {
      const { at, s, sample } = example(id);
      const p = s.events.atria[1];
      expect(at(sample(p.time)).atrial).toBe("stimulated");
      // At half a sample, rounding p.time + PR may land one sample before the published QRS.
      const qrs = s.events.beats.find(b => Math.abs(b.time - p.time - p.pr!) < 1e-9)!;
      expect(at(sample(qrs.time))).toMatchObject(id === "aai"
        ? { ventricular: "normal", av: 1, branch: "normal" }
        : { ventricular: "paced", av: null, branch: "none" });
    }
    const { at, s, sample } = example("vvi", { pacingBehavior: "demand", intrinsicRate: 95 });
    expect(at(sample(s.events.beats[1].time))).toMatchObject({ ventricular: "ventricular", av: null, branch: "none" });
  });

  it.each([
    ["rbbb", "rbbb"], ["bifascicular", "rbbb"], ["lbbb", "lbbb"], ["irbbb", "none"],
    ["lafb", "none"], ["lpfb", "none"], ["wpw", "none"],
  ])("conserva la rama del QRS compatible durante la recuperación en %s", (id, branch) => {
    const { s, sample, at } = example(id);
    const q = s.events.beats[1], j = sample(q.time + q.qrs!);
    expect(at(sample(q.time)).branch).toBe(branch);
    expect(at(j).branch).toBe(branch);
    expect(at(j + 1).branch).toBe(branch);
    expect(at(sample(q.time + q.qt!) + 1).branch).toBe("none");
  });

  it("conserva la asociación P-QRS de WPW sin asignar la vía de preexcitación al nodo AV", () => {
    const { pWaves, at } = example("wpw");
    const p = pWaves[1];
    expect(p.target).not.toBeNull();
    expect(at(p.start)).toMatchObject({ pathway: "conducted", av: null });
    expect(at(p.target!)).toMatchObject({ v: 0, branch: "none", av: null });
  });

  it("conserva el mapa bloqueado para los QRS conducidos en un ritmo irregular", () => {
    const { s, sample, at, profile } = example("af", { conduction: "rbbb", qrs: 140 });
    expect(profile).toBe("af");
    const b = s.events.beats[1];
    expect(at(sample(b.time + b.qrs!) + 1)).toMatchObject({ atrial: "af", branch: "rbbb", av: null });
  });

  it("respeta la cola inicial y los límites de la tira, incluso con registros más largos", () => {
    const { c, s, sample } = example("sinus", { acquisition: "realistic" }, 12);
    const q = { ...s.events.beats[0], time: -.04, qrs: .1 };
    const { at } = rhythmClock(c, { ...s, leadingQrs: [q] });
    expect(at(0)).toMatchObject({ t: 0, beatIndex: null, v: .4 });
    expect(at(sample(10) - 1).t).toBe(9998);
    for (const i of [-1, NaN, .5, sample(10)]) expect(() => at(i)).toThrow(RangeError);
  });
});
