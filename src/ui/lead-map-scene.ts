import type { Lead } from "../engine/types";
import { webglAvailable } from "./lead-map-heart";
import { icon } from "./helpers";
import { atlasLead } from "./lead-map-atlas";
import type { MotionFrame } from "./lead-map-motion";
import type { phaseLink } from "./lead-map-sync";

const layers = [
  ["spaccato", "Corte"], ["intero", "Exterior"], ["trasparente", "Transparente"], ["valvole", "Válvulas"],
] as const;
type Layer = typeof layers[number][0];
const native = "Esquema de ECG Lab";
const credits = `<a href="./atlas/source.zip" download="MQ1995-visor-fuentes.zip" title="Fuentes y licencia GPLv3+ del visor" aria-label="Descargar las fuentes y la licencia del visor de MQ1995">${icon("download")}</a>`;

/** The native heart stays interactive while the optional mesh is preparing.
 * Only a reference time, display layer and lead identifier cross the sandbox.
 * Keep the two engines' waveforms, generated events and measurements apart. */
export function mountScene(container: HTMLElement, link: NonNullable<ReturnType<typeof phaseLink>>,
    changed: () => void) {
  const original = container.querySelector<HTMLElement>(".lm-native")!;
  const dialog = container.closest("dialog")!;
  const holder = document.createElement("div"), modes = document.createElement("div");
  holder.className = "lm-mq";
  modes.className = "lm-layers";

  modes.setAttribute("role","group");
  modes.setAttribute("aria-label","Vista anatómica");
  modes.innerHTML = layers.map(([key, name]) =>
    `<button type="button" data-layer="${key}">${name}</button>`).join("") +
    `<button type="button" data-layer="native" title="${native}" aria-label="${native}">${icon("pulse")}</button>`;
  container.append(holder,modes);
  const items = modes.querySelectorAll<HTMLButtonElement>("button");
  const abort = new AbortController();
  let mode: Layer | "native" = "spaccato", ready = false, failed = false;
  let current: MotionFrame | null = null, lead: Lead = "II";
  let iframe: HTMLIFrameElement | null = null, last = "";
  let delay = 0, timeout = 0;

  const visible = () => ready && mode !== "native";
  function updateLayer() {
    original.hidden = visible();
    holder.classList.toggle("is-ready", visible());
    holder.inert = !visible();
    modes.hidden = failed;
    modes.setAttribute("aria-busy",String(!ready && mode !== "native"));
    items.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.layer === mode)));
  }
  function send() {
    if (!visible() || !iframe?.contentWindow) return;
    const t = current ? link.time(current.index) : 0;
    const key = [t,mode,lead].join("/");
    if (key === last) return;
    last = key;
    iframe.contentWindow.postMessage({type:"mq:scene", t, mode, lead:atlasLead(lead)}, "*");
  }
  function release() {
    window.clearTimeout(delay);
    window.clearTimeout(timeout);
    delay = timeout = 0;
    iframe?.remove();
    iframe = null;
    ready = false;
    last = "";
    updateLayer();
  }
  function fail() {
    if (!iframe) return;
    failed = true;
    release();
    changed();
  }
  function load() {
    delay = 0;
    if (iframe || failed || abort.signal.aborted || container.hidden || !dialog.open) return;
    if (!webglAvailable(container)) {
      failed = true;
      updateLayer();
      changed();
      return;
    }
    const params = new URLSearchParams({
      lang:"es", ritmo:"normale", escena:"caso", der:atlasLead(lead),
      aspetto:mode === "native" ? "spaccato" : mode,
      tema:document.documentElement.classList.contains("dark") ? "scuro" : "chiaro",
      t:String(current ? Math.round(link.time(current.index)) : 0),
    });
    iframe = document.createElement("iframe");
    iframe.id = "lm-scene";
    iframe.title = "Corazón de MQ1995 ligado por fases. Arrastra para girar.";
    iframe.setAttribute("sandbox","allow-scripts");
    iframe.referrerPolicy = "no-referrer";
    iframe.src = "./atlas/visor.html#" + params;
    holder.append(iframe);
    timeout = window.setTimeout(fail,120000);
  }
  window.addEventListener("message", e => {
    if (!iframe || e.origin !== "null" || e.source !== iframe.contentWindow) return;
    if (e.data === "mq:ready" && !ready) {
      clearTimeout(timeout);
      iframe.dataset.ready = "true";
      ready = true;
      updateLayer();
      changed();
    } else if (e.data === "mq:failed") fail();
    else if (e.data === "mq:back") {
      release();
      dialog.close();
    }
  }, {signal:abort.signal});
  items.forEach(item => item.onclick = () => {
    mode = item.dataset.layer as typeof mode;
    if (mode === "native" && !ready) release();
    updateLayer();
    changed();
  });
  updateLayer();
  return {
    get active() { return visible(); },
    get valves() { return visible() && mode === "valvole"; },
    get caption() {
      if (visible()) return `<span>MQ1995 · ${mode === "valvole" ? "Mecánica ilustrativa" : "Animación por fases"}</span>${credits}`;
      if (!ready && !failed && mode !== "native") return `<span class="lm-loading-inline" role="status">Preparando el corte 3D…</span>`;
      return "";
    },
    update(frame:MotionFrame|null, selected:Lead) {
      current = frame;
      lead = selected;
      if (!iframe && !delay && !failed && mode !== "native") delay = window.setTimeout(load,350);
      send();
    },
    // Release the extra WebGL context before the independent atlas starts.
    suspend:release,
    dispose() { abort.abort(); release(); },
  };
}
