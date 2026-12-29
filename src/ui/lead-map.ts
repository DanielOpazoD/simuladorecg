import { LEADS, type Lead, type ECGCase, type Signal, type Measurement } from "../engine/types";
import { PRECORDIAL_LEADS } from "../engine/lead-registry";
import { esc, icon, options } from "./helpers";
import { openDialog } from "./dialog";
import { leadMapData, LIMB_ANGLES, type LimbLead } from "./lead-map-data";
import { animateVector, moveCursor, degrees, BIPOLAR, stripHtml, mountReel, triangleSvg, wheelSvg, type Bipolar } from "./lead-map-figures";
import { mapCaption, mapLesson, type Challenge, type MapView } from "./lead-map-lesson";
import { thoraxSvg } from "./lead-map-thorax";

import type { EchoView } from "./teaching-echo";
import type { RegionalMotion } from "./wall-motion";
import { coronaryCase } from "./coronary-case";
import { mountCoronary } from "./coronary-view";
import { phaseLink } from "./lead-map-sync";
import { rhythmClock, type RhythmState } from "./rhythm-clock";
import { rhythmCase } from "./rhythm-reading";
import { mountRhythm } from "./rhythm-strip";
import { mountScene } from "./lead-map-scene";
import { pairLesson, suggestedPeer } from "./lead-map-pair";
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
export function openLeadMap(c: ECGCase, signal: Signal, measurement: Measurement | null, beat: number, title: string,
    entry: { lead?: Lead; pair?: Lead; example?: RegionalMotion; echo?: EchoView; time?: number; focus?: "before"|"after"|"j" } = {}) {
  const data = leadMapData(c, signal, measurement, beat, entry.time);
  const territory = coronaryCase(c,signal,data.strip,entry.example);
  const hasRhythm = rhythmCase(c);
  const clock = hasRhythm || territory ? rhythmClock(c,signal,!!territory?.initial.motion) : null;
  let sequence = hasRhythm && !territory && (!entry.focus || !data.strip);
  const motion = data.strip ? leadMotion(c,signal,data.strip) : null;
  // Eco is a paired presentation of the heart, with the same lead, scene
  // and time cursor. Keep the atlas and the other projections unchanged.
  const {heart:heartTab, ...projections}=views;
  const tabs={heart:heartTab, ...(territory?.initial.motion ? {echo:{label:"Eco",symbol:"echo"}} : {}), ...projections};
  let echo=!!(territory?.initial.motion && entry.echo);
  let view: View = "heart";
  const selected: Record<View,Lead> = { heart:"II", axis:"II", triangle:"II", chest:"V1" };
  let peer: Lead | undefined;
  syncLead(entry.lead ?? territory?.info.pair[0] ?? "II");
  peer = data.strip && entry.pair !== selected.heart ? entry.pair : undefined;
  let challenge: Challenge | null = null;
  let asking = false;
  const firstTab=echo?"echo":view;
  const tabBar = Object.entries(tabs).map(([id,tab]) => `<button type="button" role="tab" id="lm-tab-${id}" data-lm-view="${id}"
    aria-controls="lm-panel" tabindex="${id === firstTab ? 0 : -1}" aria-selected="${id === firstTab}">
    ${icon(tab.symbol)}${tab.label}</button>`).join("");
  openDialog(`${icon("compass")}${territory ? "Mapa coronario" : clock ? "Explorar el ritmo" : "Explorar el latido"}`,
    `<section id="lead-map"><div class="lm-nav">
      <div class="lm-tabs" role="tablist" id="lm-tabs" aria-label="Vistas del latido">${tabBar}</div>
      <button type="button" data-lm-maps aria-controls="lm-tabs" aria-expanded="false">Otros mapas ${icon("chevron")}</button>
      <button type="button" data-lm-options aria-expanded="false" aria-controls="lm-panel" aria-label="Opciones" title="Ampliación, capas, fases y velocidades">${icon("settings")}<span>Opciones</span></button>
    </div>
    <div role="tabpanel" id="lm-panel" aria-labelledby="lm-tab-heart">
      <figure class="lm-diagram">
        ${territory ? '<div class="co-key" hidden></div>' : ""}
        <div class="lm-anatomy"><div class="lm-native"><canvas class="lm-heart" tabindex="0" aria-label="Corazón en tres dimensiones. Arrastra o usa las flechas para girar."></canvas>
          <div class="lm-orbit"><span class="lm-heart-hint">Cargando anatomía…</span><button type="button" aria-label="Centrar corazón" title="Centrar corazón" data-heart-center>${icon("reset")}</button></div></div>
        </div>
        <div class="lm-geometry"></div>
        <figcaption class="lm-legend"></figcaption>
      </figure>
      <div class="lm-reading"><div class="lm-selection"></div><div class="rh-reading" hidden></div><div class="lm-strip"></div>
        <div class="lm-player"></div><div class="lm-note"></div></div>
    </div>
    ${data.strip || clock ? '<div class="lm-reel" role="group" aria-label="Doce derivaciones simultáneas a escala común"></div>' : ""}
    <span class="sr-only" aria-live="polite" id="lm-live"></span></section>`,
    `<span class="lm-case" title="${esc(title)}">${esc(title)}</span>${sourceToggle}`);

  const map = document.getElementById("lead-map")!;
  const get = <T extends HTMLElement = HTMLElement>(selector:string) => map.querySelector<T>(selector)!;
  const panel = get("#lm-panel"), dialog = map.closest("dialog")!;
  const geometry = get(".lm-geometry"), anatomy = get(".lm-anatomy"), caption = get(".lm-legend");
  const note = get(".lm-note"), strip = get(".lm-strip"), selection = get(".lm-selection");
  const heart = mountHeart(anatomy, !!motion?.mechanical);
  const player = motion?.frames.length ? mountPlayer(get(".lm-player"), motion, paint) : null;
  const maps = get<HTMLButtonElement>("[data-lm-maps]");
  const optionsButton = get<HTMLButtonElement>("[data-lm-options]");
  function syncTabs(expanded:boolean) {
    maps.setAttribute("aria-expanded",String(expanded));
    for (const id of ["triangle","axis","chest"]) get(`#lm-tab-${id}`).hidden = !expanded && view !== id;
  }
  maps.onclick = () => {
    const expand = maps.getAttribute("aria-expanded") !== "true";
    syncTabs(expand);
    if (expand) get<HTMLElement>(".lm-tabs [aria-selected=true]").focus();
  };
  syncTabs(false);
  const reelHost = get(".lm-reel");
  let reel: ReturnType<typeof mountReel> | null = null;
  const rhythm = clock && hasRhythm ? mountRhythm(get(".rh-reading"),reelHost,c,signal,clock,entry.time,paintRhythm) : null;
  function displayOptions(expanded:boolean) {
    optionsButton.setAttribute("aria-expanded",String(expanded));
    map.toggleAttribute("data-options",expanded);
    for (const select of map.querySelectorAll<HTMLSelectElement>(".lm-transport select")) {
      const slow = select.matches("[data-lm-speed]") ? motion?.slowRate : .5;
      for (const option of select.options) {
        const rate = Number(option.value);
        option.hidden = !expanded && !option.selected && rate !== 1 && rate !== slow;
        if (rate === slow || rate === 1) {
          const name = rate === 1 ? "Normal" : "Lenta";
          option.text = expanded ? `${name} · ${rate.toLocaleString("es")}×` : name;
        }
      }
    }
  }
  displayOptions(false);
  optionsButton.onclick = () => displayOptions(!map.hasAttribute("data-options"));
  const inRhythm = () => view === "heart" && sequence && !!rhythm;
  const link = clock ?? (data.strip && player ? phaseLink(c,signal,data.strip) : null);
  const scene = link && mountScene(anatomy,link,() => {
    if (view !== "heart") return;
    heartCaption();
    if (!asking) lastPhase = "";
    paint(player?.current ?? null);
  },territory?.initial);
  const coronary = territory && data.strip && clock && mountCoronary(map,territory,data.strip,clock,i=>player?.seek(i),next=>{
    heart.setPerfusion(next);
    scene?.showPerfusion(next);
  },entry.echo,slice=>{
    heart.setSlice(slice);
    scene?.showSlice(slice);
  });
  const disposeAtlas = mountStudyAtlas(map, c, () => {
    player?.pause();
    rhythm?.pause();
    scene?.suspend();
    return { lead: selected[view], view };
  },() => {
    if (view === "heart") heartCaption();
    if (!asking) lastPhase = "";
    paint(player?.current ?? null);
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
      else if (frame.phase === "QRS") {
        heading = "Despolarización ventricular";
        guide = motion?.mechanical
          ? "La activación eléctrica precede a la contracción. Sigue el QRS en varias derivaciones y compara el sentido de sus deflexiones."
          : "El QRS refleja la activación ventricular. Compara su forma entre derivaciones sin cambiar el instante del registro.";
      }
      else guide = frame.message;
    }
    if (view === "heart" && frame && scene?.active && !clock) {
      if (scene.valves) {
        heading = "Actividad eléctrica y mecánica";
        guide = "La contracción sigue a la activación eléctrica. La apertura y el cierre valvular ilustran el ciclo de referencia.";
      } else if (frame.phase === "QRS") {
        heading = "Despolarización ventricular";
        guide = "El QRS refleja la activación de los ventrículos. Mueve el cursor por la franja verde para seguir el frente eléctrico.";
      } else if (frame.phase === "ST–T") {
        heading = "Repolarización ventricular";
        guide = "El punto J marca el final del QRS. Sigue el segmento ST hasta la onda T y observa la recuperación eléctrica.";
      } else if (frame.phase === "Antes del QRS" && frame.atrial > 0) {
        heading = "Activación auricular y conducción AV";
        guide = "La P refleja la despolarización auricular. El PR llega desde su inicio hasta el comienzo del QRS.";
      }
    }
    if (view === "heart" && data.strip && frame?.index === data.strip.qrsEnd && !scene?.valves) {
      heading = "Punto J del modelo";
      guide = "Aquí termina el QRS y empieza el segmento ST. Compara su nivel con la línea de referencia previa al QRS.";
    }
    challenge = !frame ? lesson?.challenge ?? null : null;
    const pair = view === "heart" && peer && data.strip ?
      pairLesson(data.strip,lead,peer,frame?.index ?? -1) : null;
    if (pair) {
      ({heading,guide,challenge} = pair);
      // Avoid replacing a focused test button or announcing every sample.
      if (note.hasAttribute("data-pair") && !asking) {
        const title = note.querySelector("h3")!, text = note.querySelector("p")!;
        if (title.textContent !== heading) title.textContent = heading;
        if (text.textContent !== guide) text.textContent = guide;
        return;
      }
    }
    note.toggleAttribute("data-pair", !!pair);
    const extra = challenge ? `<button type="button" class="lm-text" data-lm-test>Ponlo a prueba${icon("chevron")}</button>` : "";
    note.innerHTML = `<h3>${heading}</h3><p>${guide}</p>${warning ? `<p class="lm-caution">${esc(warning)}</p>` : ""}${extra}`;
    get("#lm-live").textContent = `Derivación ${lead}. ${peer && pair ? "Comparada con "+peer : heading}. ${warning}`;
  }

  function paintRhythm(state:RhythmState) {
    scene?.update(null,selected.heart,state);
    if (!scene?.active) heart.updateRhythm(state);
  }

  function heartCaption() {
    caption.innerHTML = scene?.caption || `<span>${clock || motion?.mechanical ? "Activación y contracción ilustrativas" : motion ? "Solo activación ilustrativa" : "Anatomía de referencia"}</span>
        <a href="./anatomy/README.md" download aria-label="Descargar la fuente y los límites del esquema anatómico" title="Rodero y cols. · CC BY 4.0">${icon("info")}</a>`;
  }

  // The clock is shared by all projections. Preserve the original trace path,
  // focusable poles and the 3D scene while moving the sample cursor.
  function paint(frame: MotionFrame | null) {
    if (rhythm && inRhythm()) return paintRhythm(rhythm.current);
    const lead = selected[view];
    const wave = strip.querySelector<SVGSVGElement>(".lm-wave");
    const other = view === "heart" ? peer : undefined;
    if (wave && data.strip) moveCursor(wave,data.strip,lead,frame,other);
    reel?.move(frame);
    const phase = frame ? [frame.message,frame.atrial > 0,frame.index === data.strip?.qrsEnd].join("/") : "summary";
    if (coronary && view === "heart") coronary.reflect(frame);
    else if (!asking && (phase !== lastPhase || other)) {
      lastPhase = phase;
      explain(frame);
    }
    if (view === "heart") {
      if (clock && frame) {
        const wasActive = scene?.active;
        paintRhythm(clock.at(Math.round(frame.time*signal.fs)));
        if (!wasActive && scene?.active) heartCaption();
        return;
      }
      scene?.update(frame,lead);
      if (clock) heartCaption();
      if (!scene?.active) heart.update(frame);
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
    const other = view === "heart" ? peer : undefined;
    asking = false;
    note.removeAttribute("data-pair");
    warning = [data.caution, c.view.cabrera && (lead === "aVR" || other === "aVR")
      ? "Aquí se muestra aVR convencional. En el papel de Cabrera aparece invertida (−aVR)." : null].filter(Boolean).join(" ");
    const active = inRhythm();
    const showRegion = view === "heart" && !!territory;
    player?.setLandmarks(showRegion && !active ? territory! : undefined);
    get(".rh-reading").hidden = !active;
    get(".lm-player").hidden = strip.hidden = note.hidden = active;
    if (rhythm && active) {
      player?.pause();
      reel = null;
      const alert = [data.reversed && "Electrodos de los brazos invertidos.",
        c.view.cabrera && (lead === "aVR" || other === "aVR") && "aVR convencional. En Cabrera se muestra −aVR."].filter(Boolean).join(" ");
      rhythm.select(lead,other,alert);
      coronary?.select(true,true,lead,other,alert);
      heartCaption();
      get("#lm-live").textContent = "Ritmo en "+lead+(other?" y "+other:"")+". "+alert;
      return;
    }
    rhythm?.invalidate();
    if (data.strip && !reel) reel = mountReel(reelHost,data.strip);
    else if (!data.strip && reelHost) reelHost.replaceChildren();
    reel?.select(lead,other);
    strip.innerHTML = data.strip ? stripHtml(data.strip,lead,other) : "";
    if (coronary && territory) {
      const cautions=[territory.alert, c.view.cabrera && (lead === "aVR" || other === "aVR") && "aVR convencional. En Cabrera se muestra −aVR."].filter(Boolean).join(" ");
      coronary.select(showRegion,false,lead,other,cautions);
      if (showRegion && !player?.current && player) player.seek(territory.focus);
    }
    lastPhase = "";
    paint(player?.current ?? null);
  }
  function render() {
    const lead = selected[view];
    map.toggleAttribute("data-eco",echo);
    panel.setAttribute("aria-labelledby","lm-tab-"+(echo?"echo":view));
    anatomy.hidden = view !== "heart";
    geometry.hidden = view === "heart";
    if (view === "heart") {
      geometry.replaceChildren();
      heartCaption();
      const compare = data.strip || inRhythm() ? `<button type="button" data-lm-compare aria-label="${peer ? "Ver una derivación" : "Comparar derivaciones"}" title="${peer ? "Ver una derivación" : "Comparar derivaciones"}">
        ${icon("compareLeads")}${peer ? "Una derivación" : "Comparar"}</button>` : "";
      const scale = rhythm && player ? `<div class="rh-toggle" role="group" aria-label="Extensión de la tira">
        <button type="button" data-rh-view="sequence" aria-pressed="${sequence}">Ritmo</button>
        <button type="button" data-rh-view="beat" aria-pressed="${!sequence}" title="Latido representativo del caso">Latido</button>
      </div>` : "";
      selection.innerHTML = `${scale}<div class="lm-select-row">
        ${!peer && !scale ? '<label for="lm-heart-lead">Derivación</label>' : ""}
        <select aria-label="Derivación del latido" id="lm-heart-lead">${options([...LEADS],lead)}</select>
        ${peer ? `<span>y</span><select id="lm-peer" aria-label="Segunda derivación">${options(LEADS.filter(key=>key!==lead),peer)}</select>` : ""}
        </div>${compare}`;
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
    if (lead === peer) peer = selected.heart;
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
    if (input.id === "lm-peer") {
      peer = input.value as Lead;
      setStrip();
    } else if (input.id === "lm-heart-lead") {
      syncLead(input.value as Lead);
      if (peer) {
        const other = get<HTMLSelectElement>("#lm-peer");
        other.innerHTML = options(LEADS.filter(l=>l!==selected.heart),peer);
      }
      setStrip();
    }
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
    const toggle = target.closest<HTMLButtonElement>("[data-rh-view]");
    if (toggle) {
      const choice = toggle.dataset.rhView;
      sequence = choice === "sequence";
      render();
      get('[data-rh-view="'+choice+'"]').focus({preventScroll:true});
      return;
    }
    if (target.closest("[data-lm-compare]") && (data.strip || inRhythm())) {
      peer = peer ? undefined : territory?.peer(selected.heart) ?? suggestedPeer(selected.heart);
      render();
      get("[data-lm-compare]").focus({preventScroll:true});
      return;
    }
    const mini = target.closest<HTMLButtonElement>("[data-reel]");
    if (mini) {
      const lead = mini.dataset.reel as Lead;
      syncLead(lead);
      if (views[view].leads.includes(lead)) render();
      else get("#lm-tab-heart").click();
      if (matchMedia("(max-width:47rem)").matches) (inRhythm() ? get(".rh-reading") : strip).scrollIntoView({block:"nearest"});
      return;
    }
    const tab = target.closest<HTMLButtonElement>("[data-lm-view]");
    if (tab) {
      player?.pause();
      echo=tab.dataset.lmView==="echo";
      view = echo ? "heart" : tab.dataset.lmView as View;
      for (const button of map.querySelectorAll<HTMLButtonElement>("[data-lm-view]")) {
        button.setAttribute("aria-selected", String(button === tab));
        button.tabIndex = button === tab ? 0 : -1;
      }
      syncTabs(view !== "heart" && maps.getAttribute("aria-expanded")==="true");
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
    if (!button || !challenge) return;
    asking = true;
    const question = challenge;
    const answer = button.dataset.lmAnswer;
    player?.pause();
    note.innerHTML = challengeHtml(question,answer === undefined ? undefined : Number(answer));
    note.querySelector<HTMLElement>(answer === undefined ? ".lm-question" : ".lm-response")!.focus();
  });
  render();
  if (player && data.strip && motion) {
    const requested = entry.time === undefined ? -1 : Math.round((entry.time - data.strip.start) * data.strip.fs);
    const stop = motion.stops[entry.focus === "before" ? 0 : entry.focus === "after" ? 2 : 1] ?? motion.stops[1];
    const focus = entry.example && coronary?.peak!==undefined ? coronary.peak : territory?.focus;
    const target = entry.focus === "j" ? data.strip.qrsEnd : !entry.focus && focus!==undefined ? focus : stop.index;
    player.seek(requested >= 0 && requested < motion.frames.length ? requested : target);
  }
  dialog.scrollTop = 0;
  // Drop both hidden answers and the captured signal on dismissal.
  dialog.addEventListener("close", () => { disposeAtlas(); scene?.dispose(); rhythm?.dispose(); player?.dispose(); heart.dispose(); map.remove(); }, { once:true });
}
