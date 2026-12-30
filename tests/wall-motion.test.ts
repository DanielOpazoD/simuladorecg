import { it, describe, expect } from "vitest";
import { synthesize } from "../src/engine/signal";
import { type ECGCase } from "../src/engine/types";
import { fromPreset, presetById } from "../src/presets/catalog";
import { leadMapData } from "../src/ui/lead-map-data";
import { coronaryCase } from "../src/ui/coronary-case";
import { rhythmClock } from "../src/ui/rhythm-clock";
import { motionScale, motionFromQuery } from "../src/ui/wall-motion";

function fixture(id:string,changes:Partial<ECGCase>={}) {
  const c:ECGCase={...fromPreset(presetById(id)!),acquisition:"realistic",...changes};
  const s=synthesize(c,10), strip=leadMapData(c,s,null).strip;
  return {c,s,strip,map:coronaryCase(c,s,strip)};
}

describe("Movimiento de la pared en el mapa",()=>{
  it.each(["anterior","inferior","inferior_lcx","posterior","lateral","rv_infarct","old_anterior","old_inferior"])(
    "%s ilustra cuatro estados con los mismos latidos y la misma lesión",id=>{
      const {c,s,strip,map}=fixture(id);
      expect(map!.initial.motion).toBe("hypo");
      const before=Array.from(s.leads.III);
      const options = Object.keys(motionScale) as (keyof typeof motionScale)[];
      const start=Math.round(strip!.start*s.fs)+strip!.qrsStart;
      const b=s.events.beats[strip!.beatIndex];
      const next=s.events.beats[strip!.beatIndex+1];
      const rr=next? next.time-b.time:b.rr;
      const end=Math.min(.480,.70*rr), peak=Math.round(s.fs*(.080+end)/2);
      const clock=rhythmClock(c,s,true), rhythm=rhythmClock(c,s);
      const at=(i:number)=>clock.at(start+i);
      expect(at(0).squeeze).toBe(0);
      expect(at(Math.floor(.08*s.fs)).squeeze).toBe(0);
      expect(at(peak).squeeze).toBeGreaterThan(.999);
      expect(at(Math.ceil(end*s.fs)).squeeze).toBe(0);
      expect(at(peak).t).toBe(1000*(start+peak)/s.fs);
      expect(at(peak).beatIndex).toBe(strip!.beatIndex);
      const seq=Array.from({length:Math.ceil(end*s.fs)+1},(_,i)=>at(i).squeeze);
      expect(Math.abs(seq.indexOf(Math.max(...seq))-peak)).toBeLessThanOrEqual(1);
      expect(seq.every((x,i)=>i===0 || (i<=peak ? x>=seq[i-1] : x<=seq[i-1]))).toBe(true);
      for(const mode of options){
        const other=coronaryCase(c,s,strip,mode)!;
        expect(other.initial).toEqual({...map!.initial,motion:mode});
        expect(other.rows).toEqual(map!.rows);
        expect(other.stops).toEqual(map!.stops);
      }
      for(const i of [start+peak,start+4,start+peak,start]){
        const state=clock.at(i);
        expect({...state,squeeze:0}).toEqual({...rhythm.at(i),squeeze:0});
      }
      expect(Array.from(s.leads.III)).toEqual(before);
    });
  it.each(["wellens_a","wellens_b","de_winter","sgarbossa","diffuse","subendo","pericarditis","sinus"])(
    "%s no admite una hipótesis mecánica focal",id=>{
      const {c,s,strip}=fixture(id);
      expect(coronaryCase(c,s,strip,"dyskinetic")?.initial.motion).toBeUndefined();
    });
  it("no asigna movimiento a Cx incierta, conducción alterada o electrodos invertidos",()=>{
    const {c}=fixture("inferior");
    expect(fixture("inferior_lcx",{seed:5467}).map?.initial.motion).toBeUndefined();
    for(const changes of [{conduction:"lbbb"},{av:"complete"},{rhythm:"af"},{ectopy:"pvc"},
      {artifacts:{...c.artifacts,reversed:true}}] as Partial<ECGCase>[]) {
      expect(fixture("inferior",changes).map?.initial.motion).toBeUndefined();
    }
  });
  it("usa el intervalo entre eventos en taquicardia y se relaja antes del siguiente QRS",()=>{
    const {c,s,strip,map}=fixture("anterior",{hr:148});
    expect(map!.initial.motion).toBeDefined();
    const {at}=rhythmClock(c,s,true), i=strip!.beatIndex;
    const [a,b]=s.events.beats.slice(i,i+2).map(b=>Math.round(b.time*s.fs));
    expect(b-a).toBeLessThan(.48*s.fs);
    const samples=Array.from({length:b-a+1},(_,j)=>at(a+j).squeeze);
    const index=samples.indexOf(Math.max(...samples));
    expect(index).toBeLessThan(.24*s.fs);
    expect(Math.abs(index-(.08*s.fs+.7*(b-a))/2)).toBeLessThan(1);
    expect(samples.slice(Math.ceil(.7*(b-a))+1).every(x=>x===0)).toBe(true);
  });
  it("restringe las rutas y conserva el signo de la comparación docente",()=>{
    expect(["Normal","hipocinesia","acinesia","discinesia"].map(motionFromQuery))
      .toEqual(["normal","hypo","akinetic","dyskinetic"]);
    expect(motionFromQuery(null)).toBeUndefined();
    expect(motionFromQuery("constructor")).toBeUndefined();
    expect(motionScale.normal).toBeGreaterThan(motionScale.hypo);
    expect(motionScale.hypo).toBeGreaterThan(motionScale.akinetic);
    expect(motionScale.akinetic).toEqual(0);
    expect(motionScale.dyskinetic).toBeLessThan(0);
  });
});
