/** Display states for comparing the same synthetic beat. Neither a strain
 * measurement nor a classification from the ECG. The signs denote inward (+)
 * and paradoxical outward (−) motion in the central part of the sector. */
export type RegionalMotion = "normal" | "hypo" | "akinetic" | "dyskinetic";
export const motionScale:Record<RegionalMotion,number> = {
  normal:1, hypo:.4, akinetic:0, dyskinetic:-.35,
};

export const motionPatterns = {
  normal: { label:"Normal", description:"La pared se acorta junto al resto del ventrículo." },
  hypo: { label:"Hipocinesia", description:"La pared se acorta menos que el resto del ventrículo." },
  akinetic: { label:"Acinesia", description:"Sin acortamiento local. Puede moverse por arrastre." },
  dyskinetic: { label:"Discinesia", description:"La pared se abomba hacia fuera durante la sístole." },
} as const;

export function motionFromQuery(value:string|null):RegionalMotion|undefined {
  return (Object.keys(motionPatterns) as RegionalMotion[]).find(key=>
    motionPatterns[key].label.toLowerCase()===value?.toLowerCase());
}

export const ECHO_DELAY_S = .08;
/** Same teaching envelope for echo and the regional 3D comparison. Times in s.
 * The shape is a graphic convention, independent of ST, QT and measured EF. */
export function teachingContraction(elapsed: number, rr: number): number {
  if (!Number.isFinite(elapsed) || !Number.isFinite(rr) || rr < .3 || elapsed <= ECHO_DELAY_S || elapsed >= rr) return 0;
  const end = Math.min(.48, rr * .70), u = (elapsed - ECHO_DELAY_S) / (end - ECHO_DELAY_S);
  return u >= 1 ? 0 : Math.sin(Math.PI * Math.max(0, u)) ** 2;
}
