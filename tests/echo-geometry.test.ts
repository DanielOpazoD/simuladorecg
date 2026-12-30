import { describe, expect, it } from "vitest";
import { echoSection, type Point, type Ribbon } from "../src/ui/echo-geometry";
import { echoPlane, echoViews } from "../src/ui/echo-planes";
import { echoFromQuery } from "../src/ui/echo-view";
import { type EchoView } from "../src/ui/teaching-echo";
import { type RegionalMotion } from "../src/ui/wall-motion";
import { fromPreset, presetById } from "../src/presets/catalog";
import { synthesize } from "../src/engine/signal";
import { echoReadingLesson } from "../src/ui/reading-lesson";

const grades:RegionalMotion[]=["normal","hypo","akinetic","dyskinetic"];
const expected=[1,.4,0,-.35];
const walls=["anterior","inferior","lateral","posterior","posterolateral","rv"] as const;
type Wall=typeof walls[number];
function model(wall:Wall,view:EchoView,mode:RegionalMotion,f:number) {
  return echoSection(view,echoPlane(wall,view)!,mode,f).bands;
}
function gap(a:Point,b:Point) { return Math.hypot(a[0]-b[0],a[1]-b[1]); }
function signedArea(a:Point,b:Point,c:Point) {
  return (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
}

describe("Movimiento en los cortes del eco",()=>{
  // Probe the middle of the actual drawn wall. Coordinates are projected
  // towards the lumen, independently of segment IDs or colour overlays.
  const probes:[Wall,EchoView,number,number,Point][]=[
    ["anterior","A2C",1,48,[-1,0]], ["inferior","A2C",0,48,[1,0]],
    ["lateral","A4C",1,48,[-1,0]], ["rv","A4C",2,36,[1,0]],
    ["posterior","PLAX",1,44,[0,-1]],["anterior","PLAX",0,16,[0,1]],
    ["posterolateral","PSAX",0,96,[0,-1]], ["anterior","PSAX",0,24,[0,1]],
    ["rv","PSAX",1,44,[0,1]],
  ];
  it.each(probes)("%s en %s conserva sentido y amplitud al cambiar el grado",(wall,view,bandIndex,i,normal)=>{
    const read=(mode:RegionalMotion,f:number)=>{
      const band=model(wall,view,mode,f).filter(b=>b.kind==="lv"||b.kind==="rv")[bandIndex];
      const {inner,outer}=band.points[i];
      return {pos:inner[0]*normal[0]+inner[1]*normal[1],h:gap(inner,outer)};
    };
    const base=read("normal",0), peak=read("normal",1);
    const amplitude=peak.pos-base.pos;
    expect(amplitude).toBeGreaterThan(7);
    expect(peak.h).toBeGreaterThan(base.h);
    const thickness:number[]=[];
    for(const [idx,mode] of grades.entries()){
      const full=read(mode,1);
      thickness.push(full.h);
      expect(read(mode,0)).toEqual(base);
      expect((full.pos-base.pos)/amplitude).toBeCloseTo(expected[idx],8);
      expect(read(mode,.5).pos).toBeCloseTo((full.pos+base.pos)/2,8);
    }
    expect(thickness).toEqual([...thickness].sort((a,b)=>b-a));
    expect(thickness[2]).toBeCloseTo(base.h,8);
  });

  it.each(walls)("conserva la geometría remota del VI en %s y la integridad de las paredes",wall=>{
    for(const view of echoViews) for(const f of [0,.25,.5,.75,1]) {
      const control=model(wall,view,"normal",f);
      for(const mode of grades) {
        const bands=model(wall,view,mode,f);
        for(const [j,band] of bands.entries()) {
          if(band.kind!=="lv" && band.kind!=="rv") continue;
          const {points}=band;
          const context=[wall,view,f,mode,j].join("/");
          const finite=points.every(p=>[...p.inner,...p.outer].every(Number.isFinite));
          expect(finite,context).toBe(true);
          if(band.kind==="lv") {
            const remote=points.every((p,i)=>p.focus!==0 ||
              gap(p.inner,control[j].points[i].inner)+gap(p.outer,control[j].points[i].outer)<1e-9);
            expect(remote,context).toBe(true);
            expect(minThickness(band),context).toBeGreaterThan(6);
          }
          // Reject folds in either half of every strip cell. The two RV
          // insertion points may taper to exactly zero width.
          const inverted=firstFold(band);
          expect(inverted,context).toBe(-1);
        }
        if(view==="A4C" || view==="A2C") {
          const a=bands[0].points.at(-1)!,b=bands[1].points.at(-1)!;
          expect(gap(a.inner,b.inner)+gap(a.outer,b.outer)).toBeLessThan(1e-8);
        }
        if(view==="PSAX") {
          const a=bands[0].points[0],b=bands[0].points.at(-1)!;
          expect(gap(a.inner,b.inner)+gap(a.outer,b.outer)).toBeLessThan(1e-8);
        }
      }
    }
  });
  it("detecta una celda invertida en una copia del corte",()=>{
    const band=model("anterior","PSAX","normal",0)[0];
    const edge=band.points[20];
    [edge.inner,edge.outer]=[edge.outer,edge.inner];
    expect(firstFold(band)).toBe(19);
  });
  it("la lección del ejemplo de Cx incluye la pared inferolateral",()=>{
    const c=fromPreset(presetById("inferior_lcx")!);
    const lesson=echoReadingLesson(c,synthesize(c,12))!;
    expect(lesson.view).toBe("PLAX");
    expect(lesson.scenario.affected).toEqual([5,11]);
    expect(lesson.scenario.motion[4]).toBe("normal");
    const unknown={...c,seed:c.seed+1};
    expect(echoReadingLesson(unknown,synthesize(unknown,12))).toBeNull();
  });
  it("solo admite las cuatro vistas al abrir un enlace",()=>{
    expect(echoFromQuery("psax")).toBe("PSAX");
    expect(echoFromQuery("subcostal")).toBeUndefined();
    expect(echoFromQuery(null)).toBeUndefined();
  });
});

function minThickness(b:Ribbon) {
  return Math.min(...b.points.map(p=>gap(p.inner,p.outer)));
}
function firstFold({points}:Ribbon) {
  let orientation=0;
  for(let i=0;i+1<points.length;i++){
    const a=points[i],b=points[i+1];
    for(const area of [signedArea(a.inner,b.inner,a.outer),signedArea(b.inner,b.outer,a.outer)]){
      if(Math.abs(area)<1e-9)continue;
      if(!orientation)orientation=Math.sign(area);
      if(area*orientation<0)return i;
    }
  }
  return -1;
}
