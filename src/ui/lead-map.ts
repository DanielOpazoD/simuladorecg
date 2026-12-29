import { LEADS, type Lead, type ECGCase, type Signal, type Measurement } from "../engine/types";
import { PRECORDIAL_LEADS } from "../engine/lead-registry";
import { esc, icon, options } from "./helpers";
import { openDialog } from "./dialog";
import { leadMapData, LIMB_ANGLES, type LimbLead } from "./lead-map-data";
import { animateVector, moveCursor, degrees, BIPOLAR, stripHtml, triangleSvg, wheelSvg, type Bipolar } from "./lead-map-figures";
import { mapCaption, mapLesson, type Challenge, type MapView } from "./lead-map-lesson";
import { thoraxSvg } from "./lead-map-thorax";

import { mountPlayer } from "./lead-map-player";
import { mountHeart } from "./lead-map-heart";
import { leadMotion, type MotionFrame } from "./lead-map-motion";
import { mountStudyAtlas, sourceToggle } from "./lead-map-atlas";

type View = MapView | "heart";
const views: Record<View, { label: string; symbol: string; leads: readonly Lead[] }> = {
  heart: { label: "Corazón", symbol: "heart", leads: LEADS },
  triangle: { label: "Einthoven", symbol: "triangle", leads: BIPOLAR },
  axis: { label: "Eje QRS", symbol: "axis", leads: Object.keys(LIMB_ANGLES) as LimbLead[] },
  chest: { label: "Precordiales", symbol: "pulse", leads: PRECORDIAL_LEADS },
};
const ids = Object.keys(views) as View[];

function challengeHtml(card: Challenge, answer?: number) {
  const solved = answer === card.correct;
  const response = answer === undefined ? "" : solved ? "Correcto. " : "Revisa la respuesta. ";
  return `<h3 tabindex="-1" class="lm-question">${card.prompt}</h3>
    ${answer === undefined ? `<div class="lm-answers">${card.options.map((option, i) =>
      `<button type="button" data-lm-answer="${i}">${option}</button>`).join("")}</div>`
      : `<p tabindex="-1" class="lm-response"><strong>${response}</strong>${card.why}</p>`}
    <button type="button" data-lm-return class="lm-text">${icon("chevron")}Volver a la explicación</button>`;
}

/** One snapshot of the current case. Navigating the map never edits the
 * generator, case, paper magnification, active calipers or answer state. */
export function openLeadMap(c: ECGCase, signal: Signal, measurement: Measurement | null, beat: number, title: string) {
  const data = leadMapData(c, signal, measurement, beat);
  const motion = data.strip ? leadMotion(c,signal,data.strip) : null;
  let view: View = "heart";
  const selected: Record<View,Lead> = { heart:"II", axis:"II", triangle:"II", chest:"V1" };
  const tabBar = ids.map(id => `<button type="button" role="tab" id="lm-tab-${id}" data-lm-view="${id}"
    aria-controls="lm-panel" tabindex="${id === view ? 0 : -1}" aria-selected="${id === view}">
    ${icon(views[id].symbol)}${views[id].label}</button>`).join("");
  openDialog(`${icon("compass")}Explorar el latido`,
    `<section id="lead-map"><div class="lm-tabs" role="tablist" aria-label="Vistas del latido">${tabBar}</div>
    <div role="tabpanel" id="lm-panel" aria-labelledby="lm-tab-heart">
      <figure class="lm-diagram">
        <div class="lm-anatomy"><canvas class="lm-heart" tabindex="0" aria-label="Corazón en tres dimensiones. Arrastra o usa las flechas para girar."></canvas>
          <div class="lm-orbit"><span class="lm-heart-hint">Cargando anatomía…</span><button type="button" aria-label="Centrar corazón" title="Centrar corazón" data-heart-center>${icon("reset")}</button></div>
        </div>
        <div class="lm-geometry"></div>
        <figcaption class="lm-legend"></figcaption>
      </figure>
      <div class="lm-reading"><div class="lm-selection"></div><div class="lm-strip"></div>
        <div class="lm-player"></div><div class="lm-note"></div></div>
    </div>
    <span class="sr-only" aria-live="polite" id="lm-live"></span></section>`,
    `<span class="lm-case" title="${esc(title)}">${esc(title)}</span>${sourceToggle}`);

  const map = document.getElementById("lead-map")!;
  const get = <T extends HTMLElement = HTMLElement>(selector:string) => map.querySelector<T>(selector)!;
  const panel = get("#lm-panel"), dialog = map.closest("dialog")!;
  const geometry = get(".lm-geometry"), anatomy = get(".lm-anatomy"), caption = get(".lm-legend");
  const note = get(".lm-note"), strip = get(".lm-strip"), selection = get(".lm-selection");
  const heart = mountHeart(anatomy, !!motion?.mechanical);
  const player = motion?.frames.length ? mountPlayer(get(".lm-player"), motion, paint) : null;
  const disposeAtlas = mountStudyAtlas(map, c, () => {
    player?.pause();
    return { lead: selected[view], view };
  });
  const mv = (x:number) => (Math.abs(x) < .005 ? 0 : x).toFixed(2).replace(".",",").replace("-","−");
  let lastPhase = "";
  let warning = "";

  function explain(frame: MotionFrame | null) {
    const lead = selected[view];
    const lesson = view === "heart" ? null : mapLesson(view,lead,data);
    let heading = lesson?.heading ?? "De la señal al movimiento";
    let guide = lesson?.guide ?? (player
      ? "Arrastra sobre el trazado o elige una fase. El tiempo se mide desde el inicio del QRS."
      : "Puedes girar el corazón y explorar la posición de los electrodos en Precordiales.");
    if (frame) {
      heading = frame.phase;
      if (view === "triangle") guide = "Las barras siguen las proyecciones del vector instantáneo. En cada muestra se cumple II = I + III.";
      else if (view === "axis") guide = "La flecha móvil estima la dirección instantánea con I y II." +
        (data.axis === null ? " En este caso no hay un eje medio de referencia." : " La flecha tenue indica el eje medio de referencia.");
      else if (view === "chest") guide = "El punto cambia de tamaño con el voltaje absoluto de la derivación. Mira el trazado para reconocer el signo.";
      else if (frame.phase === "QRS") guide = motion?.mechanical
        ? "El frente amarillo recorre los ventrículos. En verde queda la zona activada. La contracción empieza después de la activación eléctrica."
        : "El color representa la despolarización ventricular durante el QRS. La secuencia regional depende del origen y la conducción del impulso.";
      else guide = frame.message;
    }
    const extra = lesson?.challenge && !frame ? `<button type="button" class="lm-text" data-lm-test>Ponlo a prueba${icon("chevron")}</button>` : "";
    note.innerHTML = `<h3>${heading}</h3><p>${guide}</p>${warning ? `<p class="lm-caution">${esc(warning)}</p>` : ""}${extra}`;
    get("#lm-live").textContent = `Derivación ${lead}. ${heading}. ${warning}`;
  }

  // The clock is shared by all projections. Preserve the original trace path,
  // focusable poles and the 3D scene while moving the sample cursor.
  function paint(frame: MotionFrame | null) {
    const lead = selected[view];
    const wave = strip.querySelector<SVGSVGElement>(".lm-wave");
    if (wave && data.strip) moveCursor(wave,data.strip,lead,frame);
    const phase = frame ? frame.message : "summary";
    if (phase !== lastPhase) {
      lastPhase = phase;
      explain(frame);
    }
    if (view === "heart") {
      heart.update(frame);
      return;
    }
    if (view === "chest") {
      if (!data.strip) return;
      const row = data.strip.leads[lead];
      const level = frame ? Math.abs(row.samples[frame.index]-row.baseline)/data.strip.maxMv : 0;
      const dot = geometry.querySelector(".lm-figure [aria-pressed=true] .lm-electrode")!;
      dot.setAttribute("r", String(7+8*level));
      return;
    }
    animateVector(geometry.querySelector("svg")!,lead,frame);
    if (!frame || !data.strip) caption.innerHTML = mapCaption(view,lead,data);
    else if (view === "triangle") {
      caption.textContent = BIPOLAR.map(key=>{
        const row = data.strip!.leads[key];
        return `${key} ${mv(row.samples[frame.index]-row.baseline)}`;
      }).join(" · ") + " mV";
    } else {
      const ref = data.axis === null ? "—" : degrees(data.axis);
      caption.textContent = `Eje ${ref} · Vector ahora ${frame.angle === null ? "—" : degrees(frame.angle)}`;
    }
  }

  function setStrip() {
    const lead = selected[view];
    warning = [data.caution, c.view.cabrera && lead === "aVR"
      ? "Aquí se muestra aVR convencional. En el papel de Cabrera aparece invertida (−aVR)." : null].filter(Boolean).join(" ");
    strip.innerHTML = data.strip ? stripHtml(data.strip,lead) : "";
    lastPhase = "";
    paint(player?.current ?? null);
  }
  function render() {
    const lead = selected[view];
    panel.setAttribute("aria-labelledby","lm-tab-"+view);
    anatomy.hidden = view !== "heart";
    geometry.hidden = view === "heart";
    if (view === "heart") {
      geometry.replaceChildren();
      caption.innerHTML = `<span>${motion?.mechanical ? "Activación y contracción ilustrativas" : motion ? "Solo activación ilustrativa" : "Anatomía de referencia"}</span>
        <a href="./anatomy/README.md" target="_blank" rel="noopener" aria-label="Fuente de la anatomía 3D y límites del modelo" title="Rodero y cols. · CC BY 4.0">${icon("info")}</a>`;
      selection.innerHTML = `<h3>Derivación</h3><select aria-label="Derivación del latido" id="lm-heart-lead">${options([...LEADS],lead)}</select>`;
    } else {
      geometry.innerHTML = view === "axis" ? wheelSvg(data.axis,lead as LimbLead)
        : view === "triangle" ? triangleSvg(data.axis,lead as Bipolar) : thoraxSvg(lead);
      caption.innerHTML = mapCaption(view,lead,data);
      selection.innerHTML = `<h3>Derivación ${lead}</h3>
        <div class="lm-choices" role="group" aria-label="Derivación">${views[view].leads.map(l =>
          `<button type="button" data-map-lead="${l}" aria-pressed="${l === lead}">${l}</button>`).join("")}</div>`;
    }
    setStrip();
  }

  function syncLead(lead:Lead) {
    selected.heart = lead;
    for (const key of ids) if (views[key].leads.includes(lead)) selected[key] = lead;
  }
  // The waveform and slider use the same sample index. Capture on the strip
  // so dragging past either edge still reaches the first or last sample.
  function scrub(event: PointerEvent) {
    const wave = strip.querySelector(".lm-wave");
    if (!wave || !player || !motion) return;
    const { left, width } = wave.getBoundingClientRect();
    if (width > 0) player.seek((event.clientX - left) / width * (motion.frames.length - 1));
  }
  strip.addEventListener("pointerdown", e => {
    if (e.button || !e.isPrimary || !(e.target as Element).closest(".lm-wave")) return;
    strip.setPointerCapture(e.pointerId);
    scrub(e);
  });
  strip.addEventListener("pointermove", e => {
    if (strip.hasPointerCapture(e.pointerId)) scrub(e);
  });
  map.addEventListener("change",e=>{
    const input = e.target as HTMLSelectElement;
    if (input.id !== "lm-heart-lead") return;
    syncLead(input.value as Lead);
    setStrip();
  });
  function choose(target: Element, focus: boolean) {
    const lead = target.getAttribute("data-map-lead") as Lead;
    if (!views[view].leads.includes(lead)) return;
    syncLead(lead);
    render();
    if (focus) {
      const tag = target.matches("g") ? "g" : "button";
      panel.querySelector<HTMLElement>(`${tag}[data-map-lead="${lead}"]`)?.focus({ preventScroll: true });
    }
  }
  map.addEventListener("keydown", e => {
    const point = (e.target as Element).closest("g[data-map-lead]");
    if (!point || !["Enter"," "].includes(e.key)) return;
    e.preventDefault();
    if (!e.repeat) choose(point, true);
  });
  map.addEventListener("click", e => {
    const target = e.target as Element;
    const tab = target.closest<HTMLButtonElement>("[data-lm-view]");
    if (tab) {
      view = tab.dataset.lmView as View;
      for (const button of map.querySelectorAll<HTMLButtonElement>("[data-lm-view]")) {
        button.setAttribute("aria-selected", String(button === tab));
        button.tabIndex = button === tab ? 0 : -1;
      }
      render();
      dialog.scrollTop = 0;
      return;
    }
    const point = target.closest("[data-map-lead]");
    if (point) return choose(point, point.matches(":focus-visible") || !e.detail);
    if (target.closest("[data-lm-return]")) {
      render();
      panel.querySelector<HTMLElement>("[data-lm-test]")?.focus();
      return;
    }
    const button = target.closest<HTMLButtonElement>("[data-lm-test],[data-lm-answer]");
    if (!button || view === "heart") return;
    const question = mapLesson(view,selected[view],data).challenge;
    if (!question) return;
    const answer = button.dataset.lmAnswer;
    player?.pause();
    note.innerHTML = challengeHtml(question,answer === undefined ? undefined : Number(answer));
    note.querySelector<HTMLElement>(answer === undefined ? ".lm-question" : ".lm-response")!.focus();
  });
  render();
  dialog.scrollTop = 0;
  // Drop both hidden answers and the captured signal on dismissal.
  dialog.addEventListener("close", () => { disposeAtlas(); player?.dispose(); heart.dispose(); map.remove(); }, { once:true });
}
