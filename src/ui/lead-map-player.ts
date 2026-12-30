import { esc, icon, options } from "./helpers";
import type { CoronaryMap } from "./coronary-case";
import type { LeadMotion, MotionFrame } from "./lead-map-motion";
import "./lead-map-player.css";

function elapsed(ms: number) {
  const n = Math.round(ms);
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)} ms`;
}

/** The map owns the trace and the cursor. This control only selects samples. */
export function mountPlayer(host: HTMLElement, motion: LeadMotion, onChange: (frame: MotionFrame | null) => void) {
  const { frames, stops, fs } = motion, end = frames.length - 1;
  if (end < 0) return { current: null, pause() {}, seek(_index: number) {}, setLandmarks(_map?:CoronaryMap) {}, dispose() {} };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const controller = new AbortController(), events = { signal: controller.signal };
  const dialog = host.closest("dialog");
  host.innerHTML = `<div class="lm-transport" role="group" aria-label="Recorrido del latido">
    <button type="button" data-lm-play></button>
    <input id="lm-time" type="range" min="0" max="${end}" step="1" value="0"
      aria-label="Tiempo desde el inicio del QRS" aria-valuetext="Resumen del latido">
    <output for="lm-time" aria-live="off">— ms</output>
    <select data-lm-speed aria-label="Velocidad de reproducción" title="Velocidad de reproducción">
      ${options([[.125, "⅛×"], [.25, "¼×"], [.5, "½×"], [1, "1×"]], motion.slowRate)}
    </select>
    <button type="button" data-lm-reset aria-label="Volver al resumen" title="Volver al resumen" disabled>${icon("reset")}</button>
  </div>
  <div class="lm-phases" role="group" aria-label="Ir a una fase del latido">
    ${stops.map(stop => `<button type="button" data-lm-phase="${stop.index}" aria-pressed="false">${esc(stop.label)}</button>`).join("")}
  </div>`;
  const play = host.querySelector<HTMLButtonElement>("[data-lm-play]")!;
  const reset = host.querySelector<HTMLButtonElement>("[data-lm-reset]")!;
  const slider = host.querySelector<HTMLInputElement>("#lm-time")!;
  const clock = host.querySelector<HTMLOutputElement>("output")!;
  const speed = host.querySelector<HTMLSelectElement>("[data-lm-speed]")!;
  const phases = host.querySelector<HTMLElement>(".lm-phases")!;
  let landmarks:CoronaryMap | undefined;
  let current: MotionFrame | null = null;
  let raf: number | null = null, position = 0, last = 0;

  function show(frame: MotionFrame | null) {
    if (current === frame || controller.signal.aborted) return;
    const previous = current;
    current = frame;
    slider.valueAsNumber = frame?.index ?? 0;
    slider.style.setProperty("--lm-progress", (100 * slider.valueAsNumber / end) + "%");
    clock.value = frame ? elapsed(frame.ms) : "— ms";
    slider.setAttribute("aria-valuetext", frame ? `${frame.phase}, ${clock.value}` : "Resumen del latido");
    if (landmarks || frame?.phase !== previous?.phase) reflectPhase();
    onChange(frame);
  }

  function reflectPhase() {
    phases.querySelectorAll<HTMLButtonElement>("button").forEach((button,i) => {
      const active = landmarks ? landmarks.stops[i].index === current?.index : stops[i].label === current?.phase;
      if (button.getAttribute("aria-pressed") !== String(active)) button.setAttribute("aria-pressed",String(active));
    });
    reset.disabled = !current;
  }

  function setLandmarks(map?:CoronaryMap) {
    if (landmarks===map) return;
    landmarks=map;
    phases.innerHTML = (map?.stops ?? stops).map(stop =>
      `<button type="button" data-lm-phase="${stop.index}">${esc(stop.label)}</button>`).join("");
    reset.title = map ? "Volver al hallazgo" : "Volver al resumen";
    reset.setAttribute("aria-label",reset.title);
    reflectPhase();
  }

  function updatePlay() {
    const playing = raf !== null;
    play.disabled = reduced.matches;
    play.title = reduced.matches ? "Movimiento reducido. Usa el control de tiempo."
      : playing ? "Pausar el latido" : "Reproducir el latido";
    play.setAttribute("aria-label", play.title);
    play.setAttribute("aria-pressed", String(playing));
    play.innerHTML = icon(playing ? "pause" : "play");
  }

  function pause() {
    if (raf === null) return;
    cancelAnimationFrame(raf);
    raf = null;
    updatePlay();
  }

  function seek(index: number) {
    if (!Number.isFinite(index)) return;
    pause();
    show(frames[Math.max(0, Math.min(end, Math.round(index)))]);
  }

  function tick(now: number) {
    if (raf === null) return;
    if (!host.isConnected || dialog?.open === false || document.hidden || reduced.matches) return pause();
    // Keep fractional samples between paints, especially at the slowest speed.
    const elapsed = Math.max(0, now - last) * Number(speed.value);
    // With slow software WebGL a single frame may span the entire beat.
    // For the paired echo, keep at least six steps per 200 ms rise. Slow
    // all three views together rather than dropping a mechanical phase.
    const step = host.closest("[data-eco]") ? Math.min(32, elapsed) : elapsed;
    position += step * fs / 1000;
    last = Math.max(last, now);
    if (position >= end) return seek(end);
    raf = requestAnimationFrame(tick);
    show(frames[Math.floor(position)]);
  }

  play.addEventListener("click", () => {
    if (raf !== null || reduced.matches) return pause();
    position = current && current.index < end ? current.index : 0;
    last = performance.now();
    raf = requestAnimationFrame(tick);
    updatePlay();
    show(frames[position]);
  }, events);
  slider.addEventListener("pointerdown", pause, events);
  slider.addEventListener("input", () => seek(slider.valueAsNumber), events);
  // In summary mode the slider already sits at 0. Selecting that first
  // sample explicitly doesn't trigger a native input event.
  slider.addEventListener("click", () => { if (!current) seek(slider.valueAsNumber); }, events);
  slider.addEventListener("keydown", e => { if (!current && e.key === "Home") seek(0); }, events);
  phases.addEventListener("click",event=>{
    const button=(event.target as Element).closest<HTMLButtonElement>("[data-lm-phase]");
    if (button) seek(Number(button.dataset.lmPhase));
  },events);
  reset.addEventListener("click", () => { if (landmarks) return seek(landmarks.focus); pause(); show(null); }, events);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); }, events);
  dialog?.addEventListener("close", pause, events);
  reduced.addEventListener("change", () => { pause(); updatePlay(); }, events);
  updatePlay();
  return {
    pause, seek, setLandmarks,
    get current() { return current; },
    dispose() { pause(); controller.abort(); host.replaceChildren(); },
  };
}
