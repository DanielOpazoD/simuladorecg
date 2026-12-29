import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";
import {echoAxes, echoSpace, type EchoSpace, type XYZ} from "../src/ui/echo-space";
import type {EchoView} from "../src/ui/teaching-echo";

const volume = JSON.parse(readFileSync("public/anatomy/rodero-mean.json", "utf8")) as {
  origin:XYZ; dims:XYZ; voxelMm:number;
  landmarks:Record<"mitral"|"tricuspid"|"aortic"|"apex",XYZ>;
};
const views:EchoView[]=["A4C","A2C","PLAX","PSAX"];
const dot = (a:XYZ,b:XYZ)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub = (a:XYZ,b:XYZ):XYZ=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const signed = (s:EchoSpace, p:XYZ)=>dot(sub(p,s.center),s.normal);
const center = (view:EchoView)=>echoSpace({view,offset:0});

describe("Registro del corte en las coordenadas de Rodero",()=>{
  it.each(views)("%s conserva el marco ortonormal y desplaza solo la normal",view=>{
    const ref=center(view), {right,down,normal}=ref;
    for(const v of [right,down,normal]) expect(Math.hypot(...v)).toBeCloseTo(1,12);
    for(const d of [dot(right,down),dot(right,normal),dot(normal,down)]) expect(d).toBeCloseTo(0,12);
    expect(ref.center).toEqual(echoAxes.origin);
    for(const offset of [-1,-.75,-.01,.01,.4,.75,1]) {
      const s=echoSpace({view,offset});
      const delta=sub(s.center,ref.center);
      expect([s.right,s.down,s.normal]).toEqual([right,down,normal]);
      expect(s.distance).toBe(offset*(view==="PSAX"?22:12));
      expect(dot(delta,normal)).toBeCloseTo(s.distance,11);
      expect(dot(delta,right)).toBeCloseTo(0,11);
      expect(dot(delta,down)).toBeCloseTo(0,11);
    }
    expect(echoSpace({view,offset:1.25})).toEqual(echoSpace({view,offset:1}));
    expect(echoSpace({view,offset:-9})).toEqual(echoSpace({view,offset:-1}));
    expect(echoSpace({view,offset:NaN})).toEqual(ref);
  });

  it("incluye los hitos válidos sin confundir el lado ventricular",()=>{
    const {apex,mitral,tricuspid,aortic}=volume.landmarks;
    const a4=center("A4C"),a2=center("A2C"),long=center("PLAX"),short=center("PSAX");
    for(const s of [a4,a2,long]){
      expect(signed(s,apex)).toBeCloseTo(0,10);
      expect(signed(s,mitral)).toBeCloseTo(0,10);
    }
    expect(signed(a4,tricuspid)).toBeCloseTo(0,10);
    expect(signed(a4,aortic)).toBeGreaterThan(20);
    expect(dot(sub(tricuspid,mitral),a4.right)).toBeLessThan(-45);
    expect(signed(a2,tricuspid)).toBeGreaterThan(38);
    expect(dot(sub(aortic,mitral),a2.right)).toBeGreaterThan(0);
    expect(signed(long,aortic)).toBeCloseTo(0,10);
    expect(dot(sub(aortic,mitral),long.down)).toBeLessThan(-26);
    expect(signed(short,apex)).toBeCloseTo(45.20,1);
    expect(signed(short,mitral)).toBeCloseTo(-45.20,1);
    expect(signed(echoSpace({view:"PSAX",offset:1}),apex)).toBeLessThan(signed(short,apex));
  });
});

// Independent nearest-neighbour check on the underlying end-diastolic
// label grid. No sector crop, phase, deformation or application sampler.
const [nx,ny,nz]=volume.dims;
const raw=readFileSync("public/anatomy/rodero-mean.runs");
const grid=new Uint8Array(nx*ny*nz);
let written=0;
for(let p=0;p<raw.length;) {
  const label=raw[p++];
  let count=0,base=1,byte:number;
  do {
    byte=raw[p++];
    count+=(byte&127)*base;
    base*=128;
  } while(byte>=128);
  grid.fill(label,written,written+count);
  written+=count;
}
function section(s:EchoSpace) {
  const {right,down}=s;
  const c=sub(s.center,volume.origin);
  const count=new Uint32Array(64),sumX=new Int32Array(64),sumY=new Int32Array(64);
  for(let y=-80;y<110;y++) for(let x=-85;x<95;x++){
    const i=Math.floor(c[0]+x*right[0]+y*down[0]);
    const j=Math.floor(c[1]+x*right[1]+y*down[1]);
    const k=Math.floor(c[2]+x*right[2]+y*down[2]);
    if(i<0 || j<0 || k<0 || i>=nx || j>=ny || k>=nz) continue;
    const label=grid[i+nx*(j+ny*k)];
    count[label]++;
    sumX[label]+=x;
    sumY[label]+=y;
  }
  return {
    cavities:Array.from(count.slice(31,36)),
    valvePlanes:Array.from(count.slice(7,11)),
    x:(id:number)=>sumX[id]/count[id],
    y:(id:number)=>sumY[id]/count[id],
  };
}

describe("Secciones del volumen de referencia en reposo",()=>{
  it("comprueba la escala y el tamaño del volumen",()=>{
    expect(volume.voxelMm).toBe(1);
    expect(written).toBe(grid.length);
  });

  // Counts from the SciPy check documented in docs/corte-anatomia.md.
  const census:[EchoView,number[],number[]][]=[
    ["A4C",[3187,2382,1688,1523,0],[2688,2822]],
    ["A2C",[3566,0,1656,0,0],[3198,2410]],
    ["PLAX",[3495,1353,1573,0,1203],[3174,2293]],
    ["PSAX",[1773,2445,0,0,0],[1902,950]],
  ];
  it.each(census)("%s atraviesa las cavidades esperadas y conserva el VI en ambos extremos",(view,expected,limits)=>{
    expect(section(center(view)).cavities).toEqual(expected);
    expect([-1,1].map(offset=>section(echoSpace({view,offset})).cavities[0])).toEqual(limits);
  });

  it.each(views)("%s conserva el nivel y los hitos del barrido previsto",view=>{
    for(let n=-12;n<=12;n++) {
      const {cavities,valvePlanes}=section(echoSpace({view,offset:n/12}));
      const [lv,rv,la,ra,ao]=cavities;
      const [mv,tv,av]=valvePlanes;
      expect(lv).toBeGreaterThan(0);
      if(view==="PSAX") {
        expect(rv).toBeGreaterThan(0);
        expect([la,ra,ao,...valvePlanes]).toEqual([0,0,0,0,0,0,0]);
      } else {
        expect(Math.min(la,mv)).toBeGreaterThan(0);
        if(view==="A4C") expect(Math.min(rv,ra,tv)).toBeGreaterThan(0);
        if(view==="PLAX") expect(Math.min(ao,av)).toBeGreaterThan(0);
      }
    }
  });

  it("sitúa las luces en el lado correcto y detecta un espejo accidental",()=>{
    const a4=center("A4C"),four=section(a4),long=section(center("PLAX")),short=section(center("PSAX"));
    expect(four.x(32)).toBeLessThan(four.x(31));
    expect(four.x(34)).toBeLessThan(four.x(33));
    expect(four.y(33)).toBeGreaterThan(four.y(31));
    expect(long.y(35)).toBeLessThan(long.y(33));
    expect(long.x(35)).toBeGreaterThan(long.x(31));
    expect(short.x(32)).toBeLessThan(short.x(31));
    expect(short.y(32)).toBeLessThan(short.y(31));
    const [x,y,z]=a4.right;
    const mirror=section({...a4,right:[-x,-y,-z]});
    expect(mirror.cavities).toEqual(four.cavities);
    expect(mirror.x(32)).toBeGreaterThan(mirror.x(31));
  });
});
