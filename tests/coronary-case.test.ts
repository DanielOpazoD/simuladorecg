import { describe, expect, it } from "vitest";
import { synthesize } from "../src/engine/signal";
import { LEADS, type ECGCase } from "../src/engine/types";
import { fromPreset, presetById } from "../src/presets/catalog";
import { leadMapData } from "../src/ui/lead-map-data";
import { coronaryCase } from "../src/ui/coronary-case";

function study(id:string, changes:Partial<ECGCase>={}) {
  const c:ECGCase = {...fromPreset(presetById(id)!),acquisition:"realistic",...changes};
  const s=synthesize(c,10);
  const strip=leadMapData(c,s,null).strip;
  return { c, s, strip:strip!, map:coronaryCase(c,s,strip) };
}

describe("Mapa coronario y correlación del ECG del caso",()=>{
  it.each([
    ["anterior","anterior","lad","model","j"],
    ["inferior","inferior","rca","model","j"],
    ["inferior_lcx","posterolateral","lcx","model","j"],
    ["posterior","posterior","lcx","possible","j"],
    ["rv_infarct","rv","rca","possible","j"],
    ["lateral","lateral","lcx","possible","j"],
    ["wellens_a","anterior","lad","possible","t"],
    ["wellens_b","anterior","lad","possible","t"],
    ["de_winter","anterior","lad","possible","j"],
    ["old_inferior","inferior","none","none","qrs"],
    ["old_anterior","anterior","none","none","qrs"],
    ["subendo","diffuse","none","none","j"],
    ["diffuse","diffuse","none","none","j"],
    ["sgarbossa","none","none","none","j"],
  ])("%s conserva la distinción entre pared, arteria y asociación", (id,wall,artery,relation,focus)=>{
    const {map,s,strip}=study(id);
    expect(map?.initial).toMatchObject({wall,artery});
    expect(map?.info).toMatchObject({relation,focus});
    const {info,stops,rows,peer}=map!;
    expect(rows.length).toBe(12);
    expect([...info.primary,...info.mirror,...info.pair].every(l=>LEADS.includes(l))).toBe(true);
    expect(LEADS.every(l=>peer(l)!==l)).toBe(true);
    expect(stops.some(a=>a.index===map!.focus)).toBe(true);
    expect(stops.every(a=>a.index>=0 && a.index<strip.leads.I.samples.length)).toBe(true);
    const beat=s.events.beats[strip.beatIndex], j=beat.time+beat.qrs!;
    expect(map!.j60+Math.round(strip.start*s.fs)).toBe(Math.round((j+.06)*s.fs));
    // Independent check against the final acquired arrays, including both endpoints.
    for(const row of rows){
      const samples=s.leads[row.lead];
      const mean=(t:number,end:number)=>{
        const a=samples.subarray(Math.round(t*s.fs),Math.round(end*s.fs)+1);
        return a.reduce((x,y)=>x+y,0)/a.length;
      };
      const reference=mean(beat.time-.04,beat.time-.02);
      expect(row.j0).toBeCloseTo(mean(j,j+.01)-reference,10);
      expect(row.j60).toBeCloseTo(samples[Math.round((j+.06)*s.fs)]-reference,10);
    }
  });
  it.each(["sinus","pericarditis","rbbb","vf","asystole"])("sin asignación coronaria para %s",id=>{
    expect(study(id).map).toBeNull();
  });
  it("no infiere una lesión a partir del ST residual, la etiqueta o un QRS estimulado",()=>{
    expect(study("anterior",{st:0}).map).toBeNull();
    expect(study("wellens_a",{tAmp:0}).map).toBeNull();
    expect(study("lateral",{phase:"chronic"}).map).toBeNull();
    expect(study("old_anterior",{conduction:"lbbb"}).map).toBeNull();
    expect(study("inferior",{ischemia:"none"}).map).toBeNull();
    expect(study("vvi",{ischemia:"anterior"}).map).toBeNull();
    expect(study("sgarbossa",{conduction:"normal"}).map).toBeNull();
  });
  it("no fija la distribución de Cx para otras semillas y no localiza por aVR",()=>{
    const custom=study("inferior_lcx",{seed:5467}).map!;
    expect(custom.initial).toMatchObject({wall:"none",artery:"lcx",layer:"artery"});
    const diffuse=study("diffuse").map!;
    expect(diffuse.info.vessels).toEqual([]);
    expect(diffuse.role("aVR")).toBe("mirror");
  });
  it("separa cambios en espejo y proyecciones directas sin inventar derivaciones posteriores",()=>{
    const {map}=study("posterior");
    expect(map!.info.primary).toEqual([]);
    expect(map!.role("V2")).toBe("mirror");
    expect(map!.info.vessels).toEqual(["lcx","rca"]);
    expect(map!.role("V6")).toBe("context");
  });
  it("no sugiere una precisión engañosa con electrodos invertidos, ruido o referencia ausente",()=>{
    const {c}=study("inferior");
    const reversed=study("inferior",{artifacts:{...c.artifacts,reversed:true}}).map!;
    expect(reversed.role("III")).toBe("context");
    expect(reversed.rows).toEqual([]);
    expect(reversed.alert).toMatch(/invertidos/);
    expect(study("inferior",{artifacts:{...c.artifacts,baseline:.2}}).map!.rows).toEqual([]);
    expect(study("anterior",{rhythm:"af"}).map!.rows).toEqual([]);
    expect(study("inferior",{av:"complete"}).map!.rows).toEqual([]);
  });
});
