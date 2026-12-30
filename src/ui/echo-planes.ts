import type { Perfusion } from "./coronary-case";
import { ECHO_SEGMENTS, ECHO_VIEWS, type EchoView } from "./teaching-echo";

export const echoViews: readonly EchoView[] = ["A4C", "A2C", "PLAX", "PSAX"];

type Wall = Perfusion["wall"];
type FocalWall = Exclude<Wall, "diffuse" | "none">;

// Illustrative extent of the 3D example, independent of the lead and artery.
// The 16 LV segments do not include the RV free wall or an apical cap.
const examples: Record<FocalWall, { preferred: EchoView; lv: readonly number[] }> = {
  anterior:       { preferred: "A2C",  lv: [1, 2, 7, 8, 13, 14] },
  inferior:       { preferred: "A2C",  lv: [4, 10, 15] },
  lateral:        { preferred: "A4C",  lv: [6, 12, 16] },
  posterior:      { preferred: "PLAX", lv: [5, 11] },
  posterolateral: { preferred: "PSAX", lv: [5, 6, 11, 12] },
  rv:             { preferred: "A4C",  lv: [] },
};

export interface EchoPlane {
  preferred: EchoView;
  affected: readonly number[];
  rv: boolean;
  label: string;
}

export function echoTerritory(wall:Wall):readonly number[] {
  return wall==="none" || wall==="diffuse" ? [] : examples[wall].lv;
}

function visibleLabel(view: EchoView, ids: readonly number[], rv: boolean): string {
  if (rv) return "Pared libre del VD";
  if (!ids.length) return "Fuera de plano";
  if (ids.length === 1) return ECHO_SEGMENTS[ids[0] - 1].name;
  if (view === "PSAX") return ids.includes(7) ? "Anterior y anteroseptal" : "Inferolateral y anterolateral";
  if (view === "A2C") return ids.includes(1) ? "Anterior · base a ápex" : "Inferior · base a ápex";
  if (view === "A4C") return ids.includes(16) ? "Lateral · base a ápex" : "Anterolateral · basal y media";
  return ids.includes(2) ? "Anteroseptal · basal y media" : "Inferolateral · basal y media";
}

/** Call only for a case with regional motion enabled. A valid but empty
 * intersection means the target is out of plane, not a normal examination. */
export function echoPlane(wall: Wall, view: EchoView): EchoPlane | null {
  if (wall === "none" || wall === "diffuse") return null;
  const { preferred, lv } = examples[wall];
  const affected = ECHO_VIEWS[view].segments.filter(id => lv.includes(id));
  const rv = wall === "rv" && (view === "A4C" || view === "PSAX");
  return { preferred, affected, rv, label: visibleLabel(view, affected, rv) };
}
