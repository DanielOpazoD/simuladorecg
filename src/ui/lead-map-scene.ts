import type { EchoSlice } from "./echo-space";
import type { Lead } from "../engine/types";
import { webglAvailable } from "./lead-map-heart";
import { icon } from "./helpers";
import { atlasLead } from "./lead-map-atlas";
import type { MotionFrame } from "./lead-map-motion";
import type { Perfusion } from "./coronary-case";
import type { Profile, RhythmState } from "./rhythm-clock";
import type { phaseLink } from "./lead-map-sync";

const layers = [
  ["spaccato", "Corte"], ["intero", "Exterior"], ["trasparente", "Transparente"], ["valvole", "Válvulas"],
] as const;
type Layer = typeof layers[number][0];
const native = "Esquema de ECG Lab";
const credits = `<a href="./atlas/source.zip" download="MQ1995-visor-fuentes.zip" title="Fuentes y licencia GPLv3+ del visor" aria-label="Descargar las fuentes y la licencia del visor de MQ1995">${icon("download")}</a>`;

/** The native heart stays interactive while the optional mesh is preparing.
 * Send only presentation data and instantaneous chamber phases to the sandbox.
 * Keep the two engines' waveforms, generated events and measurements apart. */
export function mountScene(container: HTMLElement, link: NonNullable<ReturnType<typeof phaseLink>> | { profile: Profile },
    changed: () => void, initial?:Perfusion) {
  let perfusion = initial;
  let slice:EchoSlice|null=null;
  const dynamic = "profile" in link;
  const original = container.querySelector<HTMLElement>(".lm-native")!;
  const dialog = container.closest("dialog")!;
  const holder = document.createElement("div"), modes = document.createElement("div");
  holder.className = "lm-mq";
  modes.className = "lm-layers";

  modes.setAttribute("role","group");
  modes.setAttribute("aria-label","Vista anatómica");
  modes.innerHTML = layers.filter(([key]) => !dynamic || key !== "valvole").map(([key, name]) =>
    `<button type="button" data-layer="${key}">${name}</button>`).join("") +
    `<button type="button" data-layer="native" title="${native}" aria-label="${native}">${icon("pulse")}</button>`;
  container.append(holder,modes);
  const items = modes.querySelectorAll<HTMLButtonElement>("button");
  const abort = new AbortController();
  let mode: Layer | "native" = initial && initial.wall !== "diffuse" ? "intero" : "spaccato";
  let ready = false, failed = false;
  let state: RhythmState | null = null, painted = false;
  let current: MotionFrame | null = null, lead: Lead = "II";
  let iframe: HTMLIFrameElement | null = null, last = "";
  let delay = 0, timeout = 0;

  const visible = () => ready && mode !== "native" && (!dynamic || (painted && !!state));
  function updateLayer() {
    original.hidden = visible();
    holder.classList.toggle("is-ready", visible());
    holder.inert = !visible();
    modes.hidden = failed;
    modes.setAttribute("aria-busy",String(!visible() && mode !== "native" && (!dynamic || !!state)));
    items.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.layer === mode)));
  }
  function send() {
    if (!ready || mode === "native" || !iframe?.contentWindow || (dynamic && !state)) return;
    const t = dynamic ? state!.t : current ? link.time(current.index) : 0;
    const key = [t,mode,lead,slice?.view,slice?.offset,perfusion?.artery,perfusion?.layer,perfusion?.motion,perfusion?.reset].join("/");
    if (key === last) return;
    last = key;
    if (dynamic && state) {
      const {a,v,atrial,ventricular,pathway,av,branch,squeeze,kick} = state;
      iframe.contentWindow.postMessage({type:"mq:rhythm", mode, lead:atlasLead(lead),
        t,a,v,atrial,ventricular,pathway,av,branch,squeeze,kick,...(slice ? {slice} : {}),...(perfusion ? {perfusion} : {})}, "*");
      return;
    }
    iframe.contentWindow.postMessage({type:"mq:scene", t, mode, lead:atlasLead(lead)}, "*");
  }
  function release() {
    window.clearTimeout(delay);
    window.clearTimeout(timeout);
    delay = timeout = 0;
    iframe?.remove();
    iframe = null;
    ready = painted = false;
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
      lang:"es", ritmo:"normale", escena:dynamic ? "ritmo" : "caso", der:atlasLead(lead),
      aspetto:mode === "native" ? "spaccato" : mode,
      tema:document.documentElement.classList.contains("dark") ? "scuro" : "chiaro",
      t:String(!dynamic && current ? Math.round(link.time(current.index)) : 0),
    });
    if (dynamic) params.set("perfil",link.profile);
    iframe = document.createElement("iframe");
    iframe.id = "lm-scene";
    iframe.title = perfusion ? "Mapa coronario de MQ1995 vinculado al ECG. Arrastra para girar." : dynamic ? "Corazón de MQ1995 sincronizado con el ritmo del caso. Arrastra para girar." : "Corazón de MQ1995 ligado por fases. Arrastra para girar.";
    iframe.setAttribute("sandbox","allow-scripts");
    iframe.referrerPolicy = "no-referrer";
    iframe.src = "./atlas/visor.html#" + params;
    holder.append(iframe);
    timeout = window.setTimeout(fail,120000);
  }
  window.addEventListener("message", e => {
    if (!iframe || e.origin !== "null" || e.source !== iframe.contentWindow) return;
    if (e.data === "mq:ready" && !ready) {
      ready = true;
      if (dynamic) { send(); return; }
    } else if (e.data === "mq:painted" && dynamic && ready && !painted) {
      painted = true;
    } else {
      if (e.data === "mq:failed") fail();
      else if (e.data === "mq:back") {
        release();
        dialog.close();
      }
      return;
    }
    clearTimeout(timeout);
    iframe.dataset.ready = "true";
    updateLayer();
    changed();
  }, {signal:abort.signal});
  items.forEach(item => item.onclick = () => {
    mode = item.dataset.layer as typeof mode;
    if (mode === "native" && (!ready || (dynamic && !painted))) release();
    updateLayer();
    changed();
  });
  updateLayer();
  return {
    get active() { return visible(); },
    showSlice(next:EchoSlice|null) {
      slice=next;
      send();
    },
    showPerfusion(next:Perfusion) {
      perfusion = next;
      send();
    },
    get valves() { return visible() && mode === "valvole"; },
    get caption() {
      const inside=perfusion?.wall==="diffuse" && perfusion.layer==="wall";
      if (inside && mode==="native" && !failed) return "<span>Subendocardio · Visible en Corte</span>";
      if (inside && visible() && mode!=="spaccato") return `<span>MQ1995 · Subendocardio visible en Corte</span>${credits}`;
      if (visible()) return `<span>MQ1995 · ${perfusion ? "Anatomía y movimiento ilustrativos" : dynamic ? "Propagación y movimiento ilustrativos" : mode === "valvole" ? "Mecánica ilustrativa" : "Animación por fases"}</span>${credits}`;
      if (!failed && mode !== "native" && (!dynamic || state)) return `<span class="lm-loading-inline" role="status">Preparando ${perfusion ? "el mapa de MQ1995" : "el corte 3D"}…</span>`;
      return "";
    },
    update(frame:MotionFrame|null, selected:Lead, rhythm?:RhythmState) {
      const statusChanged = dynamic && !!state !== !!rhythm;
      state = rhythm ?? null;
      if (statusChanged) updateLayer();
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
