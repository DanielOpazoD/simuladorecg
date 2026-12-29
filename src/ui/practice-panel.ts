import { presetTitle } from "../presets/nomenclature";
import { SECONDARY_ST_RATIO_LIMIT } from "../presets/teaching-limits";
import { presetById } from "../presets/catalog";
import { btn, esc } from "./helpers";
import type { Lead } from "../engine/types";
import type { PracticeState } from "./practice-session";
import type { PracticeId } from "./practice-feedback";

interface PracticeFeedbackView {
  observations: readonly string[];
  limitations: readonly string[];
  method?: readonly string[];
  leads: string;
  cue: string;
}

// Where to start looking, and the feature to compare if this was the alternative chosen.
const contrast: Record<PracticeId, [Lead, string]> = {
  sinus: ["II", "Una P positiva en II y negativa en aVR precede a cada QRS con PR estable."],
  av1: ["II", "En el bloqueo de primer grado el PR es prolongado y cada P conduce."],
  wenckebach: ["II", "El PR se prolonga progresivamente hasta que una onda P queda sin conducir."],
  complete: ["II", "En el bloqueo completo las ondas P y los QRS siguen ritmos independientes."],
  af: ["II", "En la fibrilación auricular busca RR irregulares y ausencia de P reproducibles."],
  flutter: ["II", "En el flutter busca una actividad auricular repetitiva que continúa entre los QRS."],
  bigeminy: ["II", "En el bigeminismo se alternan un latido de base y uno prematuro."],
  vt: ["V1", "QRS anchos y regulares con morfología uniforme. La anchura aislada no establece el origen."],
  vvi: ["V1", "En el ejemplo VVI hay espigas antes de los complejos estimulados."],
  rbbb: ["V1", "En el bloqueo derecho típico busca una R′ terminal en V1 y una S ancha en I o V6."],
  lbbb: ["V1", "En el bloqueo izquierdo típico busca un QRS negativo en V1 y una R ancha en las laterales."],
  anterior: ["V3", "El ST se eleva en las precordiales anteriores y desciende en las inferiores."],
  inferior: ["III", "El ST se eleva en II, III y aVF con descenso recíproco en aVL."],
  wellens_b: ["V3", "Las T negativas y simétricas en precordiales requieren correlación clínica."],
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
  const limits = feedback.limitations.map(text => text === SECONDARY_ST_RATIO_LIMIT
    ? "ST y T son aproximados. La relación ST/QRS carece de calibración clínica." : text);
  const method = [...(feedback.method ?? [])];
  if (feedback.limitations.includes(SECONDARY_ST_RATIO_LIMIT)) method.push(SECONDARY_ST_RATIO_LIMIT);
  const selected = presetById(q.answer);
  const alternative = correct ? q.choices.find(p=>p.id !== q.answer) : selected;
  const difference = alternative ? contrast[alternative.id as PracticeId][1] : "";
  return `<div class="practice-feedback" role="status" tabindex="-1">
    <div class="quiz-top"><strong>${correct ? "Respuesta correcta" : "Revisa tu respuesta"}</strong>
      <button data-action="end-quiz">Volver a Leer</button></div>
    <h2>${esc(presetTitle(q.preset))}</h2>
    <p><strong>Hallazgo clave · ${esc(feedback.leads)}</strong><br>${esc(contrast[q.preset.id as PracticeId][1])}</p>
    ${correct ? "" : `<p>Elegiste ${esc(selected ? presetTitle(selected) : "otra alternativa")}. ${esc(difference)}</p>`}
    <div class="practice-limits">${limits.map(x=>`<p>${esc(x)}</p>`).join("")}</div>
    </div>
    <div class="practice-next">
      ${btn("review-trace", "Ver en el ECG", "pulse", "primary")}
      ${btn("quiz", "Siguiente caso", "chevron")}
      ${btn("review-map", "Explorar este caso", "compass")}
    </div>
    <details class="quiz-detail"><summary>Cómo se estimó y qué opciones había</summary>${choices}
      <p>${esc(feedback.cue)}</p>
      ${correct ? `<p><strong>Para comparar</strong> · ${esc(difference)}</p>` : ""}
      <h3>Estimación a partir de la señal</h3>
      <ul>${feedback.observations.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
      ${method.map(x=>`<p>${esc(x)}</p>`).join("")}
      <p>Los valores de la cabecera proceden del modelo y pueden diferir de las estimaciones.</p>
      <p>Etiqueta configurada, no diagnóstico automático. La puntuación compara tu opción con el ejercicio, no mide precisión clínica.</p>
    </details>`;
}
