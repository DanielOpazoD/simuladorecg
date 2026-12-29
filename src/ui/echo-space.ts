import type { EchoView } from "./teaching-echo";

export type XYZ = [number, number, number];
/** Signed fraction of the available parallel sweep. Zero is the reference. */
export interface EchoSlice { view: EchoView; offset: number }
export interface EchoSpace {
  center: XYZ;
  right: XYZ;
  down: XYZ;
  normal: XYZ;
  distance: number;
}

// CT coordinates (LPS, mm) in the mean Rodero volume, the source of the
// native surface. Derived from rodero-mean.json, see docs/corte-anatomia.md.
const apex: XYZ = [46.38111877441406, -35.052974700927734, -43.45431137084961];
const mitral: XYZ = [3.135700246989399, 21.163490210771375, 12.585854272520852];
const tricuspid: XYZ = [-31.991053343691966, -5.562962152520388, -3.240647636052529];
const aortic: XYZ = [-8.627143904512621, 0.9672959050237396, 25.98744903306159];

function add(a: XYZ, b: XYZ, scale = 1): XYZ {
  return [a[0]+scale*b[0], a[1]+scale*b[1], a[2]+scale*b[2]];
}
function unit([x,y,z]: XYZ): XYZ {
  const d = Math.hypot(x,y,z);
  return [x/d, y/d, z/d];
}
function perpendicular([x,y,z]: XYZ, [u,v,w]: XYZ): XYZ {
  return unit([y*w-z*v, z*u-x*w, x*v-y*u]);
}

const axis = add(mitral, apex, -1);
const base = unit(axis);
const anterior = perpendicular(add(mitral, tricuspid, -1), base);
const lateral = perpendicular(base, anterior);
const origin = add(apex, axis, .5);

export const echoAxes = { origin, lateral, anterior, base };

function radial(deg: number): XYZ {
  const angle = deg * Math.PI/180;
  const c = Math.cos(angle), s = Math.sin(angle);
  return [c*lateral[0]+s*anterior[0], c*lateral[1]+s*anterior[1], c*lateral[2]+s*anterior[2]];
}

// PLAX contains the LV axis and the aortic hinge. Down points away from
// the outflow tract. In PSAX the positive sweep goes towards the apex,
// independently of the clockwise orientation of the image.
const plaxNormal = perpendicular(base, add(mitral, aortic, -1));
const frames: Record<EchoView, Omit<EchoSpace, "center" | "distance">> = {
  A4C: {right:lateral, down:base, normal:anterior},
  A2C: {right:radial(60), down:base, normal:radial(150)},
  PLAX: {right:base, down:perpendicular(plaxNormal, base), normal:plaxNormal},
  PSAX: {right:radial(30), down:radial(-60), normal:[-base[0], -base[1], -base[2]]},
};

/** The surface sheet and the volume slice use the same point and frame.
 * Image point (x, y) in mm = center + x * right + y * down. */
export function echoSpace({view, offset}: EchoSlice): EchoSpace {
  const frame = frames[view];
  const position = Number.isFinite(offset) ? Math.max(-1, Math.min(1, offset)) : 0;
  const distance = position * (view === "PSAX" ? 22 : 12);
  return {...frame, center:add(origin, frame.normal, distance), distance};
}
