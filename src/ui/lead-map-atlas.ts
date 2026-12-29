import { LEADS, type ECGCase, type Lead } from "../engine/types";
import { caseContext } from "../presets/case-context";
import { esc } from "./helpers";

const local = import.meta.env.VITE_LOCAL_STUDY_ATLAS === "1";
const atlas = local ? "./atlas/index.html" : "https://mq1995.github.io/ecg-study-tool/";

// Public sharing contract of MQ1995/ecg-study-tool at bca068e (src/ui.js).
// These are related teaching examples in a separate simulator. No custom
// labels, measurements, case settings, signal samples or URL state cross over.
const examples = new Map([
  ["sinus", "normale"], ["brady", "brady"], ["tachy", "tachy"],
  ["av1", "bav1"], ["wenckebach", "mob1"], ["mobitz2", "mob2"], ["complete", "bav3"],
  ["af", "fa"], ["flutter", "fl2"], ["svt", "tpsv"],
  ["pvc", "bev"], ["vt", "tv"], ["torsades", "tdp"], ["vf", "fv"],
  ["anterior", "stemia"], ["inferior", "stemii"],
  ["rbbb", "bbd"], ["lbbb", "bbs"], ["asystole", "asis"],
]);

export function atlasLink(c: ECGCase, lead: Lead): string {
  const preset = c.artifacts.reversed ? undefined : caseContext(c).preset;
  const rhythm = preset && examples.get(preset.id);
  const fragment = new URLSearchParams({ lang: "es" });
  if (rhythm && LEADS.includes(lead)) {
    fragment.set("ritmo", rhythm);
    fragment.set("der", lead === "I" ? "D1" : lead === "II" ? "D2" : lead === "III" ? "D3" : lead);
    fragment.set("aspetto", "spaccato");
  }
  return `<a class="lm-atlas" href="${esc(atlas + "#" + fragment)}" target="_blank" rel="noopener noreferrer" title="Abre un simulador independiente con su propia señal en otra pestaña">Atlas de MQ1995 <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 12 12 4M4 4h8v8"/></svg></a>`;
}

export function atlasSourceLink(): string {
  const source = local ? "./atlas/source.zip" : "https://github.com/MQ1995/ecg-study-tool";
  return `<a class="lm-atlas-source" href="${source}" target="_blank" rel="noopener noreferrer" ${local ? 'download="ECG-Study-Tool-fuentes.zip"' : ''} aria-label="Código fuente de ECG Study Tool de MQ1995">Fuente del atlas</a>`;
}
