import { describe, expect, it } from "vitest";
import { synthesize } from "../src/engine/signal";
import { LEADS } from "../src/engine/types";
import { fromPreset, presetById } from "../src/presets/catalog";
import { leadMapData } from "../src/ui/lead-map-data";
import { pairLesson, suggestedPeer } from "../src/ui/lead-map-pair";

const load = (id = "sinus") => fromPreset(presetById(id)!);

// Hand-set offsets in two final channels of a real strip. Include larger
// peaks just outside both QRS edges to catch a full-window comparison.
function fixture(invert = false) {
  const c = load(), s = synthesize(c, 10);
  const { start, fs, qrsStart, qrsEnd } = leadMapData(c, s).strip!;
  const first = Math.round(start * fs) + qrsStart, last = Math.round(start * fs) + qrsEnd;
  const sign = invert ? -1 : 1;
  s.leads.II.fill(1);
  s.leads.aVR.fill(-1);
  s.leads.II[first] += sign;
  s.leads.aVR[first] -= .5 * sign;
  s.leads.II[last] += .125 * sign;
  s.leads.aVR[last] += .25 * sign;
  s.leads.aVR[first - 1] += 4 * sign;
  s.leads.aVR[last + 1] += 5 * sign;
  return leadMapData(c, s).strip!;
}

describe("dos derivaciones simultáneas en el caso", () => {
  it("propone una pareja distinta y reversible en las doce derivaciones", () => {
    expect(suggestedPeer("II")).toBe("aVR");
    expect(suggestedPeer("V1")).toBe("V6");
    for (const lead of LEADS) {
      expect(suggestedPeer(lead)).not.toBe(lead);
      expect(suggestedPeer(suggestedPeer(lead))).toBe(lead);
    }
  });

  it.each([false, true])("separa la muestra actual de los extremos del QRS, con inversión %s", invert => {
    const strip = fixture(invert), before = structuredClone(strip);
    const start = pairLesson(strip, "II", "aVR", strip.qrsStart);
    const end = pairLesson(strip, "II", "aVR", strip.qrsEnd);
    expect(start.heading).toBe("Signos opuestos");
    expect(start.guide).toContain(invert ? "II marca −1,0 mV y aVR, +0,5 mV" : "II marca +1,0 mV y aVR, −0,5 mV");
    expect(end.heading).toBe("Mismo signo");
    expect(start.challenge).toEqual(end.challenge);
    const quiz = end.challenge!;
    expect(quiz.prompt).toContain(invert ? "desciende" : "altura");
    expect(quiz.options[quiz.correct]).toBe("II");
    expect(quiz.why).toContain("1,0 mV en II y de 0,3 mV en aVR");
    const swapped = pairLesson(strip, "aVR", "II", -1);
    expect(swapped.guide).not.toContain("mV");
    expect(swapped.challenge!.options[swapped.challenge!.correct]).toBe("II");
    expect(strip).toEqual(before);
  });

  it("en ritmo sinusal adquirido compara la polaridad del pico en II con aVR en esa misma muestra", () => {
    const c = load();
    c.acquisition = "realistic";
    const s = synthesize(c, 10), strip = leadMapData(c, s).strip!;
    const b = s.events.beats[strip.beatIndex], first = Math.round(b.time * s.fs);
    const segment = s.leads.II.slice(first, Math.round((b.time + b.qrs!) * s.fs) + 1);
    const peak = first + segment.indexOf(Math.max(...segment));
    expect(s.leads.II[peak]).toBeGreaterThan(0);
    expect(s.leads.aVR[peak]).toBeLessThan(0);
    const result = pairLesson(strip, "II", "aVR", peak - Math.round(strip.start * s.fs));
    expect(result.heading).toBe("Signos opuestos");
    expect(result.guide).toMatch(/II marca \+.+aVR, −/);
    expect(result.challenge).not.toBeNull();
  });

  it("omite diferencias que el redondeo puede ocultar y evita el cero negativo", () => {
    const strip = fixture();
    strip.leads.II.positiveMv = .251;
    strip.leads.II.negativeMv = -.499;
    strip.leads.II.samples[strip.qrsStart] = .99;
    const result = pairLesson(strip, "II", "aVR", strip.qrsStart);
    expect(result.guide).toContain("II marca 0,0 mV");
    expect(result.challenge).toBeNull();
    expect(result.heading).not.toMatch(/signo/i);
  });

  it.each(["sinus", "af", "torsades", "vvi"])("se abstiene ante referencia ambigua en %s", id => {
    const c = load(id);
    if (id === "sinus") c.artifacts.baseline = .1;
    const strip = leadMapData(c, synthesize(c, 10)).strip!;
    const result = pairLesson(strip, "V1", "V6", strip.qrsStart);
    expect(result.heading).toBe("Comparación visual");
    expect(result.guide).not.toContain("mV");
    expect(result.challenge).toBeNull();
  });

  it("no puntúa dos trazos idénticos, un índice inválido ni una sola fila sin cuantificar", () => {
    const strip = fixture();
    expect(pairLesson(strip, "II", "II", strip.qrsStart).challenge).toBeNull();
    for (const index of [NaN, 1.25, -2, strip.leads.II.samples.length]) {
      const result = pairLesson(strip, "II", "aVR", index);
      expect(result.challenge).toBeNull();
      expect(result.guide).not.toMatch(/mV|NaN/);
    }
    strip.leads.aVR.positiveMv = null;
    expect(pairLesson(strip, "II", "aVR", strip.qrsStart).challenge).toBeNull();
    expect(pairLesson(strip, "aVR", "II", strip.qrsStart).challenge).toBeNull();
  });
});
