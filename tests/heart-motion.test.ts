import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Perfusion } from "../src/ui/coronary-case";
import { wallMap } from "../src/ui/heart-coronaries";
import { excursionLoss, motionField } from "../src/ui/heart-motion";

const bytes = new Uint8Array(readFileSync("public/anatomy/heart.bin")).buffer;
const [count,elements] = new Uint32Array(bytes,0,2);
const points = new Float32Array(bytes,8,count*3);
const indices = new Uint32Array(bytes,8+12*count,elements);
const regions = new Uint8Array(bytes,8+12*count+4*elements,count);
const anterior:Perfusion = {wall:"anterior",phase:"acute",artery:"lad",layer:"both",reset:0};

describe("Movimiento regional en la malla nativa",()=>{
  it("conserva, reduce, anula o invierte la excursión sin depender de los colores",()=>{
    expect(excursionLoss(null)).toBe(0);
    expect(excursionLoss(anterior)).toBe(0);
    for (const phase of ["acute","chronic"] as const) {
      for (const layer of ["both","wall","artery","off"] as const) {
        const p={...anterior,phase,layer};
        const fractions=(["normal","hypo","akinetic","dyskinetic"] as const).map(motion=>
          1-excursionLoss({...p,motion}));
        expect(fractions[0]).toBe(1);
        expect(fractions[1]).toBeCloseTo(.4);
        expect(fractions[2]).toBe(0);
        expect(fractions[3]).toBeCloseTo(-.35);
      }
    }
    const dys={...anterior,motion:"dyskinetic"} as const;
    expect(excursionLoss({...dys,phase:"risk"})).toBe(0);
    expect(excursionLoss({...dys,wall:"diffuse"})).toBe(0);
    expect(excursionLoss({...dys,wall:"none"})).toBe(0);
  });

  it.each(["anterior","lateral","inferior","posterior","posterolateral","rv"] as const)(
    "%s tiene núcleo localizado y transición sin salto en el límite de cámara",wall=>{
      const mask=wallMap(points,regions,wall);
      const field=motionField(points,indices,mask);
      expect(field.every(Number.isFinite)).toBe(true);
      let core=0, remote=0, maxSlope=0;
      for (let i=0;i<count;i++) {
        const w=field[4*i];
        if (w===1) core++;
        if (w<0 || w>1 || (w>0 && (!mask[i] || regions[i] !== (wall==="rv"?2:1)))) remote++;
      }
      expect(core).toBeGreaterThan(0);
      expect(remote).toBe(0);
      for (let k=0;k<indices.length;k++) {
        const a=indices[k], b=indices[k%3===2?k-2:k+1];
        const delta=Math.abs(field[4*a]-field[4*b]);
        if (!delta) continue;
        const i=3*a,j=3*b;
        const distance=Math.hypot(points[i]-points[j],points[i+1]-points[j+1],points[i+2]-points[j+2]);
        maxSlope=Math.max(maxSlope,delta/distance);
      }
      // The cubic easing has peak derivative 1.5. One float32 rounding margin.
      expect(maxSlope).toBeLessThan(1.5/16+1e-6);
      expect(maxSlope).toBeGreaterThan(0);
    });

  it("estima el gradiente LPS de una rampa orientada en un plano conocido",()=>{
    // The first, second and third vertices are 0, 16 and 0 mm along y.
    const plane=new Float32Array([0,0,0, 0,16,0, 0,0,16]);
    const field=motionField(plane,new Uint32Array([0,1,2]),new Float32Array([0,1,0]));
    for (let i=0;i<3;i++) expect([...field.slice(4*i+1,4*i+4)]).toEqual([0,1/16,0]);
  });
});
