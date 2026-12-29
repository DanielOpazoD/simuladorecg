import { describe, expect, it } from "vitest";
import { synthesize } from "../src/engine/signal";
import { fromPreset, presetById } from "../src/presets/catalog";
import { leadMapData, projection } from "../src/ui/lead-map-data";
import { leadMotion } from "../src/ui/lead-map-motion";

function example(id = "sinus", reverse = false) {
  const c = fromPreset(presetById(id)!);
  c.artifacts.reversed = reverse;
  const s = synthesize(c, 10);
  const strip = leadMapData(c, s).strip!;
  return { c, s, strip, beat: s.events.beats[strip.beatIndex] };
}

describe("vectores de las muestras frontales", () => {
  it.each([false, true])("reproyecta I, II y III en toda la tira, inversión %s", reversed => {
    const { c, s, strip } = example("sinus", reversed), before = structuredClone({ c, s, strip });
    const { frames, peakMv, slowRate } = leadMotion(c, s, strip);
    expect(frames.length).toBe(strip.leads.I.samples.length);
    expect(slowRate).toBe(1 / 8);
    expect(Math.max(...frames.map(f => f.magnitude))).toBe(1);
    expect(frames.some(f => f.angle !== null)).toBe(true);
    for (const f of frames) {
      expect(f.time).toBeCloseTo(strip.start + f.index / s.fs, 12);
      expect(f.ms).toBe((f.index - strip.qrsStart) * 1000 / s.fs);
      expect(Math.hypot(f.x, f.y)).toBeCloseTo(f.magnitude, 12);
      if (f.angle === null) continue;
      for (const lead of ["I", "II", "III"] as const) {
        const row = strip.leads[lead];
        expect(projection(f.angle, lead) * f.magnitude * peakMv)
          .toBeCloseTo(row.samples[f.index] - row.baseline, 12);
      }
    }
    expect({ c, s, strip }).toEqual(before);
  });

  it("oculta direcciones inestables y jamás usa el eje medio como sustituto", () => {
    const { c, s, strip } = example(), { I, II } = strip.leads;
    I.samples.fill(I.baseline);
    II.samples.fill(II.baseline);
    const flat = leadMotion(c, s, strip);
    expect(flat.peakMv).toBe(0);
    expect(flat.frames.every(f => f.angle === null && f.magnitude === 0 && f.x === 0 && f.y === 0)).toBe(true);
    const i = strip.qrsStart;
    II.samples[i] += .001;
    expect(leadMotion(c, s, strip).frames[i].angle).toBeNull();
    II.samples[i] += 1;
    II.samples[i + 1] -= .02;
    const { frames } = leadMotion(c, s, strip);
    expect(frames[i].angle).toBe(90);
    expect(frames[i + 1].angle).toBeNull();
  });

  it("rechaza una tira de otro reloj o con datos no finitos", () => {
    const { c, s, strip } = example();
    expect(leadMotion(c, s, { ...strip, fs: 250 }).frames).toHaveLength(0);
    expect(leadMotion(c, s, { ...strip, qrsEnd: strip.qrsEnd + 1 }).frames).toHaveLength(0);
    strip.leads.II.samples[6] = NaN;
    expect(leadMotion(c, s, strip).frames).toHaveLength(0);
  });
});

describe("secuencia de eventos y ejemplo mecánico", () => {
  it("usa los límites del modelo y separa la contracción de la activación ventricular", () => {
    const { c, s, strip, beat } = example();
    const { frames, stops, mechanical } = leadMotion(c, s, strip);
    const { qrsStart, qrsEnd } = strip;
    const p = Math.round((beat.time - beat.pr!) * s.fs) - Math.round(strip.start * s.fs);
    const end = Math.round((beat.time + beat.qt!) * s.fs) - Math.round(strip.start * s.fs);
    expect(stops.map(stop => stop.label)).toEqual(["Antes del QRS", "QRS", "ST–T"]);
    for (const stop of stops) expect(frames[stop.index].phase).toBe(stop.label);
    expect(frames[p].atrial).toBe(0);
    expect(frames[p + 1].atrial).toBeGreaterThan(0);
    expect(frames[qrsStart]).toMatchObject({ ms: 0, atrial: 1, ventricular: 0, phase: "QRS" });
    expect(frames[qrsEnd]).toMatchObject({ ventricular: 1, repolarization: 0, phase: "QRS" });
    expect(frames[qrsEnd + 1].phase).toBe("ST–T");
    expect(frames[end].repolarization).toBe(1);
    expect(frames[end + 1].phase).toBe("Después del QRS");
    expect(mechanical).toBe(true);
    expect(frames.filter(f => f.ms <= 80).every(f => f.contraction === 0)).toBe(true);
    expect(Math.max(...frames.map(f => f.contraction))).toBeGreaterThan(.99);
    expect(frames.at(-1)!.contraction).toBe(0);
  });

  it("no asocia aurículas por proximidad ni inventa el fin de un QT truncado", () => {
    const { c, s, strip, beat } = example();
    s.events.atria.forEach(a => { a.conducted = false; });
    beat.qt = 2;
    const motion = leadMotion(c, s, strip);
    expect(motion.stops.at(-1)!.label).toBe("Después del QRS");
    expect(motion.frames.every(f => f.atrial === 0 && f.repolarization === 0 && f.contraction === 0)).toBe(true);
  });

  it.each(["af", "flutter", "complete", "torsades", "vvi", "lbbb", "anterior", "bigeminy"])(
    "%s conserva la evolución eléctrica sin atribuir motilidad", id => {
      const { c, s, strip } = example(id);
      const { frames, mechanical } = leadMotion(c, s, strip);
      expect(mechanical).toBe(false);
      expect(frames.some(f => f.ventricular > 0 && f.ventricular < 1)).toBe(true);
      expect(frames.every(f => f.contraction === 0)).toBe(true);
      if (["af", "flutter", "complete", "torsades", "vvi"].includes(id))
        expect(frames.every(f => f.atrial === 0)).toBe(true);
      if (id === "torsades") expect(frames.every(f => f.phase !== "ST–T")).toBe(true);
    });
});
