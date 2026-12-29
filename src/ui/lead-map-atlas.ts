import { LEADS, type ECGCase, type Lead } from "../engine/types";
import { webglAvailable } from "./lead-map-heart";
import { caseContext } from "../presets/case-context";
import type { MapView } from "./lead-map-lesson";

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

type View = MapView | "heart";
const perspectives: Record<MapView, string> = { triangle: "triangolo", axis: "cerchio", chest: "sezione" };
export function atlasLead(lead: Lead) {
  return lead === "I" ? "D1" : lead === "II" ? "D2" : lead === "III" ? "D3" : LEADS.includes(lead) ? lead : "D2";
}
export function atlasExample(c: ECGCase, lead: Lead, dark: boolean, view: View = "heart") {
  const preset = c.artifacts.reversed ? undefined : caseContext(c).preset;
  const rhythm = preset && examples.get(preset.id);
  const fragment = new URLSearchParams({
    lang: "es", ritmo: rhythm ?? "normale",
    der: atlasLead(lead),
    aspetto: view === "triangle" || view === "axis" ? "intero" : "spaccato",
    tema: dark ? "scuro" : "chiaro",
  });
  if (view !== "heart") fragment.set("vista", perspectives[view]);
  // Start the normal teaching example during ventricular activation. This
  // time belongs to MQ1995's normal cycle, never to the active case.
  if (!rhythm || rhythm === "normale") fragment.set("t", "240");
  return { url: "./atlas/visor.html#" + fragment, matched: !!rhythm };
}

export const sourceToggle = `<div class="lm-switch" role="group" aria-label="Origen del trazado">
  <button type="button" data-lm-source="case" aria-pressed="true">Caso</button>
  <button type="button" data-lm-source="atlas" aria-pressed="false" title="Animaciones originales de MQ1995">Atlas 3D</button>
</div>`;

/** Keep the case DOM intact while the teaching example is open. The sandbox
 * has no access to the parent document, storage, popups or top navigation. */
export function mountStudyAtlas(map: HTMLElement, c: ECGCase, onEnter: () => {lead: Lead; view: View}, onReturn: () => void) {
  const dialog = map.closest("dialog")!;
  const host = document.createElement("section");
  host.hidden = true;
  host.className = "lm-atlas-host";
  host.setAttribute("aria-label", "Atlas 3D de MQ1995");
  map.append(host);
  const controls = dialog.querySelectorAll<HTMLButtonElement>("[data-lm-source]");
  const layers = dialog.querySelectorAll<HTMLElement>(".lm-case,.lm-tabs,#lm-panel,.lm-reel,#lm-live");
  const abort = new AbortController();
  const events = { signal: abort.signal };
  let frame: HTMLIFrameElement | undefined;
  let timer: number | undefined;

  function removeViewer() {
    window.clearTimeout(timer);
    host.replaceChildren();
    frame = undefined;
  }
  function fail() {
    if (!frame) return;
    window.clearTimeout(timer);
    frame.remove();
    frame = undefined;
    const feedback = host.querySelector<HTMLElement>(".lm-loading")!;
    feedback.hidden = false;
    feedback.innerHTML = `<strong>El atlas 3D no se pudo cargar.</strong>
      <span>Comprueba que WebGL 2 esté disponible o vuelve a Caso para recorrer el ECG.</span>
      <button type="button">Reintentar</button>`;
    feedback.querySelector("button")!.onclick = load;
  }
  function load() {
    removeViewer();
    const { lead, view } = onEnter();
    const { url, matched } = atlasExample(c, lead, document.documentElement.classList.contains("dark"), view);
    host.innerHTML = `<div class="lm-stage">
      <div role="status" class="lm-loading">Preparando el corazón y las 12 derivaciones…</div>
      <iframe id="lm-atlas-frame" sandbox="allow-scripts" referrerpolicy="no-referrer"
        title="ECG Study Tool de MQ1995. Animación y señal de ejemplo"></iframe>
    </div>
    <footer><span>${matched ? "Ejemplo de MQ1995 con trazado y tiempos propios." :
      "Sin equivalente directo. El atlas de MQ1995 empieza en ritmo sinusal."}</span>
      <a href="./atlas/source.zip" download="MQ1995-visor-fuentes.zip" aria-label="Descargar código fuente, licencia y créditos del visor de MQ1995">Fuentes · GPLv3+</a>
    </footer>`;
    frame = host.querySelector("iframe")!;
    if (!webglAvailable(map)) return fail();
    frame.src = url;
    timer = window.setTimeout(fail, 120000);
  }
  function change(atlas: boolean) {
    const showingAtlas = !host.hidden;
    if (showingAtlas === atlas) return;
    controls.forEach(button => button.setAttribute("aria-pressed", String(atlas === (button.dataset.lmSource === "atlas"))));
    layers.forEach(layer => layer.hidden = atlas);
    host.hidden = !atlas;
    if (atlas) load();
    else { removeViewer(); onReturn(); }
    dialog.scrollTop = 0;
  }
  controls.forEach(button => button.addEventListener("click", () => change(button.dataset.lmSource === "atlas"), events));
  window.addEventListener("message", event => {
    if (!frame || event.source !== frame.contentWindow || event.origin !== "null") return;
    if (event.data === "mq:ready") {
      window.clearTimeout(timer);
      frame.dataset.ready = "true";
      host.querySelector<HTMLElement>(".lm-loading")!.hidden = true;
    } else if (event.data === "mq:failed") fail();
    else if (event.data === "mq:back") {
      change(false);
      controls[0].focus({preventScroll:true});
    }
  }, events);
  dialog.addEventListener("cancel", event => {
    if (!host.hidden) {
      event.preventDefault();
      change(false);
      controls[0].focus({preventScroll:true});
    }
  }, events);
  return () => { abort.abort(); removeViewer(); };
}
