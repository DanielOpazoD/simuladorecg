import type { Perfusion } from "./coronary-case";
import { motionScale } from "./wall-motion";

/** Fraction of the reference excursion to subtract. A value >1 reverses
 * the local shortening. The colour controls are independent of this field. */
export function excursionLoss(p: Perfusion | null) {
  if (!p || p.phase === "risk" || p.wall === "none" || p.wall === "diffuse") return 0;
  return 1 - motionScale[p.motion ?? "normal"];
}

/** Interleaved (influence, tangent gradient in LPS mm⁻¹) for the GPU.
 * Restrict the mechanical field to the original wall. A sharp seam between
 * chamber labels is fine for paint, but would pull apart adjacent vertices. */
export function motionField(points: Float32Array, indices: Uint32Array, wall: Float32Array) {
  const field = new Float32Array(4 * wall.length);
  const area = new Float32Array(wall.length);
  const influence = wall.slice();
  // Cap the slope along every edge of the mesh. Relaxation only decreases
  // the initial values, so points outside this territory stay at zero.
  const taperMm = 16;
  const edges:number[]=[];
  for (let k=0; k<indices.length; k++) {
    const a=indices[k], b=indices[k%3===2?k-2:k+1];
    if (wall[a]===0 && wall[b]===0) continue;
    const i=a*3, j=b*3;
    const length=Math.hypot(points[i]-points[j],points[i+1]-points[j+1],points[i+2]-points[j+2]);
    edges.push(a,b,length/taperMm);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (let k=0; k<edges.length; k+=3) {
      const a=edges[k], b=edges[k+1], limit=edges[k+2];
      const low=influence[a]<influence[b]?a:b, high=low===a?b:a;
      const cap=Math.fround(influence[low]+limit);
      if (influence[high]>cap) { influence[high]=cap; changed=true; }
    }
  }
  // Round off the transition at both ends.
  influence.forEach((x,i)=>{field[4*i]=x*x*(3-2*x);});
  // Triangular tangent gradients, area-weighted at shared vertices, for the
  // lighting change at the border and interpolation at each coronary ring.
  for (let k=0; k<indices.length; k+=3) {
    const a=indices[k], b=indices[k+1], c=indices[k+2];
    const da=field[4*b]-field[4*a], db=field[4*c]-field[4*a];
    if (!field[4*a] && !da && !db) continue;
    const x=points[3*b]-points[3*a], y=points[3*b+1]-points[3*a+1], z=points[3*b+2]-points[3*a+2];
    const u=points[3*c]-points[3*a], v=points[3*c+1]-points[3*a+1], w=points[3*c+2]-points[3*a+2];
    const nx=y*w-z*v, ny=z*u-x*w, nz=x*v-y*u;
    const size=Math.hypot(nx,ny,nz);
    if (!size) continue;
    const dx=da*u-db*x, dy=da*v-db*y, dz=da*w-db*z;
    for (const i of [a,b,c]) {
      area[i]+=size;
      field[4*i+1]+=(dy*nz-dz*ny)/size;
      field[4*i+2]+=(dz*nx-dx*nz)/size;
      field[4*i+3]+=(dx*ny-dy*nx)/size;
    }
  }
  area.forEach((s,i)=>{
    if (s) for(let j=1; j<4; j++) field[4*i+j]/=s;
  });
  return field;
}
