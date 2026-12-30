import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Perfusion } from "../src/ui/coronary-case";
import { echoSpace } from "../src/ui/echo-space";
import { coronaryView } from "../src/ui/heart-coronaries";
import { cornerRadius, heartSlice, sliceField, sliceView } from "../src/ui/heart-slice";

const bytes = new Uint8Array(readFileSync("public/anatomy/heart.bin")).buffer;
const count = new Uint32Array(bytes,0,1)[0];
const points = new Float32Array(bytes,8,count*3);

// Local coordinates after the shader's transpose(cutBasis)*(p-cutCenter).
function project({basis:b,center:c}:ReturnType<typeof heartSlice>, point:ArrayLike<number>) {
  const x=point[0]-c[0], y=point[1]-c[1], z=point[2]-c[2];
  return [0,3,6].map(i=>x*b[i]+y*b[i+1]+z*b[i+2]);
}

describe.each(["A4C","A2C","PLAX","PSAX"] as const)("Lámina 3D de %s",view=>{
  const reference=heartSlice({view,offset:0});
  const [width,height]=reference.half;
  const sweep=view==="PSAX"?22:12;
  it("evita el plano de canto en las cámaras iniciales de los casos",()=>{
    function direction({yaw,pitch}:ReturnType<typeof coronaryView>) {
      return [Math.sin(yaw)*Math.cos(pitch),-Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch)];
    }
    const {normal}=echoSpace({view,offset:0});
    const cases: [Perfusion["wall"],Perfusion["artery"]][] = [
      ["anterior","lad"],["lateral","lcx"],["posterolateral","lcx"],["posterior","lcx"],
      ["inferior","rca"],["inferior","lcx"],["rv","rca"],["none","none"],
    ];
    for (const [wall,artery] of cases) {
      const start=coronaryView({wall,artery,phase:"acute",layer:"both",reset:0});
      const before=direction(start), after=direction(sliceView(start));
      const dot=(v:number[])=>v.reduce((sum,t,i)=>sum+t*after[i],0);
      expect(Math.abs(dot(normal))).toBeGreaterThan(.27);
      expect(dot(before)).toBeGreaterThan(Math.cos(15*Math.PI/180));
    }
  });

  it("mantiene la imagen Eco en su propio plano en todo el barrido",()=>{
    for (const offset of [-1,-.47,0,.81,1]) {
      const slice={view,offset};
      const frame=heartSlice(slice);
      const {center,right,down}=echoSpace(slice);
      const [u,v,d]=project(reference,frame.center);
      expect(u).toBeCloseTo(0,5);
      expect(v).toBeCloseTo(0,5);
      expect(d).toBeCloseTo(sweep*offset,5);
      const [x0,y0,z0]=project(frame,center);
      const [x,y,z]=project(frame,center.map((p,i)=>p+15*right[i]-25*down[i]));
      expect(z0).toBeCloseTo(0,5);
      expect(z).toBeCloseTo(0,5);
      expect(x-x0).toBeCloseTo(15,5);
      expect(y-y0).toBeCloseTo(-25,5);
    }
  });

  it("cubre la superficie cortada en reposo y cabe en cualquier giro",()=>{
    let clearance=Infinity, sampled=0;
    for (let i=0;i<points.length;i+=3) {
      const [x,y,z]=project(reference,points.subarray(i,i+3));
      if (Math.abs(z)>sweep) continue;
      sampled++;
      const dx=Math.max(0,Math.abs(x)-width+cornerRadius);
      const dy=Math.max(0,Math.abs(y)-height+cornerRadius);
      clearance=Math.min(clearance,cornerRadius-Math.hypot(dx,dy));
    }
    expect(sampled).toBeGreaterThan(1000);
    expect(clearance).toBeGreaterThan(0);
    // Farthest rounded corner from the camera pivot bounds all projections.
    const [u,v,d]=project(reference,[-4,0,7]);
    const radius=Math.hypot(Math.abs(u)+width-cornerRadius,Math.abs(v)+height-cornerRadius)+cornerRadius;
    expect(Math.hypot(radius,Math.abs(d)+sweep)).toBeLessThan(sliceField);
  });
});
