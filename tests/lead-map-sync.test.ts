import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { synthesize } from "../src/engine/signal";
import { analyzeSamples } from "../src/engine/sample-analysis";
import { LEADS, type ECGCase } from "../src/engine/types";
import { fromPreset, presetById } from "../src/presets/catalog";
import { changeCase } from "../src/ui/case-state";
import { leadMapData } from "../src/ui/lead-map-data";
import { phaseLink } from "../src/ui/lead-map-sync";

function example(c = fromPreset(presetById("sinus")!), measured = true) {
  const s = synthesize(c, 10);
  const strip = leadMapData(c, s, measured ? analyzeSamples(s) : null).strip!;
  const beat = s.events.beats[strip.beatIndex];
  return { c, s, strip, beat };
}

describe("Enlace entre la tira del caso y el ciclo de referencia", () => {
  it("coincide con las marcas docentes distribuidas en el visor, sin sustituir el reloj del caso", () => {
    const html = readFileSync("public/atlas/visor.html", "utf8");
    // Independent of the adapter, the bundled interval lesson labels each band.
    const labels = html.match(/bande:(\[\[\d+,\d+,"P"\],\[\d+,\d+,"QRS"\],\[\d+,\d+,"ST"\],\[\d+,\d+,"T"\]\])/);
    const [p, qrs, st, t] = JSON.parse(labels![1]);
    expect([p[0], qrs[0], qrs[1], st[0], t[1]]).toEqual([48, 220, 306, 306, 592]);

    const { c, s, strip, beat } = example();
    const before = structuredClone({ c, strip, s });
    const { time } = phaseLink(c, s, strip)!;
    const at = (seconds: number) => Math.round(seconds * s.fs) - Math.round(strip.start * s.fs);
    const onsetP = at(beat.time - beat.pr!), endT = at(beat.time + beat.qt!);
    expect([onsetP, strip.qrsStart, strip.qrsEnd, endT].map(time)).toEqual([p[0], qrs[0], st[0], t[1]]);
    const times = strip.leads.I.samples.map((_, i) => time(i));
    expect(times.every((t, i) => t >= 0 && t < 860 && (!i || t > times[i - 1]))).toBe(true);
    expect({ c, strip, s }).toEqual(before);
    for (const bad of [-1, NaN, .5, times.length]) expect(() => time(bad)).toThrow(RangeError);
  });

  it.each([60, 80, 85])("mantiene los hitos tras ajustar solo la frecuencia a %i lpm", hr => {
    const { c, s, strip } = example(changeCase(fromPreset(presetById("sinus")!), "hr", hr));
    expect(c.presetId).toBe("custom");
    const { time } = phaseLink(c, s, strip)!;
    expect(time(strip.qrsStart)).toBe(220);
    expect(time(strip.qrsEnd)).toBe(306);
    c.view.gain = 5;
    c.view.speed = 50;
    for (const lead of LEADS) {
      c.view.lead = lead;
      expect(phaseLink(c, s, strip)!.time(strip.qrsStart)).toBe(220);
    }
  });

  it("el ruido de fondo del equipo conserva el calendario", () => {
    const { c, s, strip } = example({ ...fromPreset(presetById("sinus")!), acquisition: "realistic" });
    expect(phaseLink(c, s, strip)!.time(strip.qrsEnd)).toBe(306);
  });

  it.each(["af", "av1", "complete", "lbbb", "anterior", "vvi", "bigeminy", "torsades"])(
    "no superpone la anatomía sinusal al ejemplo %s", id => {
      const { c, s, strip } = example(fromPreset(presetById(id)!), false);
      expect(phaseLink(c, s, strip)).toBeNull();
    },
  );

  it("rechaza una etiqueta sinusal con fisiología o adquisición incompatibles", () => {
    const { c, s, strip } = example();
    const edits: Partial<ECGCase>[] = [
      { hr: 45 }, { hr: 125 }, { pr: 245 }, { qrs: 185 }, { qtc: 550 }, { seed: 1 },
      { av: "first" }, { conduction: "rbbb" }, { ischemia: "posterior" }, { overload: "lv" },
      { ectopy: "pac" }, { electrolyte: "longqt" }, { filter: "aggressive" },
      { artifacts: { ...c.artifacts, reversed: true } }, { artifacts: { ...c.artifacts, muscle: .1 } },
    ];
    for (const edit of edits) expect(phaseLink({ ...c, ...edit }, s, strip)).toBeNull();
  });

  it("exige una sola P sinusal conducida, un QT completo y márgenes libres", () => {
    const { c, s, strip, beat } = example();
    const atrium = s.events.atria.find(a => Math.abs(a.time + a.pr! - beat.time) < 1e-9)!;
    const invalid = () => expect(phaseLink(c, s, strip)).toBeNull();
    atrium.conducted = false;
    invalid();
    atrium.conducted = true;
    s.events.atria.push({ ...atrium });
    invalid();
    s.events.atria.at(-1)!.time = beat.time + beat.qt! + .02;
    invalid();
    s.events.atria.pop();
    s.events.spikes.push(beat.time);
    invalid();
    s.events.spikes.pop();
    expect(phaseLink(c, s, strip)).not.toBeNull();
    const qt = beat.qt;
    for (const value of [undefined, NaN, beat.qrs, .9]) {
      beat.qt = value;
      invalid();
    }
    beat.qt = qt;
    const next = s.events.beats[strip.beatIndex + 1], nextTime = next.time;
    next.time = beat.time + beat.qt!;
    invalid();
    next.time = nextTime;
    const previous = s.events.beats[strip.beatIndex - 1];
    previous.qt = strip.start - previous.time + .01;
    invalid();
  });

  it("descarta una tira truncada, desplazada o del registro equivocado", () => {
    const { c, s, strip } = example();
    expect(phaseLink(c, s, { ...strip, fs: 250 })).toBeNull();
    expect(phaseLink(c, s, { ...strip, qrsEnd: strip.qrsEnd + 1 })).toBeNull();
    strip.leads.V4.samples[0] += .01;
    expect(phaseLink(c, s, strip)).toBeNull();
    strip.leads.V4.samples = strip.leads.V4.samples.slice(1);
    expect(phaseLink(c, s, strip)).toBeNull();
  });
});
