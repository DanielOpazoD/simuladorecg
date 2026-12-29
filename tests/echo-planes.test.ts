import { describe, expect, it } from "vitest";
import { synthesize } from "../src/engine/signal";
import { fromPreset, presetById } from "../src/presets/catalog";
import { coronaryCase, type Perfusion } from "../src/ui/coronary-case";
import { echoPlane, echoViews } from "../src/ui/echo-planes";
import { leadMapData } from "../src/ui/lead-map-data";
import { ECHO_SEGMENTS, ECHO_VIEWS, type EchoView } from "../src/ui/teaching-echo";

describe("Planos del eco sincronizado", () => {
  it("conserva las orientaciones de la figura 4 de Lang y las dos paredes del eje largo paraesternal", () => {
    expect(echoViews).toEqual(["A4C", "A2C", "PLAX", "PSAX"]);
    const names = (view: EchoView) =>
      ECHO_VIEWS[view].walls.map(ids => ids.map(id => ECHO_SEGMENTS[id-1].name));
    expect(names("A4C")).toEqual([
      ["Basal inferoseptal", "Medio inferoseptal", "Apical septal"],
      ["Basal anterolateral", "Medio anterolateral", "Apical lateral"],
    ]);
    expect(names("A2C")).toEqual([
      ["Basal inferior", "Medio inferior", "Apical inferior"],
      ["Basal anterior", "Medio anterior", "Apical anterior"],
    ]);
    expect(names("PLAX")).toEqual([
      ["Basal anteroseptal", "Medio anteroseptal"],
      ["Basal inferolateral", "Medio inferolateral"],
    ]);
    expect(ECHO_VIEWS.PSAX.segments.map(id => ECHO_SEGMENTS[id-1].name)).toEqual([
      "Medio anterior", "Medio anteroseptal", "Medio inferoseptal",
      "Medio inferior", "Medio inferolateral", "Medio anterolateral",
    ]);
  });

  // Explicit intersections from docs/eco-planos.md. An empty plane must not
  // borrow the territory of another wall, including the free wall of the RV.
  const examples: [Perfusion["wall"], EchoView, number[][]][] = [
    ["anterior",       "A2C",  [[14], [1, 7, 13], [2, 8], [7, 8]]],
    ["inferior",       "A2C",  [[], [4, 10, 15], [], [10]]],
    ["lateral",        "A4C",  [[6, 12, 16], [], [], [12]]],
    ["posterior",      "PLAX", [[], [], [5, 11], [11]]],
    ["posterolateral", "PSAX", [[6, 12], [], [5, 11], [11, 12]]],
    ["rv",             "A4C",  [[], [], [], []]],
  ];
  it.each(examples)("limita %s a los segmentos visibles y sugiere %s", (wall, preferred, targets) => {
    echoViews.forEach((view, index) => {
      const plane = echoPlane(wall, view)!;
      const rv = wall === "rv" && ["A4C", "PSAX"].includes(view);
      const visible = rv || targets[index].length > 0;
      expect(plane.preferred).toBe(preferred);
      expect(plane.affected).toEqual(targets[index]);
      expect(plane.rv).toBe(rv);
      expect(plane.label === "Fuera de plano").toBe(!visible);
      expect(plane.label === "Pared libre del VD").toBe(rv);
      expect(plane.label === "Apical septal").toBe(wall === "anterior" && view === "A4C");
      if (view === preferred) expect(visible).toBe(true);
    });
  });

  it("distingue falta de foco de una región ausente en el plano elegido", () => {
    for (const view of echoViews) {
      expect(echoPlane("none", view)).toBeNull();
      expect(echoPlane("diffuse", view)).toBeNull();
    }
    expect(echoPlane("posterior", "A4C")?.label).toBe("Fuera de plano");
  });

  it.each([
    ["anterior", "A2C", "Anterior · base a ápex"],
    ["old_anterior", "A2C", "Anterior · base a ápex"],
    ["inferior", "A2C", "Inferior · base a ápex"],
    ["old_inferior", "A2C", "Inferior · base a ápex"],
    ["lateral", "A4C", "Lateral · base a ápex"],
    ["posterior", "PLAX", "Inferolateral · basal y media"],
    ["inferior_lcx", "PSAX", "Inferolateral y anterolateral"],
    ["rv_infarct", "A4C", "Pared libre del VD"],
  ] as const)("%s usa el territorio del mapa incluso con la opción normal", (id, view, label) => {
    const c = fromPreset(presetById(id)!);
    const signal = synthesize(c, 10);
    const strip = leadMapData(c, signal, null).strip;
    const perfusion = coronaryCase(c, signal, strip, "normal")!.initial;
    expect(perfusion.motion).toBe("normal");
    const plane = echoPlane(perfusion.wall, view);
    expect(plane).toMatchObject({preferred: view, label});
  });
});
