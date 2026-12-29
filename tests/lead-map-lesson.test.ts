import { describe, expect, it } from "vitest";
import { fromPreset, presetById } from "../src/presets/catalog";
import { atlasExample } from "../src/ui/lead-map-atlas";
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

describe("atlas integrado de MQ1995", () => {
  it("solo entrega un ejemplo local, la derivación y opciones visuales", () => {
    const c = fromPreset(presetById("sinus")!);
    c.name = "Caso privado";
    const config = atlasExample(c, "III", false);
    expect(config.matched).toBe(true);
    expect(config.url).toBe("./atlas/visor.html#lang=es&ritmo=normale&der=D3&aspetto=spaccato&tema=chiaro&t=240");
    expect(atlasExample(c, "V4", true).url).toContain("der=V4&aspetto=spaccato&tema=scuro");
    c.artifacts.reversed = true;
    expect(atlasExample(c, "III", false).matched).toBe(false);
  });
  it("recoge la perspectiva del caso sin transferir su reloj", () => {
    const c = fromPreset(presetById("af")!);
    for (const [view, name, mode] of [
      ["triangle", "triangolo", "intero"], ["axis", "cerchio", "intero"], ["chest", "sezione", "spaccato"],
    ] as const) {
      const example = atlasExample(c,view === "chest" ? "V1" : "II",true,view);
      const hash = new URLSearchParams(example.url.split("#")[1]);
      expect(hash.get("vista")).toBe(name);
      expect(hash.get("aspetto")).toBe(mode);
      expect(hash.has("t")).toBe(false);
    }
  });
  it("diferencia un ejemplo afín de un caso sin correspondencia", () => {
    const c = fromPreset(presetById("af")!);
    const example = atlasExample(c,"II",false);
    expect(example.matched).toBe(true);
    expect(example.url).toContain("ritmo=fa&der=D2");
    expect(example.url).not.toContain("&t=");
    c.presetId = "custom";
    const fallback = atlasExample(c,"II",false);
    expect(fallback.matched).toBe(false);
    expect(fallback.url).toContain("ritmo=normale");
  });
});
