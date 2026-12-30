import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { heartCloud, readHeartVolume, volumeSection } from "../src/ui/echo-volume";
import type { EchoView } from "../src/ui/teaching-echo";
import type { Perfusion } from "../src/ui/coronary-case";
import type { RegionalMotion } from "../src/ui/wall-motion";

const bytes=readFileSync("public/anatomy/rodero-mean.runs");
const labels=readHeartVolume(bytes);
const field=new Float32Array(540*450);
const hash=()=>createHash("sha256").update(field).digest("hex");
const anterior=heartCloud(labels,"anterior");
const frame=(view:EchoView,offset=0,mode:RegionalMotion="normal",squeeze=0)=>
  volumeSection(anterior,{view,offset},mode,squeeze,field,false);

describe("Sección del volumen anatómico",()=>{
  it("descarta series truncadas, sin longitud o con dimensiones falsas",()=>{
    expect(labels.length).toBe(141*120*137);
    for(const bad of [bytes.subarray(0,-1),Uint8Array.of(0,0),Uint8Array.of(0,255,255,255,127)])
      expect(()=>readHeartVolume(bad)).toThrow();
  });
  it.each(["A2C","A4C","PLAX","PSAX"] as const)("%s produce cortes distintos y un retorno exacto sin depender de las guías",view=>{
    const seen=new Set<string>();
    const sample=(offset:number)=>{
      expect(frame(view,offset,"dyskinetic",1).counts[2]).toBeGreaterThan(145);
      return hash();
    };
    const start=sample(0);
    for(const o of [-1,-.6,-.01,0,.01,.6,1])seen.add(sample(o));
    expect(seen.size).toBe(7);
    expect(sample(0)).toBe(start);
  });
  it("la luz del VI se estrecha hacia el ápex y el VD queda arriba a la izquierda",()=>{
    const area=(offset:number)=>frame("PSAX",offset).counts[2];
    expect(area(1)).toBeLessThan(.75*area(0));
    expect(area(1)).toBeLessThan(.75*area(-1));
    const [x,y,n,u,v,m]=frame("PSAX").counts;
    expect(u/m).toBeLessThan(x/n);
    expect(v/m).toBeLessThan(y/n);
  });
  it("conserva un único reposo y cuatro respuestas en sístole también fuera del centro",()=>{
    const rest=new Set(), peak=new Set(), position:number[]=[];
    for(const motion of ["normal","hypo","akinetic","dyskinetic"] as const) {
      frame("A2C",.3,motion,0);
      rest.add(hash());
      const {section}=frame("A2C",.3,motion,1);
      peak.add(hash());
      const pts=section.bands.flatMap(b=>b.points.map(p=>p.inner[0]));
      position.push(Math.max(...pts));
    }
    expect(rest.size).toBe(1);
    expect(peak.size).toBe(4);
    // The anterior border on the right reaches further out as local shortening falls.
    for(let j=1;j<4;j++) expect(position[j]).toBeGreaterThan(position[j-1]);
  });

  const targets:[Perfusion["wall"],EchoView,number,number][]=[
    ["anterior","A2C",1,0],["inferior","A2C",-1,0],
    ["anterior","PLAX",0,-1],["posterior","PLAX",0,1],
    ["lateral","A4C",1,0],["anterior","A4C",-1,-1],
    ["rv","A4C",-1,0],["anterior","PSAX",1,-1],
    ["posterolateral","PSAX",1,1],["inferior","PSAX",-1,1],
  ];
  it.each(targets)("orienta el borde de %s en %s respecto al centro de la luz del VI",(wall,view,x,y)=>{
    const cloud=wall==="anterior"?anterior:heartCloud(labels,wall);
    for(const squeeze of [0,.5,1]) {
      const {section,counts}=volumeSection(cloud,{view,offset:0},"dyskinetic",squeeze,field,wall==="rv");
      const pts=section.bands.flatMap(b=>b.points.map(p=>p.inner));
      expect(pts.length).toBeGreaterThan(4);
      for(const [i,sign] of [x,y].entries())if(sign) {
        const avg=pts.reduce((sum,p)=>sum+p[i],0)/pts.length;
        expect((avg-counts[i]/counts[2])*sign).toBeGreaterThan(0);
      }
    }
  });
  it("el VD del ejemplo no deforma el VI en el corte de dos cámaras",()=>{
    const cloud=heartCloud(labels,"rv");
    const sample=(mode:RegionalMotion)=>{
      const {section}=volumeSection(cloud,{view:"A2C",offset:0},mode,1,field,true);
      expect(section.bands).toHaveLength(0);
      return hash();
    };
    expect(sample("dyskinetic")).toEqual(sample("normal"));
  });
});
