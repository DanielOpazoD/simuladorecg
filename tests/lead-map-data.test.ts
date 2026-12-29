import { describe, expect, it } from "vitest";
import { synthesize } from "../src/engine/signal";
import { analyzeSamples } from "../src/engine/sample-analysis";
import { LEADS } from "../src/engine/types";
import { fromPreset, presetById } from "../src/presets/catalog";
import { representativeBeat } from "../src/ui/beat-selection";
import { leadMapData, LIMB_ANGLES, projection, type LimbLead } from "../src/ui/lead-map-data";
import { modelMetricCards } from "../src/ui/metric-cards";

const load = (id = "sinus") => fromPreset(presetById(id)!);

describe("proyección frontal normalizada", () => {
  it("usa los polos convencionales y conserva la ley de Einthoven en toda la rueda", () => {
    expect(LIMB_ANGLES).toEqual({ I: 0, II: 60, III: 120, aVL: -30, aVR: -150, aVF: 90 });
    for (const l of Object.keys(LIMB_ANGLES) as LimbLead[]) {
      const ref = LIMB_ANGLES[l];
      expect(projection(ref, l)).toBe(1);
      expect(projection(ref + 90, l)).toBe(0);
      expect(projection(ref + 180, l)).toBe(-1);
    }
    for (let d = -180; d <= 180; d += 5)
      expect(projection(d, "I") + projection(d, "III")).toBeCloseTo(projection(d, "II"), 12);
  });
});

describe("mapa de derivaciones del registro adquirido", () => {
  it("comparte el reloj del latido representativo y sus muestras reales, sin modificar el registro", () => {
    const c = load(), s = synthesize(c, 10), m = analyzeSamples(s);
    const before = structuredClone({ c, s, m });
    const data = leadMapData(c, s, m), strip = data.strip!;
    const b = s.events.beats[strip.beatIndex], fs = s.fs, start = Math.round(strip.start * fs);
    const detected = m.beats[representativeBeat(m)].peak;
    expect(detected).toBeGreaterThanOrEqual(b.time);
    expect(detected).toBeLessThanOrEqual(b.time + b.qrs!);
    expect(start + strip.qrsStart).toBe(Math.round(b.time * fs));
    expect(start + strip.qrsEnd).toBe(Math.round((b.time + b.qrs!) * fs));
    expect(data.caution).toBeNull();
    const length = strip.leads.I.samples.length;
    let maxMv = 0;
    for (const lead of LEADS) {
      const row = strip.leads[lead], a = s.leads[lead];
      expect(row.samples).toEqual(a.slice(start, start + length));
      const ref = a.slice(Math.round((b.time - .04) * fs), Math.round((b.time - .02) * fs) + 1);
      const baseline = ref.reduce((x, y) => x + y, 0) / ref.length;
      expect(row.baseline).toBeCloseTo(baseline, 12);
      const centered = row.samples.map(x => x - baseline);
      const qrs = centered.slice(strip.qrsStart, strip.qrsEnd + 1);
      expect(row.positiveMv).toBe(Math.max(0, ...qrs));
      expect(row.negativeMv).toBe(Math.min(0, ...qrs));
      maxMv = Math.max(maxMv, ...centered.map(Math.abs));
    }
    expect(strip.maxMv).toBe(maxMv);
    expect({ c, s, m }).toEqual(before);
  });

  it("vincula por tiempo un latido elegido aunque cambien los índices del analizador", () => {
    const c = load(), s = synthesize(c, 10), m = analyzeSamples(s);
    const chosen = m.beats.at(-3)!;
    const subset = { ...m, beats: [chosen] };
    const strip = leadMapData(c, s, subset, 0).strip!;
    const b = s.events.beats[strip.beatIndex];
    expect(b.time).toBeLessThanOrEqual(chosen.peak);
    expect(b.time + b.qrs!).toBeGreaterThanOrEqual(chosen.peak);
  });

  it("conserva aVR en Cabrera y refleja el eje de la cabecera una sola vez con brazos invertidos", () => {
    const c = load(), original = synthesize(c, 10);
    c.artifacts.reversed = true;
    const s = synthesize(c, 10);
    const data = leadMapData(c, s), previous = leadMapData(load(), original);
    const card = modelMetricCards(c, s).find(x => x.key === "axis")!;
    expect(Math.round(data.axis!)).toBe(parseFloat(card.value));
    expect(projection(data.axis!, "I")).toBeCloseTo(-projection(previous.axis!, "I"), 12);
    expect(data.reversed).toBe(true);
    expect(data.caution).toMatch(/brazos invertidos/i);
    expect(data.strip!.leads.I.samples).toEqual(previous.strip!.leads.I.samples.map(v => -v));
    expect(data.strip!.leads.aVR.samples).toEqual(previous.strip!.leads.aVL.samples);
    c.view.cabrera = true;
    expect(leadMapData(c, s)).toEqual(data);
  });

  it("no utiliza el objetivo del control ni un valor cero ante un eje ausente", () => {
    const c = load(), s = synthesize(c, 10);
    for (const axis of [null, NaN]) {
      s.truth.axis = axis;
      const data = leadMapData(c, s);
      expect(data.axis).toBeNull();
      expect(data.strip).not.toBeNull();
      expect(data.caution).toMatch(/eje/);
    }
  });

  it.each(["vf", "asystole"])("%s carece de eje y de tira de QRS", id => {
    const c = load(id), s = synthesize(c, 10);
    expect(leadMapData(c, s)).toMatchObject({ axis: null, strip: null });
  });

  it.each(["af", "flutter", "torsades", "vvi"])("%s preserva muestras sin cuantificar picos ambiguos", id => {
    const c = load(id), data = leadMapData(c, synthesize(c, 10));
    if (id === "torsades") expect(data.axis).toBeNull();
    expect(data.caution).toBeTruthy();
    expect(data.strip!.leads.V1).toMatchObject({ positiveMv: null, negativeMv: null });
  });

  it("no atribuye el eje de los latidos conducidos a la extrasístole", () => {
    const c = load("bigeminy"), s = synthesize(c, 10), data = leadMapData(c, s);
    expect(s.events.beats[data.strip!.beatIndex].kind).toBe("normal");
    expect(data.caution).toMatch(/extrasístole/);
  });

  it("descarta el conjunto si faltan muestras, se solapan complejos o la ventana es inválida", () => {
    const c = load(), s = synthesize(c, 10);
    const unavailable = (signal: typeof s) => expect(leadMapData(c, signal).strip).toBeNull();
    unavailable({ ...s, fs: 0 });
    unavailable({ ...s, leads: { ...s.leads, V6: s.leads.V6.slice(1) } });
    unavailable({ ...s, events: { ...s.events, beats: [] } });
    unavailable({ ...s, events: { ...s.events, beats: s.events.beats.flatMap(b => [b, { ...b, time: b.time + .001 }]) } });
    s.leads.III.fill(NaN);
    unavailable(s);
  });
});
