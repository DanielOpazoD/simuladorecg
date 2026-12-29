import { it, expect } from "vitest";
import { synthesize } from "../src/engine/signal";
import { fromPreset, presetById } from "../src/presets/catalog";
import { rhythmClock } from "../src/ui/rhythm-clock";
import { rhythmReading, rhythmCase, rhythmStops } from "../src/ui/rhythm-reading";

function example(id:string) {
  const c = fromPreset(presetById(id)!);
  const s = synthesize(c,10);
  const clock = rhythmClock(c,s);
  const end = 10*s.fs-1;
  const {marks,start} = rhythmStops(c,s,clock,end);
  const read = (i:number)=>rhythmReading(c,s,clock,clock.at(i));
  return {c,s,end,clock,start,marks,read,first:read(start)};
}
it("distingue el caso sinusal de los ritmos y bloqueos",()=>{
  expect(rhythmCase(example("sinus").c)).toBe(false);
});
it.each(["af","af_slow","flutter","flutter3","pac","pvc","couplet","complete","complete_v","svt",
  "vt","torsades","av1","wenckebach","mobitz2","av21","highav","rbbb","irbbb","lbbb","lafb","bifascicular",
  "vf","asystole","vvi","aai","ddd"])("navega por muestras reales en %s",id=>{
  const {c,s,marks,start,end,read}=example(id);
  expect(rhythmCase(c)).toBe(true);
  expect(start).toBeGreaterThan(0);
  expect(start).toBeLessThanOrEqual(end);
  const source = [...s.events.atria,...s.events.beats].map(e=>e.time).concat(s.events.spikes)
    .map(t=>Math.round(t*s.fs)).filter(i=>i>=0 && i<=end);
  expect(marks).toEqual([...new Set([0,...source,end])].sort((a,b)=>a-b));
  for(const index of marks){
    const frame = read(index);
    expect(frame.heading.length).toBeGreaterThan(0);
    expect(Object.values(frame).join(" ")).not.toMatch(/NaN|undefined|Infinity/);
    if (["af","complete","complete_v","vf","asystole","vt","ddd"].includes(id))
      expect(frame.metric).not.toMatch(/PR /);
  }
});
it("encuadra la P bloqueada al final de un grupo completo de Wenckebach",()=>{
  const {first,clock,start}=example("wenckebach");
  expect(first).toMatchObject({heading:"P no conducida",metric:"Sin QRS asociado"});
  expect(first.detail).toContain("160 → 240 → 280 ms");
  const i=clock.at(start).atrialIndex!;
  expect(clock.pWaves.slice(i-3,i).every(e=>e.pathway==="conducted")).toBe(true);
});
it("prioriza la extrasístole y evita presentar un PR del latido anterior",()=>{
  const {clock,start,first} = example("pvc");
  expect(clock.at(start).ventricular).toBe("pvc");
  expect(first.heading).toBe("Extrasístole ventricular");
  expect(first.metric).not.toMatch(/PR/);
});
it("muestra el RR al terminar cada intervalo y usa el número de ciclos F del propio caso",()=>{
  for(const id of ["af","flutter","flutter3"]) {
    const {s,read}=example(id);
    s.events.beats.slice(1).forEach((b,i)=>{
      const index=Math.round(b.time*s.fs);
      if(index>=10*s.fs) return;
      expect(read(index).metric).toContain("RR "+Math.round((b.time-s.events.beats[i].time)*1000)+" ms");
      if(id!=="af")expect(read(index).metric).toContain(id==="flutter"?"2∶1":"3∶1");
    });
  }
});
