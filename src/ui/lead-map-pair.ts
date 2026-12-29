import type { Lead } from "../engine/types";
import type { LeadMapStrip } from "./lead-map-data";
import type { Challenge } from "./lead-map-lesson";

const peers: Record<Lead, Lead> = {
  I: "aVF", II: "aVR", III: "aVL", aVR: "II", aVL: "III", aVF: "I",
  V1: "V6", V2: "V5", V3: "V4", V4: "V3", V5: "V2", V6: "V1",
};

export function suggestedPeer(lead: Lead): Lead {
  return peers[lead];
}

interface PairLesson {
  heading: string;
  guide: string;
  challenge: Challenge | null;
}

// The display rounds to tenths of a mV. Suppress the sign of a rounded zero.
const tenths = (mv: number) => Math.sign(mv) * Math.round(Math.abs(mv) * 10);
const voltage = (value: number, signed = false) =>
  (value < 0 ? "−" : value > 0 && signed ? "+" : "") + (Math.abs(value) / 10).toFixed(1).replace(".", ",") + " mV";

/** The cursor compares simultaneous samples. The exercise instead compares
 * the most distinct excursions in the shaded QRS, even at different times. */
export function pairLesson(strip: LeadMapStrip, lead: Lead, peer: Lead, index: number): PairLesson {
  const a = strip.leads[lead], b = strip.leads[peer];
  if (lead === peer || a.samples.length !== b.samples.length || !a.samples.length)
    return { heading: "Elige otra derivación", guide: "La comparación requiere dos trazados simultáneos distintos.", challenge: null };

  if (a.positiveMv === null || b.positiveMv === null || a.negativeMv === null || b.negativeMv === null ||
      ![a.positiveMv, b.positiveMv, a.negativeMv, b.negativeMv].every(Number.isFinite))
    return {
      heading: "Comparación visual",
      guide: "Sigue ambos trazados en el mismo instante. En este latido la comparación de amplitudes es incierta.",
      challenge: null,
    };

  const up = Math.abs(a.positiveMv - b.positiveMv) >= Math.abs(a.negativeMv - b.negativeMv);
  const first = up ? a.positiveMv : -a.negativeMv, second = up ? b.positiveMv : -b.negativeMv;
  // The combined rounding uncertainty of the two displayed distances is
  // one display step. This is a legibility rule, not a clinical cutoff.
  const challenge = Math.abs(first - second) < .1 || tenths(first) === tenths(second) ? null : {
    prompt: up
      ? "En el QRS sombreado, ¿qué derivación alcanza mayor altura sobre su línea de base?"
      : "En el QRS sombreado, ¿qué derivación desciende más por debajo de su línea de base?",
    options: [lead, peer],
    correct: first > second ? 0 : 1,
    why: `Desde la línea de base, ${up ? "la altura" : "la profundidad"} máxima es de ${voltage(tenths(first))} en ${lead} y de ${voltage(tenths(second))} en ${peer}.`,
  };

  if (index === -1) return {
    heading: "Un latido, dos derivaciones",
    guide: "Recorre el QRS sombreado. Observa si ambas señales quedan al mismo lado de sus líneas de base.",
    challenge,
  };

  const x = tenths(a.samples[index] - a.baseline), y = tenths(b.samples[index] - b.baseline);
  if (!Number.isFinite(x) || !Number.isFinite(y))
    return { heading: "Sin lectura simultánea", guide: "Coloca el cursor dentro del trazado.", challenge: null };

  return {
    heading: x * y < 0 ? "Signos opuestos" : x * y > 0 ? "Mismo signo" : "Voltaje en el cursor",
    guide: x || y
      ? `En este instante, ${lead} marca ${voltage(x, true)} y ${peer}, ${voltage(y, true)} respecto a sus líneas de base.`
      : "Ambos valores se redondean a 0,0 mV. Mueve el cursor para comparar otros puntos del latido.",
    challenge,
  };
}
