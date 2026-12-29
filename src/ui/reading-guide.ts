import type { ECGCase, Lead } from "../engine/types";
import type { Layout } from "../render/ecg";

// Meanings refer to the configured examples. Preserve their original provenance in the details.
const meanings: Record<string, string> = {
  anterior: "La elevación del ST en V2–V4 con descenso en inferiores orienta a afectación anterior.",
  inferior: "La elevación del ST en II, III y aVF con descenso en aVL orienta a afectación inferior.",
  inferior_lcx: "El reflejo en V1–V3 junto al cambio lateral del ST sugiere afectación posterolateral.",
  old_inferior: "Las ondas Q inferiores pueden corresponder a una cicatriz previa.",
  old_anterior: "La pérdida de R en precordiales puede corresponder a una cicatriz anteroseptal.",
};

export function readingMeaning(id: string | undefined, original: string) {
  return id && Object.hasOwn(meanings, id) ? meanings[id] : original;
}

export function paperTiming(view: ECGCase["view"]) {
  // A single column covers the same ten seconds regardless of the stored column setting.
  return view.format === "12x1" || view.timing === "simultaneous" ? "Simultáneo" : "Secuencial";
}

// Prefer the other lead once the start of the requested segment is in view.
// A long rhythm strip with the same name must not count as the short segment.
export function nextPaperLead(layout: Layout, pair: [Lead, Lead], left: number, width: number) {
  const atStart = (lead: Lead) => {
    const segment = layout.segments.find(s => s.lead === lead);
    if (!segment) return false;
    const x = segment.x * layout.pxPerMm - left;
    return x >= -1 && x + Math.min(width / 2, segment.width * layout.pxPerMm) <= width + 1;
  };
  return atStart(pair[0]) && !atStart(pair[1]) ? pair[1] : pair[0];
}
