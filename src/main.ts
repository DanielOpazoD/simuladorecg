import { applyTheme, currentTheme, readTheme } from "./ui/theme";
import { acquisitionDescription, readAcquisitionPreference, saveAcquisitionPreference } from "./ui/acquisition-preference";
import { aboutDialogHtml, keyboardHelpHtml } from "./ui/about-dialog";
import "./style.css";
import "./ui/reading-interactions.css";
import "./ui/measurement-presentation.css";
import { findingTarget } from "./ui/reading-focus";
import { readingOverlay } from "./ui/reading-overlay";
import { renderAutomaticIntervals } from "./ui/automatic-intervals";
import { echoFromQuery } from "./ui/echo-view";
import { motionFromQuery } from "./ui/wall-motion";
import { coronaryPlan, coronaryCase } from "./ui/coronary-case";
import { echoPlane } from "./ui/echo-planes";
import { leadMapData } from "./ui/lead-map-data";
import { showQrs } from "./ui/qrs-visual";
import { openLeadMap } from "./ui/lead-map";
import { mountLeadExplorer, type LensMode } from "./ui/lead-explorer";
import { presetTitle } from "./presets/nomenclature";
import { APP_VERSION } from "./ui/version";
import { catalogGroup, familyLabel } from "./ui/catalog-presentation";
import { omiSheetHtml, omiReferencesHtml } from "./ui/omi-sheet";
import { briefReadingHtml } from "./ui/brief-reading";
import { structuredDescription, type DescriptionInfo, type StructuredDescription } from "./ui/structured-description";
import { educationalReadingDetail } from "./ui/educational-reading";
import { adjustmentFeedback, adjustmentSnapshot, isAdjustmentKey, type AdjustmentKey, type AdjustmentSnapshot } from "./ui/adjust-feedback";
import { mountReadingLesson } from "./ui/reading-lesson";
import { quickAdjustHtml, syncQuickAdjust } from "./ui/quick-adjust";
import { descriptionInfoHtml, descriptionInfoTitle } from "./ui/description-info";
import { acquiredModelAxis } from "./ui/acquired-model-axis";
import { concealMetricCards, modelMetricCards } from "./ui/metric-cards";
import { defaultZoomLead, mountStZoom, stZoomHtml } from "./ui/st-zoom";
import { mountStDistribution, stDistributionHtml } from "./ui/st-distribution";
import { visiblePaperLeads, capturePaperAnchor, restorePaperAnchor, type PaperAnchor } from "./render/paper-viewport";
import { LEADS, type Lead } from "./engine/types";
import { openDialog, closeDialog, requestDialog } from "./ui/dialog";
import { exportDialogHtml } from "./ui/export-dialog";
import { handleExportAction } from "./ui/export-actions";
import { diagnosisForPreset } from "./ui/diagnosis-navigation";
import { catalogView, catalogFamilyLabel, catalogFamilyForPreset, VariantNavigation } from "./ui/catalog-view";
import { WorkspaceNavigation } from "./ui/workspace-navigation";
import { createExplorationOrigin, explorationChanges, restoreExplorationOrigin, type ExplorationOrigin } from "./ui/exploration-origin";
import {
  cloneCase,
  NATURAL_CONTROLS,
  type ECGCase,
  type NaturalControl,
  type Signal,
  type Measurement,
} from "./engine/types";
import { SignalController } from "./ui/signal-controller";
import { TraceSession } from "./ui/trace-session";
import { CaliperEditor } from "./ui/caliper-editor";
import { initialCaliper, placeCaliper, moveCaliper, segmentIndexAt, sheetPoint } from "./render/caliper-geometry";
import { practiceFeedback, type PracticeId } from "./ui/practice-feedback";
import { createPractice, answerPractice, type PracticeState } from "./ui/practice-session";
import { nextPaperLead, paperTiming, readingMeaning } from "./ui/reading-guide";
import { practicePanelHtml, practiceLead } from "./ui/practice-panel";
import { changeCase, isCaseControlKey, controlValue, keepsPractice, withInterfaceView } from "./ui/case-state";
import { representativeBeat } from "./ui/beat-selection";
import { measurementsOverview, basicMetricsHtml } from "./ui/measurements-overview";
import { auditMeasurement } from "./engine/analysis/model-audit";
import {
  PRESETS,
  fromPreset,
  presetById,
} from "./presets/catalog";
import {
  renderPaper,
  paperLayout,
  renderPaperSkeleton,
  renderRhythm,
  palettes,
  drawCaliper,
  Monitor,
  type Layout,
  type Caliper,
} from "./render/ecg";
import { icon, btn, esc, keepInView, select } from "./ui/helpers";
import { GAINS, SPEEDS, gainOptions, nextInCycle, speedOptions } from "./ui/view-scales";
import { syncPauseControl } from "./ui/pause-control";
import { controlLimitsHtml, leadOptions } from "./ui/controls";
import { caseContext, caseReading, normalizeImportedCase } from "./presets/case-context";
import { modelProvenance } from "./presets/model-provenance";
import { usesRealisticBase } from "./engine/realistic/scope";
import {
  decodeCase,
  savedCaseState,
  savedCaseAt,
} from "./ui/persistence";

import "./ui/study.css";
import "./ui/study-map.css";

const $ = <T extends Element = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const session = new TraceSession();
let activeFinding: string | null = null;
let leadMarkMode:LensMode='all';
// Start on the sinus preset itself (textbook patient, resting HRV), not on the
// bare defaults it is built from.
let c = fromPreset(presetById("sinus")!),
  layout: Layout | null = null,
  paperAmplitudeMm: number | undefined,
  paperRowExtents: Layout["rowExtents"],
  monitor: Monitor | null = null;
// Every fresh session starts on the compact sheet: 12 leads plus 10 continuous
// seconds of II. Choose once; resizing, imported cases and subsequent catalog
// changes must not override a chosen view. A fresh session also starts clean;
// an explicit saved preference and imported/shared cases keep their own signal.
c.view.format = "3x4+1";
c.acquisition = readAcquisitionPreference() ?? "ideal";
let stHighlight = false, automaticOn = false, paperZoom = 1;
let pendingPaperAnchor: PaperAnchor | null = null;
let annotations = false,
  caliper: Caliper | null = null,
  dragging = false,
  lastFrame = 0,
  audioOn = false,
  audioContext: AudioContext | null = null,
  lastBeep = -1;
let timer = 0,
  search = "",
  group = "",
  quiz: PracticeState | null = null;
let explorationOrigin: ExplorationOrigin | null = null;
// Feedback for a real adjustment: the accepted signal before the edit, the keys
// edited until the worker answers, and the sentence computed on publication.
let adjustmentBaseline: AdjustmentSnapshot | null = null;
const adjustmentKeys = new Set<AdjustmentKey>();
let adjustmentText: string | null = null;
function clearAdjustmentContext() {
  adjustmentBaseline = null;
  adjustmentKeys.clear();
  adjustmentText = null;
}
const entryQuery = new URLSearchParams(location.search);
let initialError = "";
try {
  const decoded = decodeCase(location.hash);
  if (decoded) c = withInterfaceView(decoded);
  else if (!location.hash && entryQuery.has("caso")) {
    const preset = presetById(entryQuery.get("caso")!);
    if (preset && preset.strategy !== "pending") c = withInterfaceView(fromPreset(preset));
  }
} catch (e) {
  initialError = (e as Error).message;
}
applyTheme(readTheme());
const root = $("#app");
let adjustOpen = false;
root.innerHTML = `<header class="topbar"><a class="brand" href="#" aria-label="ECG Lab, inicio">${icon("pulse")}<span>ECG<span class="brand-light">lab</span></span></a>
 <nav aria-label="Modo de estudio">
   ${btn("read", "Leer", "book")}
   <button class="btn map-opener" type="button" data-action="lead-map" aria-haspopup="dialog" title="Explorar el corazón y las derivaciones" disabled>${icon("compass")}<span>Explorar</span></button>
   ${btn("practice", "Practicar", "quiz")}
 </nav>
 <details class="study-menu utilities">
   <summary class="btn" aria-label="Más opciones" title="Más opciones"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><circle cx="4" cy="12" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="20" cy="12" r="1.75"/></svg></summary>
   <div>${btn("export", "Exportar y guardar", "download")}${btn("theme", "Tema oscuro", "sun")}${btn("about", "Información y fuentes", "info")}</div>
 </details></header>
 <div class="app-layout"><aside class="sidebar" id="catalog"><div class="sidebar-head"><h2 class="sr-only">Biblioteca de patrones</h2><button class="text-button" data-action="catalog-index" aria-controls="catalog-families">Casos</button><span id="catalog-family-title"></span>${btn("close-catalog", "Cerrar", "close", "mobile-cases icon-button")}</div><label class="search-box">${icon("search")}<input id="case-search" type="search" placeholder="Buscar ECG…" aria-label="Buscar caso"/></label><nav id="catalog-families" class="catalog-families" aria-label="Familias de ECG"></nav><div class="catalog-result-bar"><span id="catalog-count" role="status" aria-live="polite"></span><button type="button" class="catalog-clear" data-action="clear-search" hidden>Limpiar filtros</button></div><div id="case-list" class="case-list"></div></aside>
 <main class="workspace"><section class="case-heading"><div><div class="case-category sr-only" id="case-category">RITMOS</div><div class="case-title-row">${btn("catalog","Casos","menu","mobile-cases")}<h1 id="case-title" tabindex="-1">Ritmo sinusal</h1><button type="button" class="btn icon-button case-reset" data-action="reset" aria-label="Reiniciar ECG" title="Reiniciar ECG">${icon("reset")}</button></div><p id="case-variant-title" class="case-variant-title" hidden></p></div></section>
 <div class="case-summary-row"><div class="lead-actions"><button type="button" id="case-prompt" data-action="compare-leads" aria-haspopup="dialog" hidden>${icon("compareLeads")}<span></span>${icon("chevron")}</button>
   <div class="paper-jump" hidden><button type="button" data-action="jump-lead"></button>
    <button type="button" data-action="sheet-start" aria-label="Inicio de la hoja" title="Inicio de la hoja">
      <svg viewBox="0 0 24 24" fill="none" width="18" height="18" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5v14M20 12H9m5-5-5 5 5 5"/></svg>
    </button></div></div>
   <section id="diagnosis-navigation" class="diagnosis-navigation" aria-label="Variantes del patrón" hidden></section>
 <div class="heading-tools"><span class="model-label">Modelo</span><section id="metrics" class="metrics" aria-label="Valores del modelo que generó el ECG"><div class="loading-metrics">Generando señal…</div></section></div></div><div class="ecg-workbench"><div id="diagnosis-content">
 <section class="trace-panel" aria-label="Trazado electrocardiográfico"><div class="trace-toolbar"><div class="trace-tools">
   <details class="study-menu measurements">
     <summary class="btn" title="Medir">${icon("ruler")}<span>Medir</span>${icon("chevron")}</summary>
     <div>${btn("automatic", "Ver intervalos", "intervals")}${btn("caliper", "Medir a mano", "ruler")}${btn("lens-st", "Punto J y ST", "jpoint")}</div>
   </details>
   ${btn("compare", "Comparar casos", "strip")}<button type="button" class="btn" data-action="adjust" aria-expanded="false" aria-controls="quick-adjust">${icon("settings")}<span>Ajustar</span></button>${btn("pause", "Congelar", "pause")}<details class="paper-menu"><summary class="btn" data-action="paper" aria-label="Vista" title="Vista">${icon("grid")}<span>Vista</span>${icon("chevron")}</summary><div class="view-options"><div class="view-tabs" role="tablist" aria-label="Vista del ECG"><button role="tab" data-mode="paper" aria-selected="true">${icon("grid")}12 derivaciones</button><button role="tab" data-mode="monitor" aria-selected="false">${icon("monitor")}Monitor</button></div><div class="scale-toolbar" id="scale-toolbar"></div></div></details><button type="button" class="btn" data-action="answer-jump" aria-controls="quiz-panel" hidden>Responder ↓</button><div class="paper-zoom-controls" role="group" aria-label="Zoom del ECG"><button type="button" class="btn" data-action="zoom-out" aria-label="Reducir zoom" title="Reducir zoom">−</button><button type="button" class="btn zoom-value" data-action="zoom-reset" title="Restablecer al 100 %">100 %</button><button type="button" class="btn" data-action="zoom-in" aria-label="Ampliar zoom" title="Ampliar zoom">+</button></div></div></div>
 <div class="monitor-vitals" id="monitor-vitals" hidden><div><span>FRECUENCIA VENTRICULAR</span><strong id="monitor-rate">72</strong><small id="monitor-rate-note">No estimable</small></div><div class="monitor-controls">${btn("sound", "Sonido", "volume")}<span id="monitor-state">REPRODUCCIÓN</span></div></div>
 <p class="sr-only" id="trace-context" hidden></p>
 <div class="canvas-scroll" id="canvas-wrap"><canvas id="ecg" tabindex="0" aria-describedby="trace-context trace-keyboard-help" role="img" aria-label="ECG sintético de 12 derivaciones"></canvas><div class="signal-loading" id="signal-loading" aria-live="polite">Calculando señal…</div></div><p id="trace-calibration" class="trace-calibration"></p>
 <div id="caliper-editor" class="caliper-editor" hidden></div><div id="measurement-readout" class="caliper-readout" hidden><output id="measurement-values" role="status" aria-live="polite" aria-atomic="true"></output><button type="button" data-action="clear-caliper">Limpiar</button></div><p id="trace-keyboard-help" class="sr-only">Con foco en el trazado: M y P cambian la vista; V y G, la escala; C activa los calibres y espacio congela el monitor. Con calibres, las flechas mueven el extremo seleccionado; Mayús mueve diez pasos. Con zoom, arrastra el papel o usa las flechas para desplazarte; con calibres activos, el arrastre mide. Pulsa ? para abrir la ayuda de atajos.</p></section>
 <div id="quiz-panel" hidden></div></div><aside id="quick-adjust" aria-label="Ajustar ECG" hidden></aside></div>
 <section class="reading-guide" aria-labelledby="finding-title"><div class="guide-main"><h2 id="finding-title">Qué ves</h2><ul id="findings"></ul>
 <h3 id="meaning-title">Qué significa</h3><p id="meaning"></p>
 <section id="reading-details" aria-label="Lectura del ECG"><h3 id="check-title">Qué comprobar</h3><p id="case-subtitle" class="guide-lead"></p><p id="reading-education" class="reading-education" hidden></p><section id="reading-lesson" aria-label="Mecanismo del ECG" hidden></section>
 <details class="reading-more"><summary>Lectura detallada</summary><div class="reading-detail-content"><p id="reading-source" hidden></p><div id="structured-description"></div><div id="omi-sheet"></div></div></details></section></div></section>
</main></div>
 <dialog id="dialog"><div id="dialog-content"></div></dialog><div id="toast" role="status" aria-live="polite"></div><input type="file" id="file-input" accept=".json,application/json" hidden/>`;

const variantNavigation = new VariantNavigation($("#diagnosis-navigation"), $("#diagnosis-content"));
$("#canvas-wrap").insertAdjacentHTML("beforeend", '<div id="reading-overlay" hidden></div><div id="automatic-overlay" hidden></div>');
$("#canvas-wrap").insertAdjacentHTML("beforebegin", '<div class="finding-focus-slot"><div id="finding-focus" hidden><div><strong></strong><p role="status" aria-live="polite"></p></div><button type="button" class="btn" data-action="clear-finding" aria-label="Quitar explicación">Cerrar</button></div></div>');
// Read the result next to the paper, before the optional precision fields.
$("#caliper-editor").before($("#measurement-readout"));
const caliperEditor = new CaliperEditor($("#caliper-editor"), $<HTMLCanvasElement>("#ecg"), next => { caliper = next; draw(); });
let toastTimer = 0;
function clearToast() {
  window.clearTimeout(toastTimer);
  $("#toast").classList.remove("visible");
  $("#toast").textContent = "";
}
function toast(message: string) {
  clearToast();
  $("#toast").textContent = message;
  $("#toast").classList.add("visible");
  toastTimer = window.setTimeout(clearToast, 3500);
}
const workspaceNavigation = new WorkspaceNavigation($("#catalog"), $<HTMLElement>("#quick-adjust"), {
  about: showAbout,
  measurements: showMeasurements,
  export: exportDialog,
  "close-dialog": closeDialog,
});

if (!location.hash) { const p=presetById(c.presetId); if(p) explorationOrigin=createExplorationOrigin(p,c); }
function currentPreset() {
  return caseContext(c).preset;
}
/** Browsing a family is independent of the currently displayed ECG. */
let activeCatalogFamily = "";
let catalogIndexOpen = false;
// A narrow toolbar keeps the same zoom controls inside Vista. Move the actual
// group on resize, retaining the current zoom, focus and keyboard controls.
const narrowTools = matchMedia("(max-width:23.5rem)");
function placePaperZoom() {
  const group = $(".paper-zoom-controls"), menu = $<HTMLDetailsElement>(".paper-menu");
  const focused = group.querySelector<HTMLElement>(":focus");
  if (narrowTools.matches) {
    $(".view-options").append(group);
    if (focused) menu.open = true;
  } else $(".trace-tools").append(group);
  focused?.focus({preventScroll:true});
}
placePaperZoom();
narrowTools.addEventListener("change", placePaperZoom);

// Native disclosures share dismissal and keyboard behavior. Keep Vista open for editing.
function openMenus() {
  return document.querySelectorAll<HTMLDetailsElement>(".paper-menu[open], .study-menu[open]");
}
document.addEventListener("click", e => {
  const target = e.target as Element;
  for (const menu of openMenus()) {
    if (!menu.contains(target)) menu.open = false;
    else if (menu.classList.contains("study-menu") && target.closest("button")) {
      menu.open = false;
      menu.querySelector("summary")?.focus({preventScroll:true});
    }
  }
});
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  for (const menu of openMenus()) { menu.open = false; menu.querySelector("summary")?.focus(); }
});
function renderCatalog() {
  const view = catalogView(PRESETS, search, group, currentPreset()?.id, activeCatalogFamily);
  activeCatalogFamily = view.active;
  $("#catalog").classList.toggle("catalog-overview", catalogIndexOpen && !search);
  $("#catalog-families").hidden = !catalogIndexOpen || !!search;
  $("#catalog-family-title").textContent = catalogIndexOpen || search ? "" : catalogFamilyLabel(view.active);
  const indexButton=$("[data-action=catalog-index]"),atIndex=catalogIndexOpen && !search;
  indexButton.setAttribute("aria-expanded", String(atIndex));
  indexButton.classList.toggle("catalog-return", !atIndex);
  indexButton.setAttribute("aria-label",atIndex?`Casos de ${catalogFamilyLabel(view.active)}`:'Casos: volver a familias');
  $("#catalog-families").innerHTML = view.navigation;
  $("#catalog-count").textContent = view.count;
  $("[data-action=clear-search]").hidden = !view.clearFiltersVisible;
  $("#case-list").innerHTML = view.html;
  // The result count only matters while searching.
  $(".catalog-result-bar").hidden = !view.clearFiltersVisible;
}
/** The description is read from the signal shown: empty while a new one is computed. */
let description: StructuredDescription | null = null;
let disposeReadingLesson: (()=>void) | null = null, readingLessonSignal: Signal | null = null;
let readingLessonKey = "", publishedLessonKey = "";
const lessonKey = () => JSON.stringify({...c, view:{cabrera:c.view.cabrera}});
function renderReadingLesson(map: ReturnType<typeof studyMap>) {
  const host = $("#reading-lesson"), signal = session.signal, key = lessonKey();
  const ready = !!description && session.canExport && signal && key === publishedLessonKey;
  if (ready && signal === readingLessonSignal && key === readingLessonKey) return;
  disposeReadingLesson?.(); disposeReadingLesson = null;
  host.replaceChildren(); host.hidden = true; delete host.dataset.kind; readingLessonSignal = null; readingLessonKey = "";
  if (!ready || !signal) return;
  const entry = echoEntry(map);
  if (entry) {
    host.dataset.kind = "integrated";
    host.hidden = false;
    host.innerHTML = `<button type="button" class="btn" data-action="wall-echo" aria-haspopup="dialog">
      ${icon("echo")}Ver ${entry.lead} en corazón y eco ${icon("chevron")}</button>
      <span>La contracción es ilustrativa. El ECG por sí solo no determina su intensidad.</span>`;
  } else {
    // Retain the conduction ladder and the schematic fallback for compatible cases.
    disposeReadingLesson = mountReadingLesson(host, c, signal);
  }
  readingLessonSignal = signal; readingLessonKey = key;
}
function studyMap() {
  const signal = session.signal;
  if (!session.canExport || !signal || !coronaryPlan(c) || (quiz && !quiz.answer)) return;
  const strip = leadMapData(c, signal, session.measurement, session.selectedBeat).strip;
  if (!c.artifacts.reversed) return coronaryCase(c, signal, strip);
}
function echoEntry(map = studyMap()) {
  if (!map?.initial.motion) return;
  const plane = echoPlane(map.info.wall, "A2C");
  if (plane) return {lead:map.info.pair[0], echo:plane.preferred, example:map.initial.motion};
}
function renderDescription() {
  const concealed = quiz && !quiz.answer;
  const preset = caseContext(c).preset;
  description = !concealed && session.signal ? structuredDescription(c, session.signal, preset && !c.artifacts.reversed ? caseReading(c).title : undefined) : null;
  // One detail per render: its text feeds the separate paragraph and the rows it already covers
  // leave the flat list, so the same caution is never printed twice. Export is untouched.
  const detail = description && session.signal ? educationalReadingDetail(c, session.signal, description) : null;
  // The adjustment sentence replaces the explanation only for the published signal it describes;
  // the rows the explanation covered then stay in the table with their caution.
  const feedback = !concealed && description && session.canExport && session.signal ? adjustmentText : null;
  $("#structured-description").innerHTML = description && session.signal ? briefReadingHtml(description, feedback ? [] : detail?.coversRows ?? []) : "";
  const prompt = $("#case-prompt"), source = $("#reading-source");
  const original = !concealed && !c.artifacts.reversed ? preset?.mechanism : undefined;
  source.textContent = original && original !== $("#meaning").textContent ? original : "";
  source.hidden = !source.textContent;
  const map = !quiz && description ? studyMap() : null;
  const pair = map?.info;
  const axisExample = !pair && !quiz && !!description && session.canExport && !c.artifacts.reversed &&
    ["sinus","lafb","lpfb","bifascicular"].includes(preset?.id ?? "");
  prompt.hidden = !pair && !axisExample;
  prompt.dataset.action = axisExample ? "axis-example" : "compare-leads";
  $("#case-prompt span").textContent = pair ? `${pair.focus === "t" ? "Onda T" : pair.focus === "qrs" ? "QRS" : "ST"} · Ver ${pair.pair[0]} y ${pair.pair[1]} juntas` : axisExample ? "Ver el eje en II" : "";
  const education = $("#reading-education");
  const plan = !c.artifacts.reversed && description ? coronaryPlan(c) : null;
  education.textContent = feedback ?? (plan ? plan.context : detail?.text) ?? "";
  if (plan && !feedback && detail?.text) {
    const detailNote = document.createElement("p");
    detailNote.textContent = detail.text;
    $("#structured-description").prepend(detailNote);
  }
  education.hidden = !education.textContent;
  $("#check-title").hidden = education.hidden && $("#case-subtitle").hidden;
  $("#reading-details").hidden = !description;
  renderReadingLesson(map ?? null);
}
function renderInfo() {
  const context = caseContext(c),
    reading = caseReading(c, context),
    p = context.preset,
    concealed = quiz && !quiz.answer;
  const diagnosis = p && !c.artifacts.reversed ? diagnosisForPreset(p) : undefined;
  const grouped = diagnosis && diagnosis.variants.length > 1;
  const customExploration=!!explorationOrigin&&explorationChanges(explorationOrigin,c).length>0&&!concealed;
  // While editing, the heading keeps the name of the case the exploration started from.
  const originPreset = customExploration && explorationOrigin ? presetById(explorationOrigin.presetId) : undefined;
  const originDiagnosis = originPreset ? diagnosisForPreset(originPreset) : undefined;
  const originTitle = originDiagnosis && originDiagnosis.variants.length > 1 ? originDiagnosis.title : explorationOrigin?.presetName ?? reading.title;
  const shownPreset = p ?? originPreset;
  $("#case-title").textContent = concealed ? "Interpreta este ECG" : customExploration ? originTitle : grouped ? diagnosis.title : reading.title;
  $("#case-variant-title").hidden = !!concealed || customExploration || !grouped || (p ? presetTitle(p) : "") === diagnosis?.title;
  $("#case-variant-title").textContent = !concealed && grouped ? presetTitle(p!) : "";
  variantNavigation.update(p, !!concealed, c.artifacts.reversed, customExploration ? originPreset : undefined);
  $("#case-category").textContent = concealed
    ? "PRÁCTICA"
    : shownPreset ? familyLabel(catalogGroup(shownPreset)) : "Caso personalizado";
  const plan = !concealed && !c.artifacts.reversed ? coronaryPlan(c) : null;
  $("#meaning").textContent = concealed ? "" : readingMeaning(plan ? p?.id : undefined, reading.subtitle);
  $("#meaning-title").hidden = !$("#meaning").textContent;
  $("#case-subtitle").textContent = plan?.teaching ?? "";
  $("#case-subtitle").hidden = !!concealed || !$("#case-subtitle").textContent;

  $("#findings").innerHTML = concealed ? "" : reading.findings
    .map(f => `<li>${!c.artifacts.reversed && session.canExport && findingTarget(f) ? `<button type="button" class="finding-button" data-finding="${esc(f)}" aria-pressed="${activeFinding === f}" aria-controls="finding-focus">${esc(f)}</button>` : esc(f)}</li>`)
    .join("");
  // OMI families (A3): case sheet with expert notes and support; and, for any case,
  // the structured description read from the trace shown.
  // With reversed arm electrodes the trace no longer shows the sheet's picture.
  $("#omi-sheet").innerHTML = !concealed && p && !customExploration && !c.artifacts.reversed ? omiSheetHtml(p.id, false, false, true) : "";
  renderDescription();
  // Reset keeps its place next to the title; it only acts once something changed.
  const resetButton = $<HTMLButtonElement>('[data-action="reset"]');
  resetButton.hidden = !!concealed;
  resetButton.disabled = !customExploration && !!explorationOrigin;
  $<HTMLButtonElement>('[data-action="export"]').disabled = !!concealed;
  syncQuickControls();
  root.dataset.study = quiz ? "practice" : "read";
  $("#catalog").classList.toggle("quiz-concealed", !!quiz);
  $("#catalog").hidden = !!quiz;
  $('[data-action="catalog"]').hidden = !!quiz;
  $('[data-action="export"]').hidden = !!concealed;
  $(".case-summary-row").hidden = !!concealed;
  $(".reading-guide").hidden = !!quiz;
  for (const action of ["read","practice"]) {
    const button = $(`.topbar [data-action="${action}"]`);
    if (action === root.dataset.study) button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  }
}
function renderMetrics() {
  if (!session.signal || !session.measurement) return;
  // The simulator knows what it generated: show the model's values. The frozen
  // sample analyzer remains an independent estimate inside «Medidas».
  const concealed = !!quiz && !quiz.answer, model = modelMetricCards(c, session.signal);
  const cards = concealed ? concealMetricCards(model) : model, rate = cards[0];
  $("#metrics").innerHTML = basicMetricsHtml(cards);
  $("#metrics").toggleAttribute("data-concealed", concealed);
  $("#monitor-rate").textContent = rate.value === "—" ? "—" : rate.value.replace(/<small>.*<\/small>/, "");
  $("#monitor-rate-note").textContent = concealed ? "oculto en práctica" : rate.value === "—" ? "No estimable" : "lpm · modelo";
}
function renderQuickControls() {
  const host = $("#quick-adjust"), active = document.activeElement as HTMLElement | null;
  const focused = active && host.contains(active)
    ? { key: active.dataset.key, number: active.dataset.quickNumber } : null;
  host.innerHTML = quiz && !quiz.answer ? '' : quickAdjustHtml(c);
  syncAdjustmentVisibility();
  if (focused) {
    const field = focused.number
      ? host.querySelector<HTMLInputElement>(`[data-quick-number="${focused.number}"]`)
      : host.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-key="${focused.key}"]`);
    if (field && !field.disabled && !field.closest('[hidden]')) field.focus({preventScroll: true});
  }
}
function syncAdjustmentVisibility() {
  const host = $("#quick-adjust"), trigger = $('[data-action="adjust"]');
  trigger.hidden = !host.childElementCount || !!quiz;
  host.hidden = !adjustOpen || trigger.hidden;
  trigger.setAttribute("aria-expanded", String(!host.hidden));
  const note = host.querySelector<HTMLElement>(".qa-note");
  if (note && !host.hidden) {
    const axis = session.signal && session.canExport ? acquiredModelAxis(c,session.signal) : null;
    const result = axis?.displayed == null ? null : Math.round(axis.displayed);
    const differs = result != null && !axis?.reversed && result !== Math.round(c.axis)
      && !host.querySelector<HTMLElement>("[data-qa-field=axis]")?.hidden;
    note.textContent = differs
      ? `El eje objetivo orienta la generación del QRS. La forma resultante da un eje de ${result}° en este modelo.`
      : "Los valores solicitados pueden diferir del resultado del modelo.";
  }
}
function syncQuickControls() {
  const host = $("#quick-adjust");
  if (quiz && !quiz.answer) host.replaceChildren();
  else if (!host.childElementCount) renderQuickControls();
  else syncQuickAdjust(host, c);
  syncAdjustmentVisibility();
}
/** The quick controls next to the paper and the Vista toolbar are the only editors. */
function renderControls() {
  renderQuickControls();
  renderScales();
}
function renderScales() {
  const paper = c.view.mode === "paper",
    monitorMode = c.view.mode === "monitor",
    toolbar = $("#scale-toolbar"),
    focused = toolbar.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.key : undefined;
  // Three offered formats. A legacy imported format stays visible as a disabled
  // selected option instead of being silently coerced to another sheet.
  const formats: [string, string][] = [
    ["3x4+1", "Compacto · 3 × 4 + ritmo II"],
    ["6x2", "5 s por derivación · 6 × 2"],
    ["12x1", "10 s por derivación · 12 × 1"],
  ];
  const legacyFormat = paper && !formats.some(([value]) => value === c.view.format);
  if (legacyFormat) formats.push([c.view.format, "Configuración importada"]);
  // Reading order of the sheet: mode, then the sheet itself (format or lead),
  // then its scale, then the grid. During practice only, Vista offers acquisition;
  // the six-field editor does not configure it. Saved and imported settings stay intact.
  toolbar.innerHTML = `${
    paper
      ? select(
          "view.format",
          "Formato",
          formats,
          c.view.format,
        )
      : leadOptions(c)
  }${select(
    "view.speed",
    "Velocidad",
    speedOptions,
    c.view.speed,
  )}${select(
    "view.gain",
    "Ganancia",
    gainOptions,
    c.view.gain,
  )}${
    c.view.mode === "rhythm"
      ? select(
          "view.duration",
          "Duración",
          [
            [30, "30 segundos"],
            [60, "60 segundos"],
          ],
          c.view.duration,
        )
      : ""
  }${quiz ? select("acquisition", "Señal", [["ideal", "Limpia"], ["realistic", "Con ruido de fondo"]], c.acquisition ?? "realistic") : ""}<div class="scale-toggles"><label class="toggle"><input type="checkbox" data-key="view.grid" ${c.view.grid ? "checked" : ""}/>Grilla</label></div>`;
  if (legacyFormat) toolbar.querySelector<HTMLOptionElement>(`select[data-key="view.format"] option[value="${c.view.format}"]`)?.setAttribute("disabled", "");
  document
    .querySelectorAll("[data-mode]")
    .forEach((el) =>
      el.setAttribute(
        "aria-selected",
        String((el as HTMLElement).dataset.mode === c.view.mode),
      ),
    );
  if (focused) toolbar.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  $("#monitor-vitals").hidden = !monitorMode;
  syncTraceTools();
}
/** Project every visible tool state from the same mode, availability and flags. */
function syncTraceTools() {
  const ready = session.canExport,
    monitorMode = c.view.mode === "monitor",
    paper = c.view.mode === "paper",
    measuring = ready && !monitorMode && session.caliperOn;
  const calibration = $("#trace-calibration");
  calibration.hidden = !paper;
  calibration.textContent = `${paperTiming(c.view)} · ${c.view.speed} mm/s · ${c.view.gain} mm/mV${c.view.chestGain !== c.view.gain ? ` · Precordiales ${c.view.chestGain} mm/mV` : ""}`;
  const pause = $<HTMLButtonElement>('[data-action="pause"]');
  syncPauseControl(pause, session.paused, monitorMode && ready);
  // Tools that do not apply to this view or case are hidden, not greyed out.
  pause.hidden = !monitorMode;
  $("#monitor-state").textContent = !ready ? "SIN SEÑAL" : session.paused ? "CONGELADO" : "REPRODUCCIÓN";
  const practice = !!quiz && !quiz.answer;
  const map = $<HTMLButtonElement>('[data-action="lead-map"]');
  map.disabled = !ready || practice;
  map.hidden = false;
  map.title = practice ? "Disponible al responder" : "Explorar el corazón y las derivaciones";
  const auto = $<HTMLButtonElement>('[data-action="automatic"]');
  auto.hidden = !paper || practice;
  auto.disabled = !ready || auto.hidden;
  auto.setAttribute("aria-pressed", String(automaticOn && !auto.disabled));
  auto.setAttribute("aria-label", automaticOn && !auto.disabled ? "Ocultar intervalos automáticos" : "Medir automáticamente");
  auto.classList.toggle("active", automaticOn && !auto.disabled);
  $<HTMLButtonElement>('[data-action="zoom-in"]').disabled = !ready || !paper || paperZoom >= 2.5;
  $<HTMLButtonElement>('[data-action="zoom-out"]').disabled = !ready || !paper || paperZoom <= 1;
  const resetZoom = $<HTMLButtonElement>('[data-action="zoom-reset"]');
  resetZoom.disabled = !ready || !paper || paperZoom === 1;
  resetZoom.textContent = `${Math.round((paper ? paperZoom : 1)*100)} %`;
  resetZoom.setAttribute("aria-label", `Restablecer zoom al 100 %, actual ${Math.round(paperZoom*100)} %`);
  $("#canvas-wrap").classList.toggle("paper-zoomed", paper && paperZoom > 1);
  $("#canvas-wrap").classList.toggle("paper-pannable", ready && paper && paperZoom > 1 && !measuring);
  const compare = $<HTMLButtonElement>('[data-action="compare"]');
  compare.disabled = !ready || practice;
  compare.hidden = practice;
  const st = $<HTMLButtonElement>('[data-action="lens-st"]');
  st.disabled = !paper || !ready || practice || !session.signal?.events.beats.some(b => b.qrs !== undefined);
  st.hidden = !paper || practice;
  st.title = "J del modelo. ST: media de los primeros 10 ms respecto de la ventana pre-QRS (−40 a −20 ms); mm equivalentes a 10 mm/mV. No es una delimitación clínica independiente.";
  st.setAttribute("aria-pressed", String(ready && paper && !practice && stHighlight));
  st.classList.toggle("active", ready && paper && !practice && stHighlight);


  $('[data-action="theme"]').setAttribute("aria-pressed", String(currentTheme() === "dark"));
  const caliperButton = $<HTMLButtonElement>('[data-action="caliper"]');
  caliperButton.disabled = monitorMode || !ready;
  $(".measurements").hidden = monitorMode;
  $(".measurements summary").classList.toggle("active", measuring || (paper && !practice && (automaticOn || stHighlight)));
  auto.querySelector("span")!.textContent = automaticOn ? "Ocultar intervalos" : "Ver intervalos";
  caliperButton.hidden = false;
  const caliperLabel = measuring ? 'Ocultar medición' : caliper ? 'Mostrar medición' : 'Medir a mano';
  caliperButton.querySelector('span')!.textContent = caliperLabel;
  caliperButton.setAttribute('aria-label', caliperLabel);
  caliperButton.classList.toggle("active", measuring);
  caliperButton.setAttribute("aria-pressed", String(measuring));
  $("#ecg").classList.toggle("measuring", measuring);
  caliperButton.title = monitorMode
    ? "Calibres disponibles en papel y tira de ritmo"
    : "Calibres por arrastre, teclado o campos numéricos";
  caliperEditor.update({active:measuring, layout, caliper, view:c.view, fs:session.signal?.fs ?? 500});
}
/** Both normal generation and a validated alternative publish the same worker bytes. */
// Direct teaching links choose a reading view once, without editing the
// physiological case or the encoded case hash.
let firstReading = !initialError && (entryQuery.has("explorar") || entryQuery.has("qrs"));
function publishSignal(next: Signal, measured: Measurement, requestId: number, candidate?: ECGCase) {
    if (!candidate && !session.isCurrentRequest(requestId)) return;
    const audited = auditMeasurement(next, measured);
    if (candidate) {
      pendingPaperAnchor = null;
      clearAdjustmentContext();
      c = cloneCase(candidate); annotations = false;
      session.expectRequest(requestId);
      clearToast(); renderCatalog(); renderControls();
    }
    if (!session.accept(requestId, next, audited, c.view.mode,
      representativeBeat(audited, visibleSegmentEnd()))) return;
    // Accepted result: answer the edits that produced it, then retire the pending context.
    const feedback = adjustmentBaseline && adjustmentKeys.size
      ? adjustmentFeedback(adjustmentBaseline, adjustmentSnapshot(c, next), [...adjustmentKeys]) : null;
    clearAdjustmentContext();
    adjustmentText = feedback;
    publishedLessonKey = lessonKey();
    resetTracePresentation();
    $("#signal-loading").hidden = true;
    renderMetrics();
    syncNaturalAxes(next);
    renderQuiz();
    renderInfo();
    renderScales();
    draw();
    if (pendingPaperAnchor && layout) {
      const position = restorePaperAnchor(layout, pendingPaperAnchor);
      if (position) $("#canvas-wrap").scrollTo({...position, left:position.left + $("#ecg").offsetLeft, behavior:"instant"});
      syncTraceOverflow();
    }
    pendingPaperAnchor = null;
    if (firstReading) {
      firstReading = false;
      const lead = LEADS.find(key=>key===entryQuery.get("explorar"));
      const pair = LEADS.find(key=>key===entryQuery.get("comparar"));
      const qrs = entryQuery.get("qrs");
      const qrsLead = LEADS.find(key=>key===qrs);
      if ((qrs==="eje" || qrsLead) && !$<HTMLDialogElement>("#dialog").open) openQrs(qrs==="eje",qrsLead,pair);
      else if (lead && !$<HTMLDialogElement>("#dialog").open) exploreBeat({lead,pair,echo:echoFromQuery(entryQuery.get("eco")),example:motionFromQuery(entryQuery.get("movimiento"))});
    }
}
const controller = new SignalController(
  (next, measured, requestId) => {
    publishSignal(next, measured, requestId);
  },
  (message, requestId) => {
    if (!session.fail(requestId)) return;
    pendingPaperAnchor = null;
    clearAdjustmentContext();
    // The persistent live region below carries the error. A duplicate long
    // toast can cover that explanation on mobile and announce it twice.
    clearToast();
    showUnavailableSignal(message, true);
    $("#metrics").innerHTML =
      '<div class="loading-metrics">Medidas no disponibles</div>';
    renderInfo();
  },
);
/** Render caches and pointer coordinates are presentation, not session validity. */
function resetTracePresentation() {
  $(".trace-panel").style.minHeight = "";
  activeFinding = null;
  $("#reading-overlay").replaceChildren();
  delete $("#reading-overlay").dataset.geometry;
  $("#reading-overlay").hidden = true;
  $("#finding-focus").hidden = true;
  $(".trace-panel").classList.remove("reading-focused");
  $("#automatic-overlay").hidden = true;
  $("#automatic-overlay").replaceChildren();
  layout = null;
  monitor = null;
  caliper = null;
  dragging = false;
  lastFrame = 0;
}
function showUnavailableSignal(message: string, unavailable = false) {
  resetTracePresentation();
  const canvas = $<HTMLCanvasElement>("#ecg");
  if (!unavailable && c.view.mode === "paper") {
    c.view.palette = currentTheme() === "dark" ? "dark" : "paper";
    const width = $("#canvas-wrap").clientWidth;
    renderPaperSkeleton(canvas, c, width, undefined, paperAmplitudeMm, paperRowExtents, true, paperZoom > 1 ? paperLayout(c, width).pxPerMm * paperZoom : undefined, desktopPaperViewport());
  } else canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
  canvas.setAttribute("aria-label", "Señal no disponible");
  const loading = $("#signal-loading");
  loading.classList.toggle("signal-unavailable", unavailable);
  if (unavailable) {
    const text = document.createElement("p");
    text.textContent = message;
    loading.replaceChildren(text);
  } else loading.textContent = message;
  loading.hidden = false;
  $("#metrics").innerHTML = '<div class="loading-metrics">Generando señal…</div>';
  $("#monitor-rate").textContent = "—";
  $("#monitor-rate-note").textContent = "No estimable";
  $("#measurement-readout").hidden = true;
  syncTraceTools();
}
function invalidateSignal() {
  clearToast();
  if (layout && c.view.mode === "paper") {
    const wrap = $("#canvas-wrap");
    pendingPaperAnchor = capturePaperAnchor(layout, wrap.scrollLeft - $("#ecg").offsetLeft, wrap.scrollTop, wrap.clientWidth, wrap.clientHeight);
  }
  session.invalidate();
  syncAdjustmentVisibility();
  renderDescription();
  renderQuiz();
  showUnavailableSignal("Calculando señal…");
}
function generate() {
  window.clearTimeout(timer);
  timer = 0;
  invalidateSignal();
  // Worker messages are asynchronous; register the returned ID before delivery.
  session.expectRequest(controller.request(c, 65));
}
/** Preserve native paper scale; describe horizontal overflow without fading the trace. */
const syncTraceOverflow = () => {
  const wrap = $("#canvas-wrap");
  const more = wrap.scrollWidth > wrap.clientWidth + 2;
  wrap.toggleAttribute("data-more-right", wrap.scrollLeft + wrap.clientWidth < wrap.scrollWidth - 2);
  const target = jumpLead();
  const jump = $(".paper-jump");
  jump.hidden = !target || !layout || c.view.mode !== "paper" || !more;
  if (!jump.hidden) {
    $('[data-action="jump-lead"]').textContent = `Ir a ${target}`;
    $<HTMLButtonElement>('[data-action="sheet-start"]').disabled = wrap.scrollLeft < 1 && wrap.scrollTop < 1;
  }
  const context = $("#trace-context");
  context.hidden = !layout || c.view.mode === "monitor";
  if (layout && c.view.mode !== "monitor") {
    const leads = visiblePaperLeads(layout, wrap.scrollLeft, wrap.clientWidth).join(", ");
    const timing = paperTiming(c.view);
    context.textContent = `${leads} · ${c.view.speed} mm/s · ${c.view.gain} mm/mV${c.view.chestGain !== c.view.gain ? ` (precordiales ${c.view.chestGain})` : ""} · ${timing}${more ? c.view.mode === "paper" ? " · Desplaza para ver más derivaciones." : " · Desplaza para recorrer el trazado." : ""}`;
  }
};
function studyLead() {
  if ((quiz && !quiz.answer) || !session.canExport || c.artifacts.reversed) return;
  const plan = coronaryPlan(c);
  if (plan) return plan.pair[0];
  if (quiz?.answer) return practiceLead(quiz.preset.id as PracticeId);
}
function jumpLead() {
  const lead = studyLead(), plan = lead && coronaryPlan(c);
  if (!plan || !layout) return lead;
  const wrap = $("#canvas-wrap");
  return nextPaperLead(layout, plan.pair, wrap.scrollLeft - $("#ecg").offsetLeft, wrap.clientWidth);
}
function jumpToLead(lead = studyLead()) {
  if (!lead) return;
  if (c.view.mode !== "paper") {
    c.view.mode = "paper"; caliper = null; pendingPaperAnchor = null;
    session.changeMode("paper"); renderScales(); draw();
  }
  const segment = layout?.segments.find(s => s.lead === lead);
  const wrap = $("#canvas-wrap"), canvas = $("#ecg");
  if (!segment || !layout) return;
  const px = layout.pxPerMm;
  const left = canvas.offsetLeft + segment.x * px;
  const top = canvas.offsetTop + segment.baseline * px;
  wrap.scrollTo({left: left - 12, top: top - wrap.clientHeight / 2, behavior:"instant"});
  canvas.focus({preventScroll:true});
  const label = $("#reading-overlay").querySelectorAll<HTMLElement>("[data-reading-segment]")[layout.segments.indexOf(segment)];
  (label ?? wrap).scrollIntoView({block:"center", inline:"nearest", behavior:"instant"});
  if (label && !label.matches(":disabled")) label.focus({preventScroll:true});
}
function setPaperZoom(next: number) {
  if (!session.canExport || c.view.mode !== "paper") return;
  const wrap = $("#canvas-wrap"), left = wrap.scrollLeft, top = wrap.scrollTop;
  const scale = Math.max(1, Math.min(2.5, Math.round(next*4)/4)), factor = scale/paperZoom;
  paperZoom = scale; endPaperPan(); draw();
  wrap.scrollLeft = left*factor; wrap.scrollTop = top*factor;
}
function desktopPaperViewport() {
  // Use document coordinates: scrolling or opening a reading overlay must never
  // resize the sheet. Small/mobile windows retain the readable native scrollport.
  if (window.innerWidth <= 800 || window.innerHeight < 600) return undefined;
  const top = $("#canvas-wrap").getBoundingClientRect().top + window.scrollY;
  const calibration = $("#trace-calibration").getBoundingClientRect().height || 32;
  return {height: Math.max(240, window.innerHeight - top - calibration - 20), zoom: paperZoom};
}
function draw() {
  c.view.palette = currentTheme() === "dark" ? "dark" : "paper";
  syncTraceTools();
  if (!session.signal) return;
  const canvas = $<HTMLCanvasElement>("#ecg"),
    width = $("#canvas-wrap").clientWidth;
  canvas.setAttribute(
    "aria-label",
    `ECG sintético, ${c.view.mode === "paper" ? "12 derivaciones" : c.view.lead}, ${quiz && !quiz.answer ? "caso de práctica" : caseReading(c).title}`,
  );
  if (c.view.mode === "paper") {
    monitor = null;
    const natural = paperLayout(c, width);
    const viewport = desktopPaperViewport();
    // Enlarge the display, never acquisition, timing, gain or export settings.
    // Keep the paper's original top-left anchor even when it was centered.
    canvas.style.marginLeft = paperZoom > 1 ? `${Math.max(0,(width-natural.widthMm*natural.pxPerMm)/2)}px` : "";
    canvas.style.marginRight = paperZoom > 1 ? "0" : "";
    const practice = !!quiz && !quiz.answer;
    layout = renderPaper(canvas, session.signal, c, width, {
      compactHeader: true,
      pxPerMm: !viewport && paperZoom > 1 ? natural.pxPerMm * paperZoom : undefined,
      viewport,
      annotations,
      measurement: session.measurement ?? undefined,
      selectedBeat: session.selectedBeat,
      hideName: practice,
      displayName: caseReading(c).title,
      stLens: stHighlight && !practice,
    });
    if (viewport) canvas.style.marginLeft = `${Math.max(0, (width - layout.widthMm * layout.pxPerMm / paperZoom) / 2)}px`;
    paperAmplitudeMm = layout.amplitudeMm;
    paperRowExtents = layout.rowExtents;
  } else if (c.view.mode === "rhythm") {
    canvas.style.marginLeft = canvas.style.marginRight = "";
    monitor = null;
    layout = renderRhythm(canvas, session.signal, c, width);
  } else {
    canvas.style.marginLeft = canvas.style.marginRight = "";
    monitor = new Monitor(canvas, session.signal, c, width);
    layout = monitor.layout;
    monitor.frame(session.elapsed);
  }
  $("#canvas-wrap").classList.toggle(
    "monitor-canvas",
    c.view.mode === "monitor",
  );
  if (caliper && layout && session.caliperOn) drawCaliper(canvas, layout, caliper, c);
  syncTraceOverflow();
  caliperEditor.update({active:session.caliperOn, layout, caliper, view:c.view, fs:session.signal.fs});
  syncReadingAids();
  const autoLayer = $("#automatic-overlay");
  renderAutomaticIntervals(autoLayer, session.measurement, layout, c, automaticOn && c.view.mode === "paper" && !(quiz && !quiz.answer));
  autoLayer.style.left = `${canvas.offsetLeft}px`;
}
function syncReadingAids() {
  if (!layout || !session.signal) return;
  const available = c.view.mode === "paper" && session.canExport && !(quiz && !quiz.answer) && !session.caliperOn;
  if (!available) activeFinding = null;
  const overlay = $("#reading-overlay");
  const boxes = readingOverlay(overlay, session.signal, layout, c, activeFinding, available);
  overlay.style.left = `${$<HTMLCanvasElement>("#ecg").offsetLeft}px`;
  const note = $("#finding-focus"); note.hidden = !activeFinding;
  $(".trace-panel").classList.toggle("reading-focused", !!activeFinding);
  if (activeFinding) {
    note.querySelector("strong")!.textContent = activeFinding;
    const explanation = note.querySelector("p")!;
    explanation.textContent = boxes.length ? "" : "No hay un fragmento completo disponible para marcar este hallazgo.";
    explanation.hidden = !!boxes.length;
  }
  document.querySelectorAll<HTMLButtonElement>("[data-finding]").forEach(b=>b.setAttribute("aria-pressed", String(b.dataset.finding === activeFinding)));
  return boxes;
}
function openQrs(example:boolean, lead?:Lead, peer?:Lead) {
  if (!session.canExport || !session.signal || (quiz && !quiz.answer)) return;
  const data=leadMapData(c,session.signal,session.measurement,session.selectedBeat);
  showQrs({data,title:$("#case-title").textContent ?? "",cabrera:c.view.cabrera,example,lead,peer});
}
function exploreBeat(entry: Parameters<typeof openLeadMap>[5] = {}) {
  if (!session.canExport || !session.signal || (quiz && !quiz.answer)) return;
  openLeadMap(c, session.signal, session.measurement, session.selectedBeat, $("#case-title").textContent ?? "", entry);
}
function openLeadDetail(segment: number, time?: number, opener?: HTMLElement) {
  if (!layout || !session.signal || !session.canExport || c.view.mode !== "paper" || session.caliperOn || (quiz && !quiz.answer)) return;
  const seg = layout.segments[segment]; if (!seg) return;
  const returnTo = opener ?? $<HTMLCanvasElement>("#ecg"), dialog = $<HTMLDialogElement>("#dialog");
  openDialog(`Explorar ${seg.polarity < 0 ? "−" : ""}${seg.lead}`, '<div id="lead-explorer"></div>');
  dialog.classList.add("lead-dialog"); dialog.setAttribute("aria-label", "Explorar una derivación"); dialog.setAttribute("closedby", "any");
  const disposeExplorer = mountLeadExplorer($("#lead-explorer"), session.signal, c, seg, time, session.measurement, {mode:leadMarkMode,onChange:mode=>{leadMarkMode=mode;}});
  // Move from the paper magnifier to the same lead and, when the magnifier
  // cursor is visible, the same acquired sample. Dispose the magnifier first.
  const lens = $("#lead-explorer");
  const tools = dialog.querySelector(".lead-lens-controls");
  let handoff: {lead: Lead; time?: number} | undefined;
  if (tools) {
    const link = document.createElement("button");
    link.type = "button";
    link.className = "lm-from-paper";
    link.setAttribute("aria-label","Explorar esta derivación en el corazón");
    link.title = "Explorar esta derivación en el corazón";
    link.innerHTML = `${icon("compass")}<span>Explorar</span>`;
    link.onclick = () => {
      const instant = lens.querySelector('.lens-playback-cursor[visibility="visible"]')
        ? Number(lens.dataset.playheadTime) : undefined;
      handoff = {lead:lens.dataset.lead as Lead, time:instant};
      dialog.close();
    };
    tools.append(link);
  }
  const fallbackDismiss = (e: MouseEvent) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  };
  if (!("closedBy" in HTMLDialogElement.prototype)) dialog.addEventListener("click", fallbackDismiss);
  dialog.addEventListener("close", () => {
    disposeExplorer?.();
    dialog.classList.remove("lead-dialog"); dialog.removeAttribute("aria-label"); dialog.removeAttribute("closedby");
    dialog.removeEventListener("click", fallbackDismiss);
    if (returnTo.isConnected) returnTo.focus({preventScroll:true});
    if (handoff && !dialog.open) exploreBeat(handoff);
  }, {once:true});
  $("#dialog-content [data-action=close-dialog]").focus();
}
function animate(t: number) {
  if (c.view.mode === "monitor" && monitor && !session.paused) {
    if (lastFrame) session.advance(Math.min(0.1, (t - lastFrame) / 1000), c.view.mode);
    monitor.frame(session.elapsed);
    if (audioOn && session.signal) {
      const source = monitor.sourceTime(session.elapsed);
      const b = session.signal.events.beats.find(
        (b) => b.time >= source - 0.022 && b.time <= source + 0.008,
      );
      if (b && b.time !== lastBeep) {
        lastBeep = b.time;
        beep();
      }
    }
  }
  lastFrame = t;
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
function beep() {
  if (!audioContext) return;
  const o = audioContext.createOscillator(),
    g = audioContext.createGain();
  o.frequency.value = 880;
  g.gain.setValueAtTime(0.035, audioContext.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.065);
  o.connect(g);
  g.connect(audioContext.destination);
  o.start();
  o.stop(audioContext.currentTime + 0.07);
}
function selectPreset(id: string) {
  const p = presetById(id);
  if (!p || p.strategy === "pending") return;
  activeCatalogFamily = catalogFamilyForPreset(p,activeCatalogFamily);
  catalogIndexOpen = false;
  search = ""; group = "";
  $<HTMLInputElement>("#case-search").value = "";
  const acquisition = c.acquisition;
  const next = fromPreset(p, c.view);
  next.acquisition = acquisition;
  // Compare the complete case, not just its ID: imported/edited cases can share it.
  const same = (Object.keys({...c, ...next}) as (keyof ECGCase)[])
    .every(key => JSON.stringify(c[key]) === JSON.stringify(next[key]));
  // Starting another exercise must reset/conceal reading tools even when the
  // random question happens to select the currently displayed clinical case.
  if (same && session.canExport && !quiz) {
    renderCatalog(); $("#catalog").classList.remove("open"); return;
  }
  $(".reading-more").removeAttribute("open");
  clearAdjustmentContext();
  c = next;
  explorationOrigin=createExplorationOrigin(p,c);
  caliper = null;
  session.resetTools();
  annotations = false;
  renderCatalog();
  renderControls();
  renderInfo();
  generate();
  $("#catalog").classList.remove("open");
}
function setValue(key: string, value: unknown) {
  if (!isCaseControlKey(key)) return;
  if (quiz && !keepsPractice(key)) { leavePractice(); renderInfo(); }
  if (key.startsWith("view.") && key !== "view.grid" && key !== "view.palette") {
    caliper = null; pendingPaperAnchor = null;
  }
  if (!key.startsWith("view.")) {
    if (isAdjustmentKey(key)) {
      // A burst keeps the first baseline: session.signal is the accepted result only before the edit.
      if (!adjustmentKeys.size) adjustmentBaseline = session.canExport && session.signal ? adjustmentSnapshot(c, session.signal) : null;
      adjustmentKeys.add(key);
      adjustmentText = null;
    } else clearAdjustmentContext();
  }
  c = changeCase(c, key, value);
  if (session.measurement && (key === "view.timing" || key === "view.format"))
    session.selectBeat(representativeBeat(session.measurement, visibleSegmentEnd()));
  if (!key.startsWith("view.")) { renderCatalog(); renderInfo(); }
  else renderDescription();
}
/** Natural P/T axes: show the patient's actual axis on the slider until it is moved. */
function syncNaturalAxes(s: Signal) {
  for (const key of ["pAxis", "tAxis"] as const) {
    const value = s.truth[key];
    if (value === undefined) continue;
    const shown = Math.round(value / 5) * 5;
    const input = document.querySelector<HTMLInputElement>(`input[data-key="${key}"]`);
    const output = document.querySelector(`[data-output="${key}"]`);
    if (input) input.value = String(shown);
    if (output) output.innerHTML = `${shown} <small>°</small>`;
  }
}
function visibleSegmentEnd(): number {
  if (c.view.mode !== "paper" || c.view.timing !== "simultaneous")
    return Infinity;
  return c.view.format === "12x1" ? 10 : c.view.format === "6x2" ? 5 : 2.5;
}
document.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "case-search") {
    search = el.value.toLocaleLowerCase("es");
    renderCatalog();
    return;
  }
  const key = el.dataset.key;
  if (!key || el.type !== "range") return;
  const before = c;
  setValue(key, Number(el.value));
  // Moving a slider fixes it: drop the "natural" hint without re-rendering.
  const text = el.closest("label")?.querySelector("span")?.firstChild;
  if (text?.nodeType === Node.TEXT_NODE) text.textContent = (text.textContent ?? "").replace(" (natural del paciente)", "");
  // Controls that still follow the patient may change with it (F2.3: e.g. the
  // precordial rotation picks the person): refresh their sliders in place.
  for (const k of Object.keys(NATURAL_CONTROLS) as NaturalControl[]) {
    if (k === key || c[k] === before[k]) continue;
    const slider = document.querySelector<HTMLInputElement>(`input[type=range][data-key="${k}"]`), out = document.querySelector(`[data-output="${k}"]`);
    if (slider) slider.value = String(c[k]);
    if (out) out.innerHTML = `${c[k]} <small>${out.querySelector("small")?.textContent || ""}</small>`;
  }
  const output = document.querySelector(`[data-output="${key}"]`);
  if (output)
    output.innerHTML = `${el.value} <small>${output.querySelector("small")?.textContent || ""}</small>`;
  syncQuickControls();
  if (key.startsWith("view.")) {
    draw();
  } else {
    invalidateSignal();
    window.clearTimeout(timer);
    timer = window.setTimeout(generate, 130);
  }
});
/** Numeric fields commit through the existing slider pipeline. Invalid drafts
 * never reach the case or worker; editing a number remains local until commit. */
function commitQuickNumber(input: HTMLInputElement, report = true) {
  const key = input.dataset.quickNumber;
  if (!key || !isCaseControlKey(key) || input.disabled || $("#quick-adjust").hidden) return;
  const value = input.valueAsNumber;
  if (!Number.isFinite(value) || !input.checkValidity()) { if (report) input.reportValidity(); return; }
  if (value === c[key as keyof ECGCase]) return;
  const slider = $("#quick-adjust").querySelector<HTMLInputElement>(`input[type="range"][data-key="${key}"]`);
  if (!slider || slider.disabled) return;
  slider.value = String(value);
  slider.dispatchEvent(new Event('input', {bubbles: true}));
  input.value = String(c[key as keyof ECGCase]);
}
$("#quick-adjust").addEventListener('change', event => {
  const input = event.target;
  if (input instanceof HTMLInputElement && input.dataset.quickNumber) commitQuickNumber(input, false);
});
$("#quick-adjust").addEventListener('focusout', event => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || !input.dataset.quickNumber) return;
  const key = input.dataset.quickNumber;
  if (isCaseControlKey(key) && (!Number.isFinite(input.valueAsNumber) || !input.checkValidity()))
    input.value = String(c[key as keyof ECGCase]);
});
$("#quick-adjust").addEventListener('keydown', event => {
  const e = event as KeyboardEvent, input = e.target;
  if (e.key === 'Enter' && !e.isComposing && input instanceof HTMLInputElement && input.dataset.quickNumber) {
    e.preventDefault(); commitQuickNumber(input);
  }
});
document.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement | HTMLSelectElement;
  const key = el.dataset.key;
  if (!key) return;
  if ((el as HTMLInputElement).type === "range") return;
  if (!isCaseControlKey(key)) return;
  const value = controlValue(
    c,
    key,
    el instanceof HTMLInputElement && el.type === "checkbox"
      ? el.checked
      : el.value,
  );
  setValue(key, value);
  if (key === "acquisition") saveAcquisitionPreference(c.acquisition ?? "realistic");
  renderControls();
  renderInfo();
  if (key.startsWith("view.")) {
    // Same trace: the sliders keep showing the patient's natural P/T axes.
    if (session.signal) syncNaturalAxes(session.signal);
    draw();
  } else generate();
});
$("#case-search").addEventListener("keydown", (e) => {
  if ((e as KeyboardEvent).key === "Escape" && search) {
    e.preventDefault(); e.stopPropagation();
    $<HTMLInputElement>("#case-search").value = "";
    search = "";
    renderCatalog();
  }
});

function showMeasurements() {
  if (quiz && !quiz.answer) return;
  if (session.signal && session.measurement) openDialog("Medidas", measurementsOverview(session.signal, session.measurement, c),
    `<button type="button" class="btn measurement-start" data-action="start-caliper"${c.view.mode === 'monitor' ? ' disabled title="Disponible en papel y tira de ritmo"' : ''}>Medir en trazado</button>`);
  else
    toast("Las medidas estarán disponibles al generar correctamente la señal.");
}
function toggleCaliper(activate = !session.caliperOn) {
  if (!session.signal || c.view.mode === 'monitor') return;
  if (activate !== session.caliperOn) {
    const pageX = window.scrollX, pageY = window.scrollY, panel = $(".trace-panel");
    const panelTop = panel.getBoundingClientRect().top + pageY;
    session.toggleCaliper(c.view.mode);
    if (session.caliperOn && !caliper && layout) caliper = initialCaliper(layout, c.view, session.signal.fs);
    draw();
    // Near the end of a short screen, collapsing fields can push the sticky
    // tools above the viewport. Retain only the space needed to reach them.
    panel.style.minHeight = session.caliperOn ? "" : `${Math.max(0,pageY + $(".trace-toolbar").offsetHeight - panelTop)}px`;
    // A compact reading guide may leave too little document below the paper.
    // Reserve only the missing tail so native scroll clamping cannot move it.
    if (!session.caliperOn) {
      const missingTail = pageY + window.innerHeight - document.documentElement.scrollHeight;
      if (missingTail > 0) panel.style.minHeight = `${panel.getBoundingClientRect().height + missingTail}px`;
    }
    window.scrollTo({left:pageX, top:pageY, behavior:"instant"});
  }
  $<HTMLCanvasElement>('#ecg').focus({preventScroll:true});
}
function showAbout() {
  const concealed = !!quiz && !quiz.answer, p = currentPreset();
  const customExploration=!!explorationOrigin&&explorationChanges(explorationOrigin,c).length>0&&!concealed;
  let caseInfo = "";
  if (!concealed) {
    const provenance = modelProvenance(c, p);
    const warnings = [...caseContext(c).warnings, ...(session.signal?.warnings ?? [])];
    if (c.rhythm === "af") warnings.push(usesRealisticBase(c)
      ? "FA aprendida de PTB-XL: intervalos RR independientes (gamma, CV 0,10–0,35 según la semilla). No simula memoria del nodo AV ni cambios de organización de las ondas f; la FC programada es una media de largo plazo."
      : "FA representativa: intervalos RR independientes (gamma, CV 0,22). No simula memoria del nodo AV ni toda la variabilidad entre pacientes; la FC programada es una media de largo plazo.");
    caseInfo = `<p>${esc(caseReading(c).subtitle)}</p><p>${esc(acquisitionDescription(c))}</p><div class="model-note"><p>${esc(provenance.summary)}</p><p>${esc(provenance.evidence)}</p>${provenance.limitations.map(limit => `<p>${esc(limit)}</p>`).join("")}</div>${warnings.map(w => `<p class="warning">${esc(w)}</p>`).join("")}${controlLimitsHtml(c)}`;
  }
  openDialog(
    "Información y fuentes",
    `<div class="information-content">${aboutDialogHtml(caseInfo, (!concealed && p && !customExploration && !c.artifacts.reversed ? omiSheetHtml(p.id, false, false) : "") + (!concealed && p ? omiReferencesHtml(p.id) : ""))}<p class="control-note" data-product-version="${APP_VERSION}">ECG Lab · v${APP_VERSION}</p></div>`,
  );
}
let savedCaseSnapshot: ECGCase[] = [];
function exportDialog() {
  const stored = savedCaseState();
  savedCaseSnapshot = stored.cases;
  openDialog(
    "Exportar y guardar",
    exportDialogHtml(c, session.canExport, savedCaseSnapshot, stored.warning),
  );
}
// The jump belongs to the toolbar, outside the calibrated paper. Observe the whole
// group so a second row below the fold also gets a shortcut.
const answerJump = $<HTMLButtonElement>('[data-action="answer-jump"]');
const answerObserver = new IntersectionObserver(entries => {
  const current = entries.at(-1);
  if (!current?.target.isConnected || !quiz || quiz.answer || !session.canExport) return;
  answerJump.hidden = current.boundingClientRect.bottom <= (current.rootBounds?.bottom ?? innerHeight) + 1;
}, {threshold:[0,1]});
function renderQuiz() {
  answerObserver.disconnect();
  answerJump.hidden = true;
  renderMetrics();
  const panel = $("#quiz-panel");
  panel.hidden = !quiz;
  if (!quiz) { panel.replaceChildren(); return; }
  const q = quiz, feedback = q.answer ? practiceFeedback(q.preset.id as PracticeId, c, session.signal, session.measurement) : null;
  panel.innerHTML = practicePanelHtml(q, session.canExport, feedback);
  if (!q.answer && session.canExport) answerObserver.observe($(".quiz-choices"));
}
// Only the previous alternatives for each pattern are retained, for this tab only.
const lastChoices = new Map<string, string[]>();
function startQuiz() {
  adjustOpen = false;
  automaticOn = stHighlight = false;
  const rng = new Uint32Array(5);
  crypto.getRandomValues(rng);
  quiz = createPractice(Array.from(rng), lastChoices);
  lastChoices.set(quiz.preset.id, quiz.choices.map(option=>option.id));
  const choices = quiz.choices;
  for (let i = choices.length - 1; i > 0; --i) {
    const j = rng[i+1] % (i+1);
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  selectPreset(quiz.preset.id);
  // A fresh exercise starts at the origin, even after jumping to a precordial lead.
  pendingPaperAnchor = null;
  renderQuiz();
  renderInfo();
  $("#case-title").focus({preventScroll:true});
  $("#canvas-wrap").scrollTo({left:0, top:0, behavior:"instant"});
  window.scrollTo(0,0);
}
function leavePractice() {
  const wasActive = quiz !== null;
  quiz = null;
  renderQuiz();
  if (!wasActive) return;
  // Practice offered the acquisition select in Vista; rebuilding the toolbar
  // withdraws it outside practice. The value and the saved preference are kept.
  renderScales();
}
/** A whole case from outside the catalog (saved, imported file or shared link). */
function openCase(next: ECGCase) {
  clearAdjustmentContext();
  c = withInterfaceView(next);
  explorationOrigin = null;
  leavePractice();
  renderCatalog();
  renderControls();
  renderInfo();
  generate();
}
/** Back to the preset the exploration started from, keeping the current view. */
function restoreOrigin(origin: ExplorationOrigin) {
  clearAdjustmentContext();
  c = restoreExplorationOrigin(origin, c);
  caliper = null;
  session.resetTools();
  annotations = false;
  renderCatalog();
  renderControls();
  renderInfo();
  generate();
  toast("ECG reiniciado");
}
/** Buttons ([data-action]) owned here; workspace navigation and export have their own. */
/** Magnified beat for reading J and the ST by hand (not during practice). */
function openStZoom(lead?: Lead, beat?: number) {
  if (!session.signal || (quiz && !quiz.answer)) return;
  const chosen = lead ?? defaultZoomLead(session.signal);
  openDialog("ST ampliado: punto J y medición manual", stZoomHtml(chosen));
  mountStZoom($("#dialog-content .st-zoom"), session.signal, chosen, palettes[currentTheme() === "dark" ? "dark" : "paper"], beat);
  $("#dialog-content [data-action=close-dialog]").focus();
}
function openStDistribution(lead?: Lead, beat?: number) {
  if (!session.signal || (quiz && !quiz.answer)) return;
  openDialog("Distribución del ST: derivaciones y orientación", stDistributionHtml());
  mountStDistribution($("#dialog-content .st-distribution"), session.signal, c.artifacts.reversed, openStZoom, { lead, beat });
  $("#dialog-content [data-action=close-dialog]").focus();
}
let comparisonReferenceId = 'sinus';
async function openComparison() {
  if (!session.signal || !session.canExport || (quiz && !quiz.answer)) return;
  const signal = session.signal, ecg = cloneCase(c);
  const isCurrent = requestDialog();
  let opened = false;
  try {
    const { caseComparisonHtml, mountCaseComparison } = await import("./ui/case-comparison");
    if (!isCurrent() || signal !== session.signal || !session.canExport || (quiz && !quiz.answer)) return;
    openDialog("Comparar ECG", caseComparisonHtml());
    opened = true;
    const dialog = $<HTMLDialogElement>("#dialog"), host = $(".case-comparison");
    dialog.classList.add("comparison-dialog");
    const dispose = mountCaseComparison(host, signal, ecg, comparisonReferenceId);
    let finished = false;
    const cleanup = () => {
      if (finished) return; finished = true;
      comparisonReferenceId=host.querySelector<HTMLSelectElement>('#comparison-reference')!.value;
      dispose(); observer.disconnect(); dialog.classList.remove("comparison-dialog");
      dialog.removeEventListener("close", cleanup);
    };
    const observer = new MutationObserver(() => { if (!host.isConnected) cleanup(); });
    observer.observe($("#dialog-content"), { childList: true });
    dialog.addEventListener("close", cleanup);
  } catch { if (opened || isCurrent()) toast("No se pudo abrir la comparación. Inténtalo de nuevo."); }
}
const ACTIONS: Record<string, (target: HTMLElement) => void | Promise<void>> = {
  read: () => {
    if (quiz) { clearAdjustmentContext(); leavePractice(); renderInfo(); draw(); }
    $("#case-title").focus({preventScroll:true});
    window.scrollTo(0,0);
  },
  practice: () => {
    if (!quiz) startQuiz();
    else $("#quiz-panel").scrollIntoView({block:"nearest"});
  },
  adjust: () => {
    if (quiz) return;
    adjustOpen = !adjustOpen;
    syncAdjustmentVisibility();
    draw();
    const target = adjustOpen ? $("#quick-adjust") : $('[data-action="adjust"]');
    target.focus({preventScroll:true});
    target.scrollIntoView({block:"nearest"});
  },
  "answer-jump": () => {
    const first = document.querySelector<HTMLButtonElement>("#quiz-panel [data-answer]:enabled");
    if (!first) return;
    first.focus({preventScroll:true});
    $(".quiz-choices").scrollIntoView({block:"center", behavior:"instant"});
  },
  "review-trace": () => {
    if (!quiz?.answer || !session.canExport) return;
    const target = caseReading(c).findings.find(f => findingTarget(f)?.leads.includes(studyLead()!));
    if (target) {
      activeFinding = target;
      if (session.caliperOn) session.toggleCaliper("paper");
      draw();
    }
    jumpToLead();
  },
  "review-map": () => { if (quiz?.answer) exploreBeat(echoEntry() ?? {lead:studyLead()}); },
  "jump-lead": () => jumpToLead(jumpLead()),
  "axis-example": () => openQrs(true),
  "compare-leads": () => {
    if (quiz) return;
    const map = studyMap();
    if (!map) return;
    const [lead, pair] = map.info.pair;
    exploreBeat({lead, pair});
  },
  "sheet-start": () => { $("#canvas-wrap").scrollTo(0,0); $("#ecg").focus({preventScroll:true}); },
  "wall-echo": () => { const entry = echoEntry(); if (entry) exploreBeat(entry); },
  "catalog-index": () => {
    catalogIndexOpen = !!search || !catalogIndexOpen; search = ""; group = "";
    $<HTMLInputElement>("#case-search").value = ""; renderCatalog();
    const destination=catalogIndexOpen ? $('#catalog-families [aria-pressed="true"]') : $("[data-action=catalog-index]");
    destination.focus({preventScroll:true});
    if(catalogIndexOpen)destination.scrollIntoView({block:'nearest'});
  },
  "catalog-family": (target) => {
    catalogIndexOpen = false;
    activeCatalogFamily = target.dataset.catalogFamily!; search = ""; group = "";
    $<HTMLInputElement>("#case-search").value = ""; renderCatalog();
    $("#case-list").scrollTop = 0;
    $("[data-action=catalog-index]").focus({preventScroll:true});
  },
  "lead-map": () => {
    const target = activeFinding && findingTarget(activeFinding);
    if (!target || target.premature) return exploreBeat();
    const [lead] = target.leads;
    const pair = target.leads.length === 2 ? target.leads[1] :
      lead === "V1" && target.leads.includes("V6") ? "V6" : undefined;
    const focus = target.focus === "st" ? "j" : target.focus === "repolarization" ? "after" :
      activeFinding === "P positiva en II, negativa en aVR" ? "before" : undefined;
    exploreBeat({lead,pair,focus});
  },
  compare: () => openComparison(),
  "clear-search": () => {
    search = ""; group = "";
    $<HTMLInputElement>("#case-search").value = "";
    renderCatalog(); $("#case-search").focus();
  },
  "description-info": (target) => {
    if (!description) return;
    const kind = target.closest<HTMLElement>("[data-info]")!.dataset.info as DescriptionInfo;
    openDialog(descriptionInfoTitle(kind), descriptionInfoHtml(kind, description.measures, description.axis, description.axisContext));
  },
  "st-reference": () => {
    const line = description?.lines.find((l) => l.key.replace(/\s+/g, "") === "Ref.ST");
    // The ST tools hang off the reference note; each opens its own dialog in place and
    // keeps the existing guards in openStZoom / openStDistribution.
    if (line) openDialog("Referencia del ST",
      `<p>${esc(line.text)}</p><div class="st-reference-actions"><button type="button" class="btn" data-action="st-zoom">Ampliar ST</button><button type="button" class="btn" data-action="st-distribution">Explorar distribución ST</button></div>`);
  },
  "st-zoom": () => openStZoom(),
  "st-distribution": target => {
    const zoom = target.closest<HTMLElement>(".st-zoom");
    openStDistribution(zoom?.dataset.selectedLead as Lead | undefined, zoom?.dataset.zoomBeat === undefined ? undefined : Number(zoom.dataset.zoomBeat));
  },
  pause: () => {
    if (!session.signal || c.view.mode !== "monitor") return;
    session.togglePause(c.view.mode);
    syncTraceTools();
  },
  caliper: () => toggleCaliper(),
  "zoom-in": () => setPaperZoom(paperZoom+.25),
  "zoom-out": () => setPaperZoom(paperZoom-.25),
  "zoom-reset": () => setPaperZoom(1),
  'start-caliper': () => {
    if (!session.signal || c.view.mode === 'monitor') return;
    const dialog = $<HTMLDialogElement>('#dialog');
    if (!dialog.open) return;
    // Transfer focus only after native modal closure, then keep any existing marks.
    dialog.addEventListener('close', () => toggleCaliper(true), {once: true});
    closeDialog();
  },
  "clear-caliper": () => { caliper = null; draw(); },
  automatic: () => { if (!session.canExport || c.view.mode !== "paper" || (quiz && !quiz.answer)) return; automaticOn = !automaticOn; if (automaticOn) { stHighlight = false; annotations = false; } draw(); },
  "lens-st": () => { if (!quiz || quiz.answer) { stHighlight = !stHighlight; if (stHighlight) automaticOn = false; draw(); } },
  sound: async () => {
    audioOn = !audioOn;
    if (audioOn) {
      audioContext ??= new AudioContext();
      await audioContext.resume();
    }
    $('[data-action="sound"]').classList.toggle("active", audioOn);
    toast(audioOn ? "Sonido activado" : "Sonido desactivado");
  },
  theme: () => {
    applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
    draw();
  },
  reset: () => {
    if (explorationOrigin && explorationChanges(explorationOrigin, c).length) restoreOrigin(explorationOrigin);
    else { selectPreset(c.presetId === "custom" ? "sinus" : c.presetId); toast("ECG reiniciado"); }
  },
  quiz: () => startQuiz(),
  "end-quiz": () => { ACTIONS.read($("#case-title")); },
};
document.addEventListener("click", async (e) => {
  const target = e.target as HTMLElement,
    variant = target.closest<HTMLElement>("[data-variant]"),
    preset = target.closest<HTMLElement>("[data-preset]"),
    mode = target.closest<HTMLElement>("[data-mode]"),
    answer = target.closest<HTMLElement>("[data-answer]"),
    saved = target.closest<HTMLElement>("[data-saved]");
  const leadButton = target.closest<HTMLElement>("[data-reading-segment]"), findingButton = target.closest<HTMLElement>("[data-finding]");
  if (leadButton) { openLeadDetail(Number(leadButton.dataset.readingSegment), undefined, leadButton); return; }
  if (findingButton && session.canExport && !(quiz && !quiz.answer)) {
    const label = findingButton.dataset.finding!;
    activeFinding = activeFinding === label ? null : label;
    if (c.view.mode !== "paper") { c.view.mode = "paper"; caliper = null; pendingPaperAnchor = null; session.changeMode("paper"); renderScales(); }
    if (session.caliperOn) session.toggleCaliper("paper");
    draw();
    // Reveal the actual mark through both the zoomed paper and page scrollports.
    // Scrolling only the page can leave the highlighted lead above the paper viewport.
    $("#reading-overlay .reading-focus-box")?.scrollIntoView({block:"center",inline:"center",behavior:"instant"});
    return;
  }
  if (target.closest('[data-action="clear-finding"]')) { activeFinding = null; draw(); return; }
  if (variant) {
    if (quiz && !quiz.answer) return;
    const id = variant.dataset.variant!;
    const active = currentPreset();
    if (!active || !diagnosisForPreset(active).variants.some(v => v.id === id) || active.id === id) return;
    leavePractice(); selectPreset(id);
    document.getElementById(`variant-tab-${id}`)?.focus({preventScroll:true});
    return;
  }
  if (preset) {
    if (quiz && !quiz.answer) return;
    leavePractice();
    activeCatalogFamily=preset.closest<HTMLElement>('[data-index-family]')?.dataset.indexFamily ?? activeCatalogFamily;
    selectPreset(preset.dataset.preset!);
    return;
  }
  if (mode) {
    if (c.view.mode === mode.dataset.mode) return;
    c.view.mode = mode.dataset.mode as ECGCase["view"]["mode"];
    caliper = null;
    pendingPaperAnchor = null;
    session.changeMode(c.view.mode);
    renderScales();
    draw();
    return;
  }
  if (answer && answerPractice(quiz, answer.dataset.answer, session.canExport)) {
    renderQuiz();
    renderInfo();
    draw();
    $(".practice-feedback")?.focus({preventScroll:true});
    $("#quiz-panel").scrollIntoView({block:"nearest"});
    return;
  }
  if (saved) {
    const selected = savedCaseAt(savedCaseSnapshot, Number(saved.dataset.saved));
    if (!selected) { toast("El caso seleccionado no está disponible; vuelve a abrir la lista."); return; }
    closeDialog();
    openCase(selected);
    return;
  }
  const action = target.closest<HTMLElement>("[data-action]")?.dataset.action;
  if (!action) return;
  if (workspaceNavigation.handle(action, !!quiz && !quiz.answer)) return;
  if (Object.hasOwn(ACTIONS, action)) await ACTIONS[action](target);
  await handleExportAction(action, {
    c,
    signal: session.signal,
    canExport: session.canExport,
    hideName: !!quiz && !quiz.answer,
    toast,
    refreshDialog: exportDialog,
  });
});
$<HTMLInputElement>("#file-input").addEventListener("change", async (e) => {
  const el = e.target as HTMLInputElement,
    f = el.files?.[0];
  if (!f) return;
  try {
    if (f.size > 50000)
      throw new Error("El caso excede el tamaño máximo de 50 kB.");
    const next = normalizeImportedCase(JSON.parse(await f.text()));
    closeDialog();
    openCase(next);
    toast("Caso importado");
  } catch (err) {
    toast("No se pudo importar: " + (err as Error).message);
  }
  el.value = "";
});
const canvas = $<HTMLCanvasElement>("#ecg");
let leadTap: { x: number; y: number; segment: number; time: number; left: number; top: number; stamp: number } | null = null;
const paperViewport = $("#canvas-wrap");
let paperPan: {id:number;x:number;y:number;left:number;top:number;moved:boolean} | null = null;
function endPaperPan() {
  const id=paperPan?.id; paperPan=null; paperViewport.classList.remove("paper-dragging");
  if(id!==undefined && paperViewport.hasPointerCapture(id))paperViewport.releasePointerCapture(id);
}
paperViewport.addEventListener("pointerdown", e => {
  if(!paperViewport.classList.contains("paper-pannable") || !e.isPrimary || e.button!==0 || (e.target as Element).closest('button'))return;
  paperPan={id:e.pointerId,x:e.clientX,y:e.clientY,left:paperViewport.scrollLeft,top:paperViewport.scrollTop,moved:false};
},true);
paperViewport.addEventListener("pointermove", e => {
  if(!paperPan || paperPan.id!==e.pointerId)return;
  if(!paperViewport.classList.contains("paper-pannable")){endPaperPan();return;}
  const dx=e.clientX-paperPan.x,dy=e.clientY-paperPan.y;
  if(!paperPan.moved && Math.hypot(dx,dy)<6)return;
  paperPan.moved=true; leadTap=null;
  paperViewport.setPointerCapture(e.pointerId);paperViewport.classList.add("paper-dragging");
  paperViewport.scrollLeft=paperPan.left-dx;paperViewport.scrollTop=paperPan.top-dy;
  e.preventDefault();e.stopPropagation();
},true);
paperViewport.addEventListener("pointerup", e => {
  if(paperPan?.moved){e.preventDefault();e.stopPropagation();leadTap=null;}
  endPaperPan();
},true);
paperViewport.addEventListener("pointercancel",()=>{leadTap=null;endPaperPan();});
paperViewport.addEventListener("lostpointercapture",e=>{
  // Touch starts with implicit capture on the canvas. Its loss bubbles here
  // when the viewport takes over; only losing our own capture ends a pan.
  if(e.target===paperViewport && e.pointerId===paperPan?.id)endPaperPan();
});
function pointer(e: PointerEvent) {
  return layout ? sheetPoint(canvas.getBoundingClientRect(), e.clientX, e.clientY, layout) : null;
}
canvas.addEventListener("pointerdown", (e) => {
  if (!session.caliperOn && layout && session.signal && c.view.mode === "paper" && e.isPrimary && e.button === 0) {
    const pos = pointer(e);
    const seg = pos ? layout.segments[segmentIndexAt(layout, pos)] : undefined;
    if (seg && pos) {
      leadTap = { x:e.clientX, y:e.clientY, segment:layout.segments.indexOf(seg), time:seg.start + (pos.x - seg.x) / c.view.speed,
        left:$("#canvas-wrap").scrollLeft, top:window.scrollY, stamp:e.timeStamp };
    }
    return;
  }
  if (!session.caliperOn || !layout || (c.view.mode === "monitor" && !session.paused)) return;
  const pos = pointer(e);
  if (!pos) return;
  const i = segmentIndexAt(layout, pos);
  if (i < 0) return;
  if (!session.signal) return;
  caliper = placeCaliper(initialCaliper(layout,c.view,session.signal.fs,i),1,pos,layout,c.view,session.signal.fs);
  caliper = placeCaliper(caliper,2,pos,layout,c.view,session.signal.fs);
  canvas.focus({preventScroll:true});
  dragging = true;
  canvas.setPointerCapture(e.pointerId);
  draw();
});
canvas.addEventListener("pointermove", (e) => {
  if (!dragging || !caliper || !layout) return;
  const pos = pointer(e);
  if (!pos) return;
  if (!session.signal) return;
  caliper = placeCaliper(caliper,2,pos,layout,c.view,session.signal.fs);
  draw();
});
canvas.addEventListener("pointerup", e => {
  dragging = false;
  const tap = leadTap; leadTap = null;
  if (tap && Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<6 && e.timeStamp-tap.stamp<800 &&
      Math.abs($("#canvas-wrap").scrollLeft-tap.left)<2 && Math.abs(window.scrollY-tap.top)<2) openLeadDetail(tap.segment,tap.time);
});
canvas.addEventListener("pointercancel", () => { dragging = false; leadTap = null; });
document.addEventListener("keydown", (e) => {
  // Character shortcuts belong to the focused trace only. Native fields/buttons
  // keep their keyboard behavior; do not intercept screen-reader modifiers.
  if (e.target !== canvas || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || $<HTMLDialogElement>("#dialog").open) return;
  const key=e.key.toLowerCase();
  if(!session.caliperOn && c.view.mode === "paper" && paperZoom>1 && e.key.startsWith("Arrow")) {
    e.preventDefault();const step=e.shiftKey?160:40;
    paperViewport.scrollBy({left:e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0,top:e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0,behavior:'instant'});
    return;
  }
  if (key === "?") {
    e.preventDefault();
    openDialog("Atajos de teclado", keyboardHelpHtml());
    return;
  }
  if (session.caliperOn && session.signal && layout && e.key.startsWith("Arrow")) {
    e.preventDefault();
    caliper=moveCaliper(caliper??initialCaliper(layout,c.view,session.signal.fs),caliperEditor.endpoint,e.key,layout,c.view,session.signal.fs,e.shiftKey);
    draw();
    const r=canvas.getBoundingClientRect(), end=caliperEditor.endpoint===1;
    keepInView($("#canvas-wrap"),
      r.left+(end?caliper.x1:caliper.x2)/layout.widthMm*r.width,
      r.top+(end?caliper.y1:caliper.y2)/layout.heightMm*r.height);
    return;
  }
  if (!['m','p','v','g','c',' '].includes(key)) return;
  e.preventDefault();
  if (key===' ' && c.view.mode==='monitor') $<HTMLButtonElement>('[data-action="pause"]').click();
  if (key==='c') toggleCaliper();
  const mode=({m:'monitor',p:'paper'} as Record<string,string>)[key];
  if(mode)$<HTMLButtonElement>(`[data-mode="${mode}"]`).click();
  if (key === 'v' || key === 'g') {
    if (key === 'v') c.view.speed = nextInCycle(SPEEDS, c.view.speed);
    else c.view.gain = c.view.chestGain = nextInCycle(GAINS, c.view.gain);
    caliper = null;
    renderScales();
    renderDescription();
    draw();
  }
});
new ResizeObserver(() => {
  $(".trace-panel").style.setProperty("--trace-tools-height", `${$(".trace-toolbar").getBoundingClientRect().height}px`);
}).observe($(".trace-toolbar"));
new ResizeObserver(() => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(draw, 90);
}).observe($("#canvas-wrap"));
$("#canvas-wrap").addEventListener("scroll", syncTraceOverflow, { passive: true });
window.addEventListener("resize", () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(draw, 90);
});
let resizeTimer = 0;
window.addEventListener("hashchange", () => {
  try {
    const next = decodeCase(location.hash);
    if (next) openCase(next);
  } catch (err) {
    toast((err as Error).message);
  }
});
document.querySelector(".brand")!.addEventListener("click", (e) => {
  e.preventDefault();
  leavePractice();
  selectPreset("sinus");
});
renderCatalog();
renderControls();
renderInfo();
generate();
if (initialError) toast(initialError);
