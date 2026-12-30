import { describe, expect, it } from "vitest";
import { synthesize } from "../src/engine/signal";
import { LEADS } from "../src/engine/types";
import { fromPreset, presetById } from "../src/presets/catalog";
import { leadMapData } from "../src/ui/lead-map-data";
import { caseWave, commonFrame, describeQrs, exampleWaves } from "../src/ui/qrs-visual-data";
import { caseContextHtml, waveRow } from "../src/ui/qrs-visual-figures";

const load = (id="sinus") => fromPreset(presetById(id)!);
const schematic = (mv:number[],usable=true) => describeQrs({mv,lead:"II",fs:500,q:0,j:mv.length-1,axis:null},usable);

describe("Ejemplos del eje en II",()=>{
  it.each(["sinus","lafb"])("reproduce el recorte original de %s a 500 Hz",id=>{
    const c = load(id);
    c.acquisition="ideal";
    if(id==="sinus"){c.axis=-15; c.naturalAxis=false;}
    const data=leadMapData(c,synthesize(c,10)), s=data.strip!;
    for(const lead of ["I","II","aVF"] as const){
      const w=exampleWaves(lead)[id==="sinus" ? 0 : 1];
      const row=s.leads[lead];
      expect(w.axis).toBeCloseTo(data.axis!,8);
      expect([w.fs,w.q,w.j]).toEqual([s.fs,120,120+s.qrsEnd-s.qrsStart]);
      const source=row.samples.slice(s.qrsStart-120,s.qrsStart+241);
      expect(w.mv.length).toEqual(361);
      expect(Math.max(...Array.from(source,(v,i)=>Math.abs(v-row.baseline-w.mv[i])))).toBeLessThan(1e-10);
    }
  });
  it("mantiene el cuadrante y cambia el signo en II a ambos lados de −30°",()=>{
    const w=exampleWaves("II");
    expect(w.map(a=>Math.round(a.axis!))).toEqual([-15,-58]);
    expect(w.map(a=>a.sign)).toEqual(["positive","negative"]);
    expect(exampleWaves("I").map(a=>a.sign)).toEqual(["positive","positive"]);
    expect(exampleWaves("aVF").map(a=>a.sign)).toEqual(["negative","negative"]);
    expect(w[1].marks.map(a=>a.name)).toEqual(["R","S"]);
    for(const a of w)for(const {index:i} of a.fullMarks!){
      expect(a.mv[i]).toBeGreaterThan(a.mv[i-1]);
      expect(a.mv[i]).toBeGreaterThan(a.mv[i+1]);
    }
  });
});

describe("Lectura gráfica del complejo",()=>{
  it("usa todo el QRS, incluso si la R es más alta que la S",()=>{
    expect(schematic([0,1,-.6,-.7,-.5,0]).sign).toBe("negative");
    expect(schematic([0,.4,-.4,0]).sign).toBe("balanced");
    expect(schematic([0,.02,0])).toMatchObject({sign:"small",marks:[]});
    expect(schematic([0,1,-.3,0],false)).toMatchObject({sign:"uncertain",marks:[]});
  });
  it("evita etiquetar QS como S o perder la segunda R en un complejo polifásico",()=>{
    for(const mv of [[0,-1,0],[0,.4,-1,.6,0],[1,-.3,0]])expect(schematic(mv).marks).toEqual([]);
    expect(schematic([0,-.2,1,-.6,0]).marks.map(a=>a.name)).toEqual(["Q","R","S"]);
  });
  it("alterna los encuadres sin alterar el latido, el punto J ni las muestras de las 12 derivaciones",()=>{
    const c=load("rbbb"), data=leadMapData(c,synthesize(c,10)), s=data.strip!;
    const waves=LEADS.map(lead=>caseWave(data,lead)!);
    for(const w of waves){
      const row=s.leads[w.lead];
      expect(w.mv).toEqual(Array.from(row.samples,v=>v-row.baseline));
      expect([w.q,w.j,w.fs]).toEqual([s.qrsStart,s.qrsEnd,s.fs]);
      expect(w.fullMarks).toBeUndefined();
    }
    for(const full of [false,true]){
      const f=commonFrame(waves,full);
      expect(f.start).toBeLessThan(0);
      expect(f.stop).toBeGreaterThan(s.qrsEnd-s.qrsStart);
      for(const w of waves){
        const values=w.mv.slice(w.q+f.start,w.q+f.stop+1);
        expect(Math.max(...values)).toBeLessThan(f.top);
        expect(Math.min(...values)).toBeGreaterThan(-f.bottom);
        if(full)expect(values).toEqual(w.mv);
      }
    }
  });
  it("muestra los polos frontales solo si ambos canales son de miembros",()=>{
    const c=load(), data=leadMapData(c,synthesize(c,10));
    const html=(a:number,b:number)=>caseContextHtml(data,[a,b].map(i=>caseWave(data,LEADS[i])!));
    expect(html(0,1)).toContain("Eje frontal del modelo");
    for(const a of [0,6]){
      expect(html(a,11)).not.toContain("qv-dial");
      expect(html(a,11).match(/class="qv-paper"/g)).toHaveLength(6);
    }
  });
  it.each(["af","flutter","torsades","vvi","reversed","muscle"])("preserva la señal sin anotar en %s",id=>{
    const c=load(id==="reversed"||id==="muscle"?"sinus":id);
    if(id==="reversed")c.artifacts.reversed=true;
    if(id==="muscle")c.artifacts.muscle=.2;
    const data=leadMapData(c,synthesize(c,10));
    const pair=[caseWave(data,"II")!,caseWave(data,"aVR")!];
    for(const w of pair)expect(w).toMatchObject({axis:null,sign:"uncertain",marks:[]});
    const html=waveRow(pair,false,"test");
    expect(html).toContain("qv-wave");
    expect(html).not.toContain("qv-fill");
    expect(caseContextHtml(data,pair)).toBe("");
  });
  it.each(["vf","asystole"])("no crea una tira en %s",id=>{
    const c=load(id);
    expect(caseWave(leadMapData(c,synthesize(c,10)),"II")).toBeNull();
  });
});
