import type { Lead } from "../engine/types";
import { LIMB_ANGLES, projection, type LeadMapData, type LimbLead } from "./lead-map-data";
import { degrees, type Bipolar } from "./lead-map-figures";

export type MapView = "triangle" | "axis" | "chest";
export interface Challenge {
  prompt: string;
  options: string[];
  correct: number;
  why: string;
}
export interface Lesson {
  heading: string;
  guide: string;
  challenge?: Challenge;
}

const chestSites = {
  V1: ["Borde esternal derecho", "4.º espacio intercostal", "Compara V1 y V2. Colocarlas demasiado arriba puede cambiar la forma de P y del QRS."],
  V2: ["Borde esternal izquierdo", "4.º espacio intercostal", "Busca si hay una onda R y compara V1, V2 y V3."],
  V3: ["Entre V2 y V4", "A mitad de camino de V2 a V4", "Compara el tamaño de R y S. La transición suele ocurrir cerca de V3 o V4, con variación individual."],
  V4: ["Línea medioclavicular izquierda", "5.º espacio intercostal", "Localiza V4 antes de situar V3. Compara la progresión de R desde V1."],
  V5: ["Línea axilar anterior izquierda", "A la misma altura que V4", "Compara V5 y V6 con I y aVL para explorar la cara lateral."],
  V6: ["Línea axilar media izquierda", "A la misma altura que V4 y V5", "Sigue la onda R de V1 a V6. Una progresión atípica también puede deberse a la posición de los electrodos."],
} as const;
type ChestLead = keyof typeof chestSites;
const bipolarPoles: Record<Bipolar,string> = {
  I: "Del brazo derecho (−) al brazo izquierdo (+).",
  II: "Del brazo derecho (−) a la pierna izquierda (+).",
  III: "Del brazo izquierdo (−) a la pierna izquierda (+).",
};

function chestLesson(lead: ChestLead, available: boolean): Lesson {
  const [heading, height, guide] = chestSites[lead];
  const set: ChestLead[] = ["V1","V2","V3"].includes(lead) ? ["V1","V2","V3"] : ["V4","V5","V6"];
  const target = set[(set.indexOf(lead) + 1) % set.length];
  const [site, level] = chestSites[target];
  return {
    heading, guide: available ? `${height}. ${guide}` : `${height}.`,
    challenge: {
      prompt: target === "V3" ? "¿Qué electrodo va a mitad de camino entre V2 y V4?" : `¿Qué electrodo va aquí? ${site}, ${level.toLowerCase()}.`,
      options: set, correct: set.indexOf(target),
      why: target === "V3" ? "Coloca primero V2 y V4. V3 queda a mitad de camino." :
        `${target} se coloca en ${site.startsWith("Línea") ? "la" : "el"} ${site.toLowerCase()}, ${level.toLowerCase()}.`,
    },
  };
}

/** Same ranges as the clinical description. Endpoints follow the app's adult convention. */
export function axisGuide(axis: number): Pick<Lesson, "heading" | "guide"> {
  const normal = "Eje en el rango habitual del adulto";
  if (axis === 0 || axis === 90 || axis === -90 || Math.abs(axis) === 180 || axis === -30)
    return {
      heading: axis >= -30 && axis <= 90 ? normal : "Eje en un límite de cuadrante",
      guide: `El vector es perpendicular a ${axis === -30 ? "II" : Math.abs(axis) === 90 ? "I" : "aVF"}. Busca un QRS con áreas positiva y negativa similares en esa derivación.`,
    };
  if (axis > 0 && axis < 90) return { heading: normal,
    guide: "Compara I y aVF. Si el QRS neto es positivo en ambas, el eje está entre 0° y +90°." };
  if (axis > -30 && axis < 0) return { heading: normal,
    guide: "Con I positiva y aVF negativa, revisa II. Si el QRS neto en II es positivo, el eje sigue entre −30° y 0°." };
  if (axis < -30 && axis > -90) return { heading: "Eje desviado a la izquierda",
    guide: "Con I positiva y aVF negativa, mira II. Un QRS neto negativo en II orienta a un eje menor de −30°." };
  if (axis > 90) return { heading: "Eje desviado a la derecha",
    guide: "Busca un QRS neto negativo en I y positivo en aVF. Esa combinación sitúa el eje entre +90° y +180°." };
  return { heading: "Eje extremo",
    guide: "Revisa I y aVF. Si el QRS neto es negativo en ambas, comprueba la colocación de los electrodos y el origen del ritmo." };
}

function axisChallenge(axis: number, lead: LimbLead): Challenge {
  const sign = projection(Math.round(axis), lead);
  return {
    prompt: `¿Qué signo tiene la proyección del ángulo mostrado sobre ${lead}?`,
    options: ["Positiva","Nula","Negativa"], correct: sign > 0 ? 0 : sign < 0 ? 2 : 1,
    why: sign === 0 ? "El eje forma 90° con la derivación. Su proyección es nula aunque el QRS tenga ondas visibles." :
      `El ángulo con el polo positivo de ${lead} es ${sign > 0 ? "menor" : "mayor"} de 90°. El área de un latido concreto puede variar.`,
  };
}

export function mapLesson(view: MapView, lead: Lead, data: LeadMapData): Lesson {
  if (view === "chest") return chestLesson(lead as ChestLead, !!data.strip);
  if (data.reversed) return { heading: "Revisa los electrodos de los brazos",
    guide: "Al intercambiar los brazos, I se invierte, II y III se intercambian y aVF se conserva. Compara estos cambios antes de interpretar el eje." };
  if (view === "triangle") {
    const direction = bipolarPoles[lead as Bipolar];
    const value = data.axis === null ? null : projection(Math.round(data.axis), lead as Bipolar);
    const result = value === null ? "Sin eje para proyectar" : value === 0 ? "Proyección nula"
      : `Proyección ${value > 0 ? "positiva" : "negativa"} · ${value > 0 ? "+" : "−"}${Math.abs(value).toFixed(2).replace(".",",")}`;
    return { heading: result,
      guide: `${direction} ${value === null ? "Cada lado une dos electrodos." : "Cada barra representa la proyección del vector unitario desde el centro del lado."}`,
      challenge: {
        prompt: "Si conoces I y III en el mismo instante, ¿cómo obtienes II?",
        options: ["I − III","I + III","III − I"], correct: 1,
        why: "Al sumar I y III se cancela el potencial del brazo izquierdo. Queda la diferencia entre la pierna izquierda y el brazo derecho.",
      } };
  }
  if (data.axis === null) return { heading: "Sin eje único",
    guide: "La rueda muestra los polos positivos de las seis derivaciones de miembros. La flecha requiere un eje definido." };
  const limb = lead as LimbLead;
  return { ...axisGuide(Math.round(data.axis)), challenge: axisChallenge(data.axis, limb) };
}

export function mapCaption(view: MapView, lead: Lead, data: LeadMapData) {
  if (view === "chest") return "Vista desde los pies · Alturas proyectadas en un plano";
  const angle = data.axis === null ? "No disponible" : degrees(data.axis);
  return `<span class="lm-key">${data.reversed ? "Eje del registro" : "Eje del modelo"} <strong>${angle}</strong></span>
    <span>${lead} <strong>${degrees(LIMB_ANGLES[lead as LimbLead])}</strong></span>`;
}
