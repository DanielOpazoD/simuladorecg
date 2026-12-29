import type { Perfusion } from "./coronary-case";

type Point = [number,number,number];
type Artery = Exclude<Perfusion["artery"],"none">;
type Track = { radius:number; path:Point[] };

// Control points (LPS mm) on this particular Rodero surface. The main courses
// follow the visible IV and AV grooves. Side branches are graphical examples.
// No ostia, luminal diameters, stenosis or coronary dominance are estimated.
const routes: Record<Artery,Track[]> = {
  lad: [
    { radius:1.9, path:[[4,-2,38],[11,-4,36],[17,-7,35],[21,-11,33],[25,-15,30],[28,-20,25],[31,-26,19],
      [32,-32,12],[33,-37,5],[32,-40,-1],[32,-43,-12],[33,-44,-23],[33,-43,-32],[33,-38,-43],[33,-34,-47]] },
    { radius:1.2, path:[[28,-20,25],[36,-17,23],[46,-13,16],[53,-12,6],[57,-11,-4],[59,-13,-12]] },
    { radius:1.25, path:[[33,-37,5],[42,-34,2],[50,-32,-6],[53,-31,-12],[55,-31,-21],[56,-31,-30]] },
    { radius:.9, path:[[33,-44,-23],[41,-42,-25],[45,-39,-35],[45,-36,-41]] },
  ],
  lcx: [
    { radius:1.95, path:[[4,-2,38],[3,5,40],[1,9,40],[6,11,37],[13,15,34],[18,21,31],[19,25,29],
      [18,30,25],[16,36,19],[10,40,13],[3,41,6],[-4,39,1],[-10,34,-1],[-14,28,-1]] },
    { radius:1.35, path:[[18,21,31],[28,16,34],[36,12,30],[44,10,23],[52,10,10],[56,6,1],[59,2,-10],[59,-4,-21]] },
    { radius:1.2, path:[[16,36,19],[24,40,14],[36,38,5],[45,30,-4],[51,20,-14],[52,14,-24]] },
    { radius:1.1, path:[[3,41,6],[8,44,-4],[16,40,-18],[24,33,-26],[33,26,-29]] },
    { radius:1, path:[[-10,34,-1],[-11,30,-11],[-6,29,-22],[3,24,-31],[15,23,-35],[22,19,-38]] },
  ],
  rca: [
    { radius:2, path:[[-18,-24,33],[-19,-22,27],[-25,-15,23],[-28,-13,23],[-32,-20,22],[-39,-26,18],
      [-44,-26,13],[-47,-24,7],[-51,-21,0],[-54,-15,-12],[-53,-10,-16],[-51,-4,-20],[-46,2,-22],
      [-38,9,-22],[-29,14,-19],[-24,15,-16],[-19,16,-11],[-16,13,-18],[-10,11,-26],[-4,8,-32],
      [2,2,-37],[9,-5,-42],[16,-13,-47],[22,-19,-49]] },
    { radius:1.3, path:[[-47,-24,7],[-40,-42,3],[-30,-50,1],[-23,-54,-6],[-10,-56,-14],[-5,-55,-20]] },
    { radius:1.3, path:[[-53,-10,-16],[-48,-16,-24],[-34,-24,-36],[-20,-27,-43],[-10,-29,-47]] },
    { radius:1.2, path:[[-19,16,-11],[-15,22,-9],[-11,30,-8],[-6,37,-7],[1,41,-8],[12,43,-12],[19,39,-18],[25,34,-24]] },
    { radius:1.05, path:[[-10,11,-26],[-4,19,-29],[4,25,-28],[13,27,-30],[21,26,-33]] },
    { radius:.85, path:[[2,2,-37],[6,10,-37],[10,17,-37],[15,22,-36]] },
  ],
};

const sub = (a:Point,b:Point):Point => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const unit = (a:Point):Point => { const l=Math.hypot(...a)||1; return [a[0]/l,a[1]/l,a[2]/l]; };
const cross = (a:Point,b:Point):Point => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot = (a:Point,b:Point) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const axis = unit([-58,43,59]); // same apex and long axis as the motion shader
const apex:Point = [46,-35,-43];
const above = unit(cross([1,0,0],axis));
const left = cross(axis,above);

// Approximate external wall sectors, specified in a short-axis basis.
// The taper is a display transition. It is not a fractional perfusion value.
const boundaries = {
  anterior: [17,120,0,74], lateral:[-42,10,20,83], inferior:[-125,-73,18,83],
  posterior:[-83,-44,48,91], posterolateral:[-70,-19,28,90],
} as const;
function ramp(x:number) {
  const t=Math.max(0,Math.min(1,x));
  return t*t*(3-2*t);
}
export function wallMap(points:Float32Array, regions:Uint8Array, wall:Perfusion["wall"]) {
  const map = new Float32Array(regions.length);
  // This outer shell has neither septal nor endocardial faces.
  if (wall==="none" || wall==="diffuse") return map;
  for (let i=0;i<regions.length;i++) {
    if (regions[i] !== (wall==="rv"?2:1)) continue;
    const j=i*3, x=points[j], y=points[j+1], z=points[j+2];
    const d:Point = sub([x,y,z],apex), h=dot(d,axis);
    if (wall==="rv") {
      map[i]=ramp((85-h)/14)*ramp((h-23)/14)*ramp((8-x)/16)*ramp((-8-y)/16);
      continue;
    }
    const [lo,hi,bottom,top]=boundaries[wall];
    const az=Math.atan2(dot(d,above),dot(d,left))*180/Math.PI;
    const side=ramp((az-lo+8)/16)*ramp((hi+8-az)/16);
    const cap=wall==="anterior"?ramp((20-h)/16):0;
    map[i]=Math.max(cap,side*ramp((h-bottom+7)/14)*ramp((top+7-h)/14));
  }
  return map;
}

export function coronaryView(p:Perfusion|null) {
  const wall = p?.wall;
  if (wall==="anterior") return {yaw:.78,pitch:.04};
  if (wall==="lateral") return {yaw:1.72,pitch:.15};
  if (wall==="posterolateral") return {yaw:2.24,pitch:-.14};
  if (wall==="posterior") return {yaw:2.96,pitch:-.24};
  if (wall==="inferior" && p?.artery==="lcx") return {yaw:2.57,pitch:-.94};
  if (wall==="inferior") return {yaw:-2.36,pitch:-1.18};
  if (wall==="none" && p?.artery==="lcx") return {yaw:2.24,pitch:-.14};
  if (wall==="rv") return {yaw:-.7,pitch:-.35};
  return {yaw:.14,pitch:.17};
}

// Cubic centerline pinned to the local tangent planes of the mesh. The
// highlighted tubes share the heart's vertex shader and its deformation.
export function coronaryTubes(points:Float32Array, normals:Float32Array, artery:Artery, field?:Float32Array) {
  const vertices:number[]=[], direction:number[]=[], faces:number[]=[], motion:number[]=[];
  function project(x:number,y:number,z:number):Point {
    let best=Infinity, k=0;
    for (let i=0;i<points.length;i+=3) {
      const d=(x-points[i])**2+(y-points[i+1])**2+(z-points[i+2])**2;
      if (d<best) { best=d; k=i; }
    }
    const nx=normals[k],ny=normals[k+1],nz=normals[k+2];
    const lift=.24-(x-points[k])*nx-(y-points[k+1])*ny-(z-points[k+2])*nz;
    const center:Point=[x+lift*nx,y+lift*ny,z+lift*nz];
    if (field) {
      // Evaluate the wall field at the projected vessel centre. Keep the
      // whole cross-section on this sample as the ventricular surface moves.
      const j=4*(k/3);
      let value=field[j];
      for (let a=0;a<3;a++) value+=field[j+1+a]*(center[a]-points[k+a]);
      for (let a=0;a<sides;a++) motion.push(Math.max(0,Math.min(1,value)),0,0,0);
    }
    return center;
  }
  const sides=10;
  for (const {path,radius} of routes[artery]) {
    const line:Point[]=[];
    for(let j=0;j<path.length-1;j++) {
      const p=path[j-1]??path[j], a=path[j], b=path[j+1], q=path[j+2]??b;
      const steps = Math.ceil(Math.hypot(...sub(b,a))/2);
      for (let i=0;i<steps;i++) {
        const t=i/steps;
        const curve=(k:number)=>a[k]+.5*t*((b[k]-p[k])+t*((2*p[k]-5*a[k]+4*b[k]-q[k])+t*(3*(a[k]-b[k])-p[k]+q[k])));
        line.push(project(curve(0),curve(1),curve(2)));
      }
    }
    line.push(project(...path[path.length-1]));
    let normal:Point=[0,0,1];
    line.forEach((center,i)=>{
      const tangent=unit(sub(line[i+1]??center,line[i-1]??center));
      const binormal=unit(cross(tangent,normal));
      normal=cross(binormal,tangent);
      const k=vertices.length/3, ratio=i/(line.length-1);
      const size=radius*(1-ratio*.36)*Math.min(1,(1-ratio)*8);
      for (let j=0;j<sides;j++) {
        const theta=2*Math.PI*j/sides;
        for(let v=0;v<3;v++) {
          const n=normal[v]*Math.cos(theta)+binormal[v]*Math.sin(theta);
          vertices.push(center[v]+n*size);
          direction.push(n);
        }
        const a=k+j,b=k+(j+1)%sides;
        if (i) faces.push(a-sides,b-sides,b,a-sides,b,a);
      }
    });
  }
  return {points:new Float32Array(vertices),normals:new Float32Array(direction),indices:new Uint32Array(faces),
    motion:field?new Float32Array(motion):null};
}
