import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { wallMap } from "../src/ui/heart-coronaries";

const bytes = new Uint8Array(readFileSync("public/anatomy/heart.bin")).buffer;
const [count,elements] = new Uint32Array(bytes,0,2);
const points = new Float32Array(bytes,8,count*3);
const regions = new Uint8Array(bytes,8+12*count+4*elements,count);

describe("Territorios de la malla epicárdica de Rodero",()=>{
  it("limita la marca a su ventrículo y conserva la orientación anatómica LPS",()=>{
    function center(wall:Parameters<typeof wallMap>[2]) {
      const weights = wallMap(points,regions,wall);
      const chamber = wall==="rv" ? 2 : 1;
      expect(weights.every((w,i)=>w>=0 && w<=1 && (w===0 || regions[i]===chamber))).toBe(true);
      const core = [...weights.keys()].filter(i=>weights[i]>.5);
      expect(core.length).toBeGreaterThan(0);
      return [0,1,2].map(j=>core.reduce((s,i)=>s+points[3*i+j],0)/core.length);
    }
    const ant=center("anterior"), inf=center("inferior"), lat=center("lateral");
    const post=center("posterior"), pl=center("posterolateral"), rv=center("rv");
    expect(ant[1]).toBeLessThan(0);
    expect(inf[2]).toBeLessThan(Math.min(ant[2],lat[2],post[2]));
    expect(rv[0]).toBeLessThan(0);
    expect(lat[0]).toBeGreaterThan(pl[0]);
    expect(pl[0]).toBeGreaterThan(post[0]);
    expect(post[1]).toBeGreaterThan(pl[1]);
    expect(pl[1]).toBeGreaterThan(lat[1]);
    expect(lat[1]).toBeGreaterThan(0);
  });

  it("evita fingir un foco en la superficie para un patrón difuso o sin localización",()=>{
    for (const wall of ["diffuse","none"] as const) {
      expect(wallMap(points,regions,wall).every(x=>x===0)).toBe(true);
    }
  });
});
