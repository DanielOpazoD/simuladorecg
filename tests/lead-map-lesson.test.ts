import { describe, expect, it } from "vitest";
import { fromPreset, presetById } from "../src/presets/catalog";
import { atlasLink } from "../src/ui/lead-map-atlas";
import { mapLesson } from "../src/ui/lead-map-lesson";
import type { LeadMapData } from "../src/ui/lead-map-data";

const example = (axis: number | null): LeadMapData => ({ axis, strip: null, reversed: false, caution: null });

describe("lectura clínica del mapa", () => {
  it("mantiene la convención adulta y el signo en los límites de la rueda", () => {
    for (const axis of [-30, -15, 0, 70, 90])
      expect(mapLesson("axis", "I", example(axis)).heading).toContain("habitual");
    for (const [angle, name] of [[-31,"izquierda"], [91,"derecha"], [-110,"extremo"]] as const)
      expect(mapLesson("axis", "I", example(angle)).heading).toContain(name);
    for (const axis of [-30, -30.1, 150]) {
      const quiz = mapLesson("axis", "II", example(axis)).challenge!;
      expect(quiz.options[quiz.correct]).toBe("Nula");
    }
  });
  it("omite la pregunta sobre el eje cuando no es interpretable", () => {
    expect(mapLesson("axis", "II", example(null)).challenge).toBeUndefined();
    const reversed = mapLesson("axis", "II", { ...example(140), reversed:true });
    expect(reversed.challenge).toBeUndefined();
    expect(reversed.guide).toContain("I se invierte");
  });
  it("mantiene V5 y V6 en el nivel de V4 y sitúa V3 entre V2 y V4", () => {
    for (const lead of ["V5", "V6"] as const)
      expect(mapLesson("chest",lead,example(null)).guide).toContain("misma altura que V4");
    expect(mapLesson("chest","V3",example(null)).guide).toContain("mitad de camino");
  });
});

describe("atlas independiente", () => {
  it("envía solo el ejemplo de estudio y la derivación mediante el fragmento de la URL", () => {
    const c = fromPreset(presetById("sinus")!);
    expect(atlasLink(c, "III")).toContain('#lang=es&amp;ritmo=normale&amp;der=D3&amp;aspetto=spaccato"');
    expect(atlasLink(c, "V4")).toContain("der=V4");
    c.artifacts.reversed = true;
    expect(atlasLink(c, "III")).toContain('#lang=es"');
    expect(atlasLink(c, "III")).not.toContain("ritmo=");
  });
});
