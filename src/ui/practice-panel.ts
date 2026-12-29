import { presetTitle } from "../presets/nomenclature";
import { presetById } from "../presets/catalog";
import { btn, esc } from "./helpers";
import type { Lead } from "../engine/types";
import type { PracticeState } from "./practice-session";
import { PRACTICE, type PracticeId } from "./practice-feedback";

interface PracticeFeedbackView {
  observations: readonly string[];
  limitations: readonly string[];
  leads: string;
  cue: string;
}

// Where to start looking, and the feature to compare if this was the alternative chosen.
const contrast: Record<PracticeId, [Lead, string]> = {
  sinus: ["II", "Busca una P sinusal antes de cada QRS y un PR estable."],
  av1: ["II", "En el bloqueo de primer grado el PR es prolongado y cada P conduce."],
  wenckebach: ["II", "En el Wenckebach típico, el PR se alarga hasta que una P queda sin conducir."],
  complete: ["II", "En el bloqueo completo las ondas P y los QRS siguen ritmos independientes."],
  af: ["II", "En la fibrilación auricular busca RR irregulares y ausencia de P reproducibles."],
  flutter: ["II", "En el flutter busca una actividad auricular repetitiva que continúa entre los QRS."],
  bigeminy: ["II", "En el bigeminismo se alternan un latido de base y uno prematuro."],
  vt: ["V1", "En una taquicardia de QRS ancho, la disociación AV favorece un origen ventricular."],
  vvi: ["V1", "En el ejemplo VVI hay espigas antes de los complejos estimulados."],
  rbbb: ["V1", "En el bloqueo derecho típico busca una R′ terminal en V1 y una S ancha en I o V6."],
  lbbb: ["V1", "En el bloqueo izquierdo típico busca un QRS negativo en V1 y una R ancha en las laterales."],
  anterior: ["V3", "En el caso anterior el cambio principal del ST está en las precordiales."],
  inferior: ["III", "En el caso inferior el cambio principal del ST está en II, III y aVF."],
  wellens_b: ["V3", "En el patrón B de Wellens destacan las T negativas y simétricas en precordiales."],
};
export const practiceLead = (id:PracticeId) => contrast[id][0];

export function practicePanelHtml(q: PracticeState, canExport: boolean, feedback: PracticeFeedbackView | null) {
  const choices = `<div class="quiz-choices">${q.choices.map(p => `<button data-answer="${esc(p.id)}" ${q.answer || !canExport ? "disabled" : ""} class="${q.answer && p.id === q.preset.id ? "correct" : q.answer === p.id ? "incorrect" : ""}">${esc(presetTitle(p))}</button>`).join("")}</div>`;
  if (!q.answer || !feedback) return `<div class="quiz-top"><strong>¿Qué patrón representa este ejercicio?</strong>
      <button data-action="end-quiz">Salir de práctica</button></div>
    ${choices}
    <details class="quiz-hint"><summary>Necesito una pista</summary>
      <p>Compara los RR. Sigue las ondas P y su relación con cada QRS. Después revisa la anchura del QRS, el ST y la onda T en derivaciones vecinas.</p>
      <p>Las referencias se muestran al contestar.</p></details>`;

  const correct = q.answer === q.preset.id;
  const selected = presetById(q.answer);
  const alternativeId = correct ? PRACTICE[q.preset.id as PracticeId].alternatives[0] : q.answer as PracticeId;
  const alternative = contrast[alternativeId]?.[1];
  return `<div class="practice-feedback" role="status" tabindex="-1">
    <div class="quiz-top"><strong>${correct ? "Coincide con el caso configurado" : "Compara los rasgos del ejercicio"}</strong>
      <button data-action="end-quiz">Volver a Leer</button></div>
    <h2>${esc(presetTitle(q.preset))}</h2>
    <p><strong>Revisa ${esc(feedback.leads)}.</strong> ${esc(feedback.cue)}</p>
    <p>${correct ? "<strong>Para comparar</strong> · " : `Elegiste ${esc(selected ? presetTitle(selected) : "otra alternativa")}. `}${esc(alternative ?? "")}</p>
    <div class="practice-limits">${feedback.limitations.map(x=>`<p>${esc(x)}</p>`).join("")}</div>
    </div>
    <div class="practice-next">
      ${btn("quiz", "Siguiente caso", "chevron", "primary")}
      ${btn("review-trace", "Ver en el ECG", "pulse")}
      ${btn("review-map", "Explorar este caso", "compass")}
    </div>
    <details class="quiz-detail"><summary>Cómo se estimó y qué opciones había</summary>${choices}
      <h3>Estimación a partir de la señal</h3>
      <ul>${feedback.observations.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
      <p>Los valores de la cabecera proceden del modelo y pueden diferir de las estimaciones.</p>
      <p>Etiqueta configurada, no diagnóstico automático. La puntuación compara tu opción con el ejercicio, no mide precisión clínica.</p>
    </details>`;
}
